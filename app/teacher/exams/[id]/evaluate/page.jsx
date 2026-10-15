'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../../../../components/Navbar';
import LoadingScreen from '../../../../components/LoadingScreen';
import BackButton from '../../../../components/BackButton';
import { quranData } from '../../../../data/quranData';

export default function EvaluateExamPage() {
    const { id } = useParams();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [exam, setExam] = useState(null);
    const [user, setUser] = useState(null);
    const [finalizing, setFinalizing] = useState(false);
    const [confirmModal, setConfirmModal] = useState(null);
    const fetchedRef = useRef(false);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) setUser(JSON.parse(storedUser));
    }, []);

    useEffect(() => {
        if (!id) return;
        // Prevent double execution (React StrictMode runs effects twice in dev)
        if (fetchedRef.current) return;
        fetchedRef.current = true;
        const fetchExam = async () => {
            try {
                const res = await fetch(`/api/quran-exams/${id}`);
                if (res.ok) {
                    const data = await res.json();
                    
                    // If no questions exist, generate them
                    if (data.questions.length === 0) {
                        setGenerating(true);
                        const genRes = await fetch(`/api/quran-exams/${id}/generate-questions`, { method: 'POST' });
                        if (genRes.ok) {
                            const newQuestions = await genRes.json();
                            data.questions = Array.isArray(newQuestions) ? newQuestions : [];
                            if (data.questions.length > 0) {
                                toast.success('تم توليد أسئلة الاختبار عشوائياً');
                            } else {
                                toast.error('لم يتم توليد أي سؤال، تحقق من محفوظات الطالب');
                            }
                        } else {
                            const errData = await genRes.json().catch(() => ({}));
                            toast.error(errData.error || 'فشل في توليد الأسئلة');
                        }
                        setGenerating(false);
                    }
                    
                    setExam(data);
                } else {
                    toast.error('فشل تحميل بيانات الاختبار');
                    router.push('/teacher/exams');
                }
            } catch (err) {
                console.error(err);
                toast.error('خطأ في الاتصال بالخادم');
            } finally {
                setLoading(false);
            }
        };
        fetchExam();
    }, [id, router]);

    if (loading || generating) return <LoadingScreen message={generating ? "جاري توليد الأسئلة من محفوظات الطالب..." : "جاري تجهيز الاختبار..."} />;
    if (!exam) return null;

    const teacherName = user ? `أهلًا ${user.name.split(' ')[0]} 👋` : 'أهلًا 👋';

    const getSurahName = (sid) => quranData.find(s => s.id === sid)?.name || '';

    const allAnswered = exam?.questions?.length > 0 && exam.questions.every(q => q.isAnswered);

    const executeFinalize = async () => {
        setFinalizing(true);
        setConfirmModal(null);
        try {
            const res = await fetch(`/api/quran-exams/${id}/finalize`, { method: 'POST' });
            if (res.ok) {
                toast.success('تم اعتماد الاختبار بنجاح');
                router.push('/teacher/exams');
            } else {
                const data = await res.json();
                toast.error(data.error || 'حدث خطأ أثناء اعتماد الاختبار');
                setFinalizing(false);
            }
        } catch (err) {
            console.error(err);
            toast.error('خطأ في الاتصال بالخادم');
            setFinalizing(false);
        }
    };

    const handleFinalize = () => {
        setConfirmModal({
            title: 'اعتماد النتيجة النهائية',
            message: 'هل أنت متأكد من إنهاء الاختبار واعتماد النتيجة النهائية؟ لا يمكن التعديل بعد الاعتماد.',
            icon: '🏆',
            confirmText: 'نعم، اعتماد النتيجة',
            confirmColor: 'bg-emerald-600 hover:bg-emerald-700',
            action: executeFinalize
        });
    };

    const executeRegenerateQuestions = async () => {
        setGenerating(true);
        setConfirmModal(null);
        try {
            const res = await fetch(`/api/quran-exams/${id}/generate-questions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ regenerate: true })
            });
            if (res.ok) {
                const newQuestions = await res.json();
                setExam(prev => ({ ...prev, questions: newQuestions }));
                toast.success('تم توليد نموذج أسئلة جديد بنجاح');
            } else {
                const data = await res.json();
                toast.error(data.error || 'فشل في إعادة توليد الأسئلة');
            }
        } catch (err) {
            console.error(err);
            toast.error('خطأ في الاتصال بالخادم');
        } finally {
            setGenerating(false);
        }
    };

    const handleRegenerateQuestions = () => {
        setConfirmModal({
            title: 'سحب نموذج أسئلة جديد',
            message: 'هل ترغب في سحب وتوليد نموذج أسئلة عشوائي آخر لهذا الاختبار؟ سيتم استبدال الأسئلة الحالية.',
            icon: '🔄',
            confirmText: 'نعم، سحب نموذج جديد',
            confirmColor: 'bg-amber-600 hover:bg-amber-700',
            action: executeRegenerateQuestions
        });
    };

    const answeredCount = exam?.questions ? exam.questions.filter(q => q.isAnswered).length : 0;
    const totalCount = exam?.questions ? exam.questions.length : 0;
    const firstUnansweredQuestion = exam?.questions ? (exam.questions.find(q => !q.isAnswered) || exam.questions[0]) : null;

    const getGradeInfo = (score, max) => {
        if (!max || score == null) return { text: '', color: 'text-slate-500', bg: 'bg-slate-100' };
        const pct = (score / max) * 100;
        if (pct >= 95) return { text: 'ممتاز مرتفع 🌟', color: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-900/30' };
        if (pct >= 90) return { text: 'ممتاز ✨', color: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-900/30' };
        if (pct >= 80) return { text: 'جيد جداً 👍', color: 'text-sky-700 dark:text-sky-400', bg: 'bg-sky-100 dark:bg-sky-900/30' };
        if (pct >= 70) return { text: 'جيد 👏', color: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-100 dark:bg-amber-900/30' };
        if (pct >= 60) return { text: 'مقبول', color: 'text-orange-700 dark:text-orange-400', bg: 'bg-orange-100 dark:bg-orange-900/30' };
        return { text: 'غير مجتاز', color: 'text-rose-700 dark:text-rose-400', bg: 'bg-rose-100 dark:bg-rose-900/30' };
    };

    const maxScore = (exam.hifzScoreWeight || 80) + (exam.tajweedAppWeight || 15) + (exam.tajweedTheoWeight || 5);
    const grade = getGradeInfo(exam.finalScore, maxScore);

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 font-noto" dir="rtl">
            <Navbar userType="teacher" userName={teacherName} onLogout={() => router.push('/login')} />
            
            <main className="max-w-4xl mx-auto px-4 pt-28 pb-12">
                <BackButton 
                    href="/teacher/exams" 
                    text="عودة للاختبارات" 
                    className="mb-6" 
                />

                {/* State 1: Exam is APPROVED -> Show Final Results Card */}
                {exam.status === 'APPROVED' ? (
                    <div className="space-y-6 animate-in fade-in zoom-in duration-300">
                        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden p-8 md:p-12 text-center relative">
                            <div className="w-24 h-24 bg-gradient-to-tr from-emerald-500 to-teal-400 text-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-emerald-500/20 text-4xl">
                                🏆
                            </div>
                            <span className={`px-4 py-1.5 rounded-full text-sm font-black inline-block mb-3 ${grade.bg} ${grade.color}`}>
                                التقدير: {grade.text}
                            </span>
                            <h1 className="text-3xl md:text-4xl font-black text-slate-800 dark:text-white mb-2">
                                نتيجة اختبار الطالب: {exam.student?.name}
                            </h1>
                            <p className="text-slate-500 font-bold mb-8">فرع الاختبار: {exam.branchName}</p>

                            {/* Big Score Box */}
                            <div className="max-w-xs mx-auto p-6 bg-slate-50 dark:bg-slate-800/60 rounded-3xl border border-slate-200 dark:border-slate-700 mb-8">
                                <div className="text-sm font-bold text-slate-500 mb-1">الدرجة النهائية</div>
                                <div className="text-5xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
                                    {exam.finalScore ?? 0}
                                    <span className="text-2xl text-slate-400 font-bold mr-1">/ {maxScore}</span>
                                </div>
                            </div>

                            {/* Score Breakdown Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-2xl mx-auto mb-8">
                                <div className="p-4 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl border border-emerald-100 dark:border-emerald-900/30">
                                    <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mb-1">درجة الحفظ والتلاوة</div>
                                    <div className="text-2xl font-black text-emerald-600 dark:text-emerald-300">
                                        {exam.hifzScore ?? exam.hifzScoreWeight} <span className="text-sm text-slate-400">/ {exam.hifzScoreWeight}</span>
                                    </div>
                                </div>
                                <div className="p-4 bg-sky-50/50 dark:bg-sky-950/20 rounded-2xl border border-sky-100 dark:border-sky-900/30">
                                    <div className="text-xs font-bold text-sky-700 dark:text-sky-400 mb-1">التجويد العملي</div>
                                    <div className="text-2xl font-black text-sky-600 dark:text-sky-300">
                                        {exam.tajweedAppScore ?? exam.tajweedAppWeight} <span className="text-sm text-slate-400">/ {exam.tajweedAppWeight}</span>
                                    </div>
                                </div>
                                <div className="p-4 bg-purple-50/50 dark:bg-purple-950/20 rounded-2xl border border-purple-100 dark:border-purple-900/30">
                                    <div className="text-xs font-bold text-purple-700 dark:text-purple-400 mb-1">التجويد النظري</div>
                                    <div className="text-2xl font-black text-purple-600 dark:text-purple-300">
                                        {exam.tajweedTheoScore ?? exam.tajweedTheoWeight} <span className="text-sm text-slate-400">/ {exam.tajweedTheoWeight}</span>
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={() => router.push('/teacher/exams')}
                                className="px-8 py-3.5 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-2xl font-bold shadow-lg transition-all active:scale-95"
                            >
                                العودة لقائمة الاختبارات
                            </button>
                        </div>
                    </div>
                ) : (
                    /* State 2: Exam In Preparation / Ready -> Clean Launch Hub */
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden p-8 md:p-12 text-center animate-in fade-in duration-300">
                        <div className="w-20 h-20 bg-amber-50 dark:bg-amber-900/20 text-amber-600 rounded-3xl flex items-center justify-center mx-auto mb-6 text-3xl shadow-sm">
                            🎯
                        </div>

                        <span className="px-4 py-1.5 rounded-full text-xs font-black bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 inline-block mb-3">
                            جاهز للاختبار
                        </span>

                        <h1 className="text-3xl md:text-4xl font-black text-slate-800 dark:text-white mb-3">
                            اختبار الطالب: {exam.student?.name}
                        </h1>
                        <p className="text-slate-500 font-medium max-w-md mx-auto mb-8 text-sm md:text-base">
                            تم تجهيز أسئلة الاختبار آلياً وفق المعايير والضوابط المعتمدة. عند البدء ستتنقل بين الأسئلة تباعاً حتى اعتماد النتيجة.
                        </p>

                        {/* Specs Pills */}
                        <div className="flex flex-wrap justify-center gap-3 mb-10">
                            <span className="bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 px-4 py-2 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <span>📖</span> الفرع: {exam.branchName}
                            </span>
                            <span className="bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 px-4 py-2 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <span>🔢</span> أسئلة الحفظ: {totalCount} أسئلة
                            </span>
                            <span className="bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 px-4 py-2 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <span>📏</span> مقدار السؤال: {exam.linesPerQuestion} أسطر
                            </span>
                            <span className="bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 px-4 py-2 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <span>🎓</span> التجويد النظري: {exam.tajweedTheoWeight > 0 ? 'سؤالان (5 درجات)' : 'معفي'}
                            </span>
                        </div>

                        {/* Progress Bar if partially completed */}
                        {answeredCount > 0 && (
                            <div className="max-w-md mx-auto mb-8">
                                <div className="flex justify-between text-xs font-bold text-slate-500 mb-2">
                                    <span>تقدم التقييم</span>
                                    <span>{answeredCount} من {totalCount} أسئلة</span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-slate-800 h-3 rounded-full overflow-hidden">
                                    <div 
                                        className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                                        style={{ width: `${(answeredCount / totalCount) * 100}%` }}
                                    ></div>
                                </div>
                            </div>
                        )}

                        {/* Computer Recommendation Notice */}
                        <div className="max-w-md mx-auto mb-6 p-4 rounded-2xl bg-amber-500/10 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-700/60 flex items-start gap-3.5 text-right text-amber-900 dark:text-amber-200 shadow-xs">
                            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 text-xl font-bold">
                                💻
                            </div>
                            <div className="text-xs md:text-sm leading-relaxed">
                                <span className="block font-black text-amber-950 dark:text-amber-100 text-sm mb-0.5">
                                    تنبيه هام قبل بدء الاختبار:
                                </span>
                                يُفضّل استخدام <strong>جهاز الحاسب الآلي (كمبيوتر أو لابتوب)</strong> للحصول على تجربة مثالية في تصفح المصحف، وسرعة رصد الخصمات، وتقفيل الأسئلة بسلاسة.
                            </div>
                        </div>

                        {/* Primary Action Button */}
                        {firstUnansweredQuestion ? (
                            <div className="space-y-4">
                                <button
                                    onClick={() => router.push(`/teacher/exams/${id}/evaluate/${firstUnansweredQuestion.id}`)}
                                    className="w-full max-w-sm py-4 px-8 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl font-black text-xl shadow-xl shadow-emerald-500/25 transition-all active:scale-[0.98] inline-flex items-center justify-center gap-3"
                                >
                                    <span>{answeredCount === 0 ? '🚀 بدء الاختبار الآن' : `▶️ متابعة الاختبار (السؤال ${firstUnansweredQuestion.order})`}</span>
                                    <svg className="w-5 h-5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                                </button>
                                
                                {answeredCount === 0 && (
                                    <div>
                                        <button
                                            onClick={handleRegenerateQuestions}
                                            disabled={generating}
                                            className="text-xs font-bold text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors inline-flex items-center gap-1.5 py-2 px-3 rounded-lg disabled:opacity-50"
                                        >
                                            <span className={generating ? 'animate-spin' : ''}>🔄</span>
                                            <span>توليد نموذج أسئلة آخر</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : exam.tajweedTheoWeight > 0 ? (
                            <div className="space-y-4">
                                <div className="text-sm font-bold text-emerald-600 mb-2">
                                    ✅ اكتملت أسئلة الحفظ والتلاوة!
                                </div>
                                <button
                                    onClick={() => router.push(`/teacher/exams/${id}/evaluate/tajweed-theo`)}
                                    className="w-full max-w-sm py-4 px-8 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-2xl font-black text-xl shadow-xl shadow-amber-500/25 transition-all active:scale-[0.98] inline-flex items-center justify-center gap-3"
                                >
                                    <span>📖 محطة التجويد النظري (سؤالان)</span>
                                    <svg className="w-5 h-5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                                </button>
                            </div>
                        ) : (
                            <button
                                onClick={handleFinalize}
                                disabled={finalizing}
                                className="w-full max-w-sm py-4 px-8 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl font-black text-xl shadow-xl shadow-emerald-500/25 transition-all active:scale-[0.98] inline-flex items-center justify-center gap-3"
                            >
                                <span>🏁 اعتماد النتيجة النهائية</span>
                            </button>
                        )}
                    </div>
                )}
            </main>

            {/* Custom Confirmation Modal (No Native Alerts) */}
            {confirmModal && (
                <div 
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
                    onClick={() => setConfirmModal(null)}
                >
                    <div 
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center space-y-4 animate-in zoom-in-95 duration-150"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-2xl flex items-center justify-center mx-auto text-2xl shadow-inner">
                            {confirmModal.icon || 'ℹ️'}
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-slate-900 dark:text-white">
                                {confirmModal.title}
                            </h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 font-bold mt-2 leading-relaxed">
                                {confirmModal.message}
                            </p>
                        </div>
                        <div className="flex gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => setConfirmModal(null)}
                                className="flex-1 py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-sm transition-colors"
                            >
                                إلغاء
                            </button>
                            <button
                                type="button"
                                onClick={confirmModal.action}
                                className={`flex-1 py-3 px-4 rounded-xl ${confirmModal.confirmColor || 'bg-emerald-600 hover:bg-emerald-700'} text-white font-black text-sm shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2`}
                            >
                                <span>{confirmModal.confirmText || 'تأكيد'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

