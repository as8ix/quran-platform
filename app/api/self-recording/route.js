import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';
import { quranData } from '@/app/data/quranData';
import { pageAyahMap } from '@/app/data/pageAyahMap';
import { getExactPosition, normalizeSurahName, normalizeStationsForSave, normalizeReviewListeners, getSessionPagesBreakdown, resolveSurahObj } from '@/app/utils/quranUtils';
import { syncQueueAfterSessionSaved, getTodayQueueDateStr } from '@/app/lib/recitationQueue';

export const dynamic = 'force-dynamic';

let tablesInitialized = false;

async function ensureTables(force = false) {
    if (force) tablesInitialized = false;
    if (tablesInitialized) return;
    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "SelfRecordingConfig" (
            "halaqaId" INTEGER PRIMARY KEY,
            "isEnabled" BOOLEAN NOT NULL DEFAULT false,
            "enabledStudentIds" JSONB NOT NULL DEFAULT '[]'::jsonb,
            "disabledStudentIds" JSONB NOT NULL DEFAULT '[]'::jsonb,
            "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "PendingStudentSession" (
            "id" SERIAL PRIMARY KEY,
            "studentId" INTEGER NOT NULL,
            "halaqaId" INTEGER,
            "mosqueId" INTEGER DEFAULT 1,
            "status" TEXT NOT NULL DEFAULT 'PENDING',
            "payload" JSONB NOT NULL,
            "mistakesPayload" JSONB,
            "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "PendingStudentSession_studentId_idx" ON "PendingStudentSession"("studentId");
    `);
    await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "PendingStudentSession_status_idx" ON "PendingStudentSession"("status");
    `);
    tablesInitialized = true;
}

function handleSelfRecordingError(label, error) {
    console.error(label, error);
    const msg = String(error?.message || '');
    if (msg.includes('42P01') || msg.includes('does not exist')) {
        tablesInitialized = false;
    }
    return NextResponse.json(
        { error: 'تعذر تنفيذ الطلب، يرجى المحاولة مرة أخرى' },
        { status: 500 }
    );
}

function parseJsonVal(val, fallback = []) {
    if (val === null || val === undefined) return fallback;
    if (typeof val === 'string') {
        try {
            return JSON.parse(val);
        } catch {
            return fallback;
        }
    }
    return val;
}

function canStudentSelfRecordFromConfig(config, studentId) {
    if (!config) return false;
    const sId = Number(studentId);
    const enabledIds = parseJsonVal(config.enabledStudentIds, []).map(Number);
    const disabledIds = parseJsonVal(config.disabledStudentIds, []).map(Number);
    if (config.isEnabled) {
        return !disabledIds.includes(sId);
    }
    return enabledIds.includes(sId);
}

async function getTeacherNetworkHalaqaIds(teacherId) {
    const parsedTeacherId = parseInt(teacherId);
    const [myHalaqas, specificAssignments] = await Promise.all([
        prisma.halaqa.findMany({
            where: {
                OR: [
                    { teacherId: parsedTeacherId },
                    { assistants: { some: { id: parsedTeacherId } } }
                ]
            },
            select: {
                id: true,
                mergedWithId: true,
                mergedPartners: { select: { id: true } }
            }
        }),
        prisma.eventAssignment.findMany({
            where: { teacherId: parsedTeacherId, event: { isActive: true } },
            select: { studentId: true }
        })
    ]);

    const networkIds = new Set();
    myHalaqas.forEach(h => {
        networkIds.add(h.id);
        if (h.mergedWithId) networkIds.add(h.mergedWithId);
        if (h.mergedPartners) h.mergedPartners.forEach(p => networkIds.add(p.id));
    });

    const mergedWithIds = myHalaqas.filter(h => h.mergedWithId).map(h => h.mergedWithId);
    if (mergedWithIds.length > 0) {
        const parentHalaqas = await prisma.halaqa.findMany({
            where: { id: { in: mergedWithIds } },
            select: { id: true, mergedPartners: { select: { id: true } } }
        });
        parentHalaqas.forEach(p => {
            networkIds.add(p.id);
            if (p.mergedPartners) p.mergedPartners.forEach(mp => networkIds.add(mp.id));
        });
    }

    return {
        ownHalaqaIds: myHalaqas.map(h => h.id),
        networkHalaqaIds: Array.from(networkIds),
        eventStudentIds: specificAssignments.map(a => a.studentId)
    };
}

async function checkTeacherAccess(teacherId, studentId) {
    const eventAccess = await prisma.eventAssignment.findFirst({
        where: { teacherId: Number(teacherId), studentId: Number(studentId) },
        select: { id: true }
    });
    if (eventAccess) return true;

    const student = await prisma.student.findUnique({
        where: { id: Number(studentId) },
        select: { halaqaId: true }
    });
    if (!student || !student.halaqaId) return false;

    const { networkHalaqaIds } = await getTeacherNetworkHalaqaIds(teacherId);
    return networkHalaqaIds.includes(student.halaqaId);
}

async function checkTeacherHalaqaAccess(teacherId, halaqaId) {
    const { networkHalaqaIds } = await getTeacherNetworkHalaqaIds(teacherId);
    return networkHalaqaIds.includes(Number(halaqaId));
}

async function checkTeacherOwnStudentAccess(teacherId, studentId) {
    const eventAccess = await prisma.eventAssignment.findFirst({
        where: { teacherId: Number(teacherId), studentId: Number(studentId), event: { isActive: true } },
        select: { id: true }
    });
    if (eventAccess) return true;

    const student = await prisma.student.findUnique({
        where: { id: Number(studentId) },
        select: { halaqaId: true }
    });
    if (!student || !student.halaqaId) return false;

    const { ownHalaqaIds } = await getTeacherNetworkHalaqaIds(teacherId);
    return ownHalaqaIds.includes(student.halaqaId);
}

async function checkTeacherOwnHalaqaAccess(teacherId, halaqaId) {
    const { ownHalaqaIds } = await getTeacherNetworkHalaqaIds(teacherId);
    return ownHalaqaIds.includes(Number(halaqaId));
}

async function getStudentHalaqaTeachers(studentId) {
    const targetStudentId = Number(studentId);
    const student = await prisma.student.findUnique({
        where: { id: targetStudentId },
        select: {
            halaqa: {
                select: {
                    id: true,
                    teacher: { select: { id: true, name: true } },
                    assistants: { select: { id: true, name: true } }
                }
            }
        }
    });

    const teachersMap = new Map();
    const addTeacher = (teacherObj, roleLabel) => {
        if (!teacherObj?.id || !teacherObj?.name) return;
        const tId = Number(teacherObj.id);
        if (!teachersMap.has(tId)) {
            teachersMap.set(tId, {
                id: tId,
                name: teacherObj.name,
                roleLabel
            });
        }
    };

    const h = student?.halaqa;
    if (h) {
        addTeacher(h.teacher, 'معلم الحلقة');
        (h.assistants || []).forEach(a => addTeacher(a, 'معلم مساعد'));
    }

    return Array.from(teachersMap.values());
}

function getRiyadhDateStr(dateInput) {
    try {
        const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
        if (isNaN(d.getTime())) return getTodayQueueDateStr();
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(d);
    } catch {
        return getTodayQueueDateStr();
    }
}

