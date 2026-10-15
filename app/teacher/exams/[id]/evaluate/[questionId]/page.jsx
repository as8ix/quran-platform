'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '@/app/components/Navbar';
import LoadingScreen from '@/app/components/LoadingScreen';
import BackButton from '@/app/components/BackButton';
import { quranData } from '@/app/data/quranData';
import ExamMushafViewer from '@/app/components/ExamMushafViewer';

export default function QuestionEvaluatePage() {
    const { id, questionId } = useParams();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [exam, setExam] = useState(null);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [user, setUser] = useState(null);
    const [errors, setErrors] = useState([]);
    
    // For submitting
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // For word touch popover
    const [popover, setPopover] = useState(null);

    // Active question derived from state
    const question = exam?.questions ? exam.questions[currentIndex] : null;

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) setUser(JSON.parse(storedUser));
    }, []);

    // Initial load: fetch exam and locate target question index
    useEffect(() => {
        if (!id) return;
        const fetchExamAndQuestion = async () => {
            try {
                const res = await fetch(`/api/quran-exams/${id}`);
                if (res.ok) {
                    const data = await res.json();
                    setExam(data);

                    const targetIdx = data.questions.findIndex(q => q.id === parseInt(questionId));
                    // If target question is already completed/locked, automatically redirect to the first unanswered question
                    const firstUnansweredIdx = data.questions.findIndex(q => !q.isAnswered);
                    let initialIdx = targetIdx >= 0 ? targetIdx : 0;
                    
                    if (data.questions[initialIdx]?.isAnswered && firstUnansweredIdx !== -1) {
                        initialIdx = firstUnansweredIdx;
                        toast('هذا السؤال مقفل مسبقاً، تم نقلك للسؤال الحالي 🔒', { icon: 'ℹ️' });
                    }

                    setCurrentIndex(initialIdx);

                    const initialQ = data.questions[initialIdx];
                    if (initialQ) {
                        setErrors(initialQ.errors || []);
                        if (initialQ.id !== parseInt(questionId)) {
                            window.history.replaceState(null, '', `/teacher/exams/${id}/evaluate/${initialQ.id}`);
                        }
                    }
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
        fetchExamAndQuestion();
    }, [id, questionId, router]);

    // Strict forward-only question switcher (Locking current question permanently)
    const lockAndGoToNext = (targetIndex) => {
        if (!exam || !exam.questions) return;
        if (targetIndex <= currentIndex) {
            toast.error('الأسئلة السابقة مقفلة نهائياً ولا يمكن الرجوع إليها 🔒');
            return;
        }
        if (targetIndex >= exam.questions.length) return;

        // Permanently lock current question in database
        if (question) {
            fetch(`/api/quran-exams/${id}/questions/${question.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isAnswered: true })
            }).catch(() => {});
        }

        // Optimistically lock in local state
        setExam(prev => {
            const updatedQs = [...prev.questions];
            updatedQs[currentIndex] = { ...updatedQs[currentIndex], isAnswered: true, errors };
            return { ...prev, questions: updatedQs };
        });

        const nextQ = exam.questions[targetIndex];
        setCurrentIndex(targetIndex);
        setErrors(nextQ.errors || []);
        setPopover(null);

        toast.success(`تم تقفيل السؤال (${question.order}) نهائياً والانتقال للتالي 🔒`, { duration: 2500 });
        // Update URL quietly without triggering full Next.js page re-render
        window.history.replaceState(null, '', `/teacher/exams/${id}/evaluate/${nextQ.id}`);
    };

    const handleAddError = async (type, deduction, notes) => {
        if (!exam || !question) return;
        const tempId = Date.now();
        const newError = { id: tempId, examId: exam.id, questionId: question.id, errorType: type, deduction, notes, isTemp: true };
        
        // Optimistic update
        setErrors(prev => [...prev, newError]);
        setPopover(null); // Close popover if open

        // Also update in exam.questions for the question ribbon
        setExam(prev => {
            const updated = [...prev.questions];
            const currentQ = updated[currentIndex];
            updated[currentIndex] = { ...currentQ, errors: [...(currentQ.errors || []), newError] };
            return { ...prev, questions: updated };
        });

        try {
            const res = await fetch(`/api/quran-exams/${id}/errors`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ questionId: question.id, type, deduction, notes })
            });

            if (res.ok) {
                const savedError = await res.json();
                setErrors(prev => prev.map(e => e.id === tempId ? savedError : e));
                setExam(prev => {
                    const updated = [...prev.questions];
                    const currentQ = updated[currentIndex];
                    updated[currentIndex] = { 
                        ...currentQ, 
                        errors: (currentQ.errors || []).map(e => e.id === tempId ? savedError : e) 
                    };
                    return { ...prev, questions: updated };
                });
                toast.success(`تم تسجيل: ${notes.split('|')[0] || notes}`);
            } else {
                toast.error('فشل في حفظ الخطأ');
                setErrors(prev => prev.filter(e => e.id !== tempId));
            }
        } catch (error) {
            console.error(error);
            toast.error('خطأ في الاتصال');
            setErrors(prev => prev.filter(e => e.id !== tempId));
        }
    };

    const handleDeleteError = async (errorId) => {
        const errorToDelete = errors.find(e => e.id === errorId);
        if (errorToDelete?.isTemp) return; // Wait for it to save

        // Optimistic delete
        setErrors(prev => prev.filter(e => e.id !== errorId));
        setExam(prev => {
            const updated = [...prev.questions];
            const currentQ = updated[currentIndex];
            updated[currentIndex] = { 
                ...currentQ, 
                errors: (currentQ.errors || []).filter(e => e.id !== errorId) 
            };
            return { ...prev, questions: updated };
        });

        try {
            const res = await fetch(`/api/quran-exams/${id}/errors?errorId=${errorId}`, {
                method: 'DELETE'
            });

            if (!res.ok) {
                toast.error('فشل في حذف الخطأ');
                // Revert
                setErrors(prev => [...prev, errorToDelete]);
            }
        } catch (err) {
            console.error(err);
            toast.error('خطأ في الاتصال');
            setErrors(prev => [...prev, errorToDelete]);
        }
    };

    // Navigation / Finalize Handler
    const handleNextOrFinish = async () => {
        if (!exam || !question) return;

        if (currentIndex < exam.questions.length - 1) {
            // Lock current question and advance immediately
            lockAndGoToNext(currentIndex + 1);
        } else if (exam.tajweedTheoWeight > 0) {
            // Last question & has Theoretical Tajweed -> lock and navigate to Tajweed station
            setIsSubmitting(true);
            try {
                await fetch(`/api/quran-exams/${id}/questions/${question.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ isAnswered: true })
                });
            } catch (e) {}
            toast.success('تم تقفيل أسئلة الحفظ! جاري الانتقال للتجويد النظري... 📖');
            router.push(`/teacher/exams/${id}/evaluate/tajweed-theo`);
        } else {
            // Final question & No theoretical tajweed -> lock and finalize exam
            setIsSubmitting(true);
            try {
                await fetch(`/api/quran-exams/${id}/questions/${question.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ isAnswered: true })
                });
                const finRes = await fetch(`/api/quran-exams/${id}/finalize`, { method: 'POST' });
                if (finRes.ok) {
                    toast.success('تم تقفيل الاختبار واعتماد النتيجة النهائية بنجاح! 🏆');
                    router.push(`/teacher/exams/${id}/evaluate`);
                } else {
                    const data = await finRes.json().catch(() => ({}));
                    toast.error(data.error || 'حدث خطأ أثناء اعتماد النتيجة');
                }
            } catch (err) {
                console.error(err);
                toast.error('خطأ في الاتصال بالخادم');
            } finally {
                setIsSubmitting(false);
            }
        }
    };

    // Ribbon ref to automatically scroll active question into view
    const ribbonRef = useRef(null);

    // Auto-scroll the active question button into view in the ribbon
    useEffect(() => {
        if (ribbonRef.current) {
            const activeBtn = ribbonRef.current.querySelector(`[data-q-idx="${currentIndex}"]`);
            if (activeBtn) {
                activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }
        }
    }, [currentIndex]);

    // Keyboard Shortcuts Listener for high-speed evaluation (Navigation only)
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Don't trigger if user is typing in an input
            if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return;

            // Navigation shortcuts
            if (e.key === 'ArrowLeft' || e.key === 'PageDown' || e.key === 'Enter') {
                // RTL: Left arrow, Enter, or PageDown = Lock and advance to Next Question
                e.preventDefault();
                handleNextOrFinish();
            } else if (e.key === 'ArrowRight' || e.key === 'PageUp') {
                // Return to previous question is strictly prohibited
                e.preventDefault();
                toast.error('الأسئلة السابقة مقفلة نهائياً ولا يمكن الرجوع إليها 🔒');
            } else if (e.key === 'Escape') {
                setPopover(null);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [currentIndex, exam, question]);

    // Listen for word clicks from the Mushaf Viewer
    useEffect(() => {
        window.handleWordClickCallback = (word, e) => {
            const rect = e.target.getBoundingClientRect();
            setPopover({ 
                word, 
                text: word.text,
                x: rect.left + rect.width / 2, 
                y: rect.bottom + window.scrollY + 10 
            });
        };
        return () => { delete window.handleWordClickCallback; };
    }, []);

    if (loading) return <LoadingScreen message="جاري تجهيز المقطع..." />;
    if (!exam || !question) return null;

    const teacherName = user ? `أهلًا ${user.name.split(' ')[0]} 👋` : 'أهلًا 👋';
    const getSurahName = (sid) => quranData.find(s => s.id === sid)?.name || '';

    const hifzDeductions = errors.filter(e => e.errorType === 'HIFZ').reduce((acc, curr) => acc + curr.deduction, 0);
    const tajweedDeductions = errors.filter(e => e.errorType === 'TAJWEED').reduce((acc, curr) => acc + curr.deduction, 0);

    const isLastQuestion = currentIndex === exam.questions.length - 1;

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 font-noto" dir="rtl">
            <Navbar userType="teacher" userName={teacherName} onLogout={() => router.push('/login')} />
            
            <main className="max-w-5xl mx-auto px-4 pt-28 pb-12 relative" onClick={() => setPopover(null)}>
                {/* Top Bar: Back & Question Navigation Ribbon */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                    <BackButton 
                        href={`/teacher/exams/${id}/evaluate`} 
                        text="خروج مؤقت من الاختبار" 
                    />
                    
                    {/* Navigation Buttons */}
                    <div className="flex items-center gap-2 self-end md:self-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-xl font-bold text-xs border border-slate-200 dark:border-slate-700 shadow-xs">
                            <span className="text-amber-500">🔒</span>
                            <span>الأسئلة السابقة مقفلة</span>
                        </div>
                        
                        <div className="text-xs md:text-sm font-black bg-amber-500/10 text-amber-700 dark:text-amber-400 px-3.5 py-1.5 rounded-xl border border-amber-300/60 dark:border-amber-700/60 flex items-center gap-1">
                            <span>السؤال</span>
                            <span className="text-amber-800 dark:text-amber-300">{question.order}</span>
                            <span>من</span>
                            <span>{exam.questions.length}</span>
                        </div>

                        <button 
                            onClick={handleNextOrFinish}
                            disabled={isSubmitting}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs md:text-sm transition-all shadow-md hover:shadow-emerald-600/20 flex items-center gap-2 active:scale-95 disabled:opacity-50"
                            title="تقفيل السؤال الحالي نهائياً والانتقال للتالي"
                        >
                            <span>{isLastQuestion ? (exam.tajweedTheoWeight > 0 ? 'تقفيل الحفظ والانتقال للتجويد النظري 📖' : 'تقفيل واعتماد النتيجة النهائية 🏆') : 'تقفيل السؤال والانتقال للتالي ←'}</span>
                        </button>
                    </div>
                </div>

                {/* Horizontal Quick Question Ribbon (0ms Jump to any of the 30 questions) */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-200 dark:border-slate-800 shadow-sm mb-6" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-between mb-2 px-1">
                        <span className="text-xs font-black text-slate-500 flex items-center gap-1.5">
                            <span>⚡</span>
                            <span>حالة الأسئلة ({exam.questions.length} أسئلة)</span>
                        </span>
                        <span className="text-[11px] font-bold text-slate-400">
                            الأسئلة السابقة تُقفل تلقائياً 🔒
                        </span>
                    </div>

                    <div ref={ribbonRef} className="flex gap-2 overflow-x-auto pb-1.5 custom-scrollbar">
                        {exam.questions.map((q, idx) => {
                            const isActive = idx === currentIndex;
                            const isLocked = idx < currentIndex || q.isAnswered;
                            const hasErrors = (q.errors && q.errors.length > 0) || (isActive && errors.length > 0);

                            const handleRibbonClick = () => {
                                if (isActive) return;
                                if (isLocked) {
                                    toast.error(`السؤال (${q.order}) مقفل نهائياً ولا يمكن الرجوع إليه 🔒`);
                                    return;
                                }
                                if (idx === currentIndex + 1) {
                                    handleNextOrFinish();
                                } else {
                                    toast('يجب تقفيل السؤال الحالي أولاً بالترتيب 🔒', { icon: '⏳' });
                                }
                            };

                            return (
                                <button
                                    key={q.id}
                                    data-q-idx={idx}
                                    type="button"
                                    onClick={handleRibbonClick}
                                    className={`w-9 h-9 rounded-xl font-black text-xs shrink-0 transition-all flex items-center justify-center relative ${
                                        isActive
                                            ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/30 scale-110 ring-4 ring-amber-500/20 z-10'
                                            : isLocked
                                                ? 'bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 cursor-not-allowed opacity-80'
                                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-amber-400'
                                    }`}
                                    title={isLocked ? `السؤال (${q.order}) مقفل نهائياً 🔒` : isActive ? `السؤال الحالي (${q.order})` : `السؤال القادم (${q.order})`}
                                >
                                    <span>{q.order}</span>
                                    {isLocked && (
                                        <span className="w-3.5 h-3.5 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-full text-[8px] flex items-center justify-center absolute -top-1 -right-1 ring-1 ring-white dark:ring-slate-900">
                                            🔒
                                        </span>
                                    )}
                                    {!isLocked && hasErrors && (
                                        <span className="w-2 h-2 rounded-full bg-rose-500 absolute -top-1 -right-1 ring-2 ring-white dark:ring-slate-900"></span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Quick Keyboard Helper Strip */}
                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between text-[11px] font-bold text-slate-400 gap-2">
                        <div className="flex items-center gap-2">
                            <span>⌨️ للتنقل:</span>
                            <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 font-mono text-[10px]">← أو Enter</span>
                            <span>تقفيل السؤال والانتقال للتالي</span>
                            <span className="text-slate-300">|</span>
                            <span className="text-amber-500 dark:text-amber-400 flex items-center gap-1 font-semibold">
                                <span>🔒</span>
                                <span>السابق مقفل</span>
                            </span>
                        </div>
                        <div className="text-slate-400 font-medium">
                            <span>🖱️ رصد الأخطاء والخصم بالنقر المباشر</span>
                        </div>
                    </div>
                </div>

                {/* Question Info Header & Interactive Mushaf Viewer */}
                <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden p-6 mb-6">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-14 h-14 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-2xl flex items-center justify-center font-black text-2xl shrink-0">
                            {question.order}
                        </div>
                        <div>
                            <h1 className="text-xl font-black text-slate-800 dark:text-white">
                                سورة {getSurahName(question.surahId)}
                            </h1>
                            <div className="text-sm font-bold text-slate-500 mt-1 flex flex-wrap gap-2 items-center">
                                <span>من آية ({question.startAyah})</span>
                                <span className="text-slate-300">←</span>
                                <span>إلى سورة {getSurahName(question.endSurahId)} آية ({question.endAyah})</span>
                            </div>
                        </div>
                    </div>
                    
                    {/* The Interactive Mushaf Viewer */}
                    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-700">
                        <ExamMushafViewer 
                            key={question.id}
                            startPage={question.startPage}
                            endPage={question.endPage}
                            startSurah={question.surahId}
                            startAyah={question.startAyah}
                            endSurah={question.endSurahId}
                            endAyah={question.endAyah}
                        />
                    </div>
                </div>

                {/* Grading Controls & Sidebar */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">
                        {/* Hifz Errors */}
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                                    <span className="w-2 h-6 bg-rose-500 rounded-full"></span>
                                    <span>أخطاء الحفظ</span>
                                </h2>
                                <span className="text-xs font-bold text-slate-400">
                                    رصد الخصم بالنقر
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <button 
                                    onClick={() => handleAddError('HIFZ', 0.5, 'تنبيه')}
                                    className="p-4 rounded-2xl border-2 border-rose-100 dark:border-rose-900/30 bg-rose-50/50 dark:bg-rose-900/10 hover:bg-rose-100 dark:hover:bg-rose-900/30 transition-colors flex flex-col items-center gap-2 text-rose-700 dark:text-rose-400 font-bold active:scale-95"
                                >
                                    <span className="text-lg">تنبيه</span>
                                    <span className="text-xs bg-white dark:bg-slate-800 px-2 py-1 rounded-md shadow-sm">-0.5 درجة</span>
                                </button>
                                <button 
                                    onClick={() => handleAddError('HIFZ', 1.0, 'فتح')}
                                    className="p-4 rounded-2xl border-2 border-rose-200 dark:border-rose-900/50 bg-rose-100 dark:bg-rose-900/20 hover:bg-rose-200 dark:hover:bg-rose-900/40 transition-colors flex flex-col items-center gap-2 text-rose-800 dark:text-rose-300 font-bold active:scale-95"
                                >
                                    <span className="text-lg">فتح (رد)</span>
                                    <span className="text-xs bg-white dark:bg-slate-800 px-2 py-1 rounded-md shadow-sm">-1.0 درجة</span>
                                </button>
                            </div>
                        </div>

                        {/* Tajweed Errors */}
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                                    <span className="w-2 h-6 bg-sky-500 rounded-full"></span>
                                    <span>أخطاء التجويد</span>
                                </h2>
                                <span className="text-xs font-bold text-slate-400">
                                    رصد الخصم بالنقر
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <button 
                                    onClick={() => handleAddError('TAJWEED', 0.25, 'تطبيقي')}
                                    className="p-4 rounded-2xl border-2 border-sky-100 dark:border-sky-900/30 bg-sky-50/50 dark:bg-sky-900/10 hover:bg-sky-100 dark:hover:bg-sky-900/30 transition-colors flex flex-col items-center gap-2 text-sky-700 dark:text-sky-400 font-bold active:scale-95"
                                >
                                    <span className="text-lg">خطأ تطبيقي (جلي)</span>
                                    <span className="text-xs bg-white dark:bg-slate-800 px-2 py-1 rounded-md shadow-sm">-0.25 درجة</span>
                                </button>
                                <button 
                                    onClick={() => handleAddError('TAJWEED', 0.25, 'نظري')}
                                    className="p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex flex-col items-center gap-2 text-slate-700 dark:text-slate-300 font-bold active:scale-95"
                                >
                                    <span className="text-lg">خطأ نظري (خفي)</span>
                                    <span className="text-xs bg-white dark:bg-slate-900 px-2 py-1 rounded-md shadow-sm">-0.25 درجة</span>
                                </button>
                            </div>
                        </div>

                        {/* Next Question or Finalize Button */}
                        <div className="pt-2">
                            <button 
                                onClick={handleNextOrFinish}
                                disabled={isSubmitting}
                                className={`w-full py-4 px-6 rounded-2xl font-black text-xl shadow-xl transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-3 ${
                                    !isLastQuestion
                                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-emerald-500/20' 
                                    : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-amber-500/20'
                                }`}
                            >
                                <span>
                                    {isSubmitting 
                                        ? 'جاري المعالجة...' 
                                        : !isLastQuestion
                                            ? `حفظ والانتقال للسؤال التالي (${question.order + 1} من ${exam.questions.length})` 
                                            : exam.tajweedTheoWeight > 0
                                                ? 'الانتقال للتجويد النظري (سؤالان - 5 درجات)'
                                                : '🏁 إنهاء الاختبار واعتماد النتيجة'}
                                </span>
                                {!isSubmitting && (
                                    <span className="text-xl">←</span>
                                )}
                            </button>
                        </div>

                        {/* Quick Keyboard Shortcuts Legend Bar */}
                        <div className="p-3 bg-slate-100/70 dark:bg-slate-900/40 rounded-2xl border border-slate-200/60 dark:border-slate-800 text-[11px] font-bold text-slate-500 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                            <span>⌨️ اختصارات سريعة:</span>
                            <span><kbd className="px-1 py-0.5 bg-white dark:bg-slate-800 rounded border">←</kbd> التالي</span>
                            <span><kbd className="px-1 py-0.5 bg-white dark:bg-slate-800 rounded border">→</kbd> السابق</span>
                            <span><kbd className="px-1 py-0.5 bg-white dark:bg-slate-800 rounded border">1</kbd> تنبيه</span>
                            <span><kbd className="px-1 py-0.5 bg-white dark:bg-slate-800 rounded border">2</kbd> فتح</span>
                            <span><kbd className="px-1 py-0.5 bg-white dark:bg-slate-800 rounded border">3</kbd> تطبيقي</span>
                            <span><kbd className="px-1 py-0.5 bg-white dark:bg-slate-800 rounded border">4</kbd> خفي</span>
                            <span><kbd className="px-1 py-0.5 bg-white dark:bg-slate-800 rounded border">⌫</kbd> تراجع</span>
                        </div>
                    </div>

                    {/* Summary Sidebar */}
                    <div className="lg:col-span-1">
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm sticky top-28">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-black text-slate-800 dark:text-white">
                                    سجل أخطاء السؤال {question.order}
                                </h2>
                                {errors.length > 0 && (
                                    <button
                                        onClick={() => {
                                            const lastErr = errors[errors.length - 1];
                                            handleDeleteError(lastErr.id);
                                        }}
                                        className="text-xs text-rose-500 hover:text-rose-600 font-bold"
                                        title="تراجع عن آخر خطأ (Backspace)"
                                    >
                                        ↩️ تراجع
                                    </button>
                                )}
                            </div>
                            
                            <div className="space-y-4 mb-6">
                                <div className="flex justify-between items-center text-sm font-bold p-3 bg-rose-50 dark:bg-rose-900/10 rounded-xl text-rose-700 dark:text-rose-400">
                                    <span>خصم الحفظ:</span>
                                    <span>{hifzDeductions} درجة</span>
                                </div>
                                <div className="flex justify-between items-center text-sm font-bold p-3 bg-sky-50 dark:bg-sky-900/10 rounded-xl text-sky-700 dark:text-sky-400">
                                    <span>خصم التجويد:</span>
                                    <span>{tajweedDeductions} درجة</span>
                                </div>
                            </div>

                            <div className="space-y-2 max-h-60 overflow-y-auto pl-2 custom-scrollbar">
                                {errors.length === 0 ? (
                                    <div className="text-center py-6 text-slate-400 text-sm font-bold">
                                        لا توجد أخطاء مسجلة لهذا السؤال
                                    </div>
                                ) : (
                                    errors.map((error, idx) => (
                                        <div key={error.id || idx} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/50">
                                            <div>
                                                <div className="font-bold text-sm text-slate-700 dark:text-slate-300">
                                                    {error.notes}
                                                </div>
                                                <div className="text-xs text-slate-400 font-medium">
                                                    خصم {error.deduction} درجة
                                                </div>
                                            </div>
                                            <button 
                                                onClick={() => handleDeleteError(error.id)}
                                                className="text-rose-500 hover:text-rose-700 p-1 text-sm font-bold"
                                                title="حذف هذا الخطأ"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Touch Popover for Word Clicking */}
                {popover && (
                    <div 
                        className="fixed z-50 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-3 min-w-[200px] animate-in fade-in zoom-in duration-150"
                        style={{
                            left: `${popover.x}px`,
                            top: `${popover.y}px`,
                            transform: 'translate(-50%, 0)'
                        }}
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="text-xs font-bold text-slate-400 mb-2 border-b border-slate-100 dark:border-slate-700 pb-1 flex justify-between items-center">
                            <span>الكلمة: {popover.text}</span>
                            <button onClick={() => setPopover(null)} className="text-slate-400 hover:text-slate-600">✕</button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                            <button 
                                onClick={() => handleAddError('HIFZ', 1.0, `فتح | في كلمة: ${popover.text}`)}
                                className="py-2 bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400 rounded-lg font-bold text-sm hover:bg-rose-200 transition-colors"
                            >
                                فتح (-1.0)
                            </button>
                            <button 
                                onClick={() => handleAddError('HIFZ', 0.5, `تنبيه | في كلمة: ${popover.text}`)}
                                className="py-2 bg-rose-50 text-rose-600 dark:bg-rose-900/10 dark:text-rose-300 rounded-lg font-bold text-sm hover:bg-rose-100 transition-colors border border-rose-100 dark:border-rose-900/30"
                            >
                                تنبيه (-0.5)
                            </button>
                            <button 
                                onClick={() => handleAddError('TAJWEED', 0.25, `تطبيقي | في كلمة: ${popover.text}`)}
                                className="py-2 bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400 rounded-lg font-bold text-sm hover:bg-sky-200 transition-colors"
                            >
                                خطأ تطبيقي (-0.25)
                            </button>
                            <button 
                                onClick={() => handleAddError('TAJWEED', 0.25, `نظري | في كلمة: ${popover.text}`)}
                                className="py-2 bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300 rounded-lg font-bold text-sm hover:bg-slate-200 transition-colors"
                            >
                                خطأ نظري (-0.25)
                            </button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
