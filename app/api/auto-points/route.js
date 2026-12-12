import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';
import { canAccessFeature } from '@/app/lib/subscription';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const halaqaId = searchParams.get('halaqaId');
        const halaqaIdsStr = searchParams.get('halaqaIds');
        const studentId = searchParams.get('studentId');
        const aggregate = searchParams.get('aggregate');
        const startDateStr = searchParams.get('startDate');
        const endDateStr = searchParams.get('endDate');
        
        let where = {};
        
        if (halaqaIdsStr) {
            const ids = halaqaIdsStr.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));
            if (ids.length > 0) {
                where.student = { halaqaId: { in: ids } };
            }
        } else if (halaqaId && halaqaId !== 'all') {
            where.student = { halaqaId: parseInt(halaqaId) };
        }
        
        if (studentId) {
            where.studentId = parseInt(studentId);
        }

        const typesStr = searchParams.get('types');

        if (startDateStr && endDateStr) {
            const startDate = new Date(startDateStr);
            startDate.setHours(0, 0, 0, 0);
            const endDate = new Date(endDateStr);
            endDate.setHours(23, 59, 59, 999);
            where.createdAt = { gte: startDate, lte: endDate };
        }

        if (typesStr) {
            const typesArr = typesStr.split(',');
            const typeConditions = [];
            
            // Check for exact keywords or amount criteria based on what front-end sends
            if (typesArr.includes('positive')) typeConditions.push({ amount: { gt: 0 } });
            if (typesArr.includes('negative')) typeConditions.push({ amount: { lt: 0 } });
            if (typesArr.includes('attendance')) typeConditions.push({ reason: { contains: 'حضور' } });
            if (typesArr.includes('late')) typeConditions.push({ reason: { contains: 'تأخر' } });
            if (typesArr.includes('absent')) typeConditions.push({ reason: { contains: 'غياب' } });
            if (typesArr.includes('hifz')) typeConditions.push({ reason: { contains: 'حفظ' } });
            if (typesArr.includes('murajaah')) typeConditions.push({ reason: { contains: 'مراجعة' } });
            
            // Custom criteria filters (e.g. اللباس, التجهيز)
            const standardTypes = ['positive', 'negative', 'attendance', 'late', 'absent', 'hifz', 'murajaah'];
            typesArr.forEach(t => {
                if (t && !standardTypes.includes(t)) {
                    try {
                        typeConditions.push({ reason: { contains: decodeURIComponent(t) } });
                    } catch (e) {
                        typeConditions.push({ reason: { contains: t } });
                    }
                }
            });
            
            if (typeConditions.length > 0) {
                where.OR = typeConditions;
            }
        }

        // If aggregate is true, we want a leaderboard sum per student
        if (aggregate === 'true') {
            const grouped = await prisma.autoPoint.groupBy({
                by: ['studentId'],
                where,
                _sum: { amount: true },
                orderBy: { _sum: { amount: 'desc' } }
            });

            // Fetch student details and streak history for the leaderboard
            const studentIds = grouped.map(g => g.studentId);
            const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
            
            const students = await prisma.student.findMany({
                where: { id: { in: studentIds } },
                select: { 
                    id: true, 
                    name: true, 
                    avatar: true, 
                    halaqaId: true, 
                    familyId: true, 
                    family: { select: { name: true } },
                    halaqa: { select: { id: true, name: true, streakCriteria: true } },
                    attendance: {
                        where: {
                            date: { gte: ninetyDaysAgo },
                            status: { in: ['PRESENT', 'حاضر'] }
                        },
                        select: { date: true, status: true }
                    },
                    sessions: {
                        where: {
                            date: { gte: ninetyDaysAgo }
                        },
                        select: { date: true, isGoalAchieved: true }
                    }
                }
            });

            const result = grouped.map(g => {
                const student = students.find(s => s.id === g.studentId);
                
                // Calculate streak for student
                let streak = 0;
                if (student) {
                    const criteria = student.halaqa?.streakCriteria || 'ATTENDANCE_AND_DAILY_TARGET';
                    const attendedDates = (student.attendance || []).map(a => new Date(a.date).toDateString());
                    const fullSessionDates = (student.sessions || []).filter(s => s.isGoalAchieved === true).map(s => new Date(s.date).toDateString());
                    const anySessionDates = (student.sessions || []).map(s => new Date(s.date).toDateString());

                    let rawValidDates = [];
                    if (criteria === 'ATTENDANCE_ONLY') {
                        rawValidDates = attendedDates;
                    } else if (criteria === 'DAILY_TARGET_ONLY') {
                        rawValidDates = fullSessionDates;
                    } else if (criteria === 'ATTENDANCE_AND_ANY_RECITATION') {
                        rawValidDates = attendedDates.filter(d => anySessionDates.includes(d));
                    } else {
                        rawValidDates = attendedDates.filter(d => fullSessionDates.includes(d));
                    }

                    const validDates = [...new Set(rawValidDates)].sort((a, b) => new Date(b) - new Date(a));
                    if (validDates.length > 0) {
                        let currentDate = new Date();
                        currentDate.setHours(0, 0, 0, 0);
                        for (let i = 0; i < 90; i++) {
                            let dateStr = currentDate.toDateString();
                            let dayOfWeek = currentDate.getDay();
                            let isWeekend = dayOfWeek === 4 || dayOfWeek === 5 || dayOfWeek === 6;
                            if (validDates.includes(dateStr)) {
                                streak++;
                            } else if (!isWeekend && i !== 0) {
                                break;
                            }
                            currentDate.setDate(currentDate.getDate() - 1);
                        }
                    }
                }

                return {
                    id: g.studentId, // Ensure we return id for compatibility
                    name: student?.name || 'طالب غير معروف',
                    studentId: g.studentId,
                    studentName: student?.name || 'طالب غير معروف',
                    avatar: student?.avatar || null,
                    family: student?.family,
                    halaqaId: student?.halaqaId,
                    halaqaName: student?.halaqa?.name || null,
                    totalPoints: g._sum.amount || 0,
                    streak: streak
                };
            }).filter(item => item.totalPoints !== 0).sort((a, b) => b.totalPoints - a.totalPoints);

            return NextResponse.json(result);
        }

        // Otherwise return raw history log
        const autoPoints = await prisma.autoPoint.findMany({
            where,
            include: {
                student: {
                    select: { 
                        id: true, 
                        name: true, 
                        halaqaId: true,
                        halaqa: { select: { id: true, name: true } }
                    }
                },
                teacher: {
                    select: { id: true, name: true }
                }
            },
            orderBy: { createdAt: 'desc' },
            take: 500 // limit to recent for history
        });

        return NextResponse.json(autoPoints);
    } catch (error) {
        console.error('Error fetching auto points:', error);
        return NextResponse.json({ error: 'Failed to fetch auto points' }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const mosqueId = request.headers.get('x-mosque-id') || 1;
        const hasAutoPointsAccess = await canAccessFeature(prisma, mosqueId, 'allowsAutoPoints');
        if (!hasAutoPointsAccess) {
            return NextResponse.json(
                { error: 'نظام النقاط التلقائية متاح في الباقة المتقدمة وما فوق 🤖' },
                { status: 403 }
            );
        }

        const body = await request.json();
        const { points } = body; // Array of { studentId, amount, reason, teacherId, createdAt }

        if (!Array.isArray(points) || points.length === 0) {
            return NextResponse.json({ error: 'Valid points array is required' }, { status: 400 });
        }

        // Fetch halaqas of students to determine which ones have merge enabled
        const studentIds = [...new Set(points.map(p => parseInt(p.studentId)).filter(id => !isNaN(id)))];
        const students = await prisma.student.findMany({
            where: { id: { in: studentIds } },
            select: {
                id: true,
                halaqaId: true,
                familyId: true,
                mosqueId: true,
                halaqa: {
                    select: {
                        id: true,
                        autoPointSetting: {
                            select: { isMergedWithPoints: true }
                        }
                    }
                }
            }
        });

        const studentMap = new Map();
        students.forEach(s => studentMap.set(s.id, s));

        // 1. Create auto points in AutoPoint table
        const createdAutoPoints = await prisma.$transaction(
            points.map(p => {
                const pointDate = p.createdAt ? new Date(p.createdAt) : new Date();
                return prisma.autoPoint.create({
                    data: {
                        studentId: parseInt(p.studentId),
                        amount: parseInt(p.amount),
                        reason: p.reason,
                        teacherId: p.teacherId ? parseInt(p.teacherId) : null,
                        createdAt: pointDate
                    }
                });
            })
        );

        // 2. For students whose halaqa has isMergedWithPoints === true, sync to Point table
        const pointsToSync = [];
        createdAutoPoints.forEach(ap => {
            const studentInfo = studentMap.get(ap.studentId);
            const isMerged = studentInfo?.halaqa?.autoPointSetting?.isMergedWithPoints === true;

            if (isMerged) {
                let category = 'ATTENDANCE';
                if (ap.reason?.includes('حفظ') || ap.reason?.includes('مراجعة')) {
                    category = 'QURAN';
                } else if (ap.reason?.includes('تقييم مخصص') || ap.reason?.includes('مخصص')) {
                    category = 'BEHAVIOR';
                }

                pointsToSync.push(
                    prisma.point.create({
                        data: {
                            studentId: ap.studentId,
                            familyId: studentInfo?.familyId || null,
                            amount: ap.amount,
                            reason: ap.reason,
                            category,
                            teacherId: ap.teacherId,
                            createdAt: ap.createdAt,
                            mosqueId: ap.mosqueId || studentInfo?.mosqueId || 1,
                            autoPointId: ap.id
                        }
                    })
                );
            }
        });

        if (pointsToSync.length > 0) {
            await prisma.$transaction(pointsToSync);
        }

        return NextResponse.json({ success: true, count: points.length });
    } catch (error) {
        console.error('Error creating auto points:', error);
        return NextResponse.json({ error: 'Failed to create auto points' }, { status: 500 });
    }
}

