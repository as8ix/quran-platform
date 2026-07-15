import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const halaqaId = searchParams.get('halaqaId');
        const dateParam = searchParams.get('date');
        const mergedIds = searchParams.get('mergedIds');

        if (!halaqaId) {
            return NextResponse.json({ error: 'halaqaId is required' }, { status: 400 });
        }

        const halaqaIds = [parseInt(halaqaId)];
        if (mergedIds) {
            mergedIds.split(',').forEach(id => {
                if (id) halaqaIds.push(parseInt(id));
            });
        }

        // Get today's or custom date's start and end boundaries
        let today = new Date();
        if (dateParam) {
            today = new Date(dateParam);
        }
        today.setHours(0, 0, 0, 0);
        
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        // Fetch today's attendance for these halaqas
        const attendances = await prisma.attendance.findMany({
            where: {
                student: {
                    halaqaId: { in: halaqaIds }
                },
                date: {
                    gte: today,
                    lt: tomorrow
                },
                status: 'PRESENT' // Only present students (not late, not absent, not excused)
            },
            select: { studentId: true }
        });

        // Fetch today's sessions (Werd) for these halaqas
        const sessions = await prisma.session.findMany({
            where: {
                student: {
                    halaqaId: { in: halaqaIds }
                },
                date: {
                    gte: today,
                    lt: tomorrow
                },
                isGoalAchieved: true // Only students who achieved their goal
            },
            select: { studentId: true }
        });

        const attendanceEligibleIds = attendances.map(a => a.studentId);
        const goalEligibleIds = sessions.map(s => s.studentId);

        return NextResponse.json({
            attendanceEligibleIds,
            goalEligibleIds
        });
    } catch (error) {
        console.error('Error fetching wheel eligibility:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
