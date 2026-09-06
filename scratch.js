const { pageAyahMap } = require('./app/data/pageAyahMap.js');
const { quranData } = require('./app/data/quranData.js');
const startSId = 103;
const isBackward = true;
let cumulativePool = [];
Object.keys(pageAyahMap).forEach(pageStr => {
    const page = parseInt(pageStr);
    const pageData = pageAyahMap[pageStr];
    const surahsOnPage = Object.keys(pageData).filter(k => k !== 'totalWeight').map(k => parseInt(k));
    const hasMemoizedSurah = surahsOnPage.some(sId =>
        isBackward ? sId > startSId : sId < startSId
    );
    if (hasMemoizedSurah) {
        cumulativePool.push(page);
    }
});
if (isBackward) {
    cumulativePool.sort((a, b) => b - a);
} else {
    cumulativePool.sort((a, b) => a - b);
}

let reviewPointer = 0;
const getReviewEntriesForDate = () => {
    const numDailyReview = 10;
    const targetReviewCount = Math.min(Math.round(numDailyReview), cumulativePool.length);
    const reviewPages = [];
    let added = 0;
    let loops = 0;
    while (added < targetReviewCount && loops < cumulativePool.length) {
        const pIdx = (reviewPointer + loops) % cumulativePool.length;
        reviewPages.push(cumulativePool[pIdx]);
        added++;
        loops++;
    }
    reviewPointer = (reviewPointer + added) % cumulativePool.length;

    const groups = [];
    let currentGrp = [reviewPages[0]];
    for (let i = 1; i < reviewPages.length; i++) {
        const curr = reviewPages[i];
        const prev = reviewPages[i - 1];
        if (Math.abs(curr - prev) === 1) {
            currentGrp.push(curr);
        } else {
            groups.push(currentGrp);
            currentGrp = [curr];
        }
    }
    if (currentGrp.length > 0 && currentGrp[0] !== undefined) {
        groups.push(currentGrp);
    }

    return groups.map(grp => {
        const minPage = Math.min(grp[0], grp[grp.length - 1]);
        const maxPage = Math.max(grp[0], grp[grp.length - 1]);
        return { fromAyah: minPage, toAyah: maxPage };
    });
};

let currentHifzSurahForReviewTracking = startSId;
const groupedDays = [
    { portions: [{ surahId: 102, start: 1, end: 8 }, { surahId: 101, start: 1, end: 11 }] }, // Sun
    { portions: [{ surahId: 100, start: 1, end: 9 }] }, // Mon
    { portions: [{ surahId: 100, start: 10, end: 11 }] }, // Tue
    { portions: [{ surahId: 99, start: 1, end: 8 }] }, // Wed
    { portions: [{ surahId: 98, start: 1, end: 7 }] } // Sun (Week 2)
];

groupedDays.forEach((group, dayIdx) => {
    const rEntries = getReviewEntriesForDate();
    console.log(`Day ${dayIdx} Review:`, rEntries);

    let addedNewPages = false;
    group.portions.forEach(portion => {
        if (portion.surahId !== currentHifzSurahForReviewTracking) {
            const oldSurah = currentHifzSurahForReviewTracking;
            currentHifzSurahForReviewTracking = portion.surahId;
            Object.keys(pageAyahMap).forEach(pageStr => {
                const page = parseInt(pageStr);
                if (pageAyahMap[pageStr][oldSurah.toString()] && !cumulativePool.includes(page)) {
                    cumulativePool.push(page);
                    addedNewPages = true;
                }
            });
        }
    });

    if (addedNewPages) {
        if (isBackward) {
            cumulativePool.sort((a, b) => b - a);
        } else {
            cumulativePool.sort((a, b) => a - b);
        }
    }
    console.log(`Day ${dayIdx} Pool:`, cumulativePool);
});
