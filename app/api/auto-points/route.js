import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const halaqaId = searchParams.get('halaqaId');
        const studentId = searchParams.get('studentId');
        const aggregate = searchParams.get('aggregate');
        
        let where = {};
        
        if (halaqaId) {
            where.student = { halaqaId: parseInt(halaqaId) };
        }
        
        if (studentId) {
            where.studentId = parseInt(studentId);
        }

        // If aggregate is true, we want a leaderboard sum per student
        if (aggregate === 'true') {
            const grouped = await prisma.autoPoint.groupBy({
                by: ['studentId'],
                where,
                _sum: { amount: true },
                orderBy: { _sum: { amount: 'desc' } }
            });

            // Fetch student details for the leaderboard
            const studentIds = grouped.map(g => g.studentId);
            const students = await prisma.student.findMany({
                where: { id: { in: studentIds } },
                select: { id: true, name: true, avatar: true, halaqaId: true, familyId: true, family: { select: { name: true } } }
            });

            const result = grouped.map(g => {
                const student = students.find(s => s.id === g.studentId);
                return {
                    id: g.studentId, // Ensure we return id for compatibility
                    name: student?.name || 'طالب غير معروف',
                    studentId: g.studentId,
                    studentName: student?.name || 'طالب غير معروف',
                    avatar: student?.avatar || null,
                    family: student?.family,
                    totalPoints: g._sum.amount || 0
                };
            }).filter(item => item.totalPoints !== 0).sort((a, b) => b.totalPoints - a.totalPoints);

            return NextResponse.json(result);
        }

        // Otherwise return raw history log
        const autoPoints = await prisma.autoPoint.findMany({
            where,
            include: {
                student: {
                    select: { id: true, name: true, halaqaId: true }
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
        const body = await request.json();
        const { points } = body; // Array of { studentId, amount, reason }

        if (!Array.isArray(points) || points.length === 0) {
            return NextResponse.json({ error: 'Valid points array is required' }, { status: 400 });
        }

        const createdPoints = await prisma.$transaction(
            points.map(p => 
                prisma.autoPoint.create({
                    data: {
                        studentId: parseInt(p.studentId),
                        amount: parseInt(p.amount),
                        reason: p.reason,
                        teacherId: p.teacherId ? parseInt(p.teacherId) : null
                    }
                })
            )
        );

        return NextResponse.json({ success: true, count: createdPoints.length });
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

        const { count } = await prisma.autoPoint.deleteMany({ where });

        return NextResponse.json({ success: true, deleted: count });
    } catch (error) {
        console.error('Error resetting auto points:', error);
        return NextResponse.json({ error: 'Failed to reset auto points' }, { status: 500 });
    }
}
