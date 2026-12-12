import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';
import { canAccessFeature } from '@/app/lib/subscription';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const studentId = searchParams.get('studentId');
        const halaqaId = searchParams.get('halaqaId');
        const teacherId = searchParams.get('teacherId');
        const startDateStr = searchParams.get('startDate');
        const endDateStr = searchParams.get('endDate');
        const category = searchParams.get('category');

        let where = {};
        let allowedHalaqaIds = null;
        let myHalaqaIds = null;
        let allowedStudentIds = null;
        if (studentId) where.studentId = parseInt(studentId);
        
        if (startDateStr && endDateStr) {
            const startDate = new Date(startDateStr);
            startDate.setHours(0, 0, 0, 0);
            const endDate = new Date(endDateStr);
            endDate.setHours(23, 59, 59, 999);
            where.createdAt = {
                gte: startDate,
                lte: endDate
            };
        }

        if (category && category !== 'ALL') {
            where.category = category;
        }

        if (halaqaId) {
            const parsedHalaqaId = parseInt(halaqaId);
            const halaqaWithMerge = await prisma.halaqa.findUnique({
                where: { id: parsedHalaqaId },
                select: {
                    id: true,
                    mergedWithId: true,
                    mergedPartners: { select: { id: true } }
                }
            });
            allowedHalaqaIds = [parsedHalaqaId];
            if (halaqaWithMerge) {
                if (halaqaWithMerge.mergedWithId) allowedHalaqaIds.push(halaqaWithMerge.mergedWithId);
                if (halaqaWithMerge.mergedPartners) allowedHalaqaIds.push(...halaqaWithMerge.mergedPartners.map(p => p.id));
            }
            where.OR = [
                { student: { halaqaId: { in: allowedHalaqaIds } } },
                { family: { halaqaId: { in: allowedHalaqaIds } } }
            ];
        }
        
        if (teacherId) {
            // Find halaqas where this user is teacher or assistant, including merged partners
            const myHalaqas = await prisma.halaqa.findMany({
                where: {
                    OR: [
                        { teacherId: parseInt(teacherId) },
                        { assistants: { some: { id: parseInt(teacherId) } } }
                    ]
                },
                select: {
                    id: true,
                    mergedWithId: true,
                    mergedPartners: { select: { id: true } }
                }
            });
            const mergedWithIds = myHalaqas.filter(h => h.mergedWithId).map(h => h.mergedWithId);
            
            let parentHalaqas = [];
            if (mergedWithIds.length > 0) {
                parentHalaqas = await prisma.halaqa.findMany({
                    where: { id: { in: mergedWithIds } },
                    select: { id: true, mergedPartners: { select: { id: true } } }
                });
            }

            myHalaqaIds = [];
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

            // Find specific event assignments for this teacher
            const specificAssignments = await prisma.eventAssignment.findMany({
                where: {
                    teacherId: parseInt(teacherId),
                    event: { isActive: true }
                },
                select: { studentId: true }
            });
            allowedStudentIds = specificAssignments.map(a => a.studentId);

            const studentOrFilter = [
                { halaqaId: { in: myHalaqaIds } },
                { id: { in: allowedStudentIds } }
            ];
            
            // If where.OR already exists (e.g. from halaqaId), we intersect them using AND
            const currentOr = where.OR;
            const newOr = [
                { student: { OR: studentOrFilter } },
                { family: { halaqaId: { in: myHalaqaIds } } }
            ];
            
            if (currentOr) {
                where.AND = [
                    { OR: currentOr },
                    { OR: newOr }
                ];
                delete where.OR;
            } else {
                where.OR = newOr;
            }
        }

        const isAggregate = searchParams.get('aggregate') === 'true';

        if (isAggregate) {
            const groupBy = searchParams.get('groupBy');

            if (groupBy === 'family') {
                let familyWhere = {};
                if (halaqaId) {
                    familyWhere.halaqaId = { in: allowedHalaqaIds };
                } else if (teacherId) {
                    familyWhere.halaqaId = { in: myHalaqaIds };
                }

                const families = await prisma.family.findMany({
                    where: familyWhere,
                    include: {
                        students: {
                            select: { id: true, name: true }
                        }
                    }
                });

                // Get points grouped by student
                const studentSummary = await prisma.point.groupBy({
                    by: ['studentId', 'category'],
                    where: { ...where, studentId: { not: null } },
                    _sum: { amount: true },
                    _count: { id: true }
                });

                // Get points grouped by family (direct family points)
                const familySummary = await prisma.point.groupBy({
                    by: ['familyId', 'category'],
                    where: { ...where, familyId: { not: null }, studentId: null },
                    _sum: { amount: true },
                    _count: { id: true }
                });

                const studentPoints = {};
                studentSummary.forEach(item => {
                    if (!studentPoints[item.studentId]) {
                        studentPoints[item.studentId] = { totalPoints: 0, categories: {} };
                    }
                    studentPoints[item.studentId].totalPoints += item._sum.amount;
                    if (!studentPoints[item.studentId].categories[item.category]) {
                        studentPoints[item.studentId].categories[item.category] = 0;
                    }
                    studentPoints[item.studentId].categories[item.category] += item._sum.amount;
                });
                
                const directFamilyPoints = {};
                familySummary.forEach(item => {
                    if (!directFamilyPoints[item.familyId]) {
                        directFamilyPoints[item.familyId] = { totalPoints: 0, categories: {} };
                    }
                    directFamilyPoints[item.familyId].totalPoints += item._sum.amount;
                    if (!directFamilyPoints[item.familyId].categories[item.category]) {
                        directFamilyPoints[item.familyId].categories[item.category] = 0;
                    }
                    directFamilyPoints[item.familyId].categories[item.category] += item._sum.amount;
                });

                const familyLeaderboard = families.map(f => {
                    let totalPoints = 0;
                    const categories = {};
                    f.students.forEach(s => {
                        const pts = studentPoints[s.id];
                        if (pts) {
                            totalPoints += pts.totalPoints;
                            Object.entries(pts.categories).forEach(([cat, amt]) => {
                                categories[cat] = (categories[cat] || 0) + amt;
                            });
                        }
                    });
                    
                    // Add direct family points
                    const directPts = directFamilyPoints[f.id];
                    if (directPts) {
                        totalPoints += directPts.totalPoints;
                        Object.entries(directPts.categories).forEach(([cat, amt]) => {
                            categories[cat] = (categories[cat] || 0) + amt;
                        });
                    }

                    return {
                        id: f.id,
                        name: f.name,
                        totalPoints,
                        categories,
                        students: f.students.map(s => ({
                            id: s.id,
                            name: s.name,
                            totalPoints: studentPoints[s.id]?.totalPoints || 0
                        }))
                    };
                }).sort((a, b) => b.totalPoints - a.totalPoints);

                return NextResponse.json(familyLeaderboard);
            }

            // Server-side aggregation for leaderboard
            const summary = await prisma.point.groupBy({
                by: ['studentId', 'category'],
                where,
                _sum: { amount: true },
                _count: { id: true }
            });

            // Get student names for the summary
            let studentWhere = {};
            if (halaqaId && allowedHalaqaIds) {
                studentWhere.halaqaId = { in: allowedHalaqaIds };
            } else if (teacherId && myHalaqaIds) {
                studentWhere.OR = [
                    { halaqaId: { in: myHalaqaIds } },
                    { id: { in: allowedStudentIds } }
                ];
            } else {
                studentWhere = where.student || {};
            }

            const students = await prisma.student.findMany({
                where: studentWhere,
                select: { id: true, name: true, avatar: true }
            });

            const studentMap = {};
            students.forEach(s => {
                studentMap[s.id] = { 
                    id: s.id, 
                    name: s.name, 
                    avatar: s.avatar || null,
                    totalPoints: 0, 
                    scansCount: 0, 
                    categories: {} 
                };
            });

            summary.forEach(item => {
                if (studentMap[item.studentId]) {
                    studentMap[item.studentId].totalPoints += item._sum.amount;
                    studentMap[item.studentId].scansCount += item._count.id;
                    studentMap[item.studentId].categories[item.category] = item._sum.amount;
                }
            });

            const result = Object.values(studentMap).sort((a, b) => b.totalPoints - a.totalPoints);
            return NextResponse.json(result);
        }

        const points = await prisma.point.findMany({
            where,
            include: {
                family: {
                    select: {
                        id: true,
                        name: true,
                        halaqaId: true
                    }
                },
                student: {
                    select: { 
                        id: true,
                        name: true,
                        family: {
                            select: {
                                id: true,
                                name: true
                            }
                        },
                        halaqa: {
                            select: {
                                id: true,
                                teacherId: true,
                                name: true
                            }
                        }
                    }
                },
                teacher: {
                    select: { name: true }
                },
                observerStudent: {
                    select: { name: true }
                }
            },
            orderBy: { createdAt: 'desc' },
            ...(studentId || (startDateStr && endDateStr) ? {} : { take: 100 }) // Only limit the general feed; date-filtered or student-filtered queries return all
        });

        return NextResponse.json(points);
    } catch (error) {
        console.error("GET Points Error:", error);
        return NextResponse.json({ error: 'Failed to fetch points' }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const role = request.headers.get('x-user-role');
        const userId = parseInt(request.headers.get('x-user-id'));
        const mosqueId = request.headers.get('x-mosque-id') || 1;

        const hasPointsAccess = await canAccessFeature(prisma, mosqueId, 'allowsPoints');
        if (!hasPointsAccess) {
            return NextResponse.json(
                { error: 'نظام النقاط متاح في الباقة المتقدمة وما فوق. يرجى ترقية باقة المسجد للاستفادة من الميزة 🪙' },
                { status: 403 }
            );
        }

        const body = await request.json();
        const { studentId, familyId, amount, reason, category } = body;

        if ((!studentId && !familyId) || !amount || !reason || !category) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        if (familyId) {
            if (role !== 'TEACHER' && role !== 'SUPERVISOR') {
                return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
            }

            const family = await prisma.family.findUnique({
                where: { id: parseInt(familyId) },
                include: { halaqa: true }
            });

            if (!family) {
                return NextResponse.json({ error: 'الأسرة غير موجودة' }, { status: 404 });
            }

            if (family.halaqa && family.halaqa.pointsEnabled === false) {
                return NextResponse.json({ error: 'نظام النقاط معطل لهذه الحلقة' }, { status: 403 });
            }

            const createdPoint = await prisma.point.create({
                data: {
                    family: { connect: { id: parseInt(familyId) } },
                    amount: parseInt(amount),
                    reason,
                    category,
                    ...(role === 'TEACHER' || role === 'SUPERVISOR' ? { teacher: { connect: { id: userId } } } : {})
                }
            });

            return NextResponse.json({ message: 'Success', id: createdPoint.id, familyId });
        }

        // Security check: Verify if points activity is enabled for the student's halaqa
        const student = await prisma.student.findUnique({
            where: { id: parseInt(studentId) },
            include: { halaqa: true }
        });

        if (student?.halaqa && student.halaqa.pointsEnabled === false) {
            return NextResponse.json({ error: `نشاط النقاط متوقف حالياً لحلقة ${student.halaqa.name}` }, { status: 403 });
        }

        if (role === 'STUDENT') {
            const callerStudent = await prisma.student.findUnique({ 
                where: { id: userId },
                include: { halaqa: { include: { mergedPartners: true, mergedWith: true } } }
            });
            if (!callerStudent?.canAwardPoints) {
                return NextResponse.json({ error: 'غير مصرح لك بإضافة النقاط' }, { status: 403 });
            }
            
            const allowedHalaqaIds = [callerStudent.halaqaId];
            if (callerStudent.halaqa?.mergedWithId) allowedHalaqaIds.push(callerStudent.halaqa.mergedWithId);
            if (callerStudent.halaqa?.mergedPartners) allowedHalaqaIds.push(...callerStudent.halaqa.mergedPartners.map(p => p.id));

            if (!allowedHalaqaIds.includes(student.halaqaId)) {
                return NextResponse.json({ error: 'لا يمكنك إضافة نقاط لطلاب خارج حلقتك' }, { status: 403 });
            }
            if (userId === parseInt(studentId)) {
                return NextResponse.json({ error: 'لا يمكنك إضافة نقاط لنفسك' }, { status: 403 });
            }
        } else if (role !== 'TEACHER' && role !== 'SUPERVISOR') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const point = await prisma.point.create({
            data: {
                student: { connect: { id: parseInt(studentId) } },
                amount: parseInt(amount),
                reason,
                category,
                ...(role === 'TEACHER' || role === 'SUPERVISOR' ? { teacher: { connect: { id: userId } } } : {}),
                ...(role === 'STUDENT' ? { observerStudent: { connect: { id: userId } } } : {})
            }
        });

        return NextResponse.json(point);
    } catch (error) {
        console.error("POST Point Error:", error);
        return NextResponse.json({ error: 'Failed to award points' }, { status: 500 });
    }
}

