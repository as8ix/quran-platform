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
                select: { id: true, errorsCount: true, alertsCount: true, hifzErrors: true, hifzAlerts: true, isGoalAchieved: true }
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
            const { date, type, surahId, fromAyah, toAyah } = body;
            const newEntry = await prisma.studyPlanEntry.create({
                data: {
                    Student: {
                        connect: { id: targetStudentId }
                    },
                    date: new Date(date),
                    type,
                    surahId: parseInt(surahId),
                    fromAyah: parseInt(fromAyah),
                    toAyah: parseInt(toAyah),
                    isCompleted: false
                }
            });
            return NextResponse.json(newEntry);
        }

        if (action === 'generate_review_only') {
            const { startDate, days, direction } = body;
            const targetDays = parseInt(days) || 30;
            const isBackward = direction !== 'forward';

            const student = await prisma.student.findUnique({
                where: { id: targetStudentId },
                select: { reviewPlan: true, hifzProgress: true, currentHifzSurahId: true, currentHifzPage: true }
            });

            if (!student) {
                return NextResponse.json({ error: 'الطالب غير موجود' }, { status: 404 });
            }

            const parseReviewPlan = (str) => {
                if (!str) return 0;
                const cleanStr = str.trim();
                if (cleanStr.includes('وجهين') || cleanStr.includes('2 وجه')) return 2;
                if (cleanStr.includes('وجه') || cleanStr === '.') return 1;
                if (cleanStr.includes('نصف جزء')) return 10;
                if (cleanStr.includes('جزء')) return 20;
                const match = cleanStr.match(/\d+/);
                if (match) return parseInt(match[0]);
                return 0;
            };

            const numDailyReview = parseReviewPlan(student.reviewPlan);
            if (numDailyReview <= 0) {
                return NextResponse.json({ error: 'عذراً، يجب تحديد مقدار المراجعة اليومية للطالب في ملفه أولاً لتوليد الخطة.' }, { status: 400 });
            }

            // Clear old plan
            await prisma.studyPlanEntry.deleteMany({
                where: { studentId: targetStudentId }
            });

            const allowedPlanDays = [0, 1, 2, 3]; // Sun, Mon, Tue, Wed
            let currentDate = new Date(startDate || new Date());
            if (isNaN(currentDate.getTime())) currentDate = new Date();
            currentDate.setHours(0, 0, 0, 0);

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

            const getSurahEndPage = (sId) => {
                const nextS = quranData.find(s => s.id === sId + 1);
                return nextS ? nextS.startPage - 1 : 604;
            };

            const cumulativePool = [];
            
            // Dynamic cumulativePool based on Khatim status
            if (student.hifzProgress === 'خاتم') {
                for (let p = 604; p >= 1; p--) cumulativePool.push(p); 
            } else {
                const startSId = student.currentHifzSurahId || 114;
                const startPage = student.currentHifzPage || (quranData.find(s => s.id === startSId)?.startPage || 604);
                
                if (isBackward) {
                    // Include pages from the current surah they have already memorized (pages > startPage)
                    const surahEndPage = getSurahEndPage(startSId);
                    for (let p = surahEndPage; p > startPage; p--) {
                        cumulativePool.push(p);
                    }
                    
                    // Include all surahs after the current surah up to Nas
                    if (startSId !== 1) {
                        for (let p = surahEndPage + 1; p <= 604; p++) {
                            cumulativePool.push(p);
                        }
                    }
                    if (cumulativePool.includes(2) && !cumulativePool.includes(1)) {
                        cumulativePool.push(1);
                    }
                    cumulativePool.sort((a, b) => b - a); // Nas -> Baqarah -> Fatihah
                } else {
                    for (let p = 1; p < startPage; p++) {
                        cumulativePool.push(p);
                    }
                    cumulativePool.sort((a, b) => a - b);
                }
            }

            if (cumulativePool.length === 0) {
                return NextResponse.json({ error: 'الطالب ليس لديه حفظ سابق لمراجعته.' }, { status: 400 });
            }

            let reviewPointer = 0;
            const entriesToCreate = [];

            for (let i = 0; i < targetDays; i++) {
                currentDate = getNextActiveDate(currentDate);

                const reviewPages = [];
                let added = 0;
                let loops = 0;
                while (added < numDailyReview && loops < cumulativePool.length) {
                    const pIdx = (reviewPointer + loops) % cumulativePool.length;
                    reviewPages.push(cumulativePool[pIdx]);
                    added++;
                    loops++;
                }
                reviewPointer = (reviewPointer + added) % cumulativePool.length;

                reviewPages.sort((a, b) => a - b);
                const groups = [];
                let currentGrp = [reviewPages[0]];
                for (let j = 1; j < reviewPages.length; j++) {
                    if (reviewPages[j] === reviewPages[j - 1] + 1) {
                        currentGrp.push(reviewPages[j]);
                    } else {
                        groups.push(currentGrp);
                        currentGrp = [reviewPages[j]];
                    }
                }
                if (currentGrp.length > 0 && currentGrp[0] !== undefined) {
                    groups.push(currentGrp);
                }

                for (const grp of groups) {
                    const fromPage = grp[0];
                    const toPage = grp[grp.length - 1];
                    let startSurahId = 114;
                    let endSurahId = 1;
                    
                    const fromMapping = Object.keys(pageAyahMap[fromPage.toString()] || {});
                    const toMapping = Object.keys(pageAyahMap[toPage.toString()] || {});
                    
                    if (fromMapping.length > 0) {
                        const sIds = fromMapping.filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(k => parseInt(k));
                        if (sIds.length > 0) startSurahId = Math.min(...sIds);
                    }
                    if (toMapping.length > 0) {
                        const sIds = toMapping.filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(k => parseInt(k));
                        if (sIds.length > 0) endSurahId = Math.max(...sIds);
                    }

                    entriesToCreate.push({
                        studentId: targetStudentId,
                        date: new Date(currentDate),
                        type: 'MURAJAAH',
                        surahId: startSurahId,
                        fromAyah: fromPage,
                        toAyah: toPage,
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
            const { startSurahId, planDays, startDate, direction } = body;
            
            // Get student data
            const student = await prisma.student.findUnique({
                where: { id: targetStudentId },
                select: { currentHifzSurahId: true, currentHifzPage: true, dailyTargetPages: true, reviewPlan: true }
            });

            if (!student) {
                return NextResponse.json({ error: 'الطالب غير موجود' }, { status: 404 });
            }

            const startSId = parseInt(startSurahId);
            const targetDays = parseInt(planDays) || 30;
            const numDailyPages = student.dailyTargetPages || 1.0;
            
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

            const startSurah = quranData.find(s => s.id === startSId);

            if (!startSurah) {
                return NextResponse.json({ error: 'السورة المحددة غير صالحة' }, { status: 400 });
            }

            const getSurahEndPage = (sId) => {
                const nextS = quranData.find(s => s.id === sId + 1);
                return nextS ? nextS.startPage - 1 : 604;
            };

            const startPage = startSurah.startPage;
            
            const surahIds = [];
            if (direction === 'backward') {
                let current = startSId;
                while (surahIds.length < 114) {
                    surahIds.push(current);
                    if (current === 1) current = 114;
                    else current = current - 1;
                }
            } else {
                let current = startSId;
                while (surahIds.length < 114) {
                    surahIds.push(current);
                    if (current === 114) current = 1;
                    else current = current + 1;
                }
            }

            const portionsToSchedule = [];
            
            surahIds.forEach(sId => {
                let pages = [];
                Object.keys(pageAyahMap).forEach(pageStr => {
                    const pageMapping = pageAyahMap[pageStr];
                    if (pageMapping && pageMapping[sId.toString()]) {
                        pages.push(parseInt(pageStr));
                    }
                });
                pages.sort((a, b) => a - b);
                
                // If this is the starting Surah, and the teacher left it as the student's current Surah, start from their exact page
                if (sId === startSId && sId === student.currentHifzSurahId && student.currentHifzPage) {
                    if (pages.includes(student.currentHifzPage)) {
                        pages = pages.filter(p => p >= student.currentHifzPage);
                    }
                }

                pages.forEach(p => {
                    const pageMapping = pageAyahMap[p.toString()];
                    if (pageMapping && pageMapping[sId.toString()]) {
                        const port = pageMapping[sId.toString()];
                        portionsToSchedule.push({
                            surahId: sId,
                            page: p,
                            start: parseInt(port.start) || 1,
                            end: parseInt(port.end) || 1
                        });
                    }
                });
            });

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

            await prisma.studyPlanEntry.deleteMany({
                where: { studentId: targetStudentId }
            });

            const allowedPlanDays = [0, 1, 2, 3];
            let currentDate = new Date(startDate || new Date());
            if (isNaN(currentDate.getTime())) {
                currentDate = new Date();
            }
            currentDate.setHours(0, 0, 0, 0);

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

            const cumulativePool = [];
            const isBackward = direction === 'backward';
            if (isBackward) {
                const currentSurah = quranData.find(s => s.id === startSId);
                const limitPage = currentSurah ? currentSurah.startPage : startPage;
                if (startSId !== 1) {
                    for (let p = getSurahEndPage(startSId) + 1; p <= 604; p++) {
                        cumulativePool.push(p);
                    }
                }
                if (cumulativePool.includes(2) && !cumulativePool.includes(1)) {
                    cumulativePool.push(1);
                }
                cumulativePool.sort((a, b) => b - a); // Nas -> Baqarah -> Fatihah
            } else {
                const currentSurah = quranData.find(s => s.id === startSId);
                const limitPage = currentSurah ? currentSurah.startPage : startPage;
                for (let p = 1; p < limitPage; p++) {
                    cumulativePool.push(p);
                }
                cumulativePool.sort((a, b) => a - b);
            }

            const getSurahAtPage = (page) => {
                const surahsOnPage = [...quranData]
                    .filter(s => s.startPage <= page)
                    .sort((a, b) => b.startPage - a.startPage);
                return surahsOnPage[0]?.id || 114;
            };

            let reviewPointer = 0;

            const getReviewEntriesForDate = (dateToUse) => {
                if (numDailyReview <= 0 || cumulativePool.length === 0) {
                    return [];
                }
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
                
                // Group contiguous pages in their exact logical cycle order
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
                    // Because they might be descending, min and max can be at either end
                    const minPage = Math.min(grp[0], grp[grp.length - 1]);
                    const maxPage = Math.max(grp[0], grp[grp.length - 1]);
                    const reviewSurahId = getSurahAtPage(minPage);

                    return {
                        studentId: targetStudentId,
                        date: new Date(dateToUse),
                        type: 'MURAJAAH',
                        surahId: reviewSurahId,
                        fromAyah: minPage,
                        toAyah: maxPage,
                        isCompleted: false
                    };
                });
            };

            const entriesToCreate = [];

            let dayIdx = 0;
            let daysGeneratedCount = 0;
            let currentHifzSurahForReviewTracking = startSId;
            
            while (dayIdx < groupedDays.length && daysGeneratedCount < targetDays) {
                currentDate = getNextActiveDate(currentDate);

                if (numDailyPages >= 1) {
                    const group = groupedDays[dayIdx];
                    const rEntries = getReviewEntriesForDate(currentDate);
                    rEntries.forEach(r => entriesToCreate.push(r));
                    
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
                            const finishedSurah = quranData.find(s => s.id === oldSurah);
                            if (finishedSurah && oldSurah !== startSId) {
                                const startP = finishedSurah.startPage;
                                const endP = getSurahEndPage(oldSurah);
                                for (let p = startP; p <= endP; p++) {
                                    if (!cumulativePool.includes(p)) {
                                        cumulativePool.push(p);
                                        addedNewPages = true;
                                    }
                                }
                            }
                        }
                    });

                    if (addedNewPages) {
                        if (isBackward && cumulativePool.includes(2) && !cumulativePool.includes(1)) {
                            cumulativePool.push(1);
                        }
                        if (isBackward) {
                            cumulativePool.sort((a, b) => b - a);
                        } else {
                            cumulativePool.sort((a, b) => a - b);
                        }
                    }
                    dayIdx++;
                    daysGeneratedCount++;
                } else if (numDailyPages === 0.5) {
                    const group = groupedDays[dayIdx];

                    const scheduledDate1 = new Date(currentDate);
                    const rEntry1 = getReviewEntryForDate(scheduledDate1);
                    if (rEntry1) {
                        entriesToCreate.push(rEntry1);
                    }
                    let addedNewPages1 = false;
                    group.portions.forEach(portion => {
                        const mid = Math.round((portion.start + portion.end) / 2);
                        entriesToCreate.push({
                            studentId: targetStudentId,
                            date: scheduledDate1,
                            type: 'HIFZ',
                            surahId: portion.surahId,
                            fromAyah: portion.start,
                            toAyah: mid,
                            isCompleted: false
                        });
                        
                        if (portion.surahId !== currentHifzSurahForReviewTracking) {
                            const oldSurah = currentHifzSurahForReviewTracking;
                            currentHifzSurahForReviewTracking = portion.surahId;
                            const finishedSurah = quranData.find(s => s.id === oldSurah);
                            if (finishedSurah && oldSurah !== startSId) {
                                const startP = finishedSurah.startPage;
                                const endP = getSurahEndPage(oldSurah);
                                for (let p = startP; p <= endP; p++) {
                                    if (!cumulativePool.includes(p)) {
                                        cumulativePool.push(p);
                                        addedNewPages1 = true;
                                    }
                                }
                            }
                        }
                    });
                    
                    if (addedNewPages1) {
                        if (isBackward && cumulativePool.includes(2) && !cumulativePool.includes(1)) {
                            cumulativePool.push(1);
                        }
                        if (isBackward) {
                            cumulativePool.sort((a, b) => b - a);
                        } else {
                            cumulativePool.sort((a, b) => a - b);
                        }
                    }

                    currentDate.setDate(currentDate.getDate() + 1);
                    currentDate = getNextActiveDate(currentDate);
                    const scheduledDate2 = new Date(currentDate);
                    const rEntry2 = getReviewEntriesForDate(scheduledDate2);
                    rEntry2.forEach(r => entriesToCreate.push(r));
                    
                    let addedNewPages = false;
                    group.portions.forEach(portion => {
                        const mid = Math.round((portion.start + portion.end) / 2);
                        entriesToCreate.push({
                            studentId: targetStudentId,
                            date: scheduledDate2,
                            type: 'HIFZ',
                            surahId: portion.surahId,
                            fromAyah: Math.min(mid + 1, portion.end),
                            toAyah: portion.end,
                            isCompleted: false
                        });
                        
                        if (portion.surahId !== currentHifzSurahForReviewTracking) {
                            const oldSurah = currentHifzSurahForReviewTracking;
                            currentHifzSurahForReviewTracking = portion.surahId;
                            const finishedSurah = quranData.find(s => s.id === oldSurah);
                            if (finishedSurah && oldSurah !== startSId) {
                                const startP = finishedSurah.startPage;
                                const endP = getSurahEndPage(oldSurah);
                                for (let p = startP; p <= endP; p++) {
                                    if (!cumulativePool.includes(p)) {
                                        cumulativePool.push(p);
                                        addedNewPages = true;
                                    }
                                }
                            }
                        }
                    });

                    if (addedNewPages) {
                        if (isBackward && cumulativePool.includes(2) && !cumulativePool.includes(1)) {
                            cumulativePool.push(1);
                        }
                        if (isBackward) {
                            cumulativePool.sort((a, b) => b - a);
                        } else {
                            cumulativePool.sort((a, b) => a - b);
                        }
                    }
                    dayIdx++;
                    daysGeneratedCount += 2; // Each 0.5 page group takes 2 days
                }

                currentDate.setDate(currentDate.getDate() + 1);
            }

            if (entriesToCreate.length > 0) {
                await prisma.studyPlanEntry.createMany({
                    data: entriesToCreate.map(entry => ({
                        studentId: parseInt(entry.studentId),
                        date: entry.date,
                        type: entry.type,
                        surahId: parseInt(entry.surahId) || 114,
                        fromAyah: parseInt(entry.fromAyah) || 1,
                        toAyah: parseInt(entry.toAyah) || 1,
                        isCompleted: entry.isCompleted
                    }))
                });
            }

            return NextResponse.json({
                success: true,
                message: `تم توليد الخطة بنجاح لمجموع ${portionsToSchedule.length} أجزاء موزعة على الأيام النشطة.`,
                count: entriesToCreate.length
            });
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