async function getStudentReviewListenersPool(studentId) {
    const targetStudentId = Number(studentId);
    const student = await prisma.student.findUnique({
        where: { id: targetStudentId },
        select: {
            id: true,
            halaqaId: true,
            halaqa: {
                select: {
                    id: true,
                    name: true,
                    mergedWithId: true
                }
            }
        }
    });

    if (!student?.halaqa) {
        return { reviewTeachers: [], halaqaStudents: [] };
    }

    const ownHalaqaId = Number(student.halaqa.id);
    const rootId = student.halaqa.mergedWithId || ownHalaqaId;

    const groupHalaqas = await prisma.halaqa.findMany({
        where: {
            OR: [
                { id: rootId },
                { mergedWithId: rootId }
            ]
        },
        select: {
            id: true,
            name: true,
            teacher: { select: { id: true, name: true } },
            assistants: { select: { id: true, name: true } },
            students: {
                where: { id: { not: targetStudentId } },
                orderBy: { name: 'asc' },
                select: { id: true, name: true, halaqaId: true }
            }
        }
    });

    // Own halaqa first, then merged partner halaqas
    const orderedHalaqas = [
        ...groupHalaqas.filter(h => Number(h.id) === ownHalaqaId),
        ...groupHalaqas.filter(h => Number(h.id) !== ownHalaqaId)
    ];

    const teachersMap = new Map();
    const studentsList = [];
    const seenStudentIds = new Set();

    orderedHalaqas.forEach((h) => {
        const isSameHalaqa = Number(h.id) === ownHalaqaId;
        const cleanHalaqaName = (h.name || '').replace(/^حلقة\s*:?\s*/, '').trim();

        const addTeacher = (teacherObj, baseRoleLabel) => {
            if (!teacherObj?.id || !teacherObj?.name) return;
            const tId = Number(teacherObj.id);
            if (!teachersMap.has(tId)) {
                teachersMap.set(tId, {
                    id: tId,
                    name: teacherObj.name,
                    roleLabel: isSameHalaqa ? baseRoleLabel : `${baseRoleLabel}${cleanHalaqaName ? ` • ${cleanHalaqaName}` : ''}`,
                    isSameHalaqa
                });
            }
        };

        addTeacher(h.teacher, 'معلم الحلقة');
        (h.assistants || []).forEach(a => addTeacher(a, 'معلم مساعد'));

        (h.students || []).forEach((s) => {
            const sId = Number(s.id);
            if (!sId || !s.name || seenStudentIds.has(sId)) return;
            seenStudentIds.add(sId);
            studentsList.push({
                id: sId,
                name: s.name,
                halaqaId: Number(s.halaqaId || h.id),
                halaqaName: cleanHalaqaName,
                isSameHalaqa
            });
        });
    });

    return {
        reviewTeachers: Array.from(teachersMap.values()),
        halaqaStudents: studentsList
    };
}

function sanitizeReviewListeners(rawList, pool) {
    if (!Array.isArray(rawList) || rawList.length === 0) return [];
    const teacherMap = new Map((pool?.reviewTeachers || []).map(t => [Number(t.id), t]));
    const studentMap = new Map((pool?.halaqaStudents || []).map(s => [Number(s.id), s]));
    const seen = new Set();
    const out = [];

    for (const item of rawList) {
        if (!item || typeof item !== 'object') continue;
        const type = item.type === 'TEACHER' || item.type === 'STUDENT' ? item.type : null;
        const id = Number(item.id);
        if (!type || !Number.isFinite(id) || id <= 0) continue;
        const key = `${type}:${id}`;
        if (seen.has(key)) continue;

        if (type === 'TEACHER') {
            const matched = teacherMap.get(id);
            if (!matched) continue;
            seen.add(key);
            out.push({ type: 'TEACHER', id: matched.id, name: matched.name });
        } else {
            const matched = studentMap.get(id);
            if (!matched) continue;
            seen.add(key);
            out.push({ type: 'STUDENT', id: matched.id, name: matched.name });
        }
    }
    return out;
}

const safeParseInt = (val) => {
    if (val === null || val === undefined || val === '') return null;
    const parsed = parseInt(val);
    return isNaN(parsed) ? null : parsed;
};

const safeParseFloat = (val) => {
    if (val === null || val === undefined || val === '') return 0;
    const parsed = parseFloat(val);
    return isNaN(parsed) ? 0 : parsed;
};

function parseTarget(targetStr) {
    if (!targetStr) return 1;
    const target = targetStr.toString().trim();
    const arabicToEn = (s) => s.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
    const match = target.match(/([\d\u0660-\u0669]+(\.[\d\u0660-\u0669]+)?)/);
    if (match) return parseFloat(arabicToEn(match[0]));
    if (target.includes('نصف')) return 0.5;
    if (target.includes('ربع')) return 0.25;
    if (target.includes('وجهين') || target.includes('صفحتين')) return 2;
    return 1;
}

function getMurajaahTargetPages(planStr) {
    if (!planStr) return 10;
    const plan = planStr.trim();
    const arabicToEn = (s) => s.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
    const match = plan.match(/([\d\u0660-\u0669]+(\.[\d\u0660-\u0669]+)?)/);
    if (match) return parseFloat(arabicToEn(match[0]));
    if (plan === 'جزء' || plan === 'الجزء') return 20;
    if (plan === 'جزئين' || plan === 'الجزئين') return 40;
    if (plan.includes('ثلاث')) return 60;
    if (plan.includes('نصف جزء')) return 10;
    if (plan.includes('ربع جزء')) return 5;
    if (plan.includes('نصف صفحة') || plan.includes('نصف وجه')) return 0.5;
    if (plan.includes('صفحتين') || plan.includes('وجهين')) return 2;
    if (plan.includes('صفحة') || plan.includes('وجه')) return 1;
    if (plan.includes('نصف')) return 10;
    if (plan.includes('ربع')) return 5;
    return 10;
}

function calculateHifzDonePages(hifzSurahName, hifzFromPage, hifzToPage, hifzFromAyah, hifzToAyah) {
    if (!hifzSurahName || !hifzFromPage || !hifzToPage) return 0;
    const surahObj = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(hifzSurahName));
    if (!surahObj) return 0;

    const startSId = surahObj.id;
    const startA = parseInt(hifzFromAyah) || 1;
    const endA = parseInt(hifzToAyah) || startA;
    const startP = Math.min(parseInt(hifzFromPage), parseInt(hifzToPage));
    const endP = Math.max(parseInt(hifzFromPage), parseInt(hifzToPage));
    const minA = Math.min(startA, endA);
    const maxA = Math.max(startA, endA);

    let hifzDone = 0;
    for (let p = startP; p <= endP; p++) {
        const pageDataObj = pageAyahMap[p];
        if (!pageDataObj || !pageDataObj[String(startSId)]) continue;

        const sData = pageDataObj[String(startSId)];
        const sStart = Number((typeof sData === 'object') ? sData.start : sData);
        const sEnd = Number((typeof sData === 'object') ? sData.end : sData);
        const sWeight = (typeof sData === 'object' && sData.weight) ? sData.weight : (sEnd - sStart + 1);

        const actualFrom = Math.max(minA, sStart);
        const actualTo = Math.min(maxA, sEnd);

        if (actualFrom <= actualTo) {
            const recitedCount = (actualTo - actualFrom + 1);
            const totalInS = (sEnd - sStart + 1);
            const baseWeight = (p >= 582) ? 15 : (pageDataObj.totalWeight || Object.values(pageDataObj).reduce((sum, d) => {
                if (typeof d === 'object' && d !== null && 'start' in d && 'end' in d) {
                    return sum + (Number(d.end) - Number(d.start) + 1);
                }
                return sum;
            }, 0) || (sEnd - sStart + 1));

            const surahShareOfPage = (sWeight / baseWeight);
            hifzDone += (recitedCount / totalInS) * surahShareOfPage;
        }
    }
    return Number(hifzDone.toFixed(1));
}

function calculateRangePages(fromSurahNameOrId, fromAyah, toSurahNameOrId, toAyah) {
    if (!fromSurahNameOrId || !toSurahNameOrId) return 0;
    const findId = (v) => {
        if (!v) return null;
        const n = Number(v);
        if (!isNaN(n) && quranData.some(s => s.id === n)) return n;
        const found = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(String(v)));
        return found ? found.id : null;
    };
    const fS = findId(fromSurahNameOrId);
    const tS = findId(toSurahNameOrId);
    if (!fS || !tS) return 0;

    const fA = Number(fromAyah) || 1;
    const tA = Number(toAyah) || 1;
    const startPos = getExactPosition(fS, fA, false);
    const endPos = getExactPosition(tS, tA, true);
    if (startPos === null || endPos === null) return 0;
    let val = Math.abs((endPos || 0) - (startPos || 0));
    if (isNaN(val)) val = 0;
    if (val === 0 && (fS !== tS || fA !== tA)) val = 0.5;
    return Math.ceil(val * 2) / 2;
}

