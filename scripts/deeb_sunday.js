const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    // Process Mohammed Al-Deeb for Sunday (2026-10-04)
    const deeb = await prisma.student.findFirst({
        where: { name: { contains: 'محمد محمود الديب' } }
    });

    if (deeb) {
        const sundayStart = new Date('2026-10-04T00:00:00+03:00');
        const sundayEnd = new Date('2026-10-04T23:59:59+03:00');
        
        const deebSession = await prisma.session.findFirst({
            where: { studentId: deeb.id, date: { gte: sundayStart, lte: sundayEnd } }
        });

        if (!deebSession) {
            await prisma.session.create({
                data: {
                    studentId: deeb.id,
                    date: new Date('2026-10-04T12:00:00+03:00'),
                    murajaahFromSurah: "الفاتحة",
                    murajaahToSurah: "الفاتحة",
                    murajaahFromAyah: 1,
                    murajaahToAyah: 999,
                    resultString: 'ممتاز',
                    teacherId: 21
                }
            });
            console.log('✅ Created Sunday Session for Mohammed Al-Deeb');
        } else {
            console.log('⚠️ Sunday session already exists for Al-Deeb');
        }

        // Add 1 point for Murajaah
        await prisma.autoPoint.create({
            data: {
                studentId: deeb.id,
                amount: 1,
                reason: 'رصد آلي (تسميع مقطع مراجعة)',
                teacherId: 21,
                createdAt: new Date('2026-10-04T12:00:00+03:00')
            }
        });
        console.log('✅ Gave 1 point to Mohammed Al-Deeb for Sunday');
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
