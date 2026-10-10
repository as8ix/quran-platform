const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    // Fix Qusai's Sunday plan
    const qusai = await prisma.student.findFirst({
        where: { name: { contains: 'قصي ربيع' } }
    });

    if (qusai) {
        const sundayStart = new Date('2026-10-04T00:00:00+03:00');
        const sundayEnd = new Date('2026-10-04T23:59:59+03:00');
        const sundayPlan = await prisma.studyPlanEntry.findFirst({
            where: {
                studentId: qusai.id,
                date: { gte: sundayStart, lte: sundayEnd }
            }
        });

        if (sundayPlan) {
            await prisma.studyPlanEntry.update({
                where: { id: sundayPlan.id },
                data: { isCompleted: true, actualDate: new Date('2026-10-05T12:00:00+03:00') }
            });
            console.log('✅ Marked Qusai Sunday plan as completed on Monday');
        }

        // Qusai Monday session needs to be updated to 69 -> 73
        const session = await prisma.session.findFirst({
            where: {
                studentId: qusai.id,
                date: {
                    gte: new Date('2026-10-05T00:00:00+03:00'),
                    lte: new Date('2026-10-05T23:59:59+03:00')
                }
            }
        });

        if (session) {
            await prisma.session.update({
                where: { id: session.id },
                data: {
                    murajaahFromSurah: "69",
                    murajaahToSurah: "73",
                }
            });
            console.log('✅ Updated Qusai Monday session to match Sunday plan');
        }
    }

    // Process Mohammed Al-Deeb
    const deeb = await prisma.student.findFirst({
        where: { name: { contains: 'محمد محمود الديب' } }
    });

    if (deeb) {
        const mondayStart = new Date('2026-10-05T00:00:00+03:00');
        const mondayEnd = new Date('2026-10-05T23:59:59+03:00');
        
        const deebSession = await prisma.session.findFirst({
            where: { studentId: deeb.id, date: { gte: mondayStart, lte: mondayEnd } }
        });

        if (!deebSession) {
            await prisma.session.create({
                data: {
                    studentId: deeb.id,
                    date: new Date('2026-10-05T12:00:00+03:00'),
                    murajaahFromSurah: "1",
                    murajaahToSurah: "1",
                    murajaahFromAyah: 1,
                    murajaahToAyah: 999,
                    resultString: 'ممتاز',
                    teacherId: 21
                }
            });
            console.log('✅ Created Session for Mohammed Al-Deeb');
        }

        // Add 1 point for Murajaah
        await prisma.autoPoint.create({
            data: {
                studentId: deeb.id,
                amount: 1,
                reason: 'رصد آلي (تسميع مقطع مراجعة)',
                teacherId: 21,
                createdAt: new Date('2026-10-05T12:00:00+03:00')
            }
        });
        console.log('✅ Gave 1 point to Mohammed Al-Deeb');
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
