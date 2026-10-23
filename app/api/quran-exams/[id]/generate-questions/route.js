import { prisma } from '../../../../lib/prisma';
import { NextResponse } from 'next/server';
import { exactAyahMap } from '../../../../data/exactAyahMap';

const JUZ_PAGES = [
    { juz: 1, startPage: 1, endPage: 21 },
    { juz: 2, startPage: 22, endPage: 41 },
    { juz: 3, startPage: 42, endPage: 61 },
    { juz: 4, startPage: 62, endPage: 81 },
    { juz: 5, startPage: 82, endPage: 101 },
    { juz: 6, startPage: 102, endPage: 121 },
    { juz: 7, startPage: 122, endPage: 141 },
    { juz: 8, startPage: 142, endPage: 161 },
    { juz: 9, startPage: 162, endPage: 181 },
    { juz: 10, startPage: 182, endPage: 201 },
    { juz: 11, startPage: 202, endPage: 221 },
    { juz: 12, startPage: 222, endPage: 241 },
    { juz: 13, startPage: 242, endPage: 261 },
    { juz: 14, startPage: 262, endPage: 281 },
    { juz: 15, startPage: 282, endPage: 301 },
    { juz: 16, startPage: 302, endPage: 321 },
    { juz: 17, startPage: 322, endPage: 341 },
    { juz: 18, startPage: 342, endPage: 361 },
    { juz: 19, startPage: 362, endPage: 381 },
    { juz: 20, startPage: 382, endPage: 401 },
    { juz: 21, startPage: 402, endPage: 421 },
    { juz: 22, startPage: 422, endPage: 441 },
    { juz: 23, startPage: 442, endPage: 461 },
    { juz: 24, startPage: 462, endPage: 481 },
    { juz: 25, startPage: 482, endPage: 501 },
    { juz: 26, startPage: 502, endPage: 521 },
    { juz: 27, startPage: 522, endPage: 541 },
    { juz: 28, startPage: 542, endPage: 561 },
    { juz: 29, startPage: 562, endPage: 581 },
    { juz: 30, startPage: 582, endPage: 604 },
];

// Surahs starting with disjointed letters (الحروف المقطعة)
// E.g. 28 (القصص - طسم), 38 (ص - ص), 36 (يس - يس), 20 (طه), 19 (مريم - كهيعص), 2 (البقرة - الم)
const DISCONNECTED_LETTERS_SURAHS = new Set([
    2, 3, 7, 10, 11, 12, 13, 14, 15, 19, 20, 26, 27, 28, 29, 30, 31, 32, 36, 38, 40, 41, 42, 43, 44, 45, 46, 50, 68
]);

// Surahs starting with consecutive oaths (سور فواتح الأقسام المتتابعة)
const OATH_OPENING_SURAHS = new Set([37, 51, 77, 79, 89, 91, 100]);

// Helper to get number of ayahs in a surah
const getSurahAyahCount = (surahId) => {
    return Object.keys(exactAyahMap[surahId] || {}).length;
};

// Helper to calculate distance in lines between two positions
const calculateLines = (startP, startS, endP, endE) => {
    if (startP === endP) {
        return endE - startS + 1;
    }
    let lines = (15 - startS + 1);
    lines += (endP - startP - 1) * 15;
    lines += endE;
    return lines;
};

const parseJuzCount = (branchName) => {
    if (!branchName) return 1;
    const match = branchName.match(/(\d+)/);
    if (match) return parseInt(match[1]);
    if (branchName.includes('كامل') || branchName.includes('القرآن') || branchName.includes('ثلاثين') || branchName.includes('30')) return 30;
    if (branchName.includes('خمسة وعشر') || branchName.includes('25')) return 25;
    if (branchName.includes('عشرون') || branchName.includes('عشرين') || branchName.includes('20')) return 20;
    if (branchName.includes('خمسة عشر') || branchName.includes('15')) return 15;
    if (branchName.includes('ثلاثة عشر') || branchName.includes('13')) return 13;
    if (branchName.includes('عشرة') || branchName.includes('عشر') || branchName.includes('10')) return 10;
    if (branchName.includes('ثمان') || branchName.includes('8')) return 8;
    if (branchName.includes('خمس') || branchName.includes('5')) return 5;
    if (branchName.includes('ثلاث') || branchName.includes('3')) return 3;
    if (branchName.includes('جزآن') || branchName.includes('جزئين') || branchName.includes('2')) return 2;
    if (branchName.includes('واحد') || branchName === 'جزء') return 1;
    return 1;
};

