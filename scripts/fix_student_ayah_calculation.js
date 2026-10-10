const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../app/student/page.jsx');
let content = fs.readFileSync(filePath, 'utf8');

const targetStr = `planReviewSummaries.push({
                        pagesCount: (maxPage || 0) - (minPage || 0) + 1,
                        fromPage: minPage,
                        toPage: maxPage,
                        fromSurah: fromSurahName,
                        toSurah: toSurahName
                    });`;

const replacementStr = `
                    let totalAyahs = 0;
                    const startS = entry.surahId;
                    const endS = targetId;

                    if (startS === endS) {
                        totalAyahs = Math.abs((maxPage || 0) - (minPage || 0)) + 1;
                    } else {
                        const isForward = startS < endS;
                        const startObj = quranData.find(s => s.id === startS);
                        const endObj = quranData.find(s => s.id === endS);
                        
                        if (isForward) {
                            totalAyahs += startObj ? (startObj.ayahs - (minPage || 1) + 1) : 0;
                            for (let sId = startS + 1; sId < endS; sId++) {
                                const sObj = quranData.find(s => s.id === sId);
                                if (sObj) totalAyahs += sObj.ayahs;
                            }
                            totalAyahs += (maxPage || 1);
                        } else {
                            totalAyahs += startObj ? (startObj.ayahs - (minPage || 1) + 1) : 0;
                            for (let sId = startS - 1; sId > endS; sId--) {
                                const sObj = quranData.find(s => s.id === sId);
                                if (sObj) totalAyahs += sObj.ayahs;
                            }
                            totalAyahs += (maxPage || 1);
                        }
                    }

                    planReviewSummaries.push({
                        pagesCount: totalAyahs,
                        fromPage: minPage,
                        toPage: maxPage,
                        fromSurah: fromSurahName,
                        toSurah: toSurahName
                    });`;

content = content.replace(targetStr, replacementStr);

fs.writeFileSync(filePath, content, 'utf8');
console.log('✅ UI calculation logic updated in student dashboard.');