async function approvePendingSession({ pendingRow, teacherUserId, overridePayload = null, overrideMistakesPayload = null }) {
    const rawPayload = parseJsonVal(pendingRow.payload, {});
    const finalPayload = overridePayload ? { ...rawPayload, ...overridePayload } : rawPayload;
    const rawMistakes = parseJsonVal(pendingRow.mistakesPayload, null);
    const finalMistakes = overrideMistakesPayload !== null ? overrideMistakesPayload : rawMistakes;

    const targetStudentId = Number(pendingRow.studentId);
    const student = await prisma.student.findUnique({
        where: { id: targetStudentId },
        include: {
            halaqa: {
                select: {
                    id: true,
                    teacherId: true,
                    mosqueId: true
                }
            }
        }
    });

    if (!student) {
        throw new Error('Student not found');
    }

    const todayRiyadh = getTodayQueueDateStr();
    const hasOverrideDate = Boolean(overridePayload && overridePayload.sessionDate);
    let sessionDateObj;
    if (hasOverrideDate) {
        sessionDateObj = new Date(overridePayload.sessionDate);
    } else if (
        typeof finalPayload.sessionDateOnly === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(finalPayload.sessionDateOnly) &&
        finalPayload.sessionDateOnly < todayRiyadh
    ) {
        sessionDateObj = new Date(`${finalPayload.sessionDateOnly}T12:00:00+03:00`);
    } else if (finalPayload.sessionDate) {
        sessionDateObj = new Date(finalPayload.sessionDate);
    } else {
        sessionDateObj = pendingRow.createdAt ? new Date(pendingRow.createdAt) : new Date();
    }
    if (isNaN(sessionDateObj.getTime())) {
        sessionDateObj = pendingRow.createdAt ? new Date(pendingRow.createdAt) : new Date();
    }
    const effectiveSessionDateOnly = getRiyadhDateStr(sessionDateObj);

    const hifzSurah = finalPayload.hifzSurah || null;
    const hifzFromPage = safeParseInt(finalPayload.hifzFromPage);
    const hifzToPage = safeParseInt(finalPayload.hifzToPage);
    const hifzFromAyah = safeParseInt(finalPayload.hifzFromAyah);
    const hifzToAyah = safeParseInt(finalPayload.hifzToAyah);

    const murajaahFromSurah = finalPayload.murajaahFromSurah || null;
    const murajaahFromAyah = safeParseInt(finalPayload.murajaahFromAyah);
    const murajaahToSurah = finalPayload.murajaahToSurah || null;
    const murajaahToAyah = safeParseInt(finalPayload.murajaahToAyah);

    const minorMurajaahFromSurah = finalPayload.minorMurajaahFromSurah || null;
    const minorMurajaahFromAyah = safeParseInt(finalPayload.minorMurajaahFromAyah);
    const minorMurajaahToSurah = finalPayload.minorMurajaahToSurah || null;
    const minorMurajaahToAyah = safeParseInt(finalPayload.minorMurajaahToAyah);

    const stations = normalizeStationsForSave(finalPayload.stations);

    // Recompute Hifz & Review pages accurately
    const hifzDone = hifzSurah ? calculateHifzDonePages(hifzSurah, hifzFromPage, hifzToPage, hifzFromAyah, hifzToAyah) : 0;
    const majorPages = murajaahFromSurah ? calculateRangePages(murajaahFromSurah, murajaahFromAyah, murajaahToSurah, murajaahToAyah) : 0;
    const minorPages = minorMurajaahFromSurah ? calculateRangePages(minorMurajaahFromSurah, minorMurajaahFromAyah, minorMurajaahToSurah, minorMurajaahToAyah) : 0;
    let stationsPages = 0;
    if (stations) {
        stations.forEach(st => {
            stationsPages += (Number(st.pagesCount) || calculateRangePages(st.fromSurah, st.fromAyah, st.toSurah, st.toAyah));
        });
    }
    const reviewDone = Number((majorPages + minorPages + stationsPages).toFixed(1));
    const computedTotalPages = Number((hifzDone + reviewDone).toFixed(1));
    const finalPagesCount = finalPayload.pagesCount !== undefined && finalPayload.pagesCount !== null
        ? Math.max(computedTotalPages, safeParseFloat(finalPayload.pagesCount))
        : computedTotalPages;
    const finalResultString = finalPayload.resultString || `${finalPagesCount.toFixed(1)} صفحة`;

    // Determine isFinishedSurah
    let isFinishedSurah = Boolean(finalPayload.isFinishedSurah);
    if (!isFinishedSurah && hifzSurah && hifzToAyah) {
        const currentSObj = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(hifzSurah));
        if (currentSObj && Number(hifzToAyah) >= Number(currentSObj.ayahs)) {
            isFinishedSurah = true;
        }
    }

    // Recompute isGoalAchieved against student's targets
    const startOfDay = new Date(sessionDateObj); startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(sessionDateObj); endOfDay.setHours(23, 59, 59, 999);
    const todaysExistingSessions = await prisma.session.findMany({
        where: {
            studentId: targetStudentId,
            date: { gte: startOfDay, lte: endOfDay }
        },
        select: {
            hifzSurah: true,
            hifzFromPage: true,
            hifzToPage: true,
            hifzFromAyah: true,
            hifzToAyah: true,
            murajaahFromSurah: true,
            murajaahFromAyah: true,
            murajaahToSurah: true,
            murajaahToAyah: true,
            minorMurajaahFromSurah: true,
            minorMurajaahFromAyah: true,
            minorMurajaahToSurah: true,
            minorMurajaahToAyah: true,
            stations: true,
            pagesCount: true
        }
    });

    let pastHifz = 0;
    let pastReview = 0;
    todaysExistingSessions.forEach(s => {
        const b = getSessionPagesBreakdown(s);
        pastHifz += b.hifzPages;
        pastReview += b.totalReviewPages;
    });

    const isKhatim = student.juzCount === 30 || student.juzCount === 31;
    const hifzTarget = parseTarget(student.dailyTargetPages || 0);
    const reviewTarget = getMurajaahTargetPages(student.reviewPlan || '');
    const hifzMet = (isKhatim || hifzTarget <= 0 || student.isHifzLocked) ? true : ((hifzDone + pastHifz) >= hifzTarget);
    const reviewMet = (reviewTarget <= 0) ? true : ((reviewDone + pastReview) >= reviewTarget);
    const isGoalAchieved = finalPayload.isGoalAchieved !== undefined ? Boolean(finalPayload.isGoalAchieved) : (hifzMet && reviewMet);

    const recitedToTeacherId = safeParseInt(finalPayload.recitedToTeacherId);
    const directHalaqaTeachers = recitedToTeacherId ? await getStudentHalaqaTeachers(targetStudentId) : [];
    const isRecitedTeacherValid = recitedToTeacherId
        ? directHalaqaTeachers.some(t => Number(t.id) === Number(recitedToTeacherId))
        : false;
    const effectiveSessionTeacherId = (isRecitedTeacherValid ? recitedToTeacherId : null) || teacherUserId || student.halaqa?.teacherId || null;

    const majorReviewListeners = normalizeReviewListeners(finalPayload.majorReviewListeners);
    const minorReviewListeners = normalizeReviewListeners(finalPayload.minorReviewListeners);
    const stationReviewListeners = Array.isArray(stations)
        ? stations.flatMap(st => normalizeReviewListeners(st.reviewListeners))
        : [];
    const combinedReviewListeners = normalizeReviewListeners([
        ...majorReviewListeners,
        ...minorReviewListeners,
        ...stationReviewListeners,
        ...(Array.isArray(finalPayload.reviewListeners) ? finalPayload.reviewListeners : [])
    ]);

    // 1. Create official Session record
    const session = await prisma.session.create({
        data: {
            studentId: targetStudentId,
            teacherId: effectiveSessionTeacherId,
            mosqueId: student.mosqueId || 1,
            hifzSurah,
            hifzFromPage,
            hifzToPage,
            hifzFromAyah,
            hifzToAyah,
            murajaahFromSurah,
            murajaahFromAyah,
            murajaahToSurah,
            murajaahToAyah,
            minorMurajaahFromSurah,
            minorMurajaahFromAyah,
            minorMurajaahToSurah,
            minorMurajaahToAyah,
            pagesCount: finalPagesCount,
            resultString: finalResultString,
            notes: finalPayload.notes || null,
            errorsCount: safeParseInt(finalPayload.errorsCount) || 0,
            alertsCount: safeParseInt(finalPayload.alertsCount) || 0,
            cleanPagesCount: safeParseFloat(finalPayload.cleanPagesCount),
            hifzErrors: safeParseInt(finalPayload.hifzErrors) || 0,
            hifzAlerts: safeParseInt(finalPayload.hifzAlerts) || 0,
            hifzCleanPages: safeParseFloat(finalPayload.hifzCleanPages),
            minorErrorsCount: safeParseInt(finalPayload.minorErrorsCount) || 0,
            minorAlertsCount: safeParseInt(finalPayload.minorAlertsCount) || 0,
            minorCleanPagesCount: safeParseFloat(finalPayload.minorCleanPagesCount),
            isFinishedSurah,
            isGoalAchieved,
            quranicEventId: safeParseInt(finalPayload.quranicEventId),
            date: sessionDateObj,
            stations,
            hifzSurahEvaluations: {
                recordedByStudent: true,
                approvedByTeacherId: teacherUserId,
                approvedAt: new Date().toISOString(),
                pendingSessionId: pendingRow.id,
                sessionDateOnly: effectiveSessionDateOnly,
                recitedToTeacherId: isRecitedTeacherValid ? recitedToTeacherId : null,
                recitedToTeacherName: finalPayload.recitedToTeacherName || null,
                ...(majorReviewListeners.length > 0 ? { majorReviewListeners } : {}),
                ...(minorReviewListeners.length > 0 ? { minorReviewListeners } : {}),
                ...(combinedReviewListeners.length > 0 ? { reviewListeners: combinedReviewListeners } : {})
            }
        }
    });

    // 2. Auto-match StudyPlanEntries
    try {
        const todayPlanEntries = await prisma.studyPlanEntry.findMany({
            where: {
                studentId: targetStudentId,
                date: { gte: startOfDay, lte: endOfDay }
            }
        });

        const getSurahId = (surahName) => {
            if (!surahName) return null;
            const cleanName = surahName.replace('سورة ', '').trim();
            const s = quranData.find(x => x.name.trim() === cleanName);
            return s ? s.id : null;
        };

        const allTodaySessions = await prisma.session.findMany({
            where: {
                studentId: targetStudentId,
                date: { gte: startOfDay, lte: endOfDay }
            },
            select: { hifzSurah: true, hifzFromAyah: true, hifzToAyah: true, stations: true }
        });

        const hifzCoverageBySurahId = {};
        allTodaySessions.forEach(s => {
            if (s.hifzFromAyah != null && s.hifzToAyah != null) {
                const sId = getSurahId(s.hifzSurah);
                if (sId) {
                    if (!hifzCoverageBySurahId[sId]) hifzCoverageBySurahId[sId] = [];
                    hifzCoverageBySurahId[sId].push([Math.min(s.hifzFromAyah, s.hifzToAyah), Math.max(s.hifzFromAyah, s.hifzToAyah)]);
                }
            }
            if (s.stations && Array.isArray(s.stations)) {
                s.stations.forEach(st => {
                    if (st.type === 'HIFZ' && st.fromAyah != null && st.toAyah != null) {
                        const sId = getSurahId(st.surah);
                        if (sId) {
                            if (!hifzCoverageBySurahId[sId]) hifzCoverageBySurahId[sId] = [];
                            hifzCoverageBySurahId[sId].push([Math.min(st.fromAyah, st.toAyah), Math.max(st.fromAyah, st.toAyah)]);
                        }
                    }
                });
            }
        });

        const checkFullCoverage = (ranges, planMin, planMax) => {
            if (!ranges || ranges.length === 0) return false;
            const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
            const merged = [];
            for (const [start, end] of sorted) {
                if (merged.length > 0 && start <= merged[merged.length - 1][1] + 1) {
                    merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], end);
                } else {
                    merged.push([start, end]);
                }
            }
            return merged.some(([mStart, mEnd]) => mStart <= planMin && mEnd >= planMax);
        };

        const checkSurahOverlap = (pStart, pEnd, sStart, sEnd) => {
            if (!sStart) return false;
            const pMin = Math.min(pStart, pEnd);
            const pMax = Math.max(pStart, pEnd);
            const sMin = Math.min(sStart, sEnd);
            const sMax = Math.max(sStart, sEnd);
            return sMin <= pMax && sMax >= pMin;
        };

        const hifzSessionSurahId = getSurahId(hifzSurah);
        const mFromS = getSurahId(murajaahFromSurah);
        const mToS = getSurahId(murajaahToSurah) || mFromS;
        const minFromS = getSurahId(minorMurajaahFromSurah);
        const minToS = getSurahId(minorMurajaahToSurah) || minFromS;

        const murajaahRanges = [];
        if (mFromS) murajaahRanges.push({ start: mFromS, end: mToS });
        if (minFromS) murajaahRanges.push({ start: minFromS, end: minToS });
        if (stations) {
            stations.forEach(st => {
                if (st.type !== 'HIFZ' && (st.fromSurah || st.surah)) {
                    const stFromS = resolveSurahObj(st.fromSurah ?? st.surah)?.id;
                    const stToS = resolveSurahObj(st.toSurah)?.id || stFromS;
                    if (stFromS) murajaahRanges.push({ start: stFromS, end: stToS });
                }
            });
        }

        for (const entry of todayPlanEntries) {
            let isMatch = false;
            if (entry.type === 'HIFZ' && hifzSessionSurahId && entry.surahId === hifzSessionSurahId) {
                const pMinA = Math.min(entry.fromAyah || 1, entry.toAyah || 1);
                const pMaxA = Math.max(entry.fromAyah || 1, entry.toAyah || 1);
                if (checkFullCoverage(hifzCoverageBySurahId[entry.surahId] || [], pMinA, pMaxA)) {
                    isMatch = true;
                }
            } else if (entry.type === 'MURAJAAH' && !entry.isCompleted) {
                const planStartS = entry.surahId;
                const planEndS = entry.toSurahId || entry.surahId;
                for (const range of murajaahRanges) {
                    if (checkSurahOverlap(planStartS, planEndS, range.start, range.end)) {
                        isMatch = true;
                        break;
                    }
                }
            }
            if (isMatch) {
                await prisma.studyPlanEntry.update({
                    where: { id: entry.id },
                    data: { isCompleted: true, actualDate: sessionDateObj, sessionId: session.id }
                });
            }
        }
    } catch (planError) {
        console.error('Self-recording plan match error:', planError);
    }

    // 3. Update student Hifz position (only if no newer Hifz session exists after this session's date)
    if (!student.isHifzLocked && hifzSurah) {
        const newerHifzSession = await prisma.session.findFirst({
            where: {
                studentId: targetStudentId,
                id: { not: session.id },
                hifzSurah: { not: null },
                date: { gt: sessionDateObj }
            },
            select: { id: true }
        });
        if (!newerHifzSession) {
        if (isFinishedSurah) {
            const finishedSurahObj = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(hifzSurah));
            const currentSurahId = finishedSurahObj?.id || student.currentHifzSurahId;
            let nextSurahId = null;

            if (currentSurahId === 1) {
                nextSurahId = 114;
            } else if (currentSurahId === 2) {
                await prisma.student.update({
                    where: { id: targetStudentId },
                    data: { juzCount: 30, hifzProgress: 'خاتم للقرآن الكريم' }
                });
            } else if (currentSurahId) {
                nextSurahId = currentSurahId - 1;
            }

            if (nextSurahId) {
                const nextSurah = quranData.find(s => s.id === nextSurahId);
                if (nextSurah) {
                    await prisma.student.update({
                        where: { id: targetStudentId },
                        data: {
                            currentHifzSurahId: nextSurahId,
                            hifzProgress: nextSurah.name,
                            currentHifzPage: nextSurah.startPage || 1,
                            currentHifzAyah: 1
                        }
                    });
                }
            }
        } else if (hifzToPage && hifzToAyah) {
            let nextHifzPage = parseInt(hifzToPage);
            let nextHifzAyah = parseInt(hifzToAyah) + 1;
            const surahId = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(hifzSurah))?.id || student.currentHifzSurahId || 114;
            const pageData = pageAyahMap[nextHifzPage]?.[surahId];
            const endAyahOfPage = (typeof pageData === 'object') ? pageData.end : pageData;

            if (endAyahOfPage && nextHifzAyah > endAyahOfPage) {
                nextHifzPage += 1;
                const nextPData = pageAyahMap[nextHifzPage]?.[surahId];
                nextHifzAyah = (typeof nextPData === 'object') ? nextPData.start : 1;
            }

            await prisma.student.update({
                where: { id: targetStudentId },
                data: {
                    currentHifzSurahId: surahId,
                    hifzProgress: hifzSurah,
                    currentHifzPage: nextHifzPage,
                    currentHifzAyah: nextHifzAyah
                }
            });
        }
        }
    }

    // 4. Persist Interactive Mushaf mistakes if provided
    if (finalMistakes && typeof finalMistakes === 'object') {
        try {
            const incrementedRanges = new Set();
            const entries = Object.entries(finalMistakes);
            for (const [, payload] of entries) {
                if (!payload) continue;
                const fromPage = parseInt(payload.fromPage);
                const toPage = parseInt(payload.toPage);
                const effectiveTeacherId = parseInt(payload.teacherId) || effectiveSessionTeacherId;

                if (fromPage && toPage) {
                    const rangeKey = `${targetStudentId}:${fromPage}-${toPage}`;
                    if (!incrementedRanges.has(rangeKey)) {
                        incrementedRanges.add(rangeKey);
                        await prisma.mistake.updateMany({
                            where: {
                                studentId: targetStudentId,
                                status: 'ACTIVE',
                                pageNumber: { gte: Math.min(fromPage, toPage), lte: Math.max(fromPage, toPage) }
                            },
                            data: { correctPasses: { increment: 1 } }
                        });
                        await prisma.mistake.updateMany({
                            where: {
                                studentId: targetStudentId,
                                status: 'ACTIVE',
                                correctPasses: { gte: 3 }
                            },
                            data: { status: 'RESOLVED' }
                        });
                    }
                }

                if (payload.activeWordMarks && effectiveTeacherId) {
                    for (const mark of Object.values(payload.activeWordMarks)) {
                        if (!mark || !mark.word) continue;
                        const pageNumber = parseInt(mark.pageNum);
                        const surahNumber = parseInt(mark.word.surah);
                        const ayahNumber = parseInt(mark.word.ayah);
                        const wordIndex = parseInt(mark.word.word);

                        if (mark.status === 'CLEARED') {
                            await prisma.mistake.deleteMany({
                                where: { studentId: targetStudentId, pageNumber, surahNumber, ayahNumber, wordIndex }
                            });
                        } else if (mark.status === 'ERROR' || mark.status === 'ALERT') {
                            const mistakeType = mark.status === 'ERROR' ? 'MISTAKE' : 'ALERT';
                            const existing = await prisma.mistake.findFirst({
                                where: { studentId: targetStudentId, pageNumber, surahNumber, ayahNumber, wordIndex }
                            });
                            if (existing) {
                                await prisma.mistake.update({
                                    where: { id: existing.id },
                                    data: { type: mistakeType, status: 'ACTIVE', correctPasses: 0, teacherId: effectiveTeacherId }
                                });
                            } else {
                                await prisma.mistake.create({
                                    data: {
                                        studentId: targetStudentId,
                                        teacherId: effectiveTeacherId,
                                        pageNumber,
                                        surahNumber,
                                        ayahNumber,
                                        wordIndex,
                                        type: mistakeType,
                                        status: 'ACTIVE'
                                    }
                                });
                            }
                        }
                    }
                }
            }
        } catch (mistakeErr) {
            console.error('Self-recording mushaf mistakes error:', mistakeErr);
        }
    }

    // 5. Auto-points calculation if active on student's halaqa
    if (student.halaqaId) {
        try {
            const autoSetting = await prisma.autoPointSetting.findUnique({
                where: { halaqaId: student.halaqaId }
            });
            if (autoSetting && autoSetting.isActive) {
                const pointsToCreate = [];
                if (hifzSurah && autoSetting.hifzPoints !== 0 && hifzDone > 0) {
                    pointsToCreate.push({
                        studentId: targetStudentId,
                        amount: autoSetting.hifzPoints,
                        reason: 'رصد آلي (حفظ جديد)'
                    });
                }
                let finalMurajaahPoints = autoSetting.murajaahPoints;
                if (autoSetting.doubleMurajaahIfHifzLocked && student.isHifzLocked) {
                    finalMurajaahPoints = finalMurajaahPoints * 2;
                }
                if ((murajaahFromSurah || minorMurajaahFromSurah || stations) && finalMurajaahPoints !== 0 && reviewDone > 0) {
                    pointsToCreate.push({
                        studentId: targetStudentId,
                        amount: finalMurajaahPoints,
                        reason: 'رصد آلي (مراجعة)'
                    });
                }

                for (const pt of pointsToCreate) {
                    const ap = await prisma.autoPoint.create({
                        data: {
                            studentId: pt.studentId,
                            amount: pt.amount,
                            reason: pt.reason,
                            teacherId: effectiveSessionTeacherId,
                            mosqueId: student.mosqueId || 1,
                            createdAt: sessionDateObj
                        }
                    });
                    if (autoSetting.isMergedWithPoints) {
                        await prisma.point.create({
                            data: {
                                studentId: ap.studentId,
                                familyId: student.familyId || null,
                                amount: ap.amount,
                                reason: ap.reason,
                                category: 'QURAN',
                                teacherId: ap.teacherId,
                                createdAt: ap.createdAt,
                                mosqueId: student.mosqueId || 1,
                                autoPointId: ap.id
                            }
                        });
                    }
                }
            }
        } catch (autoPtErr) {
            console.error('Self-recording auto points error:', autoPtErr);
        }
    }

    // 6. Mark PendingStudentSession as APPROVED
    await prisma.$executeRawUnsafe(
        `UPDATE "PendingStudentSession" SET "status" = 'APPROVED' WHERE "id" = $1`,
        Number(pendingRow.id)
    );

    // 7. Sync Recitation Queue if student is queued today (skip for past-day backdated sessions)
    if (effectiveSessionDateOnly === todayRiyadh) {
        await syncQueueAfterSessionSaved(prisma, {
            studentId: targetStudentId,
            hasHifz: Boolean(hifzSurah),
            hasReview: Boolean(murajaahFromSurah || minorMurajaahFromSurah || (Array.isArray(stations) && stations.length > 0))
        });
    }

    return session;
}

