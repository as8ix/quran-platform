const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    const day = '2026-10-04';
    const startOfDay = new Date(`${day}T00:00:00+03:00`);
    const endOfDay = new Date(`${day}T23:59:59+03:00`);

    const halaqa = await prisma.halaqa.findFirst({
        where: { name: { contains: 'اول ثانوي' } }
    });

    if (!halaqa) return;

    // The criteria array from db
    const criteria = halaqa.customCriteria || [];
    if (criteria.length === 0) return;

    // Get the 16 students from Sunday sessions
    const sessions = await prisma.session.findMany({
        where: {
            date: { gte: startOfDay, lte: endOfDay },
            student: { halaqaId: halaqa.id }
        },
        include: { student: true }
    });

    const uniqueStudentIds = Array.from(new Set(sessions.map(s => s.studentId)));

    const toCreate = [];

    for (const studentId of uniqueStudentIds) {
        // Find existing custom points for this student today
        const existingPoints = await prisma.autoPoint.findMany({
            where: {
                studentId,
                createdAt: { gte: startOfDay, lte: endOfDay },
                reason: { contains: 'تقييم مخصص' }
            }
        });

        const existingReasons = new Set(existingPoints.map(p => p.reason));

        for (const crit of criteria) {
            const reasonStr = `تقييم مخصص (${crit.name})`;
            if (!existingReasons.has(reasonStr)) {
                toCreate.push({
                    studentId,
                    amount: crit.points || 1,
                    reason: reasonStr,
                    teacherId: halaqa.teacherId || 21,
                    createdAt: sessions[0].date // use any valid date of that day
                });
            }
        }
    }

    if (toCreate.length > 0) {
        const res = await prisma.autoPoint.createMany({ data: toCreate });
        console.log(`✅ Created ${res.count} custom criteria points for ${uniqueStudentIds.length} students.`);
    } else {
        console.log(`No points needed or already awarded.`);
    }
})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
