import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        // Simple security check (Secret Key passed in query or headers)
        const { searchParams } = new URL(request.url);
        const secret = searchParams.get('secret');
        const expectedSecret = process.env.CRON_SECRET || 'quran-platform-secret-123';

        if (secret !== expectedSecret) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // 1. Find all students that have uncompleted entries BEFORE today
        const studentsWithDelays = await prisma.studyPlanEntry.groupBy({
            by: ['studentId'],
            where: {
                isCompleted: false,
                date: { lt: today }
            }
        });

        const studentIds = studentsWithDelays.map(s => s.studentId);
        if (studentIds.length === 0) {
            return NextResponse.json({ success: true, message: 'لا توجد خطط متأخرة لترحيلها.' });
        }

        // Active days rule (0=Sun, 1=Mon, 2=Tue, 3=Wed)
        const allowedPlanDays = [0, 1, 2, 3]; 
        const getNextActiveDate = (date) => {
            const d = new Date(date);
            let safety = 0;
            while (!allowedPlanDays.includes(d.getDay()) && safety < 100) {
                d.setDate(d.getDate() + 1);
                safety++;
            }
            return d;
        };

        const results = {
            studentsProcessed: studentIds.length,
            entriesShifted: 0
        };

        // 2. Process each student independently
        for (const studentId of studentIds) {
            // Get all pending entries for this student (past and future) ordered by date
            const pendingEntries = await prisma.studyPlanEntry.findMany({
                where: {
                    studentId: studentId,
                    isCompleted: false,
                },
                orderBy: { date: 'asc' }
            });

            if (pendingEntries.length === 0) continue;

            // Extract unique dates
            const uniqueDates = [...new Set(pendingEntries.map(e => new Date(e.date).getTime()))].sort((a, b) => a - b);
            
            // Calculate missed days (dates < today)
            const missedDates = uniqueDates.filter(t => t < today.getTime());
            const missedDaysCount = missedDates.length;

            if (missedDaysCount > 0) {
                // Update student delayedDaysCount
                await prisma.student.update({
                    where: { id: studentId },
                    data: { delayedDaysCount: { increment: missedDaysCount } }
                });
            }

            // Map old dates to new dates starting from TODAY (if active) or next active day
            let currentDate = new Date(today);
            currentDate = getNextActiveDate(currentDate);

            const dateMapping = new Map();
            for (const oldTime of uniqueDates) {
                dateMapping.set(oldTime, new Date(currentDate));
                // Move to next day for the next iteration
                currentDate.setDate(currentDate.getDate() + 1);
                currentDate = getNextActiveDate(currentDate);
            }

            // Update entries in database
            const updatePromises = pendingEntries.map(entry => {
                const oldTime = new Date(entry.date).getTime();
                const newDate = dateMapping.get(oldTime);
                if (newDate) {
                    return prisma.studyPlanEntry.update({
                        where: { id: entry.id },
                        data: { date: newDate }
                    });
                }
                return Promise.resolve();
            });

            await Promise.all(updatePromises);
            results.entriesShifted += pendingEntries.length;
        }

        return NextResponse.json({ 
            success: true, 
            message: 'تم ترحيل المتأخرات وحساب أيام التأخير بنجاح.',
            results
        });

    } catch (error) {
        console.error('Auto-shift CRON error:', error);
        return NextResponse.json({ success: false, error: 'حدث خطأ أثناء الترحيل التلقائي.' }, { status: 500 });
    }
}