export async function GET(request) {
    try {
        await ensureTables();
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        const { searchParams } = new URL(request.url);
        const studentId = searchParams.get('studentId');
        const teacherId = searchParams.get('teacherId');
        const halaqaId = searchParams.get('halaqaId');

        if (studentId) {
            const targetStudentId = parseInt(studentId);
            if (isNaN(targetStudentId)) {
                return NextResponse.json({ error: 'Invalid studentId' }, { status: 400 });
            }

            if (role === 'STUDENT' && userId !== targetStudentId) {
                return NextResponse.json({ error: 'غير مصرح لك' }, { status: 403 });
            } else if (role === 'TEACHER') {
                const isOwnStudent = await checkTeacherOwnStudentAccess(userId, targetStudentId);
                if (!isOwnStudent) {
                    const hasNetworkAccess = await checkTeacherAccess(userId, targetStudentId);
                    if (!hasNetworkAccess) return NextResponse.json({ error: 'غير مصرح لك' }, { status: 403 });
                    return NextResponse.json({
                        canSelfRecord: false,
                        teacherId: null,
                        halaqaTeachers: [],
                        reviewTeachers: [],
                        halaqaStudents: [],
                        pendingSessions: [],
                        isOwnStudent: false
                    });
                }
            } else if (role !== 'STUDENT' && role !== 'SUPERVISOR' && role !== 'TEACHER') {
                return NextResponse.json({ error: 'دور غير صالح' }, { status: 403 });
            }

            const student = await prisma.student.findUnique({
                where: { id: targetStudentId },
                select: {
                    id: true,
                    halaqaId: true,
                    mosqueId: true,
                    halaqa: { select: { id: true, name: true, teacherId: true } }
                }
            });

            if (!student) {
                return NextResponse.json({ error: 'Student not found' }, { status: 404 });
            }

            let config = null;
            if (student.halaqaId) {
                const rows = await prisma.$queryRawUnsafe(
                    `SELECT * FROM "SelfRecordingConfig" WHERE "halaqaId" = $1 LIMIT 1`,
                    student.halaqaId
                );
                config = rows[0] || null;
            }

            const pendingRows = await prisma.$queryRawUnsafe(
                `SELECT "id", "studentId", "halaqaId", "status", "payload", "mistakesPayload", "createdAt"
                 FROM "PendingStudentSession"
                 WHERE "studentId" = $1 AND "status" = 'PENDING'
                 ORDER BY "createdAt" DESC`,
                targetStudentId
            );

            const pendingSessions = pendingRows.map(r => ({
                ...r,
                payload: parseJsonVal(r.payload, {}),
                mistakesPayload: parseJsonVal(r.mistakesPayload, null)
            }));

            const [halaqaTeachers, reviewPool] = await Promise.all([
                getStudentHalaqaTeachers(targetStudentId),
                getStudentReviewListenersPool(targetStudentId)
            ]);

            return NextResponse.json({
                canSelfRecord: canStudentSelfRecordFromConfig(config, targetStudentId),
                teacherId: student.halaqa?.teacherId || null,
                halaqaTeachers,
                reviewTeachers: reviewPool.reviewTeachers,
                halaqaStudents: reviewPool.halaqaStudents,
                pendingSessions
            });
        }

        // Teacher / Supervisor query
        if (role !== 'TEACHER' && role !== 'SUPERVISOR') {
            return NextResponse.json({ error: 'غير مصرح لك' }, { status: 403 });
        }

        let targetHalaqaIds = [];
        let ownHalaqaIds = [];
        let eventStudentIds = [];

        if (halaqaId) {
            const parsedH = parseInt(halaqaId);
            if (!isNaN(parsedH)) {
                if (role === 'TEACHER') {
                    const ok = await checkTeacherOwnHalaqaAccess(userId, parsedH);
                    if (!ok) return NextResponse.json({ error: 'غير مصرح لك' }, { status: 403 });
                }
                targetHalaqaIds = [parsedH];
                ownHalaqaIds = [parsedH];
            }
        } else {
            const effectiveTeacherId = teacherId ? parseInt(teacherId) : userId;
            if (role === 'TEACHER' && effectiveTeacherId !== userId) {
                return NextResponse.json({ error: 'غير مصرح لك' }, { status: 403 });
            }
            const net = await getTeacherNetworkHalaqaIds(effectiveTeacherId);
            ownHalaqaIds = net.ownHalaqaIds;
            targetHalaqaIds = net.ownHalaqaIds;
            eventStudentIds = net.eventStudentIds;
        }

        const students = await prisma.student.findMany({
            where: {
                OR: [
                    ...(targetHalaqaIds.length > 0 ? [{ halaqaId: { in: targetHalaqaIds } }] : []),
                    ...(eventStudentIds.length > 0 ? [{ id: { in: eventStudentIds } }] : [])
                ]
            },
            select: {
                id: true,
                name: true,
                displayId: true,
                halaqaId: true,
                dailyTargetPages: true,
                reviewPlan: true,
                juzCount: true,
                isHifzLocked: true,
                currentHifzSurahId: true,
                currentHifzPage: true,
                currentHifzAyah: true,
                hifzProgress: true,
                halaqa: { select: { id: true, name: true } }
            }
        });

        const studentMap = new Map();
        const allStudentIds = [];
        students.forEach(s => {
            studentMap.set(s.id, s);
            allStudentIds.push(s.id);
        });

        let configs = [];
        if (targetHalaqaIds.length > 0) {
            const configRows = await prisma.$queryRawUnsafe(
                `SELECT * FROM "SelfRecordingConfig" WHERE "halaqaId" = ANY($1::int[])`,
                targetHalaqaIds
            );
            configs = configRows.map(c => ({
                ...c,
                enabledStudentIds: parseJsonVal(c.enabledStudentIds, []).map(Number),
                disabledStudentIds: parseJsonVal(c.disabledStudentIds, []).map(Number)
            }));
        }

        let pendingSessions = [];
        if (allStudentIds.length > 0) {
            const pendingRows = await prisma.$queryRawUnsafe(
                `SELECT "id", "studentId", "halaqaId", "status", "payload", "mistakesPayload", "createdAt"
                 FROM "PendingStudentSession"
                 WHERE "studentId" = ANY($1::int[]) AND "status" = 'PENDING'
                 ORDER BY "createdAt" DESC`,
                allStudentIds
            );
            pendingSessions = pendingRows.map(r => ({
                ...r,
                payload: parseJsonVal(r.payload, {}),
                mistakesPayload: parseJsonVal(r.mistakesPayload, null),
                student: studentMap.get(r.studentId) || null
            }));
        }

        return NextResponse.json({
            ownHalaqaIds,
            configs,
            pendingSessions,
            triggerKeys: targetHalaqaIds.map(id => `halaqa_${id}`)
        });
    } catch (error) {
        return handleSelfRecordingError('GET self-recording error:', error);
    }
}

