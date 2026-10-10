const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });
const quranData = require('../app/data/quranData').quranData || require('../app/data/quranData').surahs || require('../app/data/quranData');

(async () => {
    console.log('--- بدء إصلاح الخطط ---');

    // 1. Fix fromAyah that exceeds total ayahs (i.e. those that are page numbers)
    const allMurajaah = await prisma.studyPlanEntry.findMany({
        where: { type: 'MURAJAAH' }
    });

    let fixedAyahsCount = 0;
    for (const plan of allMurajaah) {
        const surahInfo = quranData.find(s => s.id === plan.surahId);
        if (surahInfo && plan.fromAyah > surahInfo.ayahs) {
            await prisma.studyPlanEntry.update({
                where: { id: plan.id },
                data: { fromAyah: 1 }
            });
            fixedAyahsCount++;
        }
        
        // Also fix toAyah if it exceeds
        const toSurahId = plan.toSurahId || plan.surahId;
        const toSurahInfo = quranData.find(s => s.id === toSurahId);
        if (toSurahInfo && plan.toAyah > toSurahInfo.ayahs) {
            await prisma.studyPlanEntry.update({
                where: { id: plan.id },
                data: { toAyah: toSurahInfo.ayahs }
            });
            // We count this under the same metric roughly or just silently fix
        }
    }
    console.log(`✅ تم تعديل أرقام ${fixedAyahsCount} خطة كانت تحتوي على أرقام صفحات بدلاً من الآيات.`);

    // 2. Merge multiple MURAJAAH plans on the same day into one
    // We group by studentId + date
    const plansByStudentDate = {};
    for (const plan of allMurajaah) {
        // use timestamp as key
        const key = `${plan.studentId}_${plan.date.getTime()}`;
        if (!plansByStudentDate[key]) plansByStudentDate[key] = [];
        plansByStudentDate[key].push(plan);
    }

    let mergedCount = 0;
    for (const key in plansByStudentDate) {
        const plans = plansByStudentDate[key];
        if (plans.length > 1) {
            // Sort them by surahId so we combine them in order
            plans.sort((a, b) => a.surahId - b.surahId);
            
            // The first plan becomes the combined plan
            const firstPlan = plans[0];
            const lastPlan = plans[plans.length - 1];

            const newToSurahId = lastPlan.toSurahId || lastPlan.surahId;
            const toSurahInfo = quranData.find(s => s.id === newToSurahId);

            // Update first plan
            await prisma.studyPlanEntry.update({
                where: { id: firstPlan.id },
                data: {
                    toSurahId: newToSurahId,
                    toAyah: toSurahInfo ? toSurahInfo.ayahs : lastPlan.toAyah
                }
            });

            // Delete the rest
            const idsToDelete = plans.slice(1).map(p => p.id);
            await prisma.studyPlanEntry.deleteMany({
                where: { id: { in: idsToDelete } }
            });

            mergedCount++;
        }
    }

    console.log(`✅ تم دمج ${mergedCount} يوم كان يحتوي على أكثر من جلسة مراجعة.`);
    
})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