export async function DELETE(request) {
    try {
        const { searchParams } = new URL(request.url);
        const halaqaId = searchParams.get('halaqaId');
        const studentId = searchParams.get('studentId');
        const fromDate = searchParams.get('fromDate');
        const toDate = searchParams.get('toDate');

        if (!halaqaId && !studentId) {
            return NextResponse.json({ error: 'halaqaId or studentId is required' }, { status: 400 });
        }

        let where = {};
        if (halaqaId) {
            where.student = { halaqaId: parseInt(halaqaId) };
        }
        if (studentId) {
            where.studentId = parseInt(studentId);
        }

        if (fromDate || toDate) {
            where.createdAt = {};
            if (fromDate) {
                const parsedFrom = new Date(fromDate);
                if (!isNaN(parsedFrom.getTime())) {
                    where.createdAt.gte = parsedFrom;
                }
            }
            if (toDate) {
                const parsedTo = new Date(toDate);
                if (!isNaN(parsedTo.getTime())) {
                    where.createdAt.lte = parsedTo;
                }
            }
        }

        // Deleting from autoPoint cascades to point via autoPointId.
        // Also delete any unlinked points created previously with reason "رصد آلي" or "تقييم مخصص"
        let pointWhere = {};
        if (halaqaId) pointWhere.student = { halaqaId: parseInt(halaqaId) };
        if (studentId) pointWhere.studentId = parseInt(studentId);
        if (where.createdAt) pointWhere.createdAt = where.createdAt;
        pointWhere.OR = [
            { reason: { contains: 'رصد آلي' } },
            { reason: { contains: 'تقييم مخصص' } }
        ];

        const [autoRes] = await Promise.all([
            prisma.autoPoint.deleteMany({ where }),
            prisma.point.deleteMany({ where: pointWhere })
        ]);

        return NextResponse.json({ success: true, deleted: autoRes.count });
    } catch (error) {
        console.error('Error resetting auto points:', error);
        return NextResponse.json({ error: 'Failed to reset auto points' }, { status: 500 });
    }
}
