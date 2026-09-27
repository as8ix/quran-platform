const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { pageAyahMap } = require('./app/data/pageAyahMap');
const { quranData } = require('./app/data/quranData');

async function main() {
    const student = await prisma.student.findUnique({where: {id: 4}});
    
    const startSId = student.currentHifzSurahId || 114;
    const startA = student.currentHifzAyah || 1;
    const customDates = ['2026-09-26', '2026-09-27'];
    const targetDays = customDates.length;
    const numDailyPages = parseFloat(student.dailyTargetPages) || 1;
    
    let allQuranPortions = [];
    for (let sId = 114; sId >= 1; sId--) {
        let pages = [];
        Object.keys(pageAyahMap).forEach(pageStr => {
            if (pageAyahMap[pageStr] && pageAyahMap[pageStr][sId.toString()]) {
                pages.push(parseInt(pageStr));
            }
        });
        pages.sort((a, b) => a - b);
        pages.forEach(p => {
            const port = pageAyahMap[p.toString()][sId.toString()];
            allQuranPortions.push({
                surahId: sId,
                page: p,
                start: parseInt(port.start) || 1,
                end: parseInt(port.end) || 1
            });
        });
    }

    let startIndex = allQuranPortions.findIndex(p => p.surahId === startSId && p.end >= startA);
    if (startIndex === -1) startIndex = 0;

    let portionsToSchedule = allQuranPortions.slice(startIndex).map(p => ({...p}));
    if (portionsToSchedule.length > 0) {
        portionsToSchedule[0].start = Math.max(portionsToSchedule[0].start, startA);
    }

    let mergedPortions = [];
    let i = 0;
    while (i < portionsToSchedule.length) {
        let current = portionsToSchedule[i];
        let merged = { ...current };
        while (i + 1 < portionsToSchedule.length && portionsToSchedule[i + 1].surahId === current.surahId) {
            let next = portionsToSchedule[i + 1];
            let currentAyahs = merged.end - merged.start + 1;
            let nextAyahs = next.end - next.start + 1;
            if (nextAyahs <= 4 || currentAyahs <= 4) {
                merged.start = Math.min(merged.start, next.start);
                merged.end = Math.max(merged.end, next.end);
                if (nextAyahs > currentAyahs) merged.page = next.page;
                i++;
            } else { break; }
        }
        mergedPortions.push(merged);
        i++;
    }
    portionsToSchedule = mergedPortions;

    const groupedDays = [];
    let currentGroup = [];
    portionsToSchedule.forEach(portion => {
        if (currentGroup.length === 0) currentGroup.push(portion);
        else {
            if (portion.page === currentGroup[0].page) currentGroup.push(portion);
            else { groupedDays.push({ page: currentGroup[0].page, portions: [...currentGroup] }); currentGroup = [portion]; }
        }
    });
    if (currentGroup.length > 0) groupedDays.push({ page: currentGroup[0].page, portions: [...currentGroup] });

    console.log('groupedDays length:', groupedDays.length);
    console.log('first groupedDay portions:', groupedDays[0].portions);

    let dayIdx = 0;
    let daysGeneratedCount = 0;
    const entriesToCreate = [];
    while (dayIdx < groupedDays.length && daysGeneratedCount < targetDays) {
        let currentDate = new Date(customDates[daysGeneratedCount]);
        if (numDailyPages >= 1) {
            const group = groupedDays[dayIdx];
            group.portions.forEach(portion => {
                entriesToCreate.push({
                    type: 'HIFZ', date: currentDate, surahId: portion.surahId, fromAyah: portion.start, toAyah: portion.end
                });
            });
            dayIdx++;
            daysGeneratedCount++;
        }
    }
    console.log('entriesToCreate:', entriesToCreate);
}
main().catch(console.error);
