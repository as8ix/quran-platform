import { prisma } from '../../lib/prisma';
import { NextResponse } from 'next/server';
import { quranData } from '@/app/data/quranData';
import { pageAyahMap } from '@/app/data/pageAyahMap';
import { normalizeStationsForSave, resolveSurahObj } from '@/app/utils/quranUtils';
import { syncQueueAfterSessionSaved } from '@/app/lib/recitationQueue';

// Helper function to verify if a teacher is authorized to manage a student's sessions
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

export async function GET(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        const { searchParams } = new URL(request.url);
        let studentId = searchParams.get('studentId');
        let teacherId = searchParams.get('teacherId');

        const page = parseInt(searchParams.get('page') || '1');
        const limit = parseInt(searchParams.get('limit') || '50');
        const todayOnly = searchParams.get('today') === 'true';
        const startDate = searchParams.get('startDate');
        const endDate = searchParams.get('endDate');

        let where = {};

        if (todayOnly) {
            const now = new Date();
            const startOfDay = new Date(now);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(now);
            endOfDay.setHours(23, 59, 59, 999);
            where.date = { gte: startOfDay, lte: endOfDay };
        } else if (startDate || endDate) {
            where.date = {};
            if (startDate) {
                const start = new Date(startDate);
                start.setHours(0, 0, 0, 0);
                where.date.gte = start;
            }
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                where.date.lte = end;
            }
        }

        if (studentId) {
            const targetStudentId = parseInt(studentId);

            // Security Check (HIGH-02): IDOR validation
            if (role === 'STUDENT') {
                if (userId !== targetStudentId) {
                    return NextResponse.json({ error: 'غير مصرح لك بالوصول لبيانات هذا الطالب' }, { status: 403 });
                }
            } else if (role === 'TEACHER') {
                const hasAccess = await checkTeacherAccess(userId, targetStudentId);
                if (!hasAccess) {
                    return NextResponse.json({ error: 'غير مصرح لك بالوصول لبيانات هذا الطالب' }, { status: 403 });
                }
            } else if (role !== 'SUPERVISOR') {
                return NextResponse.json({ error: 'دور غير صالح' }, { status: 403 });
            }
            where.studentId = targetStudentId;
        } else if (teacherId) {
            const parsedTeacherId = parseInt(teacherId);
            if (role === 'TEACHER' && parsedTeacherId !== userId) {
                return NextResponse.json({ error: 'غير مصرح لك بالوصول لبيانات هذا المعلم' }, { status: 403 });
            } else if (role === 'STUDENT') {
                return NextResponse.json({ error: 'غير مصرح للطلاب بالوصول لبيانات المعلم' }, { status: 403 });
            }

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

            let myHalaqaIds = [];
            const mergedWithIds = myHalaqas.filter(h => h.mergedWithId).map(h => h.mergedWithId);
            
            let parentHalaqas = [];
            if (mergedWithIds.length > 0) {
                parentHalaqas = await prisma.halaqa.findMany({
                    where: { id: { in: mergedWithIds } },
                    select: { id: true, mergedPartners: { select: { id: true } } }
                });
            }

            myHalaqas.forEach(h => {
                myHalaqaIds.push(h.id);
                if (h.mergedWithId) myHalaqaIds.push(h.mergedWithId);
                if (h.mergedPartners) myHalaqaIds.push(...h.mergedPartners.map(p => p.id));
            });

            parentHalaqas.forEach(p => {
                myHalaqaIds.push(p.id);
                if (p.mergedPartners) myHalaqaIds.push(...p.mergedPartners.map(mp => mp.id));
            });
            
            myHalaqaIds = [...new Set(myHalaqaIds)];
            const specificStudentIds = specificAssignments.map(a => a.studentId);

            where.student = {
                OR: [
                    { halaqaId: { in: myHalaqaIds } },
                    { id: { in: specificStudentIds } }
                ]
            };
        } else {
            return NextResponse.json({ error: 'Missing studentId or teacherId' }, { status: 400 });
        }

        const sessions = await prisma.session.findMany({
            where,
            orderBy: {
                date: 'desc'
            },
            include: {
                student: {
                    select: {
                        name: true,
                        displayId: true
                    }
                },
                teacher: {
                    select: {
                        name: true
                    }
                }
            },
            take: limit,
            skip: (page - 1) * limit
        });

        // Calculate isExtraToday in a single optimized batch query
        let sessionsWithExtraFlag = sessions.map(s => ({ ...s, isExtraToday: false }));
        
        if (sessions.length > 0) {
            const studentIds = [...new Set(sessions.map(s => s.studentId))];
            const minDate = new Date(Math.min(...sessions.map(s => new Date(s.date))));
            const maxDate = new Date(Math.max(...sessions.map(s => new Date(s.date))));
            const startOfMinDate = new Date(minDate); startOfMinDate.setHours(0, 0, 0, 0);
            const endOfMaxDate = new Date(maxDate); endOfMaxDate.setHours(23, 59, 59, 999);

            // Fetch all achieved sessions in the date range in a single query
            const dailySessions = await prisma.session.findMany({
                where: {
                    studentId: { in: studentIds },
                    isGoalAchieved: true,
                    date: { gte: startOfMinDate, lte: endOfMaxDate }
                },
                select: { id: true, studentId: true, date: true },
                orderBy: { date: 'asc' }
            });

            // Group daily sessions by student and date string (YYYY-MM-DD)
            const dailySessionsMap = new Map();
            dailySessions.forEach(s => {
                const dateStr = new Date(s.date).toISOString().split('T')[0];
                const key = `${s.studentId}_${dateStr}`;
                if (!dailySessionsMap.has(key)) {
                    dailySessionsMap.set(key, []);
                }
                dailySessionsMap.get(key).push(s);
            });

            sessionsWithExtraFlag = sessions.map(s => {
                let isExtraToday = false;
                if (s.isGoalAchieved) {
                    const dateStr = new Date(s.date).toISOString().split('T')[0];
                    const key = `${s.studentId}_${dateStr}`;
                    const dailyList = dailySessionsMap.get(key) || [];
                    const sTime = new Date(s.date).getTime();
                    const earlier = dailyList.find(other => {
                        const otherTime = new Date(other.date).getTime();
                        return otherTime < sTime || (otherTime === sTime && other.id < s.id);
                    });
                    if (earlier) {
                        isExtraToday = true;
                    }
                }
                return {
                    ...s,
                    isExtraToday
                };
            });
        }

        return NextResponse.json(sessionsWithExtraFlag);
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        const body = await request.json();
        const {
            studentId,
            hifzSurah, hifzFromPage, hifzToPage, hifzFromAyah, hifzToAyah,
            murajaahFromSurah, murajaahFromAyah, murajaahToSurah, murajaahToAyah,
            minorMurajaahFromSurah, minorMurajaahFromAyah, minorMurajaahToSurah, minorMurajaahToAyah,
            pagesCount, resultString, notes, isFinishedSurah,
            errorsCount, alertsCount, cleanPagesCount,
            minorErrorsCount, minorAlertsCount, minorCleanPagesCount,
            hifzErrors, hifzAlerts, hifzCleanPages,
            quranicEventId, stations
        } = body;

        const targetStudentId = parseInt(studentId);
        if (isNaN(targetStudentId)) {
            return NextResponse.json({ error: 'Invalid studentId' }, { status: 400 });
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

        // Security Check (HIGH-02): Only TEACHER or SUPERVISOR can create sessions
        if (role === 'STUDENT') {
            return NextResponse.json({ error: 'غير مصرح للطلاب بتسجيل الجلسات' }, { status: 403 });
        } else if (role === 'TEACHER') {
            const hasAccess = await checkTeacherAccess(userId, targetStudentId);
            if (!hasAccess) {
                return NextResponse.json({ error: 'غير مصرح لك بتسجيل جلسة لهذا الطالب' }, { status: 403 });
            }
        } else if (role !== 'SUPERVISOR') {
            return NextResponse.json({ error: 'دور غير صالح' }, { status: 403 });
        }

        const session = await prisma.session.create({
            data: {
                studentId: targetStudentId,
                teacherId: isNaN(userId) ? null : userId,
                hifzSurah,
                hifzFromPage: safeParseInt(hifzFromPage),
                hifzToPage: safeParseInt(hifzToPage),
                hifzFromAyah: safeParseInt(hifzFromAyah),
                hifzToAyah: safeParseInt(hifzToAyah),
                murajaahFromSurah,
                murajaahFromAyah: safeParseInt(murajaahFromAyah),
                murajaahToSurah,
                murajaahToAyah: safeParseInt(murajaahToAyah),
                minorMurajaahFromSurah,
                minorMurajaahFromAyah: safeParseInt(minorMurajaahFromAyah),
                minorMurajaahToSurah,
                minorMurajaahToAyah: safeParseInt(minorMurajaahToAyah),
                pagesCount: safeParseFloat(pagesCount),
                resultString,
                notes,
                errorsCount: safeParseInt(errorsCount) || 0,
                alertsCount: safeParseInt(alertsCount) || 0,
                hifzErrors: safeParseInt(hifzErrors) || 0,
                hifzAlerts: safeParseInt(hifzAlerts) || 0,
                hifzCleanPages: safeParseFloat(hifzCleanPages),
                cleanPagesCount: safeParseFloat(cleanPagesCount),
                minorErrorsCount: safeParseInt(minorErrorsCount) || 0,
                minorAlertsCount: safeParseInt(minorAlertsCount) || 0,
                minorCleanPagesCount: safeParseFloat(minorCleanPagesCount),
                isGoalAchieved: body.isGoalAchieved || false,
                quranicEventId: safeParseInt(quranicEventId),
                date: body.sessionDate ? new Date(body.sessionDate) : new Date(),
                stations: normalizeStationsForSave(stations)
            }
        });

        // Auto-match Session with StudyPlanEntries
        try {
            const missedPlanEntryIds = body.missedPlanEntryIds;

            if (missedPlanEntryIds && missedPlanEntryIds.length > 0) {
                // MISSED PLAN: Directly mark the specified entries as completed
                const missedEntries = await prisma.studyPlanEntry.findMany({
                    where: { id: { in: missedPlanEntryIds }, studentId: targetStudentId }
                });

                if (missedEntries.length > 0) {
                    await prisma.studyPlanEntry.updateMany({
                        where: { id: { in: missedEntries.map(e => e.id) } },
                        data: {
                            isCompleted: true,
                            actualDate: new Date(),
                            sessionId: session.id
                        }
                    });
                    // Entries keep their original planned date; actualDate records the late completion.
                    // Delayed days are computed from past uncompleted entries (no stored counter).
                }
            } else {
                // TODAY'S PLAN: Match by session date as usual
                const sessionDateObj = body.sessionDate ? new Date(body.sessionDate) : new Date();
                const startOfDay = new Date(sessionDateObj);
                startOfDay.setHours(0, 0, 0, 0);
                const endOfDay = new Date(sessionDateObj);
                endOfDay.setHours(23, 59, 59, 999);

                const todayPlanEntries = await prisma.studyPlanEntry.findMany({
                    where: {
                        studentId: targetStudentId,
                        date: { gte: startOfDay, lte: endOfDay }
                    }
                });

                const getSurahId = (surahName) => {
                    if (!surahName) return null;
                    const cleanName = surahName.replace('سورة ', '').trim();
                    const s = quranData.find(s => s.name.trim() === cleanName);
                    return s ? s.id : null;
                };

                // Fetch all sessions today for this student (cumulative coverage check)
                const allTodaySessions = await prisma.session.findMany({
                    where: {
                        studentId: targetStudentId,
                        date: { gte: startOfDay, lte: endOfDay }
                    },
                    select: { hifzSurah: true, hifzFromAyah: true, hifzToAyah: true, stations: true }
                });

                // Group ayah ranges by surah ID for consistent matching
                const hifzCoverageBySurahId = {};
                allTodaySessions.forEach(s => {
                    if (s.hifzFromAyah != null && s.hifzToAyah != null) {
                        const sId = getSurahId(s.hifzSurah);
                        if (sId) {
                            if (!hifzCoverageBySurahId[sId]) {
                                hifzCoverageBySurahId[sId] = [];
                            }
                            hifzCoverageBySurahId[sId].push([
                                Math.min(s.hifzFromAyah, s.hifzToAyah),
                                Math.max(s.hifzFromAyah, s.hifzToAyah)
                            ]);
                        }
                    }
                    if (s.stations && Array.isArray(s.stations)) {
                        s.stations.forEach(st => {
                            if (st.type === 'HIFZ' && st.fromAyah != null && st.toAyah != null) {
                                const sId = getSurahId(st.surah);
                                if (sId) {
                                    if (!hifzCoverageBySurahId[sId]) hifzCoverageBySurahId[sId] = [];
                                    hifzCoverageBySurahId[sId].push([
                                        Math.min(st.fromAyah, st.toAyah),
                                        Math.max(st.fromAyah, st.toAyah)
                                    ]);
                                }
                            }
                        });
                    }
                });

                // Helper: merge ayah ranges and check if they fully cover [planMin, planMax]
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

                const hifzSessionSurahId = getSurahId(hifzSurah);
                const mFromS = getSurahId(murajaahFromSurah);
                const mToS = getSurahId(murajaahToSurah) || mFromS;
                const minFromS = getSurahId(minorMurajaahFromSurah);
                const minToS = getSurahId(minorMurajaahToSurah) || minFromS;

                const checkSurahOverlap = (pStart, pEnd, sStart, sEnd) => {
                    if (!sStart) return false;
                    const pMin = Math.min(pStart, pEnd);
                    const pMax = Math.max(pStart, pEnd);
                    const sMin = Math.min(sStart, sEnd);
                    const sMax = Math.max(sStart, sEnd);
                    return sMin <= pMax && sMax >= pMin;
                };

                // Build a list of all Murajaah ranges from this session (Main + Minor + Stations)
                const murajaahRanges = [];
                if (mFromS) murajaahRanges.push({ start: mFromS, end: mToS });
                if (minFromS) murajaahRanges.push({ start: minFromS, end: minToS });
                
                if (stations && Array.isArray(stations)) {
                    stations.forEach(st => {
                        if (st.type !== 'HIFZ' && (st.fromSurah || st.surah)) {
                            const stFromS = resolveSurahObj(st.fromSurah ?? st.surah)?.id;
                            const stToS = resolveSurahObj(st.toSurah)?.id || stFromS;
                            if (stFromS) {
                                murajaahRanges.push({ start: stFromS, end: stToS });
                            }
                        }
                    });
                }

                for (const entry of todayPlanEntries) {
                    let isMatch = false;

                    if (entry.type === 'HIFZ' && hifzSessionSurahId) {
                        if (entry.surahId === hifzSessionSurahId) {
                            const hifzPlanFromAyah = entry.fromAyah || 1;
                            const hifzPlanToAyah = entry.toAyah || 1;
                            const pMinA = Math.min(hifzPlanFromAyah, hifzPlanToAyah);
                            const pMaxA = Math.max(hifzPlanFromAyah, hifzPlanToAyah);

                            // Cumulative coverage: check if ALL today's hifz sessions combined
                            // fully cover the plan's required ayah range
                            const surahRanges = hifzCoverageBySurahId[entry.surahId] || [];
                            if (checkFullCoverage(surahRanges, pMinA, pMaxA)) {
                                isMatch = true;
                            }
                        }
                    } else if (entry.type === 'MURAJAAH') {
                        if (!entry.isCompleted) {
                            const planStartS = entry.surahId;
                            const planEndS = entry.toSurahId || entry.surahId;

                            for (const range of murajaahRanges) {
                                if (checkSurahOverlap(planStartS, planEndS, range.start, range.end)) {
                                    isMatch = true;
                                    break;
                                }
                            }
                        }
                    }

                    if (isMatch) {
                        await prisma.studyPlanEntry.update({
                            where: { id: entry.id },
                            data: {
                                isCompleted: true,
                                actualDate: new Date(),
                                sessionId: session.id
                            }
                        });
                    }
                }
            }
        } catch (planError) {
            console.error("Auto-matching plan entry error:", planError);
        }

        // Console log removed for performance

        const student = await prisma.student.findUnique({ where: { id: targetStudentId } });

        if (student && !student.isHifzLocked) {
            if (isFinishedSurah) {
                // Determine Next Surah
                let currentSurahId = student.currentHifzSurahId;
                let nextSurahId = null;

                if (currentSurahId === 1) {
                    nextSurahId = 114;
                } else if (currentSurahId === 2) {
                    await prisma.student.update({
                        where: { id: targetStudentId },
                        data: {
                            juzCount: 30, 
                            hifzProgress: "خاتم للقرآن الكريم"
                        }
                    });
                } else {
                    nextSurahId = (currentSurahId || 114) - 1;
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
            } else if (hifzSurah) {
                let nextHifzPage = safeParseInt(hifzToPage);
                let nextHifzAyah = safeParseInt(hifzToAyah) + 1;
                
                if (nextHifzPage && nextHifzAyah) {
                    let surahId = quranData.find(s => s.name === hifzSurah)?.id || 114;
                    let pageData = pageAyahMap[nextHifzPage]?.[surahId];
                    let endAyahOfPage = (typeof pageData === 'object') ? pageData.end : pageData;

                    if (endAyahOfPage && nextHifzAyah > endAyahOfPage) {
                        nextHifzPage += 1;
                        let nextPData = pageAyahMap[nextHifzPage]?.[surahId];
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

        const queueAffectedScopes = await syncQueueAfterSessionSaved(prisma, {
            studentId: targetStudentId,
            hasHifz: Boolean(hifzSurah),
            hasReview: Boolean(murajaahFromSurah || minorMurajaahFromSurah || (Array.isArray(stations) && stations.length > 0))
        });

        return NextResponse.json({ ...session, queueAffectedScopes });
    } catch (error) {
        console.error("Session Save Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function PUT(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        const body = await request.json();
        const { id, ...fields } = body;

        if (!id) return NextResponse.json({ error: 'Missing session id' }, { status: 400 });

        const session = await prisma.session.findUnique({
            where: { id: parseInt(id) }
        });

        if (!session) {
            return NextResponse.json({ error: 'الجلسة غير موجودة' }, { status: 44 });
        }

        // Security Check (HIGH-02): Only TEACHER or SUPERVISOR can edit sessions
        if (role === 'STUDENT') {
            return NextResponse.json({ error: 'غير مصرح للطلاب بتعديل الجلسات' }, { status: 403 });
        } else if (role === 'TEACHER') {
            const hasAccess = await checkTeacherAccess(userId, session.studentId);
            if (!hasAccess) {
                return NextResponse.json({ error: 'غير مصرح لك بتعديل هذه الجلسة' }, { status: 403 });
            }
        } else if (role !== 'SUPERVISOR') {
            return NextResponse.json({ error: 'دور غير صالح' }, { status: 403 });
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

        const updateData = {};
        if (fields.hifzSurah !== undefined)                updateData.hifzSurah = fields.hifzSurah;
        if (fields.hifzFromPage !== undefined)             updateData.hifzFromPage = safeParseInt(fields.hifzFromPage);
        if (fields.hifzToPage !== undefined)               updateData.hifzToPage = safeParseInt(fields.hifzToPage);
        if (fields.hifzFromAyah !== undefined)             updateData.hifzFromAyah = safeParseInt(fields.hifzFromAyah);
        if (fields.hifzToAyah !== undefined)               updateData.hifzToAyah = safeParseInt(fields.hifzToAyah);
        if (fields.murajaahFromSurah !== undefined)        updateData.murajaahFromSurah = fields.murajaahFromSurah;
        if (fields.murajaahFromAyah !== undefined)         updateData.murajaahFromAyah = safeParseInt(fields.murajaahFromAyah);
        if (fields.murajaahToSurah !== undefined)          updateData.murajaahToSurah = fields.murajaahToSurah;
        if (fields.murajaahToAyah !== undefined)           updateData.murajaahToAyah = safeParseInt(fields.murajaahToAyah);
        if (fields.minorMurajaahFromSurah !== undefined)   updateData.minorMurajaahFromSurah = fields.minorMurajaahFromSurah;
        if (fields.minorMurajaahFromAyah !== undefined)    updateData.minorMurajaahFromAyah = safeParseInt(fields.minorMurajaahFromAyah);
        if (fields.minorMurajaahToSurah !== undefined)     updateData.minorMurajaahToSurah = fields.minorMurajaahToSurah;
        if (fields.minorMurajaahToAyah !== undefined)      updateData.minorMurajaahToAyah = safeParseInt(fields.minorMurajaahToAyah);
        if (fields.pagesCount !== undefined)               updateData.pagesCount = safeParseFloat(fields.pagesCount);
        if (fields.resultString !== undefined)             updateData.resultString = fields.resultString;
        if (fields.notes !== undefined)                    updateData.notes = fields.notes;
        if (fields.errorsCount !== undefined)              updateData.errorsCount = safeParseInt(fields.errorsCount) || 0;
        if (fields.alertsCount !== undefined)              updateData.alertsCount = safeParseInt(fields.alertsCount) || 0;
        if (fields.cleanPagesCount !== undefined)          updateData.cleanPagesCount = safeParseFloat(fields.cleanPagesCount);
        if (fields.hifzErrors !== undefined)               updateData.hifzErrors = safeParseInt(fields.hifzErrors) || 0;
        if (fields.hifzAlerts !== undefined)               updateData.hifzAlerts = safeParseInt(fields.hifzAlerts) || 0;
        if (fields.hifzCleanPages !== undefined)           updateData.hifzCleanPages = safeParseFloat(fields.hifzCleanPages);
        if (fields.minorErrorsCount !== undefined)         updateData.minorErrorsCount = safeParseInt(fields.minorErrorsCount) || 0;
        if (fields.minorAlertsCount !== undefined)         updateData.minorAlertsCount = safeParseInt(fields.minorAlertsCount) || 0;
        if (fields.minorCleanPagesCount !== undefined)     updateData.minorCleanPagesCount = safeParseFloat(fields.minorCleanPagesCount);
        if (fields.isGoalAchieved !== undefined)           updateData.isGoalAchieved = fields.isGoalAchieved;
        if (fields.quranicEventId !== undefined)           updateData.quranicEventId = safeParseInt(fields.quranicEventId);
        if (fields.stations !== undefined)                 updateData.stations = normalizeStationsForSave(fields.stations);

        const updated = await prisma.session.update({
            where: { id: parseInt(id) },
            data: updateData
        });

        return NextResponse.json(updated);
    } catch (error) {
        console.error('Session Update Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) return NextResponse.json({ error: 'Missing session id' }, { status: 400 });

        const session = await prisma.session.findUnique({
            where: { id: parseInt(id) }
        });

        if (!session) {
            return NextResponse.json({ error: 'الجلسة غير موجودة' }, { status: 404 });
        }

        // Security Check (HIGH-02): Only TEACHER or SUPERVISOR can delete sessions
        if (role === 'STUDENT') {
            return NextResponse.json({ error: 'غير مصرح للطلاب بحذف الجلسات' }, { status: 403 });
        } else if (role === 'TEACHER') {
            const hasAccess = await checkTeacherAccess(userId, session.studentId);
            if (!hasAccess) {
                return NextResponse.json({ error: 'غير مصرح لك بحذف هذه الجلسة' }, { status: 403 });
            }
        } else if (role !== 'SUPERVISOR') {
            return NextResponse.json({ error: 'دور غير صالح' }, { status: 403 });
        }

        await prisma.session.delete({ where: { id: parseInt(id) } });
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Session Delete Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