// Helper to construct wide, flexible overlapping exam zones across the tested scope.
// This prevents boxing questions into narrow repetitive slices and allows all surahs in the range to be chosen randomly.
function buildExamSegments(startPage, endPage, questionsCount) {
    const segments = [];
    const totalPages = Math.max(1, endPage - startPage + 1);
    const zoneSize = totalPages / questionsCount;

    for (let i = 0; i < questionsCount; i++) {
        // Wide overlapping center and span (gives generous reach so multiple surahs are available for each question)
        const zCenter = startPage + (i + 0.5) * zoneSize;
        const halfSpan = zoneSize * 0.95;

        const segStartPage = Math.max(startPage, Math.round(zCenter - halfSpan));
        const segEndPage = Math.min(endPage, Math.round(zCenter + halfSpan));

        segments.push({
            segStartPage: Math.min(segStartPage, segEndPage),
            segEndPage: Math.max(segStartPage, segEndPage)
        });
    }

    return segments;
}

export async function POST(request, { params }) {
    const { id } = await params;

    try {
        let isForced = false;
        try {
            const body = await request.json().catch(() => ({}));
            if (body && body.regenerate) isForced = true;
        } catch (_) {}

        const exam = await prisma.quranExam.findUnique({
            where: { id: parseInt(id) },
            include: { 
                questions: true,
                student: true,
                branch: true
            }
        });

        if (!exam) return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
        
        // If questions already exist and not forcing regeneration
        if (exam.questions.length > 0 && !isForced) {
            const existing = [...exam.questions].sort((a, b) => a.order - b.order);
            return NextResponse.json(existing);
        }

        // If forced or regenerating, delete old unanswered questions and their errors
        if (exam.questions.length > 0 && isForced) {
            await prisma.quranExamError.deleteMany({
                where: { question: { examId: exam.id } }
            });
            await prisma.quranExamQuestion.deleteMany({
                where: { examId: exam.id }
            });
        }

        const questionsCount = exam.questionsCount || 5;
        const linesPerQuestion = exam.linesPerQuestion || 7;
        const branchName = exam.branchName || exam.branch?.name || 'جزء واحد';

        // Determine tested range
        const juzNum = parseJuzCount(branchName);
        const startJuz = Math.max(1, 31 - juzNum);
        const endJuz = 30;

        // Branch boundaries: exact start page and minimum allowed Surah ID
        const BRANCH_BOUNDARIES = {
            1:  { minSurahId: 78, startPage: 582 }, // الفرع 1: النبأ (ص 582)
            2:  { minSurahId: 67, startPage: 562 }, // الفرع 2: الملك (ص 562)
            3:  { minSurahId: 58, startPage: 542 }, // الفرع 3: المجادلة (ص 542)
            5:  { minSurahId: 46, startPage: 502 }, // الفرع 4: الأحقاف (ص 502)
            8:  { minSurahId: 36, startPage: 440 }, // الفرع 5: يس من بدايتها (ص 440)
            10: { minSurahId: 30, startPage: 404 }, // الفرع 6: الروم من بدايتها آية 1 (ص 404) - استبعاد العنكبوت وما قبلها
            13: { minSurahId: 23, startPage: 342 }, // الفرع 7: المؤمنون (ص 342)
            15: { minSurahId: 19, startPage: 305 }, // الفرع 8: مريم (ص 305) - استبعاد الكهف وما قبلها
            20: { minSurahId: 10, startPage: 208 }, // الفرع 9: يونس (ص 208) - استبعاد التوبة وما قبلها
            25: { minSurahId: 5,  startPage: 106 }, // الفرع 10: المائدة (ص 106) - استبعاد النساء وما قبلها
            30: { minSurahId: 1,  startPage: 1 }    // الفرع 11: القرآن كاملاً (ص 1)
        };

        const boundary = BRANCH_BOUNDARIES[juzNum];
        let startPage = boundary?.startPage || JUZ_PAGES[startJuz - 1].startPage;

        // Exclude pages > 600 from question starts (Surahs 103-114 like Al-Ikhlas, Al-Falaq, An-Nas are trivial for exam starts)
        const effectiveMaxStartPage = Math.min(600, JUZ_PAGES[endJuz - 1].endPage);

        const questions = [];
        const segments = buildExamSegments(startPage, effectiveMaxStartPage, questionsCount);
        const minDistanceBetweenQuestions = Math.max(3, Math.floor((effectiveMaxStartPage - startPage + 1) / (questionsCount * 2.2)));
        const pickedPages = [];

        // Balanced Quran Exam Quotas:
        // Ensures genuine diversity: mid-page (~40%), bottom/cross-page (~20%), page-top (~25%), surah-start (~25%)
        const maxPerType = {
            surah_start: Math.max(1, Math.round(questionsCount * 0.25)),
            page_top: Math.max(1, Math.round(questionsCount * 0.25)),
            page_mid: Math.max(1, Math.round(questionsCount * 0.40)),
            page_bottom: Math.max(1, Math.round(questionsCount * 0.20))
        };

        const typesUsed = {
            surah_start: 0,
            page_top: 0,
            page_mid: 0,
            page_bottom: 0
        };

        const usedSurahs = new Set();

        for (let i = 0; i < segments.length; i++) {
            const { segStartPage, segEndPage } = segments[i];

            let candidates = [];

            // Scan surahs and ayahs touching this page segment
            const collectCandidates = (pStart, pEnd) => {
                const list = [];
                for (let sId = 1; sId <= 114; sId++) {
                    // Strictly disallow starting in trivial surahs 103 to 114 (Al-Asr to An-Nas)
                    if (sId >= 103) continue;

                    // Strictly disallow surahs before the allowed boundary of the branch
                    if (boundary && sId < boundary.minSurahId) continue;

                    // Do not repeat surahs within the same exam
                    if (usedSurahs.has(sId)) continue;

                    const totalAyahs = getSurahAyahCount(sId);
                    if (!totalAyahs) continue;

                    for (let aNum = 1; aNum <= totalAyahs; aNum++) {
                        const pos = exactAyahMap[sId]?.[aNum];
                        if (!pos) continue;

                        if (pos.p >= pStart && pos.p <= pEnd) {
                            // Rule 1: Truly short surahs (Surahs 91+ like Ash-Shams, Al-Duha, etc., or surahs <= 8 ayahs) must ALWAYS start at Ayah 1
                            // Medium surahs like Al-Talaq (12 ayahs, 2 pages) or Al-Tahrim, Al-Jumu'ah, Al-Mumtahanah can start from mid-surah.
                            const isVeryShortSurah = (sId >= 91 || totalAyahs <= 8);
                            if (isVeryShortSurah && aNum > 1) continue;

                            // Rule 2: In Surahs with Disconnected Letters (طسم، ص، يس، الم، حم، كهيعص، طه...)
                            // NEVER skip the opening letter and start at Ayah 2, 3, 4, or 5!
                            if (DISCONNECTED_LETTERS_SURAHS.has(sId) && aNum > 1 && aNum <= 5) continue;

                            // Rule 3: In Surahs with consecutive opening oaths (الصافات، الذاريات، المرسلات، النازعات...)
                            // NEVER break the opening oath sequence! Must start from Ayah 1 or after oath conclusions.
                            if (OATH_OPENING_SURAHS.has(sId) && aNum > 1 && aNum <= 6) continue;

                            // Rule 4: UNIVERSAL RULE FOR ALL 114 SURAHS:
                            // A Quran exam question must NEVER start from Ayah 2 or Ayah 3!
                            // - Either start from the very beginning of the surah (Ayah 1),
                            // - Or start from a genuine mid-surah position (Ayah 4 or higher).
                            if (aNum === 2 || aNum === 3) continue;

                            // Categorize position on page
                            let pType = 'page_mid';
                            if (aNum === 1) {
                                pType = 'surah_start';
                            } else if (pos.s >= 1 && pos.s <= 3) {
                                pType = 'page_top';
                            } else if (pos.s >= 4 && pos.s <= 9) {
                                pType = 'page_mid';
                            } else {
                                pType = 'page_bottom'; // Lines 10-14, tests cross-page continuation
                            }

                            // Balanced scoring based on remaining quotas
                            const remQuota = maxPerType[pType] - typesUsed[pType];
                            let score = 4.0;
                            if (remQuota <= 0) {
                                score = 0.5; // Heavy penalty if this type already fulfilled its quota
                            } else {
                                // Prioritize mid-page and bottom-page to prevent repetitive page tops and surah starts
                                if (pType === 'page_mid') {
                                    score = 12.0 + remQuota * 2.5;
                                } else if (pType === 'page_bottom') {
                                    score = 10.0 + remQuota * 2.0;
                                } else if (pType === 'page_top') {
                                    score = 8.0 + remQuota * 1.5;
                                } else { // surah_start
                                    score = 6.0 + remQuota;
                                }
                            }

                            list.push({ surahId: sId, ayahNum: aNum, pos, pType, score: Math.max(0.5, score) });
                        }
                    }
                }
                return list;
            };

            candidates = collectCandidates(segStartPage, segEndPage);

            // If candidates are empty in narrow segment, expand slightly
            if (candidates.length === 0) {
                const expandedStart = Math.max(startPage, segStartPage - 5);
                const expandedEnd = Math.min(effectiveMaxStartPage, segEndPage + 5);
                candidates = collectCandidates(expandedStart, expandedEnd);
            }

            if (candidates.length === 0) continue;

            // Randomize selection weighted by score
            candidates.sort((a, b) => (Math.random() * b.score) - (Math.random() * a.score));

            let chosen = null;
            let fallbackChosen = null;

            for (const cand of candidates) {
                // Ensure healthy distance from already selected question pages
                const tooClose = pickedPages.some(p => Math.abs(p - cand.pos.p) < minDistanceBetweenQuestions);
                if (tooClose && candidates.length > 5) {
                    continue;
                }

                const startPos = cand.pos;
                let currentSurah = cand.surahId;
                let currentAyah = cand.ayahNum;
                let endSurah = currentSurah;
                let endAyah = currentAyah;
                let endPos = startPos;
                let accumulatedLines = 0;
                let crossSurah = false;

                let prevSurah = null;
                let prevAyah = null;
                let prevPos = null;
                let prevLines = 0;

                while (accumulatedLines < linesPerQuestion) {
                    endPos = exactAyahMap[currentSurah]?.[currentAyah];
                    if (!endPos) break;

                    accumulatedLines = calculateLines(startPos.p, startPos.s, endPos.p, endPos.e);
                    if (accumulatedLines >= linesPerQuestion) {
                        // Check overshoot: If previous ayah was already close enough (within 1-2 lines of target)
                        // and adding this current ayah caused a larger overshoot (e.g. 13 lines instead of 10),
                        // choose the previous ayah to respect linesPerQuestion closely!
                        if (prevAyah && prevLines >= Math.max(4, linesPerQuestion - 2)) {
                            const overshoot = accumulatedLines - linesPerQuestion;
                            const undershoot = linesPerQuestion - prevLines;
                            if (overshoot > undershoot) {
                                endSurah = prevSurah;
                                endAyah = prevAyah;
                                endPos = prevPos;
                                accumulatedLines = prevLines;
                                break;
                            }
                        }

                        const totalInSurah = getSurahAyahCount(currentSurah);
                        const remainingInSurah = totalInSurah - currentAyah;

                        // Rule: If only 1 or 2 ayahs remain to finish the entire surah,
                        // NEVER leave them hanging! Always include them to finish the surah.
                        if (remainingInSurah > 0 && remainingInSurah <= 2) {
                            const lastAyahPos = exactAyahMap[currentSurah]?.[totalInSurah];
                            if (lastAyahPos) {
                                endSurah = currentSurah;
                                endAyah = totalInSurah;
                                endPos = lastAyahPos;
                                break;
                            }
                        }

                        endSurah = currentSurah;
                        endAyah = currentAyah;
                        break;
                    }

                    // If we reached the end of the surah and have enough lines (at least 4-5 lines),
                    // allow finishing gracefully right at the last ayah of the surah!
                    const isLastAyahOfSurah = (currentAyah >= getSurahAyahCount(currentSurah));
                    if (isLastAyahOfSurah && accumulatedLines >= Math.max(4, linesPerQuestion - 2)) {
                        endSurah = currentSurah;
                        endAyah = currentAyah;
                        break;
                    }

                    prevSurah = currentSurah;
                    prevAyah = currentAyah;
                    prevPos = endPos;
                    prevLines = accumulatedLines;

                    currentAyah++;
                    if (currentAyah > getSurahAyahCount(currentSurah)) {
                        currentSurah++;
                        currentAyah = 1;
                        crossSurah = true;
                        if (currentSurah > 114) {
                            endSurah = 114;
                            endAyah = 6;
                            break;
                        }
                    }
                }

                // Authentic Quran Exam Rules:
                // 1. If crossing surahs, the question MUST start at ayah 1 of the initial surah
                if (crossSurah && cand.ayahNum !== 1) {
                    continue;
                }

                // 2. Must reach required lines OR finish at the end of the surah (with at least 4-5 lines)
                const isEndOfSurah = (endSurah === cand.surahId && endAyah === getSurahAyahCount(cand.surahId));
                const minRequiredLines = isEndOfSurah ? Math.max(4, linesPerQuestion - 2) : linesPerQuestion;
                if (accumulatedLines < minRequiredLines) {
                    continue;
                }

                const candType = cand.pType;

                const candidateResult = {
                    examId: exam.id,
                    order: questions.length + 1,
                    surahId: cand.surahId,
                    startAyah: cand.ayahNum,
                    endSurahId: endSurah,
                    endAyah: endAyah,
                    startPage: startPos.p,
                    endPage: endPos.p,
                    isAnswered: false,
                    type: candType
                };

                // Pick this candidate if its type hasn't exceeded the maximum allowed cap
                if (typesUsed[candType] < maxPerType[candType]) {
                    chosen = candidateResult;
                    break;
                } else if (!fallbackChosen) {
                    fallbackChosen = candidateResult;
                }
            }

            if (!chosen && fallbackChosen) {
                chosen = fallbackChosen;
            }

            if (chosen) {
                typesUsed[chosen.type]++;
                usedSurahs.add(chosen.surahId);
                pickedPages.push(chosen.startPage);
                const { type, ...questionData } = chosen;
                questions.push(questionData);
            }
        }

        if (questions.length === 0) {
            return NextResponse.json({ error: 'تعذر توليد الأسئلة من نطاق الفرع المختار' }, { status: 422 });
        }

        // Sort questions strictly in Mushaf order (Surah order, then Ayah order)
        // so that the exam flows chronologically through the Quran regardless of zone sampling
        questions.sort((a, b) => {
            if (a.surahId !== b.surahId) return a.surahId - b.surahId;
            return a.startAyah - b.startAyah;
        });
        questions.forEach((q, idx) => {
            q.order = idx + 1;
        });

        await prisma.quranExamQuestion.createMany({
            data: questions
        });

        // Also ensure theoretical tajweed questions are assigned if exam includes theoretical tajweed
        if (exam.tajweedTheoWeight > 0) {
            const currentSnapshot = (exam.rulesSnapshot && typeof exam.rulesSnapshot === 'object') ? exam.rulesSnapshot : {};
            if (!currentSnapshot.tajweedQuestions || currentSnapshot.tajweedQuestions.length === 0) {
                const { getRandomTajweedQuestions } = await import('../../../../data/khayrukumTajweedQuestions');
                const tajweedQuestions = getRandomTajweedQuestions(exam.branchName, 2);
                await prisma.quranExam.update({
                    where: { id: exam.id },
                    data: {
                        rulesSnapshot: {
                            ...currentSnapshot,
                            tajweedQuestions
                        }
                    }
                });
            }
        }

        const generated = await prisma.quranExamQuestion.findMany({
            where: { examId: exam.id },
            orderBy: { order: 'asc' }
        });

        return NextResponse.json(generated);
    } catch (error) {
        console.error("Error generating questions:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

