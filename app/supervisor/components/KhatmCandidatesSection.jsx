'use client';

import { useMemo, useState } from 'react';

export default function KhatmCandidatesSection({ loading, students, halaqas }) {
    const [expandedHalaqa, setExpandedHalaqa] = useState(null);

    const candidates = useMemo(() => {
        if (!students || students.length === 0) return [];

        // مسار الحفظ: الفاتحة (1) أولاً → ثم الناس (114) نزولاً → البقرة (2) = ختم
        // "واصل سورة النساء وفوق" يعني currentHifzSurahId بين 2 و 4
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setDate(sixMonthsAgo.getDate() - 180);

        return students
            .filter(s => {
                const surahId = s.currentHifzSurahId ?? 114;
                const juz = s.juzCount || 0;
                
                // استبعاد الطلاب الذين لم يختبروا أو يسمعوا منذ 6 أشهر
                let isActive = true;
                if (s.sessions && s.sessions.length > 0) {
                    const lastSessionDate = new Date(s.sessions[0].date);
                    if (lastSessionDate < sixMonthsAgo) isActive = false;
                } else if (!s.sessions || s.sessions.length === 0) {
                    // إذا لم يكن لديه أي جلسات على الإطلاق، فهو غير نشط
                    isActive = false;
                }

                // وصل سورة النساء (4) أو آل عمران (3) أو البقرة (2) ولم يختم بعد
                return isActive && surahId >= 2 && surahId <= 4 && juz < 30;
            })
            .map(s => {
                const juz = s.juzCount || 0;
                const progressPercent = Math.round((juz / 30) * 100);
                const surahId = s.currentHifzSurahId ?? 114;
                
                const surahNames = { 2: 'البقرة', 3: 'آل عمران', 4: 'النساء' };
                
                return {
                    ...s,
                    progressPercent,
                    remainingJuz: 30 - juz,
                    currentSurahName: surahNames[surahId] || `سورة ${surahId}`,
                    halaqaName: s.halaqa?.name || 'بدون حلقة'
                };
            })
            .sort((a, b) => (a.currentHifzSurahId ?? 114) - (b.currentHifzSurahId ?? 114)); // الأقرب للختم أولاً (البقرة قبل النساء)
    }, [students]);

    // Group by halaqa
    const groupedByHalaqa = useMemo(() => {
        const groups = {};
        candidates.forEach(c => {
            const hName = c.halaqaName;
            if (!groups[hName]) groups[hName] = [];
            groups[hName].push(c);
        });
        return Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
    }, [candidates]);

    if (loading) {
        return (
            <div className="mt-12 mb-12">
                <div className="h-64 bg-slate-200 dark:bg-slate-900 rounded-[3.5rem] animate-pulse"></div>
            </div>
        );
    }

    return (
        <div className="mt-12 mb-12">
            <div className="premium-glass rounded-[3.5rem] p-8 md:p-12 shadow-2xl border border-white/20 dark:border-slate-800/50 relative overflow-hidden group">
                {/* Ambient decorations */}
                <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full -mr-48 -mt-48 blur-3xl group-hover:bg-amber-500/10 transition-colors duration-700"></div>
                <div className="absolute bottom-0 left-0 w-96 h-96 bg-yellow-500/5 rounded-full -ml-48 -mb-48 blur-3xl group-hover:bg-yellow-500/10 transition-colors duration-700"></div>

                <div className="relative z-10">
                    {/* Header */}
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-8">
                        <div className="flex items-center gap-4 flex-row-reverse md:flex-row">
                            <span className="w-16 h-16 bg-gradient-to-br from-amber-400 to-yellow-600 text-white rounded-3xl flex items-center justify-center text-3xl shadow-xl shadow-amber-200 dark:shadow-none shrink-0">
                                🏆
                            </span>
                            <div className="text-right">
                                <h2 className="text-3xl md:text-4xl font-black text-slate-800 dark:text-white tracking-tight">
                                    المتوقع ختمهم للقرآن
                                </h2>
                                <p className="text-slate-500 dark:text-slate-400 text-lg font-bold mt-1">
                                    الطلاب المتوقع إتمامهم حفظ القرآن الكريم كاملاً خلال العام الحالي {new Date().getFullYear()}م
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20 px-6 py-3 rounded-2xl border border-amber-100 dark:border-amber-800/50 shrink-0">
                            <span className="text-4xl font-black text-amber-600 dark:text-amber-400">{candidates.length}</span>
                            <span className="text-sm font-bold text-amber-700 dark:text-amber-300">طالب مرشح</span>
                        </div>
                    </div>

                    {candidates.length === 0 ? (
                        <div className="text-center py-16">
                            <div className="text-6xl mb-4">📖</div>
                            <h3 className="text-xl font-black text-slate-600 dark:text-slate-400">لا يوجد طلاب متوقع ختمهم حالياً</h3>
                            <p className="text-slate-400 dark:text-slate-500 mt-2 text-sm font-bold">سيظهر هنا الطلاب الذين يُتوقع أن يُتمّوا حفظ القرآن الكريم قبل نهاية العام</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {groupedByHalaqa.map(([halaqaName, halaqaStudents]) => (
                                <div key={halaqaName} className="bg-white/50 dark:bg-slate-900/40 backdrop-blur-md rounded-3xl border border-slate-100 dark:border-slate-800 overflow-hidden">
                                    {/* Halaqa header (clickable) */}
                                    <button
                                        onClick={() => setExpandedHalaqa(expandedHalaqa === halaqaName ? null : halaqaName)}
                                        className="w-full flex items-center justify-between p-5 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-2xl flex items-center justify-center text-lg font-black">
                                                {halaqaStudents.length}
                                            </div>
                                            <span className="font-black text-slate-800 dark:text-white text-lg">{halaqaName}</span>
                                        </div>
                                        <svg
                                            className={`w-5 h-5 text-slate-400 transition-transform duration-300 ${expandedHalaqa === halaqaName ? 'rotate-180' : ''}`}
                                            fill="none" stroke="currentColor" viewBox="0 0 24 24"
                                        >
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </button>

                                    {/* Students list */}
                                    <div className={`transition-all duration-300 ease-out overflow-hidden ${expandedHalaqa === halaqaName ? 'max-h-[2000px] opacity-100' : 'max-h-0 opacity-0'}`}>
                                        <div className="px-5 pb-5 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                                            {halaqaStudents.map(student => (
                                                <div key={student.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-white/70 dark:bg-slate-800/50 rounded-2xl border border-slate-50 dark:border-slate-700/50 hover:shadow-md transition-shadow">
                                                    <div className="flex items-center gap-3 flex-1 min-w-0">
                                                        <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-yellow-500 rounded-xl flex items-center justify-center text-white font-black text-sm shrink-0">
                                                            {student.progressPercent}%
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="font-black text-slate-800 dark:text-white truncate">{student.name}</div>
                                                            <div className="text-xs text-slate-400 font-bold">
                                                                {student.juzCount} من 30 جزء • باقي {student.remainingJuz} {student.remainingJuz <= 2 ? 'جزء' : 'أجزاء'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-4 shrink-0 w-full sm:w-auto">
                                                        {/* Progress bar */}
                                                        <div className="flex-1 sm:w-32">
                                                            <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                                                <div
                                                                    className="h-full bg-gradient-to-r from-amber-400 to-yellow-500 rounded-full transition-all duration-1000 ease-out"
                                                                    style={{ width: `${student.progressPercent}%` }}
                                                                ></div>
                                                            </div>
                                                        </div>
                                                        {/* Estimated date */}
                                                        <div className="text-xs font-black text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-3 py-1.5 rounded-xl border border-amber-100 dark:border-amber-800/50 whitespace-nowrap">
                                                            📖 {student.currentSurahName}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
