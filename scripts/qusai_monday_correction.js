const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    // Qusai's ID is 420
    const studentId = 420;

    // 1. Mark Monday plan (59246) as NOT completed
    await prisma.studyPlanEntry.update({
        where: { id: 59246 },
        data: { isCompleted: false, actualDate: null }
    });
    console.log('✅ Reverted Monday plan to incomplete');

    // 2. Mark Sunday plan (59245) as completed on Monday
    await prisma.studyPlanEntry.update({
        where: { id: 59245 },
        data: { isCompleted: true, actualDate: new Date('2026-10-05T12:00:00+03:00') }
    });
    console.log('✅ Marked Sunday plan as completed on Monday');

    // 3. Find the session created on Monday and update its surahs
    // The session created was on 2026-10-05
    const session = await prisma.session.findFirst({
        where: {
            studentId: studentId,
            date: {
                gte: new Date('2026-10-05T00:00:00+03:00'),
                lte: new Date('2026-10-05T23:59:59+03:00')
            }
        },
        orderBy: { id: 'desc' }
    });

    if (session) {
        await prisma.session.update({
            where: { id: session.id },
            data: {
                murajaahFromSurah: "69", // الحاقة
                murajaahToSurah: "73",   // المزمل
            }
        });
        console.log('✅ Updated Monday session to match Sunday plan (الحاقة إلى المزمل)');
    } else {
        console.log('❌ Could not find session for Monday');
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
