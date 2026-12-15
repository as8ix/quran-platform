'use client';

function StatusIcon({ statusType, size = 'sm' }) {
    const iconSize = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

    switch (statusType) {
        case 'PRESENT':
            return (
                <svg className={`${iconSize} text-emerald-600`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
            );
        case 'LATE':
            return (
                <svg className={`${iconSize} text-amber-500`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            );
        case 'ABSENT_EXCUSED':
            return <span className="text-orange-500 font-black text-xs leading-none">ع</span>;
        case 'ABSENT_UNEXCUSED':
            return (
                <svg className={`${iconSize} text-rose-500`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
            );
        case 'HOLIDAY':
            return (
                <svg className={`${iconSize} text-slate-500`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                </svg>
            );
        default:
            return <span className="text-slate-300 font-bold text-xs leading-none">—</span>;
    }
}

function getTileMeta(statusType, holidayName) {
    switch (statusType) {
        case 'PRESENT':
            return {
                boxClass: 'bg-emerald-50/90 border-emerald-200/80',
                labelClass: 'text-emerald-700',
                label: 'حاضر',
            };
        case 'LATE':
            return {
                boxClass: 'bg-amber-50/90 border-amber-200/80',
                labelClass: 'text-amber-700',
                label: 'متأخر',
            };
        case 'ABSENT_EXCUSED':
            return {
                boxClass: 'bg-orange-50/90 border-orange-200/80',
                labelClass: 'text-orange-700',
                label: 'بعذر',
            };
        case 'ABSENT_UNEXCUSED':
            return {
                boxClass: 'bg-rose-50/90 border-rose-200/80',
                labelClass: 'text-rose-700',
                label: 'غائب',
            };
        case 'HOLIDAY':
            return {
                boxClass: 'bg-slate-200/80 border-slate-300/80',
                labelClass: 'text-slate-600',
                label: holidayName || 'إجازة',
            };
        default:
            return {
                boxClass: 'bg-slate-50 border-slate-200/70',
                labelClass: 'text-slate-400',
                label: '—',
            };
    }
}

export function AttendanceLegend() {
    return (
        <div className="bg-white border border-slate-200/80 rounded-xl px-3 py-2 mb-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11px] font-bold text-slate-600">
            <div className="flex items-center gap-1">
                <span className="w-5 h-5 rounded-md bg-emerald-50 border border-emerald-200/80 flex items-center justify-center">
                    <StatusIcon statusType="PRESENT" />
                </span>
                <span>حاضر</span>
            </div>
            <div className="flex items-center gap-1">
                <span className="w-5 h-5 rounded-md bg-amber-50 border border-amber-200/80 flex items-center justify-center">
                    <StatusIcon statusType="LATE" />
                </span>
                <span>متأخر</span>
            </div>
            <div className="flex items-center gap-1">
                <span className="w-5 h-5 rounded-md bg-orange-50 border border-orange-200/80 flex items-center justify-center">
                    <StatusIcon statusType="ABSENT_EXCUSED" />
                </span>
                <span>بعذر</span>
            </div>
            <div className="flex items-center gap-1">
                <span className="w-5 h-5 rounded-md bg-rose-50 border border-rose-200/80 flex items-center justify-center">
                    <StatusIcon statusType="ABSENT_UNEXCUSED" />
                </span>
                <span>بدون عذر</span>
            </div>
        </div>
    );
}

export default function AttendanceReportCard({ student, dateRange, getStatus, type }) {
    let present = 0;
    let late = 0;
    let absentUnexcused = 0;
    let absentExcused = 0;

    const entries = dateRange.map((d) => {
        const rawStatus = getStatus(student.id, d.iso);
        const statusType = typeof rawStatus === 'object' ? rawStatus.type : rawStatus;
        const holidayName = typeof rawStatus === 'object' ? rawStatus.name : null;

        if (statusType === 'PRESENT') present++;
        else if (statusType === 'LATE') late++;
        else if (statusType === 'ABSENT_UNEXCUSED') absentUnexcused++;
        else if (statusType === 'ABSENT_EXCUSED') absentExcused++;

        const parts = d.display.split(' ');
        const weekday = parts.slice(0, -1).join(' ');
        const dayNum = parts.slice(-1)[0] || '';

        return {
            iso: d.iso,
            statusType,
            holidayName,
            weekday,
            dayNum,
        };
    });

    const filteredDays = entries.filter((item) => item.statusType !== 'OFF_DAY');
    const activeDays = filteredDays.length > 0 ? filteredDays : entries;

    const summaryItems = [
        {
            label: 'حاضر',
            count: present,
            activeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        },
        {
            label: 'متأخر',
            count: late,
            activeClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
        },
        {
            label: 'بدون عذر',
            count: absentUnexcused,
            activeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
        },
        {
            label: 'بعذر',
            count: absentExcused,
            activeClass: 'bg-orange-50 text-orange-700 border-orange-200/80',
        },
    ];

    return (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-slate-900 leading-[1.45]">
                    {student.name}
                </h3>
                {student.halaqa?.name && (
                    <span className="shrink-0 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-bold">
                        {student.halaqa.name.replace(/^حلقة\s*:?\s*/, '')}
                    </span>
                )}
            </div>

            <div className="grid grid-cols-4 gap-1.5 mt-2.5 mb-3">
                {summaryItems.map((item) => (
                    <div
                        key={item.label}
                        className={`rounded-xl border px-1.5 py-1.5 text-center ${
                            item.count > 0
                                ? item.activeClass
                                : 'bg-slate-50 text-slate-400 border-slate-100'
                        }`}
                    >
                        <div className="text-[10px] font-bold leading-tight truncate">{item.label}</div>
                        <div className="text-sm font-black leading-tight mt-0.5">{item.count}</div>
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
                {activeDays.map((day) => {
                    const meta = getTileMeta(day.statusType, day.holidayName);
                    return (
                        <div
                            key={day.iso}
                            title={`${day.weekday} ${day.dayNum} - ${meta.label}`}
                            className={`rounded-xl border px-1.5 py-1.5 flex flex-col items-center justify-center text-center min-w-0 ${meta.boxClass}`}
                        >
                            <span className="text-[10px] font-bold text-slate-500 truncate max-w-full leading-tight">
                                {day.weekday}
                            </span>
                            <span className="text-xs font-black text-slate-800 leading-tight mt-0.5">
                                {day.dayNum}
                            </span>
                            <div className="mt-1 flex items-center justify-center h-4">
                                <StatusIcon statusType={day.statusType} size="sm" />
                            </div>
                            {(type === 'week' || day.statusType === 'HOLIDAY') && (
                                <span className={`text-[10px] font-bold truncate max-w-full leading-tight mt-0.5 ${meta.labelClass}`}>
                                    {meta.label}
                                </span>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
