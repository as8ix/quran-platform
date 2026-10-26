import { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { getBranchTajweedLevel } from '../data/khayrukumTajweedQuestions';

// Helper to determine minimum memorized juz required for a branch
export const getBranchRequiredJuz = (branchName) => {
    if (!branchName) return 1;
    const match = branchName.match(/(\d+)/);
    if (match) return parseInt(match[1]);
    if (branchName.includes('كامل') || branchName.includes('القرآن') || branchName.includes('ثلاثين') || branchName.includes('30')) return 30;
    if (branchName.includes('خمسة وعشر') || branchName.includes('25')) return 25;
    if (branchName.includes('عشرون') || branchName.includes('عشرين') || branchName.includes('20')) return 20;
    if (branchName.includes('خمسة عشر') || branchName.includes('15')) return 15;
    if (branchName.includes('ثلاثة عشر') || branchName.includes('13')) return 13;
    if (branchName.includes('عشرة') || branchName.includes('عشر') || branchName.includes('10')) return 10;
    if (branchName.includes('ثمان') || branchName.includes('8')) return 8;
    if (branchName.includes('خمس') || branchName.includes('5')) return 5;
    if (branchName.includes('ثلاث') || branchName.includes('3')) return 3;
    if (branchName.includes('جزآن') || branchName.includes('جزئين') || branchName.includes('2')) return 2;
    if (branchName.includes('واحد') || branchName === 'جزء') return 1;
    return 1;
};

export default function CreateQuranExamModal({ isOpen, onClose, onSuccess, student, teacher }) {
    const [branches, setBranches] = useState([]);
    const [loadingBranches, setLoadingBranches] = useState(true);
    const [selectedBranchId, setSelectedBranchId] = useState('');
    const [questionsCount, setQuestionsCount] = useState(5);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [includeTajweedTheo, setIncludeTajweedTheo] = useState(true);

    const currentSurahId = Number(student?.currentHifzSurahId || 114);
    let calculatedJuz = Number(student?.juzCount || 0);
    // If student reached An-Nisaa (<= 4), they completed Al-Ma'idah and are eligible for 25 juz
    if (currentSurahId <= 1 && calculatedJuz < 30) calculatedJuz = 30;
    else if (currentSurahId <= 4 && calculatedJuz < 25) calculatedJuz = 25;
    else if (currentSurahId <= 5 && calculatedJuz < 24) calculatedJuz = 24;

    const studentJuz = calculatedJuz;

    useEffect(() => {
        if (!isOpen) return;
        const fetchBranches = async () => {
            try {
                const res = await fetch('/api/quran-exam-branches');
                if (res.ok) {
                    const data = await res.json();
                    setBranches(data);

                    // Auto-select the highest eligible branch if available, or first
                    const eligible = data.filter(b => {
                        const req = getBranchRequiredJuz(b.name);
                        return studentJuz > 0 ? req <= studentJuz : true;
                    });
                    const targetBranch = eligible.length > 0 ? eligible[eligible.length - 1] : (data[0] || null);
                    if (targetBranch) {
                        setSelectedBranchId(targetBranch.id.toString());
                        setQuestionsCount(targetBranch.questionsCount || 5);
                    }
                } else {
                    toast.error('فشل تحميل الفروع');
                }
            } catch (err) {
                console.error(err);
                toast.error('حدث خطأ أثناء تحميل الفروع');
            } finally {
                setLoadingBranches(false);
            }
        };
        fetchBranches();
    }, [isOpen, studentJuz]);

    // Filter branches to those the student is eligible for based on memorization
    const eligibleBranches = branches.filter(b => {
        const req = getBranchRequiredJuz(b.name);
        return studentJuz > 0 ? req <= studentJuz : true;
    });

    // Fallback to all branches if none matched so teacher is never blocked
    const displayBranches = eligibleBranches.length > 0 ? eligibleBranches : branches;

    const selectedBranch = branches.find(b => b.id === parseInt(selectedBranchId));
    const tajweedLevel = selectedBranch ? getBranchTajweedLevel(selectedBranch.name) : 0;
    const isTajweedEligible = tajweedLevel > 0;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedBranchId) {
            toast.error('يرجى اختيار الفرع');
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await fetch('/api/quran-exams', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    studentId: student.id,
                    examinerId: teacher.id,
                    branchId: parseInt(selectedBranchId),
                    questionsCount: parseInt(questionsCount) || 5,
                    includeTajweedTheo: isTajweedEligible ? includeTajweedTheo : false,
                }),
            });

            if (res.ok) {
                const newExam = await res.json();
                toast.success('تم إنشاء الاختبار بنجاح');
                onSuccess(newExam);
            } else {
                const data = await res.json();
                toast.error(data.error || 'فشل إنشاء الاختبار');
            }
        } catch (error) {
            console.error(error);
            toast.error('حدث خطأ أثناء الاتصال بالخادم');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div 
            className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md rtl font-noto" 
            dir="rtl"
            onClick={onClose}
        >
            <div 
                onClick={(e) => e.stopPropagation()}
                className="bg-white dark:bg-slate-900 rounded-3xl sm:rounded-[2.5rem] shadow-2xl w-full max-w-lg max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden border border-slate-100 dark:border-slate-800 animate-in fade-in zoom-in duration-200"
            >
                {/* Header (Sticky / Shrink-0) */}
                <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex justify-between items-center shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                        </div>
                        <div>
                            <h2 className="text-lg sm:text-xl font-black text-slate-800 dark:text-white">
                                تجهيز اختبار قرآني جديد
                            </h2>
                            <div className="flex items-center gap-2 sm:gap-3 mt-1 text-xs font-bold text-slate-500">
                                <span>الطالب: <strong className="text-slate-800 dark:text-slate-200">{student?.name}</strong></span>
                                <span>•</span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-black">
                                    محفوظه: {studentJuz} {studentJuz === 1 ? 'جزء' : 'أجزاء'}
                                </span>
                            </div>
                        </div>
                    </div>
                    <button 
                        onClick={onClose} 
                        disabled={isSubmitting} 
                        className="p-2.5 bg-white dark:bg-slate-800 text-slate-400 hover:text-rose-500 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors shadow-sm disabled:opacity-50"
                        title="إغلاق"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                    {/* Scrollable Body */}
                    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 custom-scrollbar">
                        {/* Custom Branch Selector */}
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <label className="text-sm font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                    <span>اختر فرع الاختبار</span>
                                    <span className="text-xs font-bold text-slate-400">
                                        (الفروع المؤهل لها الطالب فقط)
                                    </span>
                                </label>
                                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-lg border border-amber-200/50 dark:border-amber-900/50">
                                    {displayBranches.length} فروع متاحة
                                </span>
                            </div>

                            {loadingBranches ? (
                                <div className="py-12 text-center text-sm font-bold text-slate-400 animate-pulse">
                                    جاري مطابقة الفروع مع محفوظ الطالب...
                                </div>
                            ) : displayBranches.length === 0 ? (
                                <div className="p-6 text-center rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-500">
                                    لا توجد فروع مسجلة حالياً في النظام.
                                </div>
                            ) : (
                                <div className="relative rounded-2xl bg-slate-100/60 dark:bg-slate-950/40 p-2 border border-slate-200/60 dark:border-slate-800/60 overflow-hidden">
                                    <div className="space-y-2 max-h-[220px] sm:max-h-[250px] overflow-y-auto pr-1 pl-1 pb-4 custom-scrollbar">
                                        {displayBranches.map(b => {
                                            const isSelected = selectedBranchId === b.id.toString();
                                            const bTajweedLvl = getBranchTajweedLevel(b.name);
                                            const reqJuz = getBranchRequiredJuz(b.name);

                                            return (
                                                <div
                                                    key={b.id}
                                                    onClick={() => {
                                                        setSelectedBranchId(b.id.toString());
                                                        setQuestionsCount(b.questionsCount || 5);
                                                    }}
                                                    className={`p-3 sm:p-3.5 rounded-xl cursor-pointer transition-all border text-right relative flex items-center justify-between gap-3 ${
                                                        isSelected
                                                            ? 'bg-amber-500/15 dark:bg-amber-500/20 border-2 border-amber-500 shadow-md shadow-amber-500/10 scale-[1.005]'
                                                            : 'bg-white dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800/80 hover:border-amber-400/50 dark:hover:border-amber-600/50 hover:bg-amber-50/20 dark:hover:bg-slate-850 shadow-xs'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        {/* Radio indicator */}
                                                        <div className={`w-5 h-5 rounded-full flex items-center justify-center border-2 transition-all shrink-0 ${
                                                            isSelected 
                                                                ? 'border-amber-500 bg-amber-500 text-white' 
                                                                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                                                        }`}>
                                                            {isSelected && (
                                                                <div className="w-2 h-2 rounded-full bg-white"></div>
                                                            )}
                                                        </div>

                                                        <div>
                                                            <div className="font-black text-slate-800 dark:text-white text-sm sm:text-base flex items-center gap-2">
                                                                <span>{b.name}</span>
                                                                {reqJuz === studentJuz && (
                                                                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold">
                                                                        أقصى محفوظ
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 flex items-center gap-2">
                                                                <span>{b.questionsCount} أسئلة</span>
                                                                <span>•</span>
                                                                <span>{b.linesPerQuestion} أسطر لكل سؤال</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="text-left shrink-0">
                                                        {bTajweedLvl > 0 ? (
                                                            <span className="text-[11px] font-black px-2.5 py-1 rounded-xl bg-amber-100/80 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200/50 dark:border-amber-800/40">
                                                                تجويد نظري (م {bTajweedLvl})
                                                            </span>
                                                        ) : (
                                                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-700/50 dark:text-slate-400">
                                                                معفي من النظري
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Soft bottom gradient fade */}
                                    <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-slate-100 via-slate-100/60 to-transparent dark:from-slate-900/90 dark:via-slate-900/40 dark:to-transparent rounded-b-2xl z-10" />
                                </div>
                            )}
                        </div>

                        {/* Questions Count Customization Section */}
                        {selectedBranch && (
                            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 shadow-xs space-y-3.5">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-black text-sm">
                                            #
                                        </div>
                                        <div>
                                            <label className="text-sm font-black text-slate-800 dark:text-white block">
                                                عدد أسئلة الاختبار (المواضع)
                                            </label>
                                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                                العدد المعتمد للفرع هو {selectedBranch.questionsCount} مواضع
                                            </span>
                                        </div>
                                    </div>
                                    
                                    {questionsCount > selectedBranch.questionsCount ? (
                                        <span className="text-xs font-black px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800/50 flex items-center gap-1 shadow-xs">
                                            <span>+{questionsCount - selectedBranch.questionsCount} إضافية</span>
                                            <span>⚡</span>
                                        </span>
                                    ) : questionsCount === selectedBranch.questionsCount ? (
                                        <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                            العدد المعتمد
                                        </span>
                                    ) : (
                                        <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                                            أقل من المعتمد
                                        </span>
                                    )}
                                </div>

                                {/* Stepper Control */}
                                <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/60">
                                    <button
                                        type="button"
                                        onClick={() => setQuestionsCount(prev => Math.max(1, prev - 1))}
                                        disabled={questionsCount <= 1}
                                        className="w-11 h-11 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-black text-xl hover:bg-slate-100 dark:hover:bg-slate-750 transition-all flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed shadow-xs active:scale-95"
                                        title="إنقاص موضع"
                                    >
                                        -
                                    </button>

                                    <div className="text-center">
                                        <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                                            {questionsCount}
                                        </div>
                                        <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                            {questionsCount === 1 ? 'موضع واحد' : questionsCount === 2 ? 'موضعان' : questionsCount <= 10 ? 'مواضع' : 'موضعاً'}
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setQuestionsCount(prev => Math.min(40, prev + 1))}
                                        disabled={questionsCount >= 40}
                                        className="w-11 h-11 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black text-xl hover:from-amber-600 hover:to-orange-600 transition-all flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed shadow-md shadow-amber-500/20 active:scale-95"
                                        title="رفع عدد المواضع (+1)"
                                    >
                                        +
                                    </button>
                                </div>

                                {/* Quick Presets */}
                                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                                    <span className="text-[11px] font-bold text-slate-400 ml-1">خيارات سريعة:</span>
                                    
                                    <button
                                        type="button"
                                        onClick={() => setQuestionsCount(selectedBranch.questionsCount)}
                                        className={`text-xs px-2.5 py-1 rounded-xl font-bold transition-all border ${
                                            questionsCount === selectedBranch.questionsCount
                                                ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                                        }`}
                                    >
                                        المعتمد ({selectedBranch.questionsCount})
                                    </button>

                                    {[
                                        selectedBranch.questionsCount + 2,
                                        selectedBranch.questionsCount + 5,
                                        selectedBranch.questionsCount <= 8 ? 10 : null,
                                        selectedBranch.questionsCount < 15 ? 15 : null,
                                        selectedBranch.questionsCount < 20 ? 20 : null,
                                    ].filter((val, idx, arr) => val && val <= 40 && arr.indexOf(val) === idx && val !== selectedBranch.questionsCount).map(val => (
                                        <button
                                            key={val}
                                            type="button"
                                            onClick={() => setQuestionsCount(val)}
                                            className={`text-xs px-2.5 py-1 rounded-xl font-bold transition-all border ${
                                                questionsCount === val
                                                    ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                                                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                                            }`}
                                        >
                                            {val} مواضع
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Theoretical Tajweed Card */}
                        {selectedBranch && (
                            <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/40 transition-all">
                                {isTajweedEligible ? (
                                    <label className="flex items-start gap-3 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={includeTajweedTheo}
                                            onChange={(e) => setIncludeTajweedTheo(e.target.checked)}
                                            className="mt-1 w-5 h-5 rounded-lg text-amber-600 focus:ring-amber-500 border-slate-300 dark:border-slate-600 cursor-pointer accent-amber-600"
                                        />
                                        <div>
                                            <div className="text-sm font-black text-slate-800 dark:text-white flex items-center gap-2">
                                                <span>تضمين التجويد النظري الشفوي</span>
                                                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-200/80 dark:bg-amber-800 text-amber-900 dark:text-amber-100 font-bold">
                                                    المستوى {tajweedLevel} (5 درجات)
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                                                {includeTajweedTheo 
                                                    ? 'سؤالان شفهيان محددان (لكل سؤال 2.5 درجة). توزيع الدرجات: حفظ 80%، تجويد تطبيقي 15%، تجويد نظري 5%.'
                                                    : 'تم إيقاف التجويد النظري: توزع الدرجات: حفظ 80%، تجويد تطبيقي 20%.'}
                                            </p>
                                        </div>
                                    </label>
                                ) : (
                                    <div className="flex items-center gap-2.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                                        <svg className="w-4 h-4 text-sky-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                        <span>هذا الفرع معفي تماماً من التجويد النظري وفق لائحة خيركم (حفظ 80% وتجويد تطبيقي 20%).</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Device recommendation note */}
                        <div className="flex items-center gap-2.5 p-3 bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-800/30 rounded-xl text-amber-800 dark:text-amber-300 text-xs font-bold">
                            <svg className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                            <span>تنبيه: يُفضّل استخدام جهاز الحاسب الآلي (كمبيوتر أو لابتوب) لتقييم الاختبار بسلاسة.</span>
                        </div>
                    </div>

                    {/* Action Buttons (Sticky / Shrink-0) */}
                    <div className="shrink-0 p-3.5 sm:p-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-sm flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="flex-1 px-4 py-3 sm:py-3.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-2xl font-bold text-sm sm:text-base transition-colors disabled:opacity-50"
                        >
                            إلغاء
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting || !selectedBranchId}
                            className="flex-[2] px-5 py-3 sm:py-3.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white rounded-2xl font-black text-sm sm:text-base shadow-lg shadow-amber-600/25 transition-all active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center gap-2"
                        >
                            {isSubmitting ? (
                                <>
                                    <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg>
                                    <span>جاري إنشاء الاختبار...</span>
                                </>
                            ) : (
                                <>
                                    <span>إنشاء ومتابعة الاختبار</span>
                                    <svg className="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                    </svg>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