export async function POST(request) {
    try {
        await ensureTables();
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');
        const body = await request.json();
        const { action } = body;

        // 1. Student submits a new pending session
        if (action === 'SUBMIT_SESSION') {
            const targetStudentId = parseInt(body.studentId || userId);
            if (isNaN(targetStudentId)) {
                return NextResponse.json({ error: 'معرف الطالب غير صالح' }, { status: 400 });
            }
            if (role === 'STUDENT' && userId !== targetStudentId) {
                return NextResponse.json({ error: 'غير مصرح لك' }, { status: 403 });
            } else if (role === 'TEACHER') {
                const ok = await checkTeacherAccess(userId, targetStudentId);
                if (!ok) return NextResponse.json({ error: 'غير مصرح لك' }, { status: 403 });
            } else if (role !== 'STUDENT' && role !== 'SUPERVISOR' && role !== 'TEACHER') {
                return NextResponse.json({ error: 'دور غير صالح' }, { status: 403 });
            }

            const student = await prisma.student.findUnique({
                where: { id: targetStudentId },
                select: { id: true, halaqaId: true, mosqueId: true }
            });
            if (!student) {
                return NextResponse.json({ error: 'الطالب غير موجود' }, { status: 404 });
            }

            if (role === 'STUDENT') {
                let config = null;
                if (student.halaqaId) {
                    const rows = await prisma.$queryRawUnsafe(
                        `SELECT * FROM "SelfRecordingConfig" WHERE "halaqaId" = $1 LIMIT 1`,
                        student.halaqaId
                    );
                    config = rows[0] || null;
                }
                if (!canStudentSelfRecordFromConfig(config, targetStudentId)) {
                    return NextResponse.json({ error: 'ميزة التسجيل الذاتي غير مفعّلة لك حالياً' }, { status: 403 });
                }
            }

            const payload = body.payload || {};
            const mistakesPayload = body.mistakesPayload || null;
            payload.stations = normalizeStationsForSave(payload.stations) || [];

            const hasHifz = Boolean(payload.hifzSurah);
            const hasMajor = Boolean(payload.murajaahFromSurah);
            const hasMinor = Boolean(payload.minorMurajaahFromSurah);
            const hasStations = Array.isArray(payload.stations) && payload.stations.length > 0;

            if (!hasHifz && !hasMajor && !hasMinor && !hasStations) {
                return NextResponse.json({ error: 'يرجى تحديد حفظ أو مراجعة واحدة على الأقل' }, { status: 400 });
            }

            // Validate & normalize day-only date (allow today & past days, reject future dates)
            const todayRiyadh = getTodayQueueDateStr();
            if (payload.sessionDateOnly !== undefined && payload.sessionDateOnly !== null && payload.sessionDateOnly !== '') {
                const dateStr = String(payload.sessionDateOnly).trim();
                if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
                    return NextResponse.json({ error: 'تاريخ التسميع غير صالح' }, { status: 400 });
                }
                const parsedCheck = new Date(`${dateStr}T12:00:00+03:00`);
                if (isNaN(parsedCheck.getTime())) {
                    return NextResponse.json({ error: 'تاريخ التسميع غير صالح' }, { status: 400 });
                }
                if (dateStr > todayRiyadh) {
                    return NextResponse.json({ error: 'لا يمكن تسجيل تسميع لتاريخ مستقبلي' }, { status: 400 });
                }
                payload.sessionDateOnly = dateStr;
                if (dateStr < todayRiyadh) {
                    payload.sessionDate = parsedCheck.toISOString();
                } else {
                    const existingDt = payload.sessionDate ? new Date(payload.sessionDate) : null;
                    payload.sessionDate = (existingDt && !isNaN(existingDt.getTime()) && getRiyadhDateStr(existingDt) === todayRiyadh)
                        ? existingDt.toISOString()
                        : new Date().toISOString();
                }
            } else if (payload.sessionDate) {
                const parsedDt = new Date(payload.sessionDate);
                if (isNaN(parsedDt.getTime())) {
                    return NextResponse.json({ error: 'تاريخ التسميع غير صالح' }, { status: 400 });
                }
                const dtDateStr = getRiyadhDateStr(parsedDt);
                if (dtDateStr > todayRiyadh) {
                    return NextResponse.json({ error: 'لا يمكن تسجيل تسميع لتاريخ مستقبلي' }, { status: 400 });
                }
                payload.sessionDateOnly = dtDateStr;
                payload.sessionDate = parsedDt.toISOString();
            } else {
                payload.sessionDateOnly = todayRiyadh;
                payload.sessionDate = new Date().toISOString();
            }

            // Sanitize review listeners against halaqa/merged group teachers & students
            if (hasMajor || hasMinor || hasStations) {
                const pool = await getStudentReviewListenersPool(targetStudentId);
                payload.majorReviewListeners = hasMajor ? sanitizeReviewListeners(payload.majorReviewListeners, pool) : [];
                payload.minorReviewListeners = hasMinor ? sanitizeReviewListeners(payload.minorReviewListeners, pool) : [];
                payload.stations = payload.stations.map(st => {
                    const sanitizedStListeners = sanitizeReviewListeners(st.reviewListeners, pool);
                    const rest = { ...st };
                    delete rest.reviewListeners;
                    return sanitizedStListeners.length > 0
                        ? { ...rest, reviewListeners: sanitizedStListeners }
                        : rest;
                });
                const combinedListeners = normalizeReviewListeners([
                    ...payload.majorReviewListeners,
                    ...payload.minorReviewListeners,
                    ...payload.stations.flatMap(st => st.reviewListeners || [])
                ]);
                payload.reviewListeners = combinedListeners;
            } else {
                payload.majorReviewListeners = [];
                payload.minorReviewListeners = [];
                payload.reviewListeners = [];
            }

            if (payload.recitedToTeacherId !== undefined && payload.recitedToTeacherId !== null && payload.recitedToTeacherId !== '') {
                const recitedTeacherId = safeParseInt(payload.recitedToTeacherId);
                const directTeachers = recitedTeacherId ? await getStudentHalaqaTeachers(targetStudentId) : [];
                const matchedTeacher = recitedTeacherId
                    ? directTeachers.find(t => Number(t.id) === Number(recitedTeacherId))
                    : null;
                if (!matchedTeacher) {
                    return NextResponse.json({ error: 'المعلم المحدد غير تابع لحلقتك' }, { status: 400 });
                }
                payload.recitedToTeacherId = matchedTeacher.id;
                payload.recitedToTeacherName = matchedTeacher.name;
            }

            const inserted = await prisma.$queryRawUnsafe(
                `INSERT INTO "PendingStudentSession" ("studentId", "halaqaId", "mosqueId", "status", "payload", "mistakesPayload")
                 VALUES ($1, $2, $3, 'PENDING', $4::jsonb, $5::jsonb)
                 RETURNING "id", "studentId", "halaqaId", "status", "payload", "mistakesPayload", "createdAt"`,
                targetStudentId,
                student.halaqaId || null,
                student.mosqueId || 1,
                JSON.stringify(payload),
                mistakesPayload ? JSON.stringify(mistakesPayload) : null
            );

            const pendingSession = inserted[0] ? {
                ...inserted[0],
                payload: parseJsonVal(inserted[0].payload, {}),
                mistakesPayload: parseJsonVal(inserted[0].mistakesPayload, null)
            } : null;

            return NextResponse.json({
                success: true,
                pendingSession,
                triggerKey: pendingSession?.halaqaId
                    ? `halaqa_${pendingSession.halaqaId}`
                    : (student?.halaqaId ? `halaqa_${student.halaqaId}` : null)
            });
        }

        // Only Teacher or Supervisor for the following actions
        if (role !== 'TEACHER' && role !== 'SUPERVISOR') {
            return NextResponse.json({ error: 'غير مصرح لك بهذا الإجراء' }, { status: 403 });
        }

        // 2. Teacher updates halaqa / student self-recording config
        if (action === 'UPDATE_CONFIG') {
            let targetHalaqaId = body.halaqaId ? parseInt(body.halaqaId) : null;
            const toggleStudentId = body.toggleStudentId ? parseInt(body.toggleStudentId) : null;

            if (!targetHalaqaId && toggleStudentId) {
                const st = await prisma.student.findUnique({
                    where: { id: toggleStudentId },
                    select: { halaqaId: true }
                });
                targetHalaqaId = st?.halaqaId || null;
            }

            if (!targetHalaqaId) {
                return NextResponse.json({ error: 'يرجى تحديد الحلقة' }, { status: 400 });
            }

            if (role === 'TEACHER') {
                const ok = await checkTeacherOwnHalaqaAccess(userId, targetHalaqaId);
                if (!ok) return NextResponse.json({ error: 'غير مصرح لك بتعديل إعدادات هذه الحلقة' }, { status: 403 });
            }

            const existingRows = await prisma.$queryRawUnsafe(
                `SELECT * FROM "SelfRecordingConfig" WHERE "halaqaId" = $1 LIMIT 1`,
                targetHalaqaId
            );
            const existing = existingRows[0];

            let isEnabled = existing ? Boolean(existing.isEnabled) : false;
            let enabledIds = existing ? parseJsonVal(existing.enabledStudentIds, []).map(Number) : [];
            let disabledIds = existing ? parseJsonVal(existing.disabledStudentIds, []).map(Number) : [];

            if (body.isEnabled !== undefined) {
                isEnabled = Boolean(body.isEnabled);
                if (body.resetExceptions !== false) {
                    enabledIds = [];
                    disabledIds = [];
                }
            }

            if (toggleStudentId !== null && !isNaN(toggleStudentId)) {
                const allow = Boolean(body.allow);
                if (isEnabled) {
                    if (allow) {
                        disabledIds = disabledIds.filter(id => id !== toggleStudentId);
                    } else if (!disabledIds.includes(toggleStudentId)) {
                        disabledIds.push(toggleStudentId);
                    }
                } else {
                    if (allow) {
                        if (!enabledIds.includes(toggleStudentId)) enabledIds.push(toggleStudentId);
                    } else {
                        enabledIds = enabledIds.filter(id => id !== toggleStudentId);
                    }
                }
            }

            const savedRows = await prisma.$queryRawUnsafe(
                `INSERT INTO "SelfRecordingConfig" ("halaqaId", "isEnabled", "enabledStudentIds", "disabledStudentIds", "updatedAt")
                 VALUES ($1, $2, $3::jsonb, $4::jsonb, NOW())
                 ON CONFLICT ("halaqaId") DO UPDATE SET
                    "isEnabled" = EXCLUDED."isEnabled",
                    "enabledStudentIds" = EXCLUDED."enabledStudentIds",
                    "disabledStudentIds" = EXCLUDED."disabledStudentIds",
                    "updatedAt" = NOW()
                 RETURNING *`,
                targetHalaqaId,
                isEnabled,
                JSON.stringify(enabledIds),
                JSON.stringify(disabledIds)
            );

            const config = savedRows[0] ? {
                ...savedRows[0],
                enabledStudentIds: parseJsonVal(savedRows[0].enabledStudentIds, []).map(Number),
                disabledStudentIds: parseJsonVal(savedRows[0].disabledStudentIds, []).map(Number)
            } : null;

            return NextResponse.json({
                success: true,
                config,
                triggerKey: targetHalaqaId ? `halaqa_${targetHalaqaId}` : null
            });
        }

        // 3. Approve a single pending session
        if (action === 'APPROVE_SESSION') {
            const pendingId = parseInt(body.pendingId);
            if (isNaN(pendingId)) {
                return NextResponse.json({ error: 'معرف الطلب غير صالح' }, { status: 400 });
            }

            const rows = await prisma.$queryRawUnsafe(
                `SELECT * FROM "PendingStudentSession" WHERE "id" = $1 AND "status" = 'PENDING' LIMIT 1`,
                pendingId
            );
            const pendingRow = rows[0];
            if (!pendingRow) {
                return NextResponse.json({ error: 'الطلب غير موجود أو تم اعتماده مسبقاً' }, { status: 404 });
            }

            if (role === 'TEACHER') {
                const ok = await checkTeacherOwnStudentAccess(userId, pendingRow.studentId);
                if (!ok) return NextResponse.json({ error: 'غير مصرح لك باعتماد هذا الطلب' }, { status: 403 });
            }

            const session = await approvePendingSession({
                pendingRow,
                teacherUserId: userId,
                overridePayload: body.overridePayload || null,
                overrideMistakesPayload: body.overrideMistakesPayload !== undefined ? body.overrideMistakesPayload : null
            });

            return NextResponse.json({
                success: true,
                session,
                triggerKey: pendingRow.halaqaId ? `halaqa_${pendingRow.halaqaId}` : null,
                studentId: Number(pendingRow.studentId)
            });
        }

        // 4. Approve all pending sessions (batch)
        if (action === 'APPROVE_ALL') {
            const net = await getTeacherNetworkHalaqaIds(userId);
            const accessibleStudents = await prisma.student.findMany({
                where: {
                    OR: [
                        ...(net.ownHalaqaIds.length > 0 ? [{ halaqaId: { in: net.ownHalaqaIds } }] : []),
                        ...(net.eventStudentIds.length > 0 ? [{ id: { in: net.eventStudentIds } }] : [])
                    ]
                },
                select: { id: true }
            });
            const accessibleStudentIds = accessibleStudents.map(s => s.id);

            let pendingRows = [];
            if (Array.isArray(body.pendingIds) && body.pendingIds.length > 0) {
                const requestedIds = body.pendingIds.map(Number).filter(id => !isNaN(id));
                pendingRows = await prisma.$queryRawUnsafe(
                    `SELECT * FROM "PendingStudentSession"
                     WHERE "id" = ANY($1::int[]) AND "status" = 'PENDING'
                     ORDER BY "createdAt" ASC`,
                    requestedIds
                );
            } else if (accessibleStudentIds.length > 0) {
                pendingRows = await prisma.$queryRawUnsafe(
                    `SELECT * FROM "PendingStudentSession"
                     WHERE "studentId" = ANY($1::int[]) AND "status" = 'PENDING'
                     ORDER BY "createdAt" ASC`,
                    accessibleStudentIds
                );
            }

            let approvedCount = 0;
            let failedCount = 0;
            const createdSessions = [];
            const affectedHalaqaIds = new Set();

            for (const row of pendingRows) {
                try {
                    if (role === 'TEACHER' && !accessibleStudentIds.includes(row.studentId)) {
                        const ok = await checkTeacherOwnStudentAccess(userId, row.studentId);
                        if (!ok) {
                            failedCount++;
                            continue;
                        }
                    }
                    const sess = await approvePendingSession({ pendingRow: row, teacherUserId: userId });
                    createdSessions.push(sess);
                    if (row.halaqaId) affectedHalaqaIds.add(Number(row.halaqaId));
                    approvedCount++;
                } catch (err) {
                    console.error('Batch approve error for pendingId', row.id, err);
                    failedCount++;
                }
            }

            return NextResponse.json({
                success: true,
                approvedCount,
                failedCount,
                sessions: createdSessions,
                triggerKeys: Array.from(affectedHalaqaIds).map(id => `halaqa_${id}`)
            });
        }

        return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 });
    } catch (error) {
        return handleSelfRecordingError('POST self-recording error:', error);
    }
}

