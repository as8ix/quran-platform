import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getSessionPagesBreakdown } from '@/app/utils/quranUtils';

export async function GET(request, { params }) {
    try {
        const { id } = await params;
        const halaqaId = parseInt(id, 10);

        if (isNaN(halaqaId)) {
            return NextResponse.json({ error: 'معرف حلقة غير صالح' }, { status: 400 });
        }

        const url = new URL(request.url);
        const period = url.searchParams.get('period') || 'today';

        const now = new Date();
        const startOfDay = new Date(now);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(now);
        endOfDay.setHours(23, 59, 59, 999);

        let startOfCurrent, endOfCurrent, startOfPrevious, endOfPrevious;

        if (period === 'month') {
            startOfCurrent = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
            endOfCurrent = endOfDay;
            startOfPrevious = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
            endOfPrevious = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        } else if (period === 'week') {
            const dayOfWeek = now.getDay(); // 0 is Sunday
            const diffToSunday = dayOfWeek === 0 ? 0 : dayOfWeek; 
            startOfCurrent = new Date(startOfDay);
            startOfCurrent.setDate(startOfDay.getDate() - diffToSunday);
            endOfCurrent = endOfDay;

            startOfPrevious = new Date(startOfCurrent);
            startOfPrevious.setDate(startOfPrevious.getDate() - 7);
            endOfPrevious = new Date(startOfCurrent);
            endOfPrevious.setDate(endOfPrevious.getDate() - 1);
            endOfPrevious.setHours(23, 59, 59, 999);
        } else {
            // today
            startOfCurrent = startOfDay;
            endOfCurrent = endOfDay;
            startOfPrevious = new Date(startOfDay);
            startOfPrevious.setDate(startOfDay.getDate() - 1);
            endOfPrevious = new Date(endOfDay);
            endOfPrevious.setDate(endOfDay.getDate() - 1);
            endOfPrevious.setHours(23, 59, 59, 999);
        }

        // 1. Fetch Students in Halaqa
        const students = await prisma.student.findMany({
            where: { halaqaId },
            select: { id: true, name: true }
        });
        
        const totalStudents = students.length;
        const studentIds = students.map(s => s.id);

        if (totalStudents === 0) {
            return NextResponse.json({
                activeStudents: { count: 0, trend: 0 },
                attendanceRate: { rate: 0, trend: 0 },
                totalAchievement: 0,
                learningHours: 0,
                recentActivity: []
            });
        }

        // 2. Fetch Today's and Yesterday's data
        const [
            currentSessions, previousSessions,
            currentAttendances, previousAttendances,
            currentPoints
        ] = await Promise.all([
            prisma.session.findMany({
                where: { studentId: { in: studentIds }, date: { gte: startOfCurrent, lte: endOfCurrent } },
                include: { student: { select: { name: true } } }
            }),
            prisma.session.findMany({
                where: { studentId: { in: studentIds }, date: { gte: startOfPrevious, lte: endOfPrevious } }
            }),
            prisma.attendance.findMany({
                where: { studentId: { in: studentIds }, date: { gte: startOfCurrent, lte: endOfCurrent } },
                include: { student: { select: { name: true } } }
            }),
            prisma.attendance.findMany({
                where: { studentId: { in: studentIds }, date: { gte: startOfPrevious, lte: endOfPrevious } }
            }),
            prisma.point.findMany({
                where: { studentId: { in: studentIds }, createdAt: { gte: startOfCurrent, lte: endOfCurrent } },
                include: { student: { select: { name: true } } }
            })
        ]);

        // 3. Calculate Active Students (Unique students in the period)
        const currentActiveIds = new Set([
            ...currentAttendances.filter(a => a.status === 'PRESENT').map(a => a.studentId),
            ...currentSessions.map(s => s.studentId)
        ]);
        const previousActiveIds = new Set([
            ...previousAttendances.filter(a => a.status === 'PRESENT').map(a => a.studentId),
            ...previousSessions.map(s => s.studentId)
        ]);

        const activeCount = currentActiveIds.size;
        const previousActiveCount = previousActiveIds.size;
        
        let activeTrend = 0;
        if (previousActiveCount > 0) {
            activeTrend = Math.round(((activeCount - previousActiveCount) / previousActiveCount) * 100);
        } else if (activeCount > 0) {
            activeTrend = 100; // 100% increase if yesterday was 0 and today > 0
        }

        // 4. Calculate Attendance Rate
        const currentPresent = currentAttendances.filter(a => a.status === 'PRESENT').length;
        const previousPresent = previousAttendances.filter(a => a.status === 'PRESENT').length;
        const currentTotalAttendances = currentAttendances.length;
        const previousTotalAttendances = previousAttendances.length;

        const attendanceRate = currentTotalAttendances > 0 ? Math.round((currentPresent / currentTotalAttendances) * 100) : 0;
        const previousAttendanceRate = previousTotalAttendances > 0 ? Math.round((previousPresent / previousTotalAttendances) * 100) : 0;
        
        const attendanceTrend = attendanceRate - previousAttendanceRate;

        // 5. Calculate Total Achievement (Sum of Pages ONLY)
        let totalAchievement = Math.round(currentSessions.reduce((sum, s) => sum + (s.pagesCount || 0), 0));

        // 6. Calculate Learning Hours based on actual time between Maghrib and Isha in Jeddah
        let sessionDurationHours = 1.5; // Default fallback
        try {
            const prayerRes = await fetch('https://api.aladhan.com/v1/timingsByCity?city=Jeddah&country=Saudi%20Arabia&method=4', {
                next: { revalidate: 3600 * 12 } // Cache for 12 hours
            });
            if (prayerRes.ok) {
                const prayerData = await prayerRes.json();
                const maghribStr = prayerData.data.timings.Maghrib;
                const ishaStr = prayerData.data.timings.Isha;
                
                const [mH, mM] = maghribStr.split(':').map(Number);
                const [iH, iM] = ishaStr.split(':').map(Number);
                
                const maghribMinutes = (mH * 60) + mM;
                const ishaMinutes = (iH * 60) + iM;
                
                let diffMinutes = ishaMinutes - maghribMinutes;
                if (diffMinutes < 0) diffMinutes += (24 * 60); // handle past midnight theoretically
                
                sessionDurationHours = diffMinutes / 60;
            }
        } catch (error) {
            console.error("Error fetching prayer times:", error);
        }

        const activeRecords = new Set([
            ...currentAttendances.filter(a => a.status === 'PRESENT').map(a => `${a.studentId}_${a.date.toISOString().split('T')[0]}`),
            ...currentSessions.map(s => `${s.studentId}_${s.date.toISOString().split('T')[0]}`)
        ]);
        const totalActiveRecords = activeRecords.size;

        const learningHours = Number((totalActiveRecords * sessionDurationHours).toFixed(1));

        // 7. Format Recent Activity
        const allActivities = [];

        // Add Sessions
        currentSessions.forEach(s => {
            const b = getSessionPagesBreakdown(s);
            const parts = [];
            if (s.hifzSurah && s.isFinishedSurah) {
                parts.push(`أتم حفظ سورة ${s.hifzSurah} كاملاً`);
            } else if (s.hifzSurah) {
                parts.push(`حفظ ${b.hifzPages} ص من سورة ${s.hifzSurah}`);
            }
            if (b.hasPrimaryMajor) {
                parts.push(`مراجعة كبرى ${b.primaryMajorPages} ص من سورة ${s.murajaahFromSurah}`);
            }
            if (b.hasStations) {
                parts.push(`${b.stationsList.length} محطة إضافية (${b.stationsPages} ص)`);
            }
            if (b.hasMinor) {
                parts.push(`مراجعة صغرى ${b.minorPages} ص من سورة ${s.minorMurajaahFromSurah}`);
            }
            const desc = parts.length > 0 ? parts.join(' + ') : 'جلسة تسميع ومراجعة';

            allActivities.push({
                type: 'SESSION',
                studentName: s.student.name,
                description: desc,
                timestamp: s.date,
                icon: '📈',
                color: 'text-indigo-400',
                bgColor: 'bg-indigo-500/20',
                borderColor: 'border-indigo-500/50'
            });
        });

        // Add Attendances
        currentAttendances.filter(a => a.status === 'PRESENT').forEach(a => {
            allActivities.push({
                type: 'ATTENDANCE',
                studentName: a.student.name,
                description: 'تم تسجيل الحضور اليومي',
                timestamp: a.date,
                icon: '✓',
                color: 'text-emerald-400',
                bgColor: 'bg-emerald-500/20',
                borderColor: 'border-emerald-500/50'
            });
        });

        // Add Points
        currentPoints.forEach(p => {
            allActivities.push({
                type: 'POINT',
                studentName: p.student.name,
                description: `حصل على ${p.amount} نقاط (${p.reason})`,
                timestamp: p.createdAt,
                icon: '⭐',
                color: 'text-amber-400',
                bgColor: 'bg-amber-500/20',
                borderColor: 'border-amber-500/50'
            });
        });

        // Helper function for time ago
        const getTimeAgo = (dateInput) => {
            const date = new Date(dateInput);
            const now = new Date();
            const diffInSeconds = Math.floor((now - date) / 1000);

            if (diffInSeconds < 60) return 'الآن';
            
            const diffInMinutes = Math.floor(diffInSeconds / 60);
            if (diffInMinutes < 60) return `منذ ${diffInMinutes} د`;
            
            const diffInHours = Math.floor(diffInMinutes / 60);
            if (diffInHours < 24) return `منذ ${diffInHours} س`;
            
            const diffInDays = Math.floor(diffInHours / 24);
            return `منذ ${diffInDays} ي`;
        };

        // Sort by timestamp desc and take top 10
        allActivities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        const recentActivity = allActivities.slice(0, 10).map(activity => {
            return {
                ...activity,
                timeAgo: getTimeAgo(activity.timestamp)
            };
        });

        return NextResponse.json({
            activeStudents: {
                count: activeCount,
                trend: activeTrend
            },
            attendanceRate: {
                rate: attendanceRate,
                trend: attendanceTrend
            },
            totalAchievement,
            learningHours,
            recentActivity
        });

    } catch (error) {
        console.error('Error fetching halaqa dashboard:', error);
        return NextResponse.json({ error: 'حدث خطأ أثناء جلب إحصائيات الحلقة' }, { status: 500 });
    }
}
