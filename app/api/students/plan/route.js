import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';
import { quranData } from '@/app/data/quranData';
import { pageAyahMap } from '@/app/data/pageAyahMap';

// Helper function to verify if a teacher is authorized to manage a student's plan
async function checkTeacherAccess(teacherId, studentId) {
    const eventAccess = await prisma.eventAssignment.findFirst({
        where: {
            teacherId: teacherId,
            studentId: studentId
        },
        select: { id: true }
    });
    if (eventAccess) return true;

    const student = await prisma.student.findUnique({
        where: { id: studentId },
        select: { halaqaId: true }
    });
    if (!student || !student.halaqaId) return false;

    const teacherHalaqas = await prisma.halaqa.findMany({
        where: {
            OR: [
                { teacherId: teacherId },
                { assistants: { some: { id: teacherId } } }
            ]
        },
        select: {
            id: true,
            mergedWithId: true,
            mergedPartners: { select: { id: true } }
        }
    });

    // Collect all halaqa IDs in the teacher's merge network
    const networkIds = new Set();
    for (const h of teacherHalaqas) {
        networkIds.add(h.id);
        if (h.mergedWithId) networkIds.add(h.mergedWithId);
        if (h.mergedPartners) h.mergedPartners.forEach(p => networkIds.add(p.id));
    }

    // Also fetch siblings from parent halaqas
    const mergedWithIds = teacherHalaqas.filter(h => h.mergedWithId).map(h => h.mergedWithId);
    if (mergedWithIds.length > 0) {
        const parentHalaqas = await prisma.halaqa.findMany({
            where: { id: { in: mergedWithIds } },
            select: { id: true, mergedPartners: { select: { id: true } } }
        });
        for (const p of parentHalaqas) {
            networkIds.add(p.id);
            if (p.mergedPartners) p.mergedPartners.forEach(mp => networkIds.add(mp.id));
        }
    }

    return networkIds.has(student.halaqaId);
}

