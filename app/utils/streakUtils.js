// app/utils/streakUtils.js

const ABSENT_STATUSES = new Set([
    'ABSENT',
    'ABSENT_UNEXCUSED',
    'ABSENT_EXCUSED',
    'EXCUSED',
    'غائب',
    'غياب',
    'مستأذن',
    'غائب بعذر',
    'غائب بدون عذر'
]);

const ATTENDED_STATUSES = new Set([
    'PRESENT',
    'LATE',
    'حاضر',
    'متأخر'
]);

function toDayKey(dateInput) {
    const dt = new Date(dateInput);
    if (isNaN(dt.getTime())) return '';
    try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(dt);
    } catch {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
}

/**
 * Calculate consecutive attendance streak honoring halaqa streakCriteria.
 * Evaluates only actual recorded attendance days (newest -> oldest), ignoring days with no attendance,
 * and breaking on ABSENT / EXCUSED records or missed recitation criteria.
 */
export function calculateStudentStreak(attendanceLog, sessions, streakCriteria = 'ATTENDANCE_AND_DAILY_TARGET') {
    if (!attendanceLog || !sessions) return 0;

    const criteria = streakCriteria || 'ATTENDANCE_AND_DAILY_TARGET';
    const todayKey = toDayKey(new Date());

    const fullSessionDays = new Set(
        sessions.filter(s => s.isGoalAchieved === true).map(s => toDayKey(s.date)).filter(Boolean)
    );
    const anySessionDays = new Set(
        sessions.map(s => toDayKey(s.date)).filter(Boolean)
    );

    const attendanceByDay = new Map();
    attendanceLog.forEach((a) => {
        const key = toDayKey(a.date);
        if (!key) return;
        const prev = attendanceByDay.get(key);
        if (!prev || new Date(a.date) >= new Date(prev.date)) {
            attendanceByDay.set(key, a);
        }
    });

    const sortedAttendance = Array.from(attendanceByDay.entries())
        .sort((a, b) => b[0].localeCompare(a[0]));

    if (sortedAttendance.length === 0) return 0;

    let streak = 0;

    for (const [dayKey, record] of sortedAttendance) {
        const rawStatus = (record.status || '').toString().trim();
        const upperStatus = rawStatus.toUpperCase();

        if (ABSENT_STATUSES.has(upperStatus) || ABSENT_STATUSES.has(rawStatus)) {
            break;
        }

        if (ATTENDED_STATUSES.has(upperStatus) || ATTENDED_STATUSES.has(rawStatus)) {
            if (criteria === 'ATTENDANCE_ONLY') {
                streak++;
            } else if (criteria === 'DAILY_TARGET_ONLY') {
                if (fullSessionDays.has(dayKey)) streak++;
                else if (dayKey !== todayKey) break;
            } else if (criteria === 'ATTENDANCE_AND_ANY_RECITATION') {
                if (anySessionDays.has(dayKey)) streak++;
                else if (dayKey !== todayKey) break;
            } else {
                // Default: ATTENDANCE_AND_DAILY_TARGET
                if (fullSessionDays.has(dayKey)) streak++;
                else if (dayKey !== todayKey) break;
            }
        }
    }

    return streak;
}
