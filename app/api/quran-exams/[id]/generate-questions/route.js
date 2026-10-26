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
const DISCONNECTED_LETTERS_SURAHS = new Set([
    2, 3, 7, 10, 11, 12, 13, 14, 15, 19, 20, 26, 27, 28, 29, 30, 31, 32, 36, 38, 40, 41, 42, 43, 44, 45, 46, 50, 68
]);

// Surahs starting with consecutive oaths (سور فواتح الأقسام المتتابعة)
const OATH_OPENING_SURAHS = new Set([37, 51, 77, 79, 89, 91, 100]);

const getSurahAyahCount = (surahId) => {
    return Object.keys(exactAyahMap[surahId] || {}).length;
};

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

function buildExamSegments(startPage, endPage, questionsCount) {
    const segments = [];
    const totalPages = Math.max(1, endPage - startPage + 1);
    const zoneSize = totalPages / Math.max(1, questionsCount);

    for (let i = 0; i < questionsCount; i++) {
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

// Helper to convert candidate into complete Question object with lines check
function buildQuestionFromCandidate(cand, linesPerQuestion, examId) {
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

    if (crossSurah && cand.ayahNum !== 1) {
        return null;
    }

    const isEndOfSurah = (endSurah === cand.surahId && endAyah === getSurahAyahCount(cand.surahId));
    const minRequiredLines = isEndOfSurah ? Math.max(4, linesPerQuestion - 2) : linesPerQuestion;
    if (accumulatedLines < minRequiredLines) {
        return null;
    }

    return {
        examId,
        order: 1,
        surahId: cand.surahId,
        startAyah: cand.ayahNum,
        endSurahId: endSurah,
        endAyah: endAyah,
        startPage: startPos.p,
        endPage: endPos.p,
        isAnswered: false,
        type: cand.pType
    };
}

export async function POST(request, { params }) {
    const { id } = await params;

    try {
        let isForced = false;
        let addOne = false;
        let requestedCount = null;

        try {
            const body = await request.json().catch(() => ({}));
            if (body && body.regenerate) isForced = true;
            if (body && body.addOne) addOne = true;
            if (body && typeof body.questionsCount === 'number' && body.questionsCount > 0) {
                requestedCount = parseInt(body.questionsCount);
            }
        } catch (_) {}

        let exam = await prisma.quranExam.findUnique({
            where: { id: parseInt(id) },
            include: { 
                questions: { orderBy: { order: 'asc' } },
                student: true,
                branch: true
            }
        });

        if (!exam) return NextResponse.json({ error: 'Exam not found' }, { status: 404 });

        const linesPerQuestion = exam.linesPerQuestion || 7;
        const branchName = exam.branchName || exam.branch?.name || 'جزء واحد';

        const juzNum = parseJuzCount(branchName);
        const startJuz = Math.max(1, 31 - juzNum);
        const endJuz = 30;

        const BRANCH_BOUNDARIES = {
            1:  { minSurahId: 78, startPage: 582 },
            2:  { minSurahId: 67, startPage: 562 },
            3:  { minSurahId: 58, startPage: 542 },
            5:  { minSurahId: 46, startPage: 502 },
            8:  { minSurahId: 36, startPage: 440 },
            10: { minSurahId: 30, startPage: 404 },
            13: { minSurahId: 23, startPage: 342 },
            15: { minSurahId: 19, startPage: 305 },
            20: { minSurahId: 10, startPage: 208 },
            25: { minSurahId: 5,  startPage: 106 },
            30: { minSurahId: 1,  startPage: 1 }
        };

        const boundary = BRANCH_BOUNDARIES[juzNum];
        const startPage = boundary?.startPage || JUZ_PAGES[startJuz - 1].startPage;
        const effectiveMaxStartPage = Math.min(600, JUZ_PAGES[endJuz - 1].endPage);

        // --- SUB-ACTION: ADD A SINGLE EXTRA QUESTION ON DEMAND ---
        if (addOne) {
            const existingQuestions = exam.questions || [];
            const nextOrder = existingQuestions.length + 1;
            const usedStarts = new Set(existingQuestions.map(q => `${q.surahId}-${q.startAyah}`));
            const usedSurahs = new Set(existingQuestions.map(q => q.surahId));

            // Candidate gathering for single extra question
            const findCandidates = (allowUsedSurah = false) => {
                const list = [];
                for (let sId = 1; sId <= 114; sId++) {
                    if (sId >= 103) continue;
                    if (boundary && sId < boundary.minSurahId) continue;
                    if (!allowUsedSurah && usedSurahs.has(sId)) continue;

                    const totalAyahs = getSurahAyahCount(sId);
                    if (!totalAyahs) continue;

                    for (let aNum = 1; aNum <= totalAyahs; aNum++) {
                        if (usedStarts.has(`${sId}-${aNum}`)) continue;

                        const pos = exactAyahMap[sId]?.[aNum];
                        if (!pos || pos.p < startPage || pos.p > effectiveMaxStartPage) continue;

                        const isVeryShortSurah = (sId >= 91 || totalAyahs <= 8);
                        if (isVeryShortSurah && aNum > 1) continue;
                        if (DISCONNECTED_LETTERS_SURAHS.has(sId) && aNum > 1 && aNum <= 5) continue;
                        if (OATH_OPENING_SURAHS.has(sId) && aNum > 1 && aNum <= 6) continue;
                        if (aNum === 2 || aNum === 3) continue;

                        let pType = 'page_mid';
                        if (aNum === 1) pType = 'surah_start';
                        else if (pos.s <= 3) pType = 'page_top';
                        else if (pos.s <= 9) pType = 'page_mid';
                        else pType = 'page_bottom';

                        list.push({ surahId: sId, ayahNum: aNum, pos, pType, score: Math.random() });
                    }
                }
                return list;
            };

            let extraCandidates = findCandidates(false);
            if (extraCandidates.length === 0) {
                extraCandidates = findCandidates(true);
            }

            if (extraCandidates.length === 0) {
                return NextResponse.json({ error: 'لا توجد مواضع إضافية متاحة في نطاق هذا الفرع' }, { status: 422 });
            }

            // Shuffle candidates
            extraCandidates.sort(() => Math.random() - 0.5);

            let newQuestionData = null;
            for (const cand of extraCandidates) {
                const q = buildQuestionFromCandidate(cand, linesPerQuestion, exam.id);
                if (q) {
                    newQuestionData = q;
                    break;
                }
            }

            if (!newQuestionData) {
                return NextResponse.json({ error: 'تعذر العثور على موضع إضافي يطابق المقدار المطلوب' }, { status: 422 });
            }

            const { type, ...cleanQuestion } = newQuestionData;
            cleanQuestion.order = nextOrder;

            await prisma.quranExamQuestion.create({
                data: cleanQuestion
            });

            await prisma.quranExam.update({
                where: { id: exam.id },
                data: { questionsCount: nextOrder }
            });

            const updatedList = await prisma.quranExamQuestion.findMany({
                where: { examId: exam.id },
                orderBy: { order: 'asc' },
                include: { errors: true }
            });

            return NextResponse.json(updatedList);
        }

        // --- STANDARD QUESTION GENERATION FLOW ---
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

        // If a new questionsCount was requested during regeneration, update it on the exam record
        let questionsCount = requestedCount || exam.questionsCount || 5;
        if (requestedCount && requestedCount !== exam.questionsCount) {
            await prisma.quranExam.update({
                where: { id: exam.id },
                data: { questionsCount }
            });
        }

        const questions = [];
        const segments = buildExamSegments(startPage, effectiveMaxStartPage, questionsCount);
        
        const totalSpan = effectiveMaxStartPage - startPage + 1;
        // Dynamically compute minDistance without strict floor, allowing higher question counts in smaller spans
        const minDistanceBetweenQuestions = Math.max(0, Math.floor(totalSpan / (questionsCount * 1.5)));
        const pickedPages = [];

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
        const usedStarts = new Set();

        const collectCandidates = (pStart, pEnd, allowUsedSurah = false) => {
            const list = [];
            for (let sId = 1; sId <= 114; sId++) {
                if (sId >= 103) continue;
                if (boundary && sId < boundary.minSurahId) continue;
                if (!allowUsedSurah && usedSurahs.has(sId)) continue;

                const totalAyahs = getSurahAyahCount(sId);
                if (!totalAyahs) continue;

                for (let aNum = 1; aNum <= totalAyahs; aNum++) {
                    if (usedStarts.has(`${sId}-${aNum}`)) continue;

                    const pos = exactAyahMap[sId]?.[aNum];
                    if (!pos) continue;

                    if (pos.p >= pStart && pos.p <= pEnd) {
                        const isVeryShortSurah = (sId >= 91 || totalAyahs <= 8);
                        if (isVeryShortSurah && aNum > 1) continue;

                        if (DISCONNECTED_LETTERS_SURAHS.has(sId) && aNum > 1 && aNum <= 5) continue;
                        if (OATH_OPENING_SURAHS.has(sId) && aNum > 1 && aNum <= 6) continue;
                        if (aNum === 2 || aNum === 3) continue;

                        let pType = 'page_mid';
                        if (aNum === 1) pType = 'surah_start';
                        else if (pos.s >= 1 && pos.s <= 3) pType = 'page_top';
                        else if (pos.s >= 4 && pos.s <= 9) pType = 'page_mid';
                        else pType = 'page_bottom';

                        const remQuota = maxPerType[pType] - typesUsed[pType];
                        let score = 4.0;
                        if (remQuota <= 0) {
                            score = 0.5;
                        } else {
                            if (pType === 'page_mid') score = 12.0 + remQuota * 2.5;
                            else if (pType === 'page_bottom') score = 10.0 + remQuota * 2.0;
                            else if (pType === 'page_top') score = 8.0 + remQuota * 1.5;
                            else score = 6.0 + remQuota;
                        }

                        list.push({ surahId: sId, ayahNum: aNum, pos, pType, score: Math.max(0.5, score) });
                    }
                }
            }
            return list;
        };

        for (let i = 0; i < segments.length; i++) {
            const { segStartPage, segEndPage } = segments[i];

            let candidates = collectCandidates(segStartPage, segEndPage, false);

            if (candidates.length === 0) {
                const expandedStart = Math.max(startPage, segStartPage - 5);
                const expandedEnd = Math.min(effectiveMaxStartPage, segEndPage + 5);
                candidates = collectCandidates(expandedStart, expandedEnd, false);
            }

            // Fallback: allow used surah if unused surahs exhausted in this segment
            if (candidates.length === 0) {
                const expandedStart = Math.max(startPage, segStartPage - 5);
                const expandedEnd = Math.min(effectiveMaxStartPage, segEndPage + 5);
                candidates = collectCandidates(expandedStart, expandedEnd, true);
            }

            if (candidates.length === 0) continue;

            candidates.sort((a, b) => (Math.random() * b.score) - (Math.random() * a.score));

            let chosen = null;
            let fallbackChosen = null;

            for (const cand of candidates) {
                const tooClose = minDistanceBetweenQuestions > 0 && pickedPages.some(p => Math.abs(p - cand.pos.p) < minDistanceBetweenQuestions);
                if (tooClose && candidates.length > 5) {
                    continue;
                }

                const candidateResult = buildQuestionFromCandidate(cand, linesPerQuestion, exam.id);
                if (!candidateResult) continue;

                candidateResult.order = questions.length + 1;
                const candType = candidateResult.type;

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
                usedStarts.add(`${chosen.surahId}-${chosen.startAyah}`);
                pickedPages.push(chosen.startPage);
                const { type, ...questionData } = chosen;
                questions.push(questionData);
            }
        }

        // Fill-up loop: Ensure exact questionsCount is satisfied if segments had any missed zones
        while (questions.length < questionsCount) {
            let candidates = collectCandidates(startPage, effectiveMaxStartPage, false);
            if (candidates.length === 0) {
                candidates = collectCandidates(startPage, effectiveMaxStartPage, true);
            }
            if (candidates.length === 0) break;

            candidates.sort((a, b) => (Math.random() * b.score) - (Math.random() * a.score));

            let filled = false;
            for (const cand of candidates) {
                const candidateResult = buildQuestionFromCandidate(cand, linesPerQuestion, exam.id);
                if (!candidateResult) continue;

                candidateResult.order = questions.length + 1;
                usedSurahs.add(candidateResult.surahId);
                usedStarts.add(`${candidateResult.surahId}-${candidateResult.startAyah}`);
                pickedPages.push(candidateResult.startPage);

                const { type, ...questionData } = candidateResult;
                questions.push(questionData);
                filled = true;
                break;
            }

            if (!filled) break;
        }

        if (questions.length === 0) {
            return NextResponse.json({ error: 'تعذر توليد الأسئلة من نطاق الفرع المختار' }, { status: 422 });
        }

        // Sort questions strictly in Mushaf order (Surah order, then Ayah order)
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

        // Ensure theoretical tajweed questions are assigned if exam includes theoretical tajweed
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