export async function DELETE(request) {
    try {
        const { searchParams } = new URL(request.url);
        const halaqaId = searchParams.get('halaqaId');
        const halaqaIdsStr = searchParams.get('halaqaIds');
        const teacherId = searchParams.get('teacherId');
        const pointId = searchParams.get('pointId');
        const pointIdsStr = searchParams.get('pointIds');
        const fromDate = searchParams.get('fromDate');
        const toDate = searchParams.get('toDate');

        if (pointIdsStr) {
            const ids = pointIdsStr.split(',').map(id => parseInt(id)).filter(id => !isNaN(id));
            if (ids.length > 0) {
                const result = await prisma.point.deleteMany({
                    where: { id: { in: ids } }
                });
                return NextResponse.json({ message: `Successfully deleted ${result.count} points`, count: result.count, deleted: result.count });
            }
        }

        if (pointId) {
            await prisma.point.delete({
                where: { id: parseInt(pointId) }
            });
            return NextResponse.json({ message: 'Point deleted successfully', count: 1, deleted: 1 });
        }

        let targetHalaqaIds = [];

        if (halaqaIdsStr) {
            targetHalaqaIds = halaqaIdsStr
                .split(',')
                .map(id => parseInt(id.trim()))
                .filter(id => !isNaN(id));
        } else if (halaqaId && halaqaId !== 'all') {
            const parsedHalaqaId = parseInt(halaqaId);
            if (!isNaN(parsedHalaqaId)) {
                targetHalaqaIds = [parsedHalaqaId];
            }
        } else if (teacherId) {
            const myHalaqas = await prisma.halaqa.findMany({
                where: {
                    OR: [
                        { teacherId: parseInt(teacherId) },
                        { assistants: { some: { id: parseInt(teacherId) } } }
                    ]
                },
                select: {
                    id: true,
                    mergedWithId: true,
                    mergedPartners: { select: { id: true } }
                }
            });
            const mergedWithIds = myHalaqas.filter(h => h.mergedWithId).map(h => h.mergedWithId);
            let parentHalaqas = [];
            if (mergedWithIds.length > 0) {
                parentHalaqas = await prisma.halaqa.findMany({
                    where: { id: { in: mergedWithIds } },
                    select: { id: true, mergedPartners: { select: { id: true } } }
                });
            }
            myHalaqas.forEach(h => {
                targetHalaqaIds.push(h.id);
                if (h.mergedWithId) targetHalaqaIds.push(h.mergedWithId);
                if (h.mergedPartners) targetHalaqaIds.push(...h.mergedPartners.map(p => p.id));
            });
            parentHalaqas.forEach(p => {
                targetHalaqaIds.push(p.id);
                if (p.mergedPartners) targetHalaqaIds.push(...p.mergedPartners.map(mp => mp.id));
            });
            targetHalaqaIds = [...new Set(targetHalaqaIds)];
        }

        if (targetHalaqaIds.length === 0) {
            return NextResponse.json({ error: 'Missing halaqaId, teacherId, or pointId' }, { status: 400 });
        }

        const where = {
            OR: [
                { student: { halaqaId: { in: targetHalaqaIds } } },
                { family: { halaqaId: { in: targetHalaqaIds } } }
            ]
        };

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

        // Permanently delete matching points (both student and family points) from the database
        const result = await prisma.point.deleteMany({ where });

        return NextResponse.json({ 
            message: `Successfully deleted ${result.count} points`, 
            count: result.count,
            deleted: result.count
        });
    } catch (error) {
        console.error("DELETE Point Error:", error);
        return NextResponse.json({ error: 'Failed to delete points' }, { status: 500 });
    }
}
