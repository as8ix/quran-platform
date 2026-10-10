const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });
const quranData = require('../app/data/quranData').quranData || require('../app/data/quranData').surahs || require('../app/data/quranData');

(async () => {
    // 1. Fix StudyPlanEntry
    const plansWith999 = await prisma.studyPlanEntry.findMany({
        where: { toAyah: 999 }
    });

    let updatedPlans = 0;
    for (const plan of plansWith999) {
        const targetSurahId = plan.toSurahId || plan.surahId;
        const surahInfo = quranData.find(s => s.id === targetSurahId);
        
        if (surahInfo) {
            await prisma.studyPlanEntry.update({
                where: { id: plan.id },
                data: { toAyah: surahInfo.ayahs }
            });
            updatedPlans++;
        }
    }
    console.log(`✅ Updated ${updatedPlans} StudyPlanEntries with correct end ayahs instead of 999`);

    // 2. Fix Session
    const sessionsWith999 = await prisma.session.findMany({
        where: {
            OR: [
                { murajaahToAyah: 999 },
                { minorMurajaahToAyah: 999 },
                { hifzToAyah: 999 }
            ]
        }
    });

    let updatedSessions = 0;
    for (const session of sessionsWith999) {
        let dataToUpdate = {};
        
        if (session.murajaahToAyah === 999 && session.murajaahToSurah) {
            // It could be string name or string id, quranData has name and id
            const surahInfo = quranData.find(s => s.name === session.murajaahToSurah || String(s.id) === String(session.murajaahToSurah));
            if (surahInfo) dataToUpdate.murajaahToAyah = surahInfo.ayahs;
        }

        if (session.minorMurajaahToAyah === 999 && session.minorMurajaahToSurah) {
            const surahInfo = quranData.find(s => s.name === session.minorMurajaahToSurah || String(s.id) === String(session.minorMurajaahToSurah));
            if (surahInfo) dataToUpdate.minorMurajaahToAyah = surahInfo.ayahs;
        }

        if (session.hifzToAyah === 999 && session.hifzSurah) {
            const surahInfo = quranData.find(s => s.name === session.hifzSurah || String(s.id) === String(session.hifzSurah));
            if (surahInfo) dataToUpdate.hifzToAyah = surahInfo.ayahs;
        }

        if (Object.keys(dataToUpdate).length > 0) {
            await prisma.session.update({
                where: { id: session.id },
                data: dataToUpdate
            });
            updatedSessions++;
        }
    }
    console.log(`✅ Updated ${updatedSessions} Sessions with correct end ayahs instead of 999`);

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
