'use client';

export function getLatestHifzLabel(student) {
    const latestHifzSession = [...(student?.sessions || [])]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .find(s => s.hifzSurah);
    return latestHifzSession
        ? `آخر حفظ: ${latestHifzSession.hifzSurah} ${latestHifzSession.hifzToAyah ? `(إلى آية ${latestHifzSession.hifzToAyah})` : ''}`
        : student?.hifzProgress || 'لم يُحدَّد بعد';
}

export default function ComprehensiveReportCard({
    student,
    att,
    hifzDays,
    majorDays,
    minorDays,
    studentHifzPages,
    studentReviewPages,
    studentMinorPages,
    visibleColumns,
    sortBy,
    latestHifzLabel,
    hifzSessionsCount,
    reviewSessionsCount
}) {
    const absTotal = (att?.absentExcused || 0) + (att?.absentUnexcused || 0);
    const showAttendanceRow = visibleColumns.attendance || visibleColumns.absence || visibleColumns.late;

    const metricTiles = [];
    if (visibleColumns.hifzPages) {
        metricTiles.push({
            key: 'hifzPages',
            label: 'أوجه الحفظ',
            value: studentHifzPages,
            cls: 'bg-emerald-50/80 border-emerald-100 text-emerald-700'
        });
    }
    if (visibleColumns.reviewPages) {
        metricTiles.push({
            key: 'reviewPages',
            label: 'مراجعة كبرى',
            value: parseFloat(Number(studentReviewPages || 0).toFixed(2)),
            cls: 'bg-indigo-50/80 border-indigo-100 text-indigo-700'
        });
    }
    if (visibleColumns.minorPages) {
        metricTiles.push({
            key: 'minorPages',
            label: 'مراجعة صغرى',
            value: parseFloat(Number(studentMinorPages || 0).toFixed(2)),
            cls: 'bg-sky-50/80 border-sky-100 text-sky-700'
        });
    }
    if (visibleColumns.hifzDays) {
        metricTiles.push({
            key: 'hifzDays',
            label: 'أيام الحفظ',
            value: hifzDays > 0 ? `${hifzDays} أيام` : '—',
            cls: 'bg-emerald-50/50 border-emerald-100/80 text-emerald-700'
        });
    }
    if (visibleColumns.majorDays) {
        metricTiles.push({
            key: 'majorDays',
            label: 'أيام الكبرى',
            value: majorDays > 0 ? `${majorDays} أيام` : '—',
            cls: 'bg-indigo-50/50 border-indigo-100/80 text-indigo-700'
        });
    }
    if (visibleColumns.minorDays) {
        metricTiles.push({
            key: 'minorDays',
            label: 'أيام الصغرى',
            value: minorDays > 0 ? `${minorDays} أيام` : '—',
            cls: 'bg-blue-50/50 border-blue-100/80 text-blue-700'
        });
    }

    const totalSessions = (student?.sessions || []).length;
    const isSplitSessions = Boolean(visibleColumns.separateSessions && sortBy === 'plan');

    return (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                    <h4 className="text-sm sm:text-base font-black text-slate-900 leading-[1.45] break-words">
                        {student?.name}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5 leading-relaxed">
                        {latestHifzLabel}
                    </p>
                </div>

                {showAttendanceRow && (
                    <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                        {visibleColumns.attendance && (
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-700 text-[11px] font-black whitespace-nowrap">
                                حضور: {att?.present || 0}
                            </span>
                        )}
                        {visibleColumns.absence && (
                            <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-black whitespace-nowrap ${absTotal > 0 ? 'bg-rose-50 border-rose-100 text-rose-600' : 'bg-slate-50 border-slate-100 text-slate-400'}`}>
                                غياب: {absTotal}
                            </span>
                        )}
                        {visibleColumns.late && (
                            <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-black whitespace-nowrap ${att?.late > 0 ? 'bg-amber-50 border-amber-100 text-amber-600' : 'bg-slate-50 border-slate-100 text-slate-400'}`}>
                                تأخر: {att?.late || 0}
                            </span>
                        )}
                    </div>
                )}
            </div>

            {(metricTiles.length > 0 || visibleColumns.sessions) && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {metricTiles.map(tile => (
                        <div key={tile.key} className={`rounded-xl border px-2.5 py-2 flex flex-col items-center justify-center text-center ${tile.cls}`}>
                            <span className="text-[10px] font-bold text-slate-500 leading-tight">{tile.label}</span>
                            <span className="text-sm font-black mt-0.5">{tile.value}</span>
                        </div>
                    ))}

                    {visibleColumns.sessions && (
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-2.5 py-2 flex flex-col items-center justify-center text-center text-slate-700">
                            <span className="text-[10px] font-bold text-slate-500 leading-tight">الجلسات</span>
                            {isSplitSessions ? (
                                <div className="flex items-center gap-1.5 mt-0.5 text-[11px] font-black">
                                    <span className="text-emerald-700">حفظ {hifzSessionsCount ?? 0}</span>
                                    <span className="text-slate-300">|</span>
                                    <span className="text-indigo-700">مراجعة {reviewSessionsCount ?? 0}</span>
                                </div>
                            ) : (
                                <span className="text-sm font-black mt-0.5">{totalSessions}</span>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