export async function DELETE(request) {
    try {
        await ensureTables();
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        if (role !== 'TEACHER' && role !== 'SUPERVISOR') {
            return NextResponse.json({ error: 'غير مصرح للطلاب بحذف الجلسات' }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const id = parseInt(searchParams.get('id'));
        if (isNaN(id)) {
            return NextResponse.json({ error: 'معرف الطلب غير صالح' }, { status: 400 });
        }

        const rows = await prisma.$queryRawUnsafe(
            `SELECT * FROM "PendingStudentSession" WHERE "id" = $1 LIMIT 1`,
            id
        );
        const pendingRow = rows[0];
        if (!pendingRow) {
            return NextResponse.json({ error: 'الطلب غير موجود' }, { status: 404 });
        }

        if (role === 'TEACHER') {
            const ok = await checkTeacherOwnStudentAccess(userId, pendingRow.studentId);
            if (!ok) return NextResponse.json({ error: 'غير مصرح لك بحذف هذا الطلب' }, { status: 403 });
        }

        await prisma.$executeRawUnsafe(
            `DELETE FROM "PendingStudentSession" WHERE "id" = $1`,
            id
        );

        return NextResponse.json({
            success: true,
            triggerKey: pendingRow.halaqaId ? `halaqa_${pendingRow.halaqaId}` : null,
            studentId: Number(pendingRow.studentId)
        });
    } catch (error) {
        return handleSelfRecordingError('DELETE self-recording error:', error);
    }
}
