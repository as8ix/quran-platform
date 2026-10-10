const { pageAyahMap } = require('./app/data/pageAyahMap.js');
let hifzDoneVal = 0;
const startSId = 24;
const startA = 47;
const endA = 64;
const startP = 356;
const endP = 359;

for (let p = startP; p <= endP; p++) {
    const pageDataObj = pageAyahMap[p];
    if (!pageDataObj || !pageDataObj[String(startSId)]) continue;

    const sData = pageDataObj[String(startSId)];
    const sStart = Number((typeof sData === 'object') ? sData.start : sData);
    const sEnd = Number((typeof sData === 'object') ? sData.end : sData);
    const sWeight = (typeof sData === 'object' && sData.weight) ? sData.weight : (sEnd - sStart + 1);

    const totalWeightOnPage = pageDataObj.totalWeight || Object.values(pageDataObj).reduce((sum, d) => {
        if (typeof d === 'object' && d !== null && 'start' in d && 'end' in d) {
            return sum + (Number(d.end) - Number(d.start) + 1);
        }
        return sum;
    }, 0) || (sEnd - sStart + 1);

    const actualFrom = Math.max(startA, sStart);
    const actualTo = Math.min(endA, sEnd);

    if (actualFrom <= actualTo) {
        const recitedCount = (actualTo - actualFrom + 1);
        const totalInS = (sEnd - sStart + 1);
        const surahShareOfPage = (sWeight / totalWeightOnPage);
        hifzDoneVal += (recitedCount / totalInS) * surahShareOfPage;
    }
}
console.log("hifzDoneVal:", hifzDoneVal);
console.log("fixed:", Number(hifzDoneVal.toFixed(1)));
console.log("clean:", Math.max(0, Number(hifzDoneVal.toFixed(1)) - 0 - 0));