// GET: Fetch student plan entries
export async function GET(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        const { searchParams } = new URL(request.url);
        const token = request.headers.get('authorization')?.split(' ')[1];
        // if (!token) {
        //     return NextResponse.json({ error: 'Unauthorized: No token provided' }, { status: 401 });
        // }
        const studentId = searchParams.get('studentId');

        if (!studentId) {
            return NextResponse.json({ error: 'studentId required' }, { status: 400 });
        }

        const targetStudentId = parseInt(studentId);

        // Security Check: IDOR validation
        if (role === 'STUDENT') {
            if (userId !== targetStudentId) {
                return NextResponse.json({ error: 'غير مصرح لك بالوصول لخطة هذا الطالب' }, { status: 403 });
            }
        } else if (role === 'TEACHER') {
            const hasAccess = await checkTeacherAccess(userId, targetStudentId);
            if (!hasAccess) {
                return NextResponse.json({ error: 'غير مصرح لك بالوصول لخطة هذا الطالب' }, { status: 403 });
            }
        } else if (role !== 'SUPERVISOR') {
            return NextResponse.json({ error: 'دور غير صالح' }, { status: 403 });
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Removed silent auto-shift logic here. The plan should only be shifted explicitly via the POST action.

        const entries = await prisma.studyPlanEntry.findMany({
            where: { studentId: targetStudentId },
            orderBy: [
                { date: 'asc' },
                { id: 'asc' }
            ]
        });

        // Manually join sessions
        const sessionIds = entries.filter(e => e.sessionId).map(e => e.sessionId);
        if (sessionIds.length > 0) {
            const sessions = await prisma.session.findMany({
                where: { id: { in: sessionIds } },
                select: { id: true, errorsCount: true, alertsCount: true, hifzErrors: true, hifzAlerts: true, minorErrorsCount: true, minorAlertsCount: true, stations: true, pagesCount: true, isGoalAchieved: true }
            });
            const sessionMap = new Map();
            sessions.forEach(s => sessionMap.set(s.id, s));
            
            entries.forEach(e => {
                if (e.sessionId && sessionMap.has(e.sessionId)) {
                    e.sessionData = sessionMap.get(e.sessionId);
                }
            });
        }

        return NextResponse.json(entries);
    } catch (error) {
        console.error("GET Student Plan Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

// DELETE: Delete single or clear entire plan
export async function DELETE(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        // Security Check: Students cannot delete plan items
        if (role === 'STUDENT') {
            return NextResponse.json({ error: 'غير مصرح للطلاب بحذف بنود الخطة' }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const studentId = searchParams.get('studentId');
        const clearAll = searchParams.get('clearAll') === 'true';

        if (clearAll) {
            if (!studentId) {
                return NextResponse.json({ error: 'studentId required to clear plan' }, { status: 400 });
            }
            const targetStudentId = parseInt(studentId);

            // Security Check: Verify teacher access
            if (role === 'TEACHER') {
                const hasAccess = await checkTeacherAccess(userId, targetStudentId);
                if (!hasAccess) {
                    return NextResponse.json({ error: 'غير مصرح لك بتعديل خطة هذا الطالب' }, { status: 403 });
                }
            }

            await prisma.studyPlanEntry.deleteMany({
                where: { studentId: targetStudentId }
            });
            return NextResponse.json({ message: 'تم مسح الخطة بالكامل بنجاح' });
        }

        if (!id) {
            return NextResponse.json({ error: 'id required' }, { status: 400 });
        }

        const targetId = parseInt(id);
        const entry = await prisma.studyPlanEntry.findUnique({
            where: { id: targetId }
        });

        if (!entry) {
            return NextResponse.json({ error: 'البند غير موجود' }, { status: 404 });
        }

        // Security Check: Verify teacher access to the entry's student
        if (role === 'TEACHER') {
            const hasAccess = await checkTeacherAccess(userId, entry.studentId);
            if (!hasAccess) {
                return NextResponse.json({ error: 'غير مصرح لك بحذف هذا البند' }, { status: 403 });
            }
        }

        await prisma.studyPlanEntry.delete({
            where: { id: targetId }
        });

        return NextResponse.json({ message: 'تم حذف البند بنجاح' });
    } catch (error) {
        console.error("DELETE Student Plan Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

// POST: Add custom entry OR Auto-generate plan
export async function POST(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        // Security Check: Students cannot create/generate plan items
        if (role === 'STUDENT') {
            return NextResponse.json({ error: 'غير مصرح للطلاب بتعديل أو توليد الخطة' }, { status: 403 });
        }

        const body = await request.json();
        const { action, studentId } = body;

        if (!studentId) {
            return NextResponse.json({ error: 'studentId is required' }, { status: 400 });
        }

        const targetStudentId = parseInt(studentId);

        // Security Check: Verify teacher access
        if (role === 'TEACHER') {
            const hasAccess = await checkTeacherAccess(userId, targetStudentId);
            if (!hasAccess) {
                return NextResponse.json({ error: 'غير مصرح لك بتعديل خطة هذا الطالب' }, { status: 403 });
            }
        }

        if (action === 'create') {
            const { date, type, surahId, toSurahId, fromAyah, toAyah } = body;
            const newEntry = await prisma.studyPlanEntry.create({
                data: {
                    Student: {
                        connect: { id: targetStudentId }
                    },
                    date: new Date(date),
                    type,
                    surahId: parseInt(surahId) || null,
                    toSurahId: toSurahId ? parseInt(toSurahId) : null,
                    fromAyah: parseInt(fromAyah) || null,
                    toAyah: parseInt(toAyah) || null,
                    isCompleted: false
                }
            });
            return NextResponse.json(newEntry);
        }

        if (action === 'update') {
            const { entries } = body;
            if (!entries || !Array.isArray(entries)) {
                return NextResponse.json({ error: 'invalid entries array' }, { status: 400 });
            }
            const results = await Promise.all(entries.map(async (entry) => {
                if (entry.id) {
                    const updateData = {
                        date: entry.date ? new Date(entry.date) : undefined,
                        surahId: entry.surahId ? parseInt(entry.surahId) : undefined,
                        toSurahId: entry.toSurahId ? parseInt(entry.toSurahId) : undefined,
                        fromAyah: entry.fromAyah ? parseInt(entry.fromAyah) : undefined,
                        toAyah: entry.toAyah ? parseInt(entry.toAyah) : undefined
                    };
                    if (entry.isCompleted !== undefined) {
                        updateData.isCompleted = entry.isCompleted;
                        if (entry.isCompleted) {
                            updateData.actualDate = entry.actualDate ? new Date(entry.actualDate) : new Date();
                        } else {
                            updateData.actualDate = null;
                        }
                    }
                    return await prisma.studyPlanEntry.update({
                        where: { id: parseInt(entry.id) },
                        data: updateData
                    });
                } else {
                    return await prisma.studyPlanEntry.create({
                        data: {
                            Student: { connect: { id: targetStudentId } },
                            date: entry.date ? new Date(entry.date) : new Date(),
                            type: entry.type || 'MURAJAAH',
                            surahId: entry.surahId ? parseInt(entry.surahId) : 1,
                            toSurahId: entry.toSurahId ? parseInt(entry.toSurahId) : null,
                            fromAyah: entry.fromAyah ? parseInt(entry.fromAyah) : 1,
                            toAyah: entry.toAyah ? parseInt(entry.toAyah) : 1,
                            isCompleted: false
                        }
                    });
                }
            }));
            return NextResponse.json(results);
        }

        if (action === 'generate_review_only') {
            const { startDate, days, startSurahId, startAyah } = body;
            const targetDays = parseInt(days) || 30;

            const student = await prisma.student.findUnique({
                where: { id: targetStudentId },
                select: { reviewPlan: true, hifzProgress: true, currentHifzSurahId: true, currentHifzPage: true }
            });

            if (!student) {
                return NextResponse.json({ error: 'الطالب غير موجود' }, { status: 404 });
            }

            const parseReviewPlan = (str) => {
                if (!str) return 10;
                const plan = str.trim();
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
            };

            const numDailyReview = parseReviewPlan(student.reviewPlan) || 10;

            const allowedPlanDays = [0, 1, 2, 3]; // Sun, Mon, Tue, Wed
            let currentDate = new Date(startDate || new Date());
            if (isNaN(currentDate.getTime())) currentDate = new Date();
            currentDate.setUTCHours(12, 0, 0, 0);

            const getNextActiveDate = (date) => {
                const d = new Date(date);
                if (isNaN(d.getTime())) return new Date();
                let safety = 0;
                while (!allowedPlanDays.includes(d.getDay()) && safety < 100) {
                    d.setDate(d.getDate() + 1);
                    safety++;
                }
                return d;
            };

            // Full Mushaf review pool: Pages 2 to 604 (ordered forward descending towards An-Nas)
            const allReviewPages = [];
            for (let p = 2; p <= 604; p++) {
                allReviewPages.push(p);
            }

            // Determine starting page
            let reviewPointer = 0;
            const targetSId = parseInt(startSurahId) || 2;
            const targetA = parseInt(startAyah) || 1;

            if (targetSId && targetSId >= 2 && targetSId <= 114) {
                let startPage = null;
                for (let p = 2; p <= 604; p++) {
                    const pData = pageAyahMap[p.toString()]?.[targetSId.toString()];
                    if (pData) {
                        const start = (typeof pData === 'object') ? pData.start : pData;
                        const end = (typeof pData === 'object') ? pData.end : pData;
                        if (targetA >= start && targetA <= end) {
                            startPage = p;
                            break;
                        }
                    }
                }
                if (!startPage) {
                    const sObj = quranData.find(s => s.id === targetSId);
                    if (sObj) startPage = Math.max(2, sObj.startPage);
                }
                if (startPage) {
                    const idx = allReviewPages.indexOf(startPage);
                    if (idx !== -1) {
                        reviewPointer = idx;
                    }
                }
            } else {
                const lastSession = await prisma.session.findFirst({
                    where: { studentId: targetStudentId },
                    orderBy: { date: 'desc' }
                });

                if (lastSession) {
                    let lastSurahName = lastSession.murajaahToSurah || lastSession.hifzSurah;
                    let lastAyah = lastSession.murajaahToAyah || lastSession.hifzToAyah;
                    
                    if (lastSurahName && lastAyah) {
                        const lastSurahObj = quranData.find(s => s.name === lastSurahName);
                        if (lastSurahObj) {
                            const surahId = lastSurahObj.id;
                            let lastPage = null;
                            for (let p = 2; p <= 604; p++) {
                                const pData = pageAyahMap[p.toString()]?.[surahId.toString()];
                                if (pData) {
                                    const start = (typeof pData === 'object') ? pData.start : pData;
                                    const end = (typeof pData === 'object') ? pData.end : pData;
                                    if (lastAyah >= start && lastAyah <= end) {
                                        lastPage = p;
                                        break;
                                    }
                                }
                            }
                            
                            if (lastPage) {
                                const idx = allReviewPages.indexOf(lastPage);
                                if (idx !== -1) {
                                    reviewPointer = (idx + 1) % allReviewPages.length;
                                }
                            }
                        }
                    }
                }
            }

            const entriesToCreate = [];

            for (let i = 0; i < targetDays; i++) {
                currentDate = getNextActiveDate(currentDate);

                // Collect pages for this day
                const pagesForDay = [];
                const targetCount = Math.round(numDailyReview) || 10;
                for (let step = 0; step < targetCount; step++) {
                    const page = allReviewPages[reviewPointer];
                    pagesForDay.push(page);
                    reviewPointer = (reviewPointer + 1) % allReviewPages.length;
                }

                // If pages wrap from 604 to 2, group them into continuous chunks
                const chunks = [];
                let currentChunk = [pagesForDay[0]];
                for (let j = 1; j < pagesForDay.length; j++) {
                    const curr = pagesForDay[j];
                    const prev = pagesForDay[j - 1];
                    if (curr === prev + 1) {
                        currentChunk.push(curr);
                    } else {
                        chunks.push(currentChunk);
                        currentChunk = [curr];
                    }
                }
                if (currentChunk.length > 0) {
                    chunks.push(currentChunk);
                }

                for (const chunk of chunks) {
                    const fromPage = chunk[0];
                    const toPage = chunk[chunk.length - 1];

                    const fromMap = pageAyahMap[fromPage.toString()] || {};
                    const toMap = pageAyahMap[toPage.toString()] || {};

                    const sIdsFrom = Object.keys(fromMap)
                        .filter(k => k !== 'totalWeight' && !isNaN(parseInt(k)))
                        .map(k => parseInt(k))
                        .sort((a, b) => a - b);
                    const sIdsTo = Object.keys(toMap)
                        .filter(k => k !== 'totalWeight' && !isNaN(parseInt(k)))
                        .map(k => parseInt(k))
                        .sort((a, b) => a - b);

                    const entryStartSurah = sIdsFrom.length > 0 ? sIdsFrom[0] : 2;
                    const entryEndSurah = sIdsTo.length > 0 ? sIdsTo[sIdsTo.length - 1] : entryStartSurah;

                    let actualFromAyah = 1;
                    if (fromMap[entryStartSurah.toString()]) {
                        const pData = fromMap[entryStartSurah.toString()];
                        actualFromAyah = (typeof pData === 'object' ? pData.start : pData) || 1;
                    }

                    // If first day and first entry and custom startAyah was specified for this surah
                    if (entriesToCreate.length === 0 && targetA > 1 && entryStartSurah === targetSId) {
                        actualFromAyah = Math.max(actualFromAyah, targetA);
                    }

                    let actualToAyah = 1;
                    if (toMap[entryEndSurah.toString()]) {
                        const pData = toMap[entryEndSurah.toString()];
                        actualToAyah = (typeof pData === 'object' ? pData.end : pData) || 1;
                    }

                    entriesToCreate.push({
                        studentId: targetStudentId,
                        date: new Date(currentDate),
                        type: 'MURAJAAH',
                        surahId: entryStartSurah,
                        toSurahId: entryEndSurah,
                        fromAyah: actualFromAyah,
                        toAyah: actualToAyah,
                        isCompleted: false
                    });
                }

                currentDate.setDate(currentDate.getDate() + 1);
            }

            // Chunk inserts
            const chunkSize = 50;
            for (let i = 0; i < entriesToCreate.length; i += chunkSize) {
                const chunk = entriesToCreate.slice(i, i + chunkSize);
                await prisma.studyPlanEntry.createMany({ data: chunk });
            }

            return NextResponse.json({ message: 'تم التوليد بنجاح', daysGenerated: targetDays });
        }

        if (action === 'generate') {
            let { startSurahId, startAyah, endSurahId, endAyah, planDays, startDate, direction, resetReviewToNas, presetDailyPages, customDates, hifzOnly } = body;
            direction = direction || 'backward';
            
            // Get student data
            const student = await prisma.student.findUnique({
                where: { id: targetStudentId },
                select: { currentHifzSurahId: true, currentHifzAyah: true, currentHifzPage: true, dailyTargetPages: true, reviewPlan: true }
            });

            if (!student) {
                return NextResponse.json({ error: 'الطالب غير موجود' }, { status: 404 });
            }

            // Hifz starting point is ALWAYS derived from the student's actual current memorization in the platform
            const hifzStartSId = student.currentHifzSurahId || 114;
            const hifzStartA = student.currentHifzAyah || 1;
            const startSId = hifzStartSId;
            const startA = hifzStartA;
            const endSId = parseInt(endSurahId) || 1;
            const endA = parseInt(endAyah) || 1;
            
            const targetDays = (customDates && Array.isArray(customDates)) ? customDates.length : (parseInt(planDays) || 30);
            // presetDailyPages overrides the student's stored dailyTargetPages (used by ready-made plans)
            const numDailyPages = (presetDailyPages && parseFloat(presetDailyPages) > 0)
                ? parseFloat(presetDailyPages)
                : (student.dailyTargetPages || 1.0);
            
            // Helper to parse review plan string to number of pages
            const parseReviewPlan = (str) => {
                if (!str) return 0;
                const cleanStr = str.trim();
                if (cleanStr.includes('وجهين') || cleanStr.includes('2 وجه')) return 2;
                if (cleanStr.includes('وجه') || cleanStr === '.') return 1;
                if (cleanStr.includes('نصف جزء')) return 10;
                if (cleanStr.includes('جزء')) return 20;
                const match = cleanStr.match(/\d+/);
                if (match) return parseInt(match[0]);
                return 0; // Default if unparseable like "ثاني ثانوي"
            };

            const numDailyReview = parseReviewPlan(student.reviewPlan);

            let allQuranPortions = [];
            
            // Build in proper sequence based on direction
            if (direction === 'backward') {
                for (let sId = 114; sId >= 1; sId--) {
                    let pages = [];
                    Object.keys(pageAyahMap).forEach(pageStr => {
                        const pageMapping = pageAyahMap[pageStr];
                        if (pageMapping && pageMapping[sId.toString()]) {
                            pages.push(parseInt(pageStr));
                        }
                    });
                    pages.sort((a, b) => a - b); // ALWAYS forward inside Surah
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
            } else {
                for (let sId = 1; sId <= 114; sId++) {
                    let pages = [];
                    Object.keys(pageAyahMap).forEach(pageStr => {
                        const pageMapping = pageAyahMap[pageStr];
                        if (pageMapping && pageMapping[sId.toString()]) {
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
            }

            // Find the starting portion based on current progress
            let startIndex = allQuranPortions.findIndex(p => p.surahId === startSId && p.end >= startA);
            if (startIndex === -1) startIndex = 0; // Fallback if somehow not found

            let portionsToSchedule = allQuranPortions.slice(startIndex).map(p => ({...p}));
            
            if (portionsToSchedule.length > 0) {
                // Ensure the first portion starts exactly at the student's ayah
                portionsToSchedule[0].start = Math.max(portionsToSchedule[0].start, startA);
            }

            // Cap the portions to exactly the endSurahId and endAyah provided by the user
            let endIndex = portionsToSchedule.findIndex(p => p.surahId === endSId && p.start <= endA && p.end >= endA);
            if (endIndex !== -1) {
                portionsToSchedule = portionsToSchedule.slice(0, endIndex + 1);
                portionsToSchedule[portionsToSchedule.length - 1].end = Math.min(portionsToSchedule[portionsToSchedule.length - 1].end, endA);
            }

            // Merge small fragments of the same surah (e.g., 1-4 ayahs on an adjacent page) to save days
            const mergedPortions = [];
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
                        // Inherit the page of the larger portion to keep grouping accurate
                        if (nextAyahs > currentAyahs) {
                            merged.page = next.page;
                        }
                        i++;
                    } else {
                        break;
                    }
                }
                mergedPortions.push(merged);
                i++;
            }
            portionsToSchedule = mergedPortions;

            const groupedDays = [];
            let currentGroup = [];
            
            portionsToSchedule.forEach(portion => {
                if (currentGroup.length === 0) {
                    currentGroup.push(portion);
                } else {
                    if (portion.page === currentGroup[0].page) {
                        currentGroup.push(portion);
                    } else {
                        groupedDays.push({
                            page: currentGroup[0].page,
                            portions: [...currentGroup]
                        });
                        currentGroup = [portion];
                    }
                }
            });
            
            if (currentGroup.length > 0) {
                groupedDays.push({
                    page: currentGroup[0].page,
                    portions: [...currentGroup]
                });
            }

            let lastReviewPage = null;
            let lastReviewSurahId = null;
            if (!resetReviewToNas) {
                const lastCompletedReview = await prisma.studyPlanEntry.findFirst({
                    where: { studentId: targetStudentId, type: 'MURAJAAH', isCompleted: true },
                    orderBy: { date: 'desc' }
                });
                if (lastCompletedReview) {
                    const ayahValue = direction === 'backward' ? lastCompletedReview.fromAyah : lastCompletedReview.toAyah;
                    const surahId = lastCompletedReview.surahId;
                    
                    let foundPage = null;
                    for (let p = 1; p <= 604; p++) {
                        const pData = pageAyahMap[p.toString()]?.[surahId.toString()];
                        if (pData) {
                            const start = (typeof pData === 'object') ? pData.start : pData;
                            const end = (typeof pData === 'object') ? pData.end : pData;
                            if (ayahValue >= start && ayahValue <= end) {
                                foundPage = p;
                                break;
                            }
                        }
                    }
                    if (!foundPage && pageAyahMap[ayahValue?.toString()]?.[surahId.toString()]) {
                        foundPage = ayahValue;
                    }
                    
                    lastReviewPage = foundPage;
                    lastReviewSurahId = surahId;
                }
            }

            // await prisma.studyPlanEntry.deleteMany({
            //     where: { studentId: targetStudentId }
            // });

            const allowedPlanDays = [0, 1, 2, 3];
            let currentDate = new Date(startDate || new Date());
            if (isNaN(currentDate.getTime())) {
                currentDate = new Date();
            }
            currentDate.setUTCHours(12, 0, 0, 0);

            const getNextActiveDate = (date) => {
                const d = new Date(date);
                if (isNaN(d.getTime())) {
                    return new Date();
                }
                let safety = 0;
                while (!allowedPlanDays.includes(d.getDay()) && safety < 100) {
                    d.setDate(d.getDate() + 1);
                    safety++;
                }
                return d;
            };

            const pool = [];
            Object.keys(pageAyahMap).forEach(pageStr => {
                const page = parseInt(pageStr);
                const pageData = pageAyahMap[pageStr];
                const surahsOnPage = Object.keys(pageData).filter(k => k !== 'totalWeight').map(k => parseInt(k));
                const hasMemoizedSurah = surahsOnPage.some(sId => {
                    if (sId === 1) return false; // Exclude Al-Fatiha completely from review
                    return (direction === 'backward') ? sId > startSId : sId < startSId;
                });
                if (hasMemoizedSurah) {
                    pool.push(page);
                }
            });

            // unique pages
            const uniquePool = [...new Set(pool)];
            
            // Review is ALWAYS forward descending from highest memorized surah towards An-Nas
            const isReviewBackward = false;

            let uniqueOrderedPages = []; // Will store { surahId, page }
            const rebuildReviewPool = () => {
                const surahsInPool = quranData.filter(s => {
                    const endPage = s.id < 114 ? quranData.find(nxt => nxt.id === s.id + 1).startPage - 1 : 604;
                    return uniquePool.some(p => p >= s.startPage && p <= endPage);
                });

                // Always sort from highest memorized surah (lowest ID, e.g. 58) to An-Nas (114)
                surahsInPool.sort((a, b) => a.id - b.id);

                const orderedPages = [];
                for (const surah of surahsInPool) {
                    const endPage = surah.id < 114 ? quranData.find(nxt => nxt.id === surah.id + 1).startPage - 1 : 604;
                    const pagesForSurah = uniquePool.filter(p => p >= surah.startPage && p <= endPage);
                    pagesForSurah.sort((a, b) => a - b); // ALWAYS forward inside Surah
                    for (const p of pagesForSurah) {
                        orderedPages.push({ surahId: surah.id, page: p });
                    }
                }
                
                // NO deduplication, we want the distinct mapping per Surah!
                uniqueOrderedPages = orderedPages;
            };
            
            rebuildReviewPool();

            let reviewPointer = 0;
            const reviewStartSId = parseInt(body.startSurahId || body.reviewStartSurahId);
            const reviewStartA = parseInt(body.startAyah || body.reviewStartAyah) || 1;

            if (reviewStartSId) {
                let foundPage = null;
                for (const pObj of uniqueOrderedPages) {
                    if (pObj.surahId === reviewStartSId) {
                        const pData = pageAyahMap[pObj.page.toString()]?.[reviewStartSId.toString()];
                        if (pData) {
                            const s = (typeof pData === 'object') ? pData.start : pData;
                            const e = (typeof pData === 'object') ? pData.end : pData;
                            if (reviewStartA >= s && reviewStartA <= e) {
                                foundPage = pObj.page;
                                break;
                            }
                        }
                    }
                }
                const idx = uniqueOrderedPages.findIndex(p => p.surahId === reviewStartSId && (foundPage ? p.page === foundPage : true));
                if (idx !== -1) {
                    reviewPointer = idx;
                }
            } else if (!resetReviewToNas && lastReviewPage !== null && lastReviewSurahId !== null) {
                const idx = uniqueOrderedPages.findIndex(p => p.page === lastReviewPage && p.surahId === lastReviewSurahId);
                if (idx !== -1) {
                    reviewPointer = (idx + 1) % uniqueOrderedPages.length;
                }
            }

            const alignReviewPointer = () => {
                if (uniqueOrderedPages.length > 0 && reviewPointer >= uniqueOrderedPages.length) {
                    reviewPointer = 0;
                }
            };

            const getReviewEntriesForDate = (dateToUse) => {
                if (numDailyReview <= 0 || uniqueOrderedPages.length === 0) {
                    return [];
                }
                const targetReviewCount = Math.round(numDailyReview);
                const reviewPages = [];
                let uniquePhysicalPages = new Set();
                let loops = 0;
                while (uniquePhysicalPages.size < targetReviewCount && loops < uniqueOrderedPages.length) {
                    const pIdx = (reviewPointer + loops) % uniqueOrderedPages.length;
                    const chunk = uniqueOrderedPages[pIdx];
                    reviewPages.push(chunk);
                    uniquePhysicalPages.add(chunk.page);
                    loops++;
                }
                reviewPointer = (reviewPointer + loops) % uniqueOrderedPages.length;
                
                // Group contiguous pages BY SURAH
                const groups = [];
                let currentGrp = [reviewPages[0]];
                for (let i = 1; i < reviewPages.length; i++) {
                    const curr = reviewPages[i];
                    const prev = reviewPages[i - 1];
                    // Group contiguous pages (even across small Surah boundaries, so Juz Amma doesn't spam 37 lines)
                    if (Math.abs(curr.page - prev.page) <= 5) {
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
                    // Extract min/max from the grouped object array
                    const minPage = Math.min(grp[0].page, grp[grp.length - 1].page);
                    const maxPage = Math.max(grp[0].page, grp[grp.length - 1].page);
                    const reviewSurahId = grp[0].surahId;
                    const reviewToSurahId = grp[grp.length - 1].surahId;

                    let actualFromAyah = 1;
                    if (reviewSurahId && pageAyahMap[minPage.toString()] && pageAyahMap[minPage.toString()][reviewSurahId.toString()]) {
                        const pData = pageAyahMap[minPage.toString()][reviewSurahId.toString()];
                        actualFromAyah = typeof pData === 'object' ? pData.start : 1;
                    }

                    let actualToAyah = 1;
                    if (reviewToSurahId && pageAyahMap[maxPage.toString()] && pageAyahMap[maxPage.toString()][reviewToSurahId.toString()]) {
                        const pData = pageAyahMap[maxPage.toString()][reviewToSurahId.toString()];
                        actualToAyah = typeof pData === 'object' ? pData.end : pData;
                    }

                    return {
                        studentId: targetStudentId,
                        date: new Date(dateToUse),
                        type: 'MURAJAAH',
                        surahId: reviewSurahId,
                        toSurahId: reviewToSurahId,
                        fromAyah: actualFromAyah,
                        toAyah: actualToAyah,
                        isCompleted: false,
                        _internalFromPage: minPage,
                        _internalToPage: maxPage
                    };
                });
            };

            const entriesToCreate = [];

            let dayIdx = 0;
            let daysGeneratedCount = 0;
            let currentHifzSurahForReviewTracking = startSId;
            
            while (dayIdx < groupedDays.length && daysGeneratedCount < targetDays) {
                if (customDates && Array.isArray(customDates)) {
                    currentDate = new Date(customDates[daysGeneratedCount]);
                } else {
                    currentDate = getNextActiveDate(currentDate);
                }

                if (numDailyPages >= 1) {
                    const group = groupedDays[dayIdx];
                    let rEntries = [];
                    if (!hifzOnly) {
                        rEntries = getReviewEntriesForDate(currentDate);
                        rEntries.forEach(r => entriesToCreate.push(r));
                    }
                    
                    let addedNewPages = false;
                    group.portions.forEach(portion => {
                        entriesToCreate.push({
                            studentId: targetStudentId,
                            date: new Date(currentDate),
                            type: 'HIFZ',
                            surahId: portion.surahId,
                            fromAyah: portion.start,
                            toAyah: portion.end,
                            isCompleted: false
                        });

                        if (portion.surahId !== currentHifzSurahForReviewTracking) {
                            const oldSurah = currentHifzSurahForReviewTracking;
                            currentHifzSurahForReviewTracking = portion.surahId;
                            // Add all pages of the completed surah using pageAyahMap
                            Object.keys(pageAyahMap).forEach(pageStr => {
                                const page = parseInt(pageStr);
                                if (pageAyahMap[pageStr][oldSurah.toString()] && !uniquePool.includes(page)) {
                                    uniquePool.push(page);
                                    addedNewPages = true;
                                }
                            });
                        }
                    });

                    if (addedNewPages) {
                        rebuildReviewPool();
                        alignReviewPointer();
                    }

                    if (rEntries.length > 0) {
                        const lastEntry = rEntries[rEntries.length - 1];
                        lastReviewPage = lastEntry._internalToPage;
                        lastReviewSurahId = lastEntry.toSurahId || lastEntry.surahId;
                    }

                    dayIdx++;
                    daysGeneratedCount++;
                } else if (numDailyPages === 0.5) {
                    const group = groupedDays[dayIdx];

                    const scheduledDate1 = new Date(currentDate);
                    const rEntry1 = getReviewEntriesForDate(scheduledDate1);
                    rEntry1.forEach(r => entriesToCreate.push(r));
                    
                    currentDate.setDate(currentDate.getDate() + 1);
                    currentDate = getNextActiveDate(currentDate);
                    const scheduledDate2 = new Date(currentDate);
                    const rEntry2 = getReviewEntriesForDate(scheduledDate2);
                    rEntry2.forEach(r => entriesToCreate.push(r));

                    let totalAyahsInPage = 0;
                    group.portions.forEach(p => totalAyahsInPage += (p.end - p.start + 1));
                    const halfAyahs = Math.max(1, Math.round(totalAyahsInPage / 2));

                    const day1Portions = [];
                    const day2Portions = [];
                    let runningSum = 0;

                    group.portions.forEach(p => {
                        const pLength = p.end - p.start + 1;
                        if (runningSum >= halfAyahs) {
                            day2Portions.push({ ...p });
                        } else if (runningSum + pLength <= halfAyahs) {
                            day1Portions.push({ ...p });
                            runningSum += pLength;
                        } else {
                            const ayahsForDay1 = halfAyahs - runningSum;
                            const splitMid = p.start + ayahsForDay1 - 1;
                            if (splitMid >= p.start) {
                                day1Portions.push({ ...p, end: splitMid });
                            }
                            if (splitMid + 1 <= p.end) {
                                day2Portions.push({ ...p, start: splitMid + 1 });
                            }
                            runningSum += ayahsForDay1;
                        }
                    });

                    let addedNewPages1 = false;
                    day1Portions.forEach(portion => {
                        entriesToCreate.push({
                            studentId: targetStudentId,
                            date: scheduledDate1,
                            type: 'HIFZ',
                            surahId: portion.surahId,
                            fromAyah: portion.start,
                            toAyah: portion.end,
                            isCompleted: false
                        });
                        
                        if (portion.surahId !== currentHifzSurahForReviewTracking) {
                            const oldSurah = currentHifzSurahForReviewTracking;
                            currentHifzSurahForReviewTracking = portion.surahId;
                            Object.keys(pageAyahMap).forEach(pageStr => {
                                const page = parseInt(pageStr);
                                if (pageAyahMap[pageStr][oldSurah.toString()] && !uniquePool.includes(page)) {
                                    uniquePool.push(page);
                                    addedNewPages1 = true;
                                }
                            });
                        }
                    });

                    if (addedNewPages1) {
                        rebuildReviewPool();
                        alignReviewPointer();
                    }

                    let addedNewPages = false;
                    day2Portions.forEach(portion => {
                        entriesToCreate.push({
                            studentId: targetStudentId,
                            date: scheduledDate2,
                            type: 'HIFZ',
                            surahId: portion.surahId,
                            fromAyah: portion.start,
                            toAyah: portion.end,
                            isCompleted: false
                        });
                        
                        if (portion.surahId !== currentHifzSurahForReviewTracking) {
                            const oldSurah = currentHifzSurahForReviewTracking;
                            currentHifzSurahForReviewTracking = portion.surahId;
                            Object.keys(pageAyahMap).forEach(pageStr => {
                                const page = parseInt(pageStr);
                                if (pageAyahMap[pageStr][oldSurah.toString()] && !uniquePool.includes(page)) {
                                    uniquePool.push(page);
                                    addedNewPages = true;
                                }
                            });
                        }
                    });

                    if (addedNewPages) {
                        rebuildReviewPool();
                        alignReviewPointer();
                    }
                    
                    const day1Entries = entriesToCreate.filter(e => e.date.getTime() === scheduledDate1.getTime() && e.type === 'MURAJAAH');
                    if (day1Entries.length > 0) {
                        const lastEntry = day1Entries[day1Entries.length - 1];
                        lastReviewPage = lastEntry._internalToPage;
                        lastReviewSurahId = lastEntry.toSurahId || lastEntry.surahId;
                    }
                    const day2Entries = entriesToCreate.filter(e => e.date.getTime() === scheduledDate2.getTime() && e.type === 'MURAJAAH');
                    if (day2Entries.length > 0) {
                        const lastEntry = day2Entries[day2Entries.length - 1];
                        lastReviewPage = lastEntry._internalToPage;
                        lastReviewSurahId = lastEntry.toSurahId || lastEntry.surahId;
                    }

                    dayIdx++;
                    daysGeneratedCount += 2; // Each 0.5 page group takes 2 days
                }

                currentDate.setDate(currentDate.getDate() + 1);
            }

            if (entriesToCreate.length > 0) {
                console.log(`[generate] saving ${entriesToCreate.length} entries for student ${targetStudentId}`);
                await prisma.studyPlanEntry.createMany({
                    data: entriesToCreate.map(entry => ({
                        studentId: parseInt(entry.studentId),
                        date: entry.date,
                        type: entry.type,
                        surahId: parseInt(entry.surahId) || 114,
                        toSurahId: entry.toSurahId ? parseInt(entry.toSurahId) : null,
                        fromAyah: parseInt(entry.fromAyah) || 1,
                        toAyah: parseInt(entry.toAyah) || 1,
                        isCompleted: entry.isCompleted
                    }))
                });
            } else {
                console.log(`[generate] entriesToCreate is EMPTY! dayIdx=${dayIdx}, groupedDays=${groupedDays.length}, targetDays=${targetDays}, numDailyPages=${numDailyPages}`);
            }

            // Sync student's current memorization starting position in their profile
            try {
                await prisma.student.update({
                    where: { id: targetStudentId },
                    data: {
                        currentHifzSurahId: startSId,
                        currentHifzAyah: startA
                    }
                });
            } catch (studentUpdateErr) {
                console.error('Failed to sync student current hifz position:', studentUpdateErr);
            }

            return NextResponse.json({
                success: true,
                message: `تم توليد الخطة بنجاح لمجموع ${portionsToSchedule.length} أجزاء موزعة على الأيام النشطة.`,
                count: entriesToCreate.length
            });
        }

        if (action === 'generate_review_only') {
            const { days = 30 } = body;
            
            const student = await prisma.student.findUnique({
                where: { id: targetStudentId },
                select: { reviewPlan: true }
            });

            if (!student) {
                return NextResponse.json({ error: 'الطالب غير موجود' }, { status: 404 });
            }

            const targetDays = parseInt(days) || 30;

            const parseReviewPlan = (str) => {
                if (!str) return 20; // default 1 Juz
                const cleanStr = str.trim();
                if (cleanStr.includes('وجهين') || cleanStr.includes('2 وجه')) return 2;
                if (cleanStr.includes('وجه') || cleanStr === '.') return 1;
                if (cleanStr.includes('نصف جزء')) return 10;
                if (cleanStr.includes('جزء')) return 20;
                const match = cleanStr.match(/\d+/);
                if (match) return parseInt(match[0]);
                return 20;
            };

            const numDailyReview = parseReviewPlan(student.reviewPlan) || 20;
            
            // await prisma.studyPlanEntry.deleteMany({
            //     where: { studentId: targetStudentId }
            // });

            const allowedPlanDays = [0, 1, 2, 3];
            let currentDate = new Date(body.startDate || new Date());
            if (isNaN(currentDate.getTime())) {
                currentDate = new Date();
            }
            currentDate.setUTCHours(12, 0, 0, 0);

            const getNextActiveDate = (date) => {
                const d = new Date(date);
                if (isNaN(d.getTime())) {
                    return new Date();
                }
                let safety = 0;
                while (!allowedPlanDays.includes(d.getDay()) && safety < 100) {
                    d.setDate(d.getDate() + 1);
                    safety++;
                }
                return d;
            };

            // Khatim pool is all pages (2 to 604, excluding Fatiha)
            let uniqueOrderedPages = [];
            for (let sId = 2; sId <= 114; sId++) {
                const surah = quranData.find(s => s.id === sId);
                const endPage = sId < 114 ? quranData.find(nxt => nxt.id === sId + 1).startPage - 1 : 604;
                for (let p = surah.startPage; p <= endPage; p++) {
                    uniqueOrderedPages.push({ surahId: sId, page: p });
                }
            }

            const entriesToCreate = [];
            let reviewPointer = 0;

            let dayIdx = 0;
            while (dayIdx < targetDays) {
                currentDate = getNextActiveDate(currentDate);
                
                const reviewPages = [];
                let loops = 0;
                while (reviewPages.length < numDailyReview && loops < uniqueOrderedPages.length) {
                    const pIdx = (reviewPointer + loops) % uniqueOrderedPages.length;
                    reviewPages.push(uniqueOrderedPages[pIdx]);
                    loops++;
                }
                reviewPointer = (reviewPointer + loops) % uniqueOrderedPages.length;

                const groups = [];
                let currentGrp = [reviewPages[0]];
                for (let i = 1; i < reviewPages.length; i++) {
                    const curr = reviewPages[i];
                    const prev = reviewPages[i - 1];
                    if (Math.abs(curr.page - prev.page) <= 5) {
                        currentGrp.push(curr);
                    } else {
                        groups.push(currentGrp);
                        currentGrp = [curr];
                    }
                }
                if (currentGrp.length > 0 && currentGrp[0] !== undefined) {
                    groups.push(currentGrp);
                }

                groups.forEach(grp => {
                    const minPage = Math.min(grp[0].page, grp[grp.length - 1].page);
                    const maxPage = Math.max(grp[0].page, grp[grp.length - 1].page);
                    const reviewSurahId = grp[0].surahId;
                    const reviewToSurahId = grp[grp.length - 1].surahId;

                    let actualFromAyah = 1;
                    const startPm = pageAyahMap[minPage.toString()];
                    if (startPm && startPm[reviewSurahId.toString()]) {
                        actualFromAyah = typeof startPm[reviewSurahId.toString()] === 'object' ? startPm[reviewSurahId.toString()].start : 1;
                    }

                    let actualToAyah = 1;
                    const endPm = pageAyahMap[maxPage.toString()];
                    if (endPm && endPm[reviewToSurahId.toString()]) {
                        actualToAyah = typeof endPm[reviewToSurahId.toString()] === 'object' ? endPm[reviewToSurahId.toString()].end : endPm[reviewToSurahId.toString()];
                    }

                    entriesToCreate.push({
                        studentId: targetStudentId,
                        date: new Date(currentDate),
                        type: 'MURAJAAH',
                        surahId: reviewSurahId,
                        toSurahId: reviewToSurahId,
                        fromAyah: actualFromAyah,
                        toAyah: actualToAyah,
                        isCompleted: false
                    });
                });

                currentDate.setDate(currentDate.getDate() + 1);
                dayIdx++;
            }

            if (entriesToCreate.length > 0) {
                await prisma.studyPlanEntry.createMany({
                    data: entriesToCreate.map(entry => ({
                        studentId: parseInt(entry.studentId),
                        date: entry.date,
                        type: entry.type,
                        surahId: parseInt(entry.surahId) || 114,
                        toSurahId: entry.toSurahId ? parseInt(entry.toSurahId) : null,
                        fromAyah: parseInt(entry.fromAyah) || 1,
                        toAyah: parseInt(entry.toAyah) || 1,
                        isCompleted: entry.isCompleted
                    }))
                });
            }

            return NextResponse.json({
                success: true,
                message: `تم توليد خطة المراجعة للطالب الخاتم بنجاح`,
                count: entriesToCreate.length
            });
        }

        if (action === 'update') {
            const { entries } = body;
            if (!entries || !Array.isArray(entries)) {
                return NextResponse.json({ error: 'لم يتم توفير أي تعديلات' }, { status: 400 });
            }

            const updatePromises = entries.map(entry => {
                const dataToUpdate = {
                    date: new Date(entry.date),
                    surahId: parseInt(entry.surahId) || null,
                    toSurahId: entry.toSurahId ? parseInt(entry.toSurahId) : null,
                    fromAyah: parseInt(entry.fromAyah) || null,
                    toAyah: parseInt(entry.toAyah) || null
                };

                if (entry.isCompleted !== undefined) {
                    dataToUpdate.isCompleted = entry.isCompleted;
                    if (entry.isCompleted) {
                        dataToUpdate.actualDate = entry.actualDate ? new Date(entry.actualDate) : new Date();
                    } else {
                        dataToUpdate.actualDate = null;
                    }
                }
                
                // Remove nulls if you don't want to overwrite them with null, 
                // but since the UI can set them to empty, maybe we do want null.
                
                return prisma.studyPlanEntry.update({
                    where: { id: entry.id },
                    data: dataToUpdate
                });
            });

            await Promise.all(updatePromises);
            return NextResponse.json({ success: true, message: 'تم تحديث البيانات بنجاح' });
        }

        if (action === 'shift') {
            const { fromDate } = body;
            const shiftDate = new Date(fromDate || new Date());
            shiftDate.setHours(0, 0, 0, 0);

            // Fetch all pending entries from the shift date onwards
            const pendingEntries = await prisma.studyPlanEntry.findMany({
                where: {
                    studentId: targetStudentId,
                    isCompleted: false,
                    date: { gte: shiftDate }
                },
                orderBy: { date: 'asc' }
            });

            if (pendingEntries.length === 0) {
                return NextResponse.json({ success: true, message: 'لا توجد خطة معلقة لترحيلها.' });
            }

            // Extract unique dates in order
            const uniqueDates = [...new Set(pendingEntries.map(e => new Date(e.date).getTime()))].sort((a, b) => a - b);

            const allowedPlanDays = [0, 1, 2, 3]; // Sun, Mon, Tue, Wed
            const getNextActiveDate = (date) => {
                const d = new Date(date);
                let safety = 0;
                while (!allowedPlanDays.includes(d.getDay()) && safety < 100) {
                    d.setDate(d.getDate() + 1);
                    safety++;
                }
                return d;
            };

            // Calculate new date for each unique date. We start by shifting the first date to the next available day
            let currentDate = new Date(uniqueDates[0]);
            currentDate.setDate(currentDate.getDate() + 1);
            
            const dateMapping = new Map();
            for (const oldTime of uniqueDates) {
                currentDate = getNextActiveDate(currentDate);
                dateMapping.set(oldTime, new Date(currentDate));
                currentDate.setDate(currentDate.getDate() + 1);
            }

            // Update database entries in a transaction using updateMany per unique date to optimize performance
            // We MUST use ID filtering to avoid cascading updates (where shifting Day 1 to Day 2 causes the next query for Day 2 to pick up Day 1's entries).
            const updates = uniqueDates.map(oldTime => {
                const newDate = dateMapping.get(oldTime);
                
                // Find all entry IDs that belong to this original date
                const entryIds = pendingEntries
                    .filter(e => new Date(e.date).getTime() === oldTime)
                    .map(e => e.id);

                return prisma.studyPlanEntry.updateMany({
                    where: { 
                        id: { in: entryIds }
                    },
                    data: { date: newDate }
                });
            });

            await prisma.$transaction(updates);

            return NextResponse.json({ success: true, message: 'تم ترحيل الخطة بنجاح!' });
        }

        return NextResponse.json({ error: 'أمر غير معروف' }, { status: 400 });
    } catch (error) {
        console.error("POST Student Plan Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
