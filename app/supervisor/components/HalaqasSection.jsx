'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function HalaqasSection({
    loading,
    halaqas,
    students,
    searchHalaqa,
    setSearchHalaqa,
    getArabicCount,
    normalizeText,
    togglingId,
    deletingId,
    onEditHalaqa,
    onDeleteHalaqa,
    onViewStudents,
    onOpenSettings,
    onOpenReport,
    onOpenDashboard,
    onMergeHalaqa,
}) {
    const router = useRouter();
    const [mergeModal, setMergeModal] = useState(null); // { halaqa } | null
    const [mergeSearch, setMergeSearch] = useState('');
    const [merging, setMerging] = useState(false);
    const [isOpen, setIsOpen] = useState(false);

    const filteredHalaqas = halaqas
        .filter(h => normalizeText(h.name).includes(normalizeText(searchHalaqa)))
        .sort((a, b) => a.name.localeCompare(b.name, 'ar'));

    // Get the partners for a given halaqa (siblings + parent if child, children if parent)
    const getMergePartners = (h) => {
        const rootId = h.mergedWithId || h.id;
        const group = halaqas.filter(x => x.id === rootId || x.mergedWithId === rootId);
        const partners = group.filter(x => x.id !== h.id);
        return partners.length > 0 ? partners : null;
    };

    const handlePickMerge = async (targetHalaqa) => {
        if (!mergeModal) return;
        setMerging(true);
        try {
            // targetHalaqa must be unmerged. We merge it into the group of mergeModal.halaqa.
            // If mergeModal.halaqa is a root, it will be the parent.
            await onMergeHalaqa(targetHalaqa.id, mergeModal.halaqa.id);
            setMergeModal(null);
            setMergeSearch('');
        } finally {
            setMerging(false);
        }
    };

    const handleUnmerge = async (childIdToUnmerge) => {
        setMerging(true);
        try {
            await onMergeHalaqa(childIdToUnmerge, null);
        } finally {
            setMerging(false);
        }
    };

    // Candidates for merge: completely unmerged halaqas
    const mergeCandidates = mergeModal
        ? halaqas.filter(h =>
            h.id !== mergeModal.halaqa.id &&
            !h.mergedWithId &&
            !getMergePartners(h) &&
            normalizeText(h.name).includes(normalizeText(mergeSearch))
        )
        : [];

    return (
        <>
        <div className={`premium-glass rounded-[3rem] p-8 shadow-2xl border border-white/20 dark:border-slate-800/50 flex flex-col relative group`}>

            <div className="premium-glow-emerald opacity-30 group-hover:opacity-50 transition-opacity duration-700"></div>
            <div className="premium-glow-purple opacity-30 group-hover:opacity-50 transition-opacity duration-700"></div>
            
            {/* Header / Toggle Button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex justify-between items-center z-20 relative outline-none mb-2"
            >
                <h2 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                    <span className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center text-xl">🕌</span>
                    الحلقات النشطة
                </h2>
                <div className="flex items-center gap-4">
                    <span className="bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400 px-3 py-1 rounded-full text-xs font-bold">
                        {getArabicCount(halaqas.length, 'حلقة واحدة', 'حلقتان', 'حلقات', 'حلقة')}
                    </span>
                    <div className={`w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}>
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                    </div>
                </div>
            </button>

            {/* Collapsible Content */}
            {isOpen && (
                <div className="relative z-10 flex flex-col h-full mt-6 animate-fadeIn">
                <div className="mb-8">
                    <div className="relative group">
                        <div className="absolute inset-y-0 right-0 pr-5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-indigo-500 transition-colors">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>
                        <input
                            type="text"
                            placeholder="بحث باسم الحلقة..."
                            className="w-full pr-14 pl-6 py-4 bg-white/50 dark:bg-slate-900/40 border-2 border-slate-100 dark:border-slate-800 focus:border-indigo-500 rounded-[2rem] outline-none text-sm font-bold transition-all placeholder:text-slate-400 dark:text-white"
                            value={searchHalaqa}
                            onChange={(e) => setSearchHalaqa(e.target.value)}
                        />
                    </div>
                </div>
                <div className="grid grid-cols-1 gap-6 max-h-[700px] overflow-y-auto custom-scrollbar">
                    {loading ? (
                        <>
                            <div className="h-28 bg-slate-200/50 dark:bg-slate-900/30 rounded-[2.5rem] animate-pulse"></div>
                            <div className="h-28 bg-slate-200/50 dark:bg-slate-900/30 rounded-[2.5rem] animate-pulse"></div>
                            <div className="h-28 bg-slate-200/50 dark:bg-slate-900/30 rounded-[2.5rem] animate-pulse"></div>
                        </>
                    ) : filteredHalaqas.map(halaqa => {
                        const partners = getMergePartners(halaqa);
                        return (
                        <div key={halaqa.id} className="group p-6 bg-white/50 dark:bg-slate-900/40 backdrop-blur-md rounded-[2.5rem] border-2 border-slate-100 dark:border-slate-800 hover:border-indigo-500/50 hover:shadow-xl transition-all duration-500 relative">
                            {/* Merge badge moved to info section */}
                            <div className="flex flex-col sm:flex-row justify-between items-center gap-6 relative z-10">
                                {/* Info Side */}
                                <div className="flex items-center gap-5 w-full sm:w-auto">
                                    <div className="w-16 h-16 bg-indigo-500 rounded-2xl text-white flex items-center justify-center shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform shrink-0 font-black text-2xl">
                                        {halaqa.name.replace('حلقة: ', '').charAt(0)}
                                    </div>
                                    <div className="text-right flex-1 min-w-0">
                                        <h3 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white mb-2 leading-tight tracking-tight break-words">
                                            {halaqa.name.startsWith('حلقة') ? halaqa.name : `حلقة: ${halaqa.name}`}
                                        </h3>
                                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-bold">
                                            <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-xl text-[10px] font-black border border-slate-200 dark:border-slate-700 flex items-center gap-2">
                                                <span className="text-indigo-600 dark:text-indigo-400">👤</span>
                                                {halaqa.teacher?.name || 'غير معين'}
                                            </div>
                                            {halaqa.assistants && halaqa.assistants.length > 0 && (
                                                <div className="px-2 py-1 bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 rounded-lg text-[9px] font-bold border border-slate-200 dark:border-slate-700">
                                                    +{halaqa.assistants.length} مساعد
                                                </div>
                                            )}
                                            {/* Merge badges */}
                                            {partners && (
                                                <div className="flex flex-wrap gap-2 mt-2">
                                                    {partners.map(p => (
                                                        <div key={p.id} className="flex items-center gap-1.5 px-2.5 py-1.5 bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-400 rounded-xl text-[10px] font-black">
                                                            <span>🔗</span>
                                                            <span>مدموجة مع: {p.name}</span>
                                                            {(!halaqa.mergedWithId || p.id === halaqa.mergedWithId) && (
                                                                <button
                                                                    onClick={() => handleUnmerge(!halaqa.mergedWithId ? p.id : halaqa.id)}
                                                                    disabled={merging}
                                                                    className="mr-1 text-rose-400 hover:text-rose-600 transition-colors text-xs"
                                                                    title={!halaqa.mergedWithId ? "فك دمج هذه الحلقة" : "مغادرة المجموعة"}
                                                                >✕</button>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Actions Side */}
                                <div className="flex flex-col items-center sm:items-end gap-3 w-full sm:w-auto">
                                    <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                                        <div className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 rounded-xl border border-indigo-100 dark:border-indigo-800">
                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                                            </svg>
                                            <span className="text-[10px] font-black tracking-tight whitespace-nowrap">
                                                {getArabicCount(students.filter(s => s.halaqaId === halaqa.id).length, 'طالب واحد', 'طالبان', 'طلاب', 'طالباً')}
                                            </span>
                                        </div>
                                        <button
                                            onClick={() => onOpenSettings(halaqa)}
                                            disabled={togglingId === `points-${halaqa.id}`}
                                            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-[10px] font-black transition-all shadow-sm active:scale-95 ${halaqa.pointsEnabled ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' : 'bg-slate-100 text-slate-400 border border-slate-200'}`}
                                            title="إعدادات الأنشطة"
                                        >
                                            {togglingId === `points-${halaqa.id}` ? (
                                                <div className="w-3 h-3 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                                            ) : (
                                                <>
                                                    <span className="text-sm">⚙️</span>
                                                    <span>الأنشطة</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 w-full sm:w-auto mt-2 sm:mt-0">
                                        <button
                                            onClick={() => onViewStudents(halaqa)}
                                            className="w-full sm:w-auto px-4 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-[11px] font-black hover:opacity-90 transition-all shadow-sm active:scale-95 whitespace-nowrap"
                                        >
                                            عرض الطلاب
                                        </button>
                                        <div className="flex items-center gap-2 bg-slate-100/50 dark:bg-slate-800/50 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700/50 w-full sm:w-auto justify-center">
                                            <button
                                                onClick={() => onOpenDashboard(halaqa)}
                                                className="w-9 h-9 flex items-center justify-center bg-blue-500 text-white rounded-xl hover:scale-105 transition-all shadow-sm"
                                                title="لوحة الأداء"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                                                </svg>
                                            </button>
                                            <button
                                                onClick={() => onOpenReport(halaqa)}
                                                className="w-9 h-9 flex items-center justify-center bg-amber-500 text-white rounded-xl hover:scale-105 transition-all shadow-sm"
                                                title="التقارير"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                                </svg>
                                            </button>
                                            <button
                                                onClick={() => onEditHalaqa(halaqa)}
                                                className="w-9 h-9 flex items-center justify-center bg-indigo-500 text-white rounded-xl hover:scale-105 transition-all shadow-sm"
                                                title="تعديل"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                                                </svg>
                                            </button>
                                            {/* Merge Button */}
                                            {(!partners || (!halaqa.mergedWithId && partners.length < 2)) && (
                                                <button
                                                    onClick={() => { setMergeModal({ halaqa }); setMergeSearch(''); }}
                                                    className="w-9 h-9 flex items-center justify-center bg-violet-500 text-white rounded-xl hover:scale-105 transition-all shadow-sm"
                                                    title="إضافة حلقة للمجموعة"
                                                >
                                                    🔗
                                                </button>
                                            )}
                                            <button
                                                onClick={() => onDeleteHalaqa(halaqa.id, halaqa.name)}
                                                disabled={deletingId === `halaqa-${halaqa.id}`}
                                                className="w-9 h-9 flex items-center justify-center bg-rose-500 text-white rounded-xl hover:scale-105 transition-all shadow-sm disabled:opacity-50"
                                                title="حذف"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                                </svg>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        );
                    })}
                </div>
                </div>
            )}
        </div>

        {/* Merge Modal */}
        {mergeModal && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" onClick={() => setMergeModal(null)}>
                <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"></div>
                <div
                    className="relative bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-md p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-scale-in"
                    onClick={e => e.stopPropagation()}
                >
                    <div className="flex items-center gap-4 mb-5">
                        <div className="w-12 h-12 bg-violet-100 dark:bg-violet-900/30 text-violet-600 rounded-2xl flex items-center justify-center text-2xl">🔗</div>
                        <div>
                            <h3 className="text-xl font-black text-slate-800 dark:text-white">دمج الحلقات</h3>
                            <p className="text-xs font-bold text-slate-500">اختر الحلقة التي ستُدمج مع <span className="text-violet-600">{mergeModal.halaqa.name}</span></p>
                        </div>
                        <button onClick={() => setMergeModal(null)} className="mr-auto text-slate-400 hover:text-slate-600 text-xl font-black">✕</button>
                    </div>

                    <input
                        type="text"
                        placeholder="بحث باسم الحلقة..."
                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl focus:border-violet-500 outline-none text-sm font-bold mb-4 dark:text-white"
                        value={mergeSearch}
                        onChange={e => setMergeSearch(e.target.value)}
                        autoFocus
                    />

                    <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
                        {mergeCandidates.length === 0 ? (
                            <div className="text-center py-8 text-slate-400 font-bold text-sm">لا توجد حلقات متاحة للدمج</div>
                        ) : mergeCandidates.map(h => (
                            <button
                                key={h.id}
                                onClick={() => handlePickMerge(h)}
                                disabled={merging}
                                className="w-full text-right px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-violet-50 dark:hover:bg-violet-900/20 hover:border-violet-500/30 border border-slate-200 dark:border-slate-700 transition-all flex items-center justify-between disabled:opacity-50"
                            >
                                <span className="font-black text-slate-800 dark:text-white">{h.name}</span>
                                <span className="text-xs text-slate-400">{students.filter(s => s.halaqaId === h.id).length} طالب</span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        )}
        </>
    );
}
