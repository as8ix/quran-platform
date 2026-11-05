'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '@/app/components/Navbar';
import LoadingScreen from '@/app/components/LoadingScreen';
import BackButton from '@/app/components/BackButton';
import { quranData } from '@/app/data/quranData';
import ExamMushafViewer from '@/app/components/ExamMushafViewer';
import { calculateQuestionScores } from '@/app/utils/khayrukumBranches';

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
    const [isAddingQuestion, setIsAddingQuestion] = useState(false);
    const [showSkipModal, setShowSkipModal] = useState(false);

    const handleAddExtraQuestion = async () => {
        setIsAddingQuestion(true);
        try {
            const res = await fetch(`/api/quran-exams/${id}/generate-questions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ addOne: true })
            });
            if (res.ok) {
                const updatedQuestions = await res.json();
                setExam(prev => ({
                    ...prev,
                    questions: updatedQuestions,
                    questionsCount: updatedQuestions.length
                }));
                toast.success(`تمت إضافة الموضع (${updatedQuestions.length}) بنجاح! 🎯`);
            } else {
                const data = await res.json().catch(() => ({}));
                toast.error(data.error || 'تعذر إضافة موضع إضافي');
            }
        } catch (e) {
            console.error(e);
            toast.error('خطأ في الاتصال بالخادم');
        } finally {
            setIsAddingQuestion(false);
        }
    };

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
    const lockAndGoToNext = (targetIndex, silent = false) => {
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
            }).catch(() => { });
        }

        // Optimistically lock in local state
        setExam(prev => {
            const updatedQs = [...prev.questions];
            updatedQs[currentIndex] = { ...updatedQs[currentIndex], isAnswered: true, errors };
            return { ...prev, questions: updatedQs };
        });

        // Keep teacher's scroll position locked so they don't get yanked up
        const currentScrollY = typeof window !== 'undefined' ? window.scrollY : 0;

        const nextQ = exam.questions[targetIndex];
        setCurrentIndex(targetIndex);
        setErrors(nextQ.errors || []);
        setPopover(null);

        if (!silent) {
            toast.success(`تم تقفيل السؤال (${question.order}) نهائياً والانتقال للتالي 🔒`, { duration: 2500 });
        }
        // Update URL quietly without triggering full Next.js page re-render
        window.history.replaceState(null, '', `/teacher/exams/${id}/evaluate/${nextQ.id}`);

        // Restore scroll position cleanly
        if (typeof window !== 'undefined') {
            requestAnimationFrame(() => {
                window.scrollTo({ top: currentScrollY, behavior: 'instant' });
            });
        }
    };

    const scoreInfo = calculateQuestionScores(exam);
    const questionScore = scoreInfo.questionScore;
    const questionHifzMax = scoreInfo.hifzMax;
    const questionTajweedMax = scoreInfo.tajweedMax;

    const hifzDeductions = errors.filter(e => e.errorType === 'HIFZ').reduce((acc, curr) => acc + curr.deduction, 0);
    const tajweedDeductions = errors.filter(e => e.errorType === 'TAJWEED').reduce((acc, curr) => acc + curr.deduction, 0);
    const totalQDeductions = Number((hifzDeductions + tajweedDeductions).toFixed(2));
    const isSkipped = errors.some(e => e.notes && (e.notes.includes('لم يجب') || e.notes.includes('تجاوز الموضع') || e.notes.includes('تجاوز السؤال')));
    const isExhausted = isSkipped || (hifzDeductions >= questionHifzMax && tajweedDeductions >= questionTajweedMax);
    const remainingHifz = isSkipped ? 0 : Number(Math.max(0, questionHifzMax - hifzDeductions).toFixed(2));
    const remainingTajweed = Number(Math.max(0, questionTajweedMax - tajweedDeductions).toFixed(2));
    const remainingScore = Number((remainingHifz + remainingTajweed).toFixed(2));

    const handleStudentDidNotAnswer = () => {
        if (!exam || !question) return;
        if (isExhausted) {
            toast('تم حسم درجة هذا السؤال بالكامل بالفعل ⚠️', { icon: 'ℹ️' });
            return;
        }
        setShowSkipModal(true);
    };

    const confirmSkipQuestion = async () => {
        setShowSkipModal(false);
        const needed = Number(Math.max(0, questionHifzMax - hifzDeductions).toFixed(2));
        await handleAddError('HIFZ', needed, 'لم يجب الطالب على الموضع (تجاوز السؤال - حسم الحفظ)', true);
        toast.error(`تم تجاوز السؤال وحسم درجة حفظه (${questionHifzMax} درجة) ⏭️`, { duration: 2500 });
        handleNextOrFinish(true);
    };

    const handleAddError = async (type, deduction, notes, silent = false) => {
        if (!exam || !question) return;
        if (isExhausted && !notes?.includes('لم يجب') && !notes?.includes('تجاوز')) {
            toast.error(`تم استنفاد كامل درجة هذا السؤال (${questionScore} درجة) 🔒`);
            return;
        }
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
                if (!silent) {
                    toast.success(`تم تسجيل: ${notes.split('|')[0] || notes}`);
                }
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
    const handleNextOrFinish = async (silent = false) => {
        if (!exam || !question) return;

        if (currentIndex < exam.questions.length - 1) {
            // Lock current question and advance immediately
            lockAndGoToNext(currentIndex + 1, silent);
        } else if (exam.tajweedTheoWeight > 0 && (exam.tajweedTheoScore === null || exam.tajweedTheoScore === undefined)) {
            // Last question & has Theoretical Tajweed and NOT answered yet -> lock and navigate to Tajweed station
            setIsSubmitting(true);
            try {
                await fetch(`/api/quran-exams/${id}/questions/${question.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ isAnswered: true })
                });
            } catch (e) { }
            toast.success('تم تقفيل أسئلة الحفظ! جاري الانتقال للتجويد النظري... 📖');
            router.push(`/teacher/exams/${id}/evaluate/tajweed-theo`);
        } else {
            // Final question & (No theoretical tajweed OR Theoretical Tajweed was ALREADY answered at the beginning!) -> lock and finalize exam
            setIsSubmitting(true);
            try {
                await fetch(`/api/quran-exams/${id}/questions/${question.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ isAnswered: true })
                });
                const finRes = await fetch(`/api/quran-exams/${id}/finalize`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        tajweedTheoScore: exam.tajweedTheoScore
                    })
                });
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
    const errorsRef = useRef(errors);
    useEffect(() => {
        errorsRef.current = errors;
    }, [errors]);

    const handleUndoLastError = () => {
        const curErrors = errorsRef.current;
        if (!curErrors || curErrors.length === 0) {
            toast('لا توجد أخطاء مسجلة للتراجع عنها');
            return;
        }
        const lastErr = curErrors[curErrors.length - 1];
        handleDeleteError(lastErr.id);
        toast.success(`تم التراجع عن: ${lastErr.notes?.split('|')[0] || 'آخر خطأ'}`);
    };

    // Auto-scroll ONLY the ribbon horizontally without moving the window vertically
    useEffect(() => {
        if (ribbonRef.current) {
            const activeBtn = ribbonRef.current.querySelector(`[data-q-idx="${currentIndex}"]`);
            if (activeBtn) {
                const container = ribbonRef.current;
                const scrollLeft = activeBtn.offsetLeft - container.offsetWidth / 2 + activeBtn.offsetWidth / 2;
                container.scrollTo({
                    left: scrollLeft,
                    behavior: 'smooth'
                });
            }
        }
    }, [currentIndex]);

    // Keyboard Shortcuts Listener for high-speed evaluation
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Disable on mobile/touch screens to avoid conflict with WhatsApp notifications, keyboards, etc.
            if (typeof window !== 'undefined' && (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches)) {
                return;
            }

            // Don't trigger if user is typing in an input
            if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return;

            // If skip confirmation modal is open, Enter confirms and Escape cancels
            if (showSkipModal) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    confirmSkipQuestion();
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setShowSkipModal(false);
                }
                return;
            }

            // Navigation shortcuts
            if (e.key === 'ArrowLeft' || e.key === 'PageDown' || e.key === 'Enter') {
                // RTL: Left arrow, Enter, or PageDown = Lock and advance to Next Question
                e.preventDefault();
                handleNextOrFinish();
            } else if (e.key === 'ArrowRight' || e.key === 'PageUp') {
                // Return to previous question is strictly prohibited
                e.preventDefault();
                toast.error('الأسئلة السابقة مقفلة نهائياً ولا يمكن الرجوع إليها 🔒');
            } else if (e.key === '1') {
                e.preventDefault();
                handleAddError('HIFZ', 0.25, 'تنبيه');
            } else if (e.key === '2') {
                e.preventDefault();
                handleAddError('HIFZ', 1.0, 'فتح');
            } else if (e.key === '3') {
                e.preventDefault();
                handleAddError('TAJWEED', 0.25, 'لحن جلي');
            } else if (e.key === '4') {
                e.preventDefault();
                handleAddError('TAJWEED', 0.15, 'لحن خفي');
            } else if (e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0' || e.code === 'KeyX' || e.key === 'x' || e.key === 'X' || e.key === 'ء') {
                e.preventDefault();
                handleStudentDidNotAnswer();
            } else if (e.key === 'Backspace' || e.key === 'Delete' || ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z'))) {
                e.preventDefault();
                e.stopPropagation();
                handleUndoLastError();
            } else if (e.key === 'Escape') {
                setPopover(null);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [currentIndex, exam, question, showSkipModal, questionScore, totalQDeductions]);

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
    const isLastQuestion = currentIndex === exam.questions.length - 1;

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 font-noto" dir="rtl">
            <Navbar userType="teacher" userName={teacherName} onLogout={() => router.push('/login')} />

            <main className="max-w-[1600px] mx-auto px-4 pt-28 pb-12 relative" onClick={() => setPopover(null)}>
                {/* Top Bar: Back & Question Navigation Ribbon */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                    <BackButton
                        href={`/teacher/exams/${id}/evaluate`}
                        text="خروج مؤقت من الاختبار"
                        disableHotkey={true}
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

                        {/* Theoretical Tajweed Status / Quick Jump Button */}
                        {exam.tajweedTheoWeight > 0 && (
                            exam.tajweedTheoScore !== null && exam.tajweedTheoScore !== undefined ? (
                                <div className="text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 px-3 py-1.5 rounded-xl border border-emerald-200/60 dark:border-emerald-800/60 flex items-center gap-1">
                                    <span>تجويد نظري:</span>
                                    <span className="font-black">{exam.tajweedTheoScore}/5</span>
                                    <span>✓</span>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => router.push(`/teacher/exams/${id}/evaluate/tajweed-theo`)}
                                    className="text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-xl border border-amber-300/60 dark:border-amber-700/60 transition-colors flex items-center gap-1.5"
                                    title="اختبار التجويد النظري متاح الآن أو في نهاية أسئلة الحفظ"
                                >
                                    <span>📖</span>
                                    <span>التجويد النظري</span>
                                </button>
                            )
                        )}

                        <button
                            onClick={handleNextOrFinish}
                            disabled={isSubmitting}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs md:text-sm transition-all shadow-md hover:shadow-emerald-600/20 flex items-center gap-2 active:scale-95 disabled:opacity-50"
                            title="تقفيل السؤال الحالي نهائياً والانتقال للتالي"
                        >
                            <span>{isLastQuestion ? (exam.tajweedTheoWeight > 0 && (exam.tajweedTheoScore === null || exam.tajweedTheoScore === undefined) ? 'تقفيل الحفظ والانتقال للتجويد النظري' : 'تقفيل واعتماد النتيجة النهائية') : 'تقفيل السؤال والانتقال للتالي'}</span>
                            <svg className="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                        </button>
                    </div>
                </div>

                {/* Horizontal Quick Question Ribbon (0ms Jump to any of the 30 questions) */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-200 dark:border-slate-800 shadow-sm mb-6" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-between mb-2 px-1">
                        <span className="text-xs font-black text-slate-500 flex items-center gap-1.5">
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
                                    className={`w-9 h-9 rounded-xl font-black text-xs shrink-0 transition-all flex items-center justify-center relative ${isActive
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

                        {/* Add extra question button */}
                        <button
                            type="button"
                            onClick={handleAddExtraQuestion}
                            disabled={isAddingQuestion}
                            className="h-9 px-3 rounded-xl font-black text-xs shrink-0 transition-all flex items-center justify-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-dashed border-amber-400 dark:border-amber-600 active:scale-95 disabled:opacity-50"
                            title="إضافة موضع (سؤال) جديد للاختبار"
                        >
                            <span className="text-sm font-black">+</span>
                            <span>{isAddingQuestion ? 'جاري الإضافة...' : 'موضع إضافي'}</span>
                        </button>
                    </div>
                </div>

                {/* Main Interactive Row: Right Side = Error Buttons (Vertical & Sticky) | Left Side = Mushaf (Side-by-Side Pages) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start mb-6">
                    {/* Right Column: Error Action Buttons (Stacked Vertically & Pinned in View) */}
                    <div className="lg:col-span-3 xl:col-span-3 space-y-4 lg:sticky lg:top-32 self-start z-20 lg:pt-2">
                        {/* Hifz Errors Box */}
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm">
                            <div className="flex items-center justify-between mb-3">
                                <h2 className="text-sm sm:text-base font-black text-slate-800 dark:text-white flex items-center gap-2">
                                    <span className="w-2 h-4 sm:h-5 bg-rose-500 rounded-full"></span>
                                    <span>أخطاء الحفظ</span>
                                </h2>
                                <span className="text-[11px] font-bold text-slate-400">
                                    (1, 2)
                                </span>
                            </div>
                            <div className="flex flex-col gap-2.5">
                                <button
                                    onClick={() => handleAddError('HIFZ', 0.25, 'تنبيه')}
                                    className="w-full p-3 rounded-2xl border-2 border-rose-100 dark:border-rose-900/40 bg-rose-50/60 dark:bg-rose-950/20 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-all flex items-center justify-between text-rose-700 dark:text-rose-400 font-bold active:scale-98 shadow-xs"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono border border-slate-200/50 dark:border-slate-700/50 font-bold">1</span>
                                        <span className="text-sm font-black">تنبيه</span>
                                    </div>
                                    <span className="text-xs bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg shadow-xs font-black text-rose-600 dark:text-rose-400">-0.25 درجة</span>
                                </button>
                                <button
                                    onClick={() => handleAddError('HIFZ', 1.0, 'فتح')}
                                    className="w-full p-3 rounded-2xl border-2 border-rose-200 dark:border-rose-900/60 bg-rose-100/70 dark:bg-rose-900/30 hover:bg-rose-200/80 dark:hover:bg-rose-900/50 transition-all flex items-center justify-between text-rose-800 dark:text-rose-300 font-bold active:scale-98 shadow-xs"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono border border-slate-200/50 dark:border-slate-700/50 font-bold">2</span>
                                        <span className="text-sm font-black">فتح (رد)</span>
                                    </div>
                                    <span className="text-xs bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg shadow-xs font-black text-rose-700 dark:text-rose-300">-1.0 درجة</span>
                                </button>
                            </div>
                        </div>

                        {/* Tajweed Errors Box */}
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm">
                            <div className="flex items-center justify-between mb-3">
                                <h2 className="text-sm sm:text-base font-black text-slate-800 dark:text-white flex items-center gap-2">
                                    <span className="w-2 h-4 sm:h-5 bg-sky-500 rounded-full"></span>
                                    <span>أخطاء التجويد</span>
                                </h2>
                                <span className="text-[11px] font-bold text-slate-400">
                                    (3, 4)
                                </span>
                            </div>
                            <div className="flex flex-col gap-2.5">
                                <button
                                    onClick={() => handleAddError('TAJWEED', 0.25, 'لحن جلي')}
                                    className="w-full p-3 rounded-2xl border-2 border-sky-100 dark:border-sky-900/40 bg-sky-50/60 dark:bg-sky-950/20 hover:bg-sky-100 dark:hover:bg-sky-900/40 transition-all flex items-center justify-between text-sky-700 dark:text-sky-400 font-bold active:scale-98 shadow-xs"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono border border-slate-200/50 dark:border-slate-700/50 font-bold">3</span>
                                        <span className="text-sm font-black">لحن جلي</span>
                                    </div>
                                    <span className="text-xs bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg shadow-xs font-black text-sky-600 dark:text-sky-400">-0.25 درجة</span>
                                </button>
                                <button
                                    onClick={() => handleAddError('TAJWEED', 0.15, 'لحن خفي')}
                                    className="w-full p-3 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all flex items-center justify-between text-slate-700 dark:text-slate-300 font-bold active:scale-98 shadow-xs"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono border border-slate-200/50 dark:border-slate-700/50 font-bold">4</span>
                                        <span className="text-sm font-black">لحن خفي</span>
                                    </div>
                                    <span className="text-xs bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg shadow-xs font-black text-slate-700 dark:text-slate-300">-0.15 درجة</span>
                                </button>
                            </div>
                        </div>

                        {/* Skip / Student Did Not Answer Box */}
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                    <span className="w-2 h-4 bg-amber-500 rounded-full"></span>
                                    <span>عدم الإجابة / تخطي الموضع</span>
                                </span>
                                <span className="text-[11px] font-bold text-slate-400">
                                    (X, 0)
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleStudentDidNotAnswer}
                                disabled={isExhausted}
                                className={`w-full p-3 rounded-2xl border-2 transition-all flex items-center justify-between font-bold active:scale-98 shadow-xs ${
                                    isExhausted
                                        ? 'border-red-200 dark:border-red-900/40 bg-red-50/50 dark:bg-red-950/20 text-red-400 opacity-60 cursor-not-allowed'
                                        : 'border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-700 dark:text-red-300'
                                }`}
                                title="حسم درجة السؤال بالكامل والانتقال للسؤال التالي"
                            >
                                <div className="flex items-center gap-2.5">
                                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono border border-slate-200/50 dark:border-slate-700/50 font-bold">X</span>
                                    <span className="text-xs sm:text-sm font-black">لم يجب / تجاوز السؤال</span>
                                </div>
                                <span className="text-xs bg-white dark:bg-slate-800 px-2 py-0.5 rounded-lg shadow-xs font-black text-red-600 dark:text-red-400">
                                    -{questionHifzMax} حفظ
                                </span>
                            </button>
                        </div>

                        {/* Quick Undo Button */}
                        {errors.length > 0 && (
                            <button
                                onClick={handleUndoLastError}
                                type="button"
                                className="w-full py-2.5 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-400 border border-rose-200/60 dark:border-rose-900/50 text-xs font-bold transition-all flex items-center justify-center gap-2 active:scale-95 shadow-xs"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
                                <span>تراجع عن آخر خطأ (Backspace)</span>
                            </button>
                        )}
                    </div>

                    {/* Left Column: Interactive Mushaf Viewer */}
                    <div className="lg:col-span-9 xl:col-span-9 bg-white dark:bg-slate-900 rounded-3xl sm:rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden p-3 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-3 sm:mb-4">
                            <div className="flex items-center gap-3.5">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-2xl flex items-center justify-center font-black text-lg sm:text-xl shrink-0">
                                    {question.order}
                                </div>
                                <div>
                                    <h1 className="text-base sm:text-lg font-black text-slate-800 dark:text-white">
                                        سورة {getSurahName(question.surahId)}
                                    </h1>
                                    <div className="text-xs font-bold text-slate-500 mt-0.5 flex flex-wrap gap-2 items-center">
                                        <span>من آية ({question.startAyah})</span>
                                        <span className="text-slate-300">←</span>
                                        <span>إلى سورة {getSurahName(question.endSurahId)} آية ({question.endAyah})</span>
                                    </div>
                                </div>
                            </div>

                            {/* Question Max Score & Remaining Points Badge */}
                            <div className="flex items-center gap-2">
                                <div className={`px-3 py-1.5 rounded-2xl border text-xs font-bold flex items-center gap-2 transition-all ${
                                    isExhausted
                                        ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400'
                                        : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400'
                                }`}>
                                    <span className="text-slate-500 dark:text-slate-400">درجة السؤال:</span>
                                    <span className="font-black text-sm">
                                        {remainingScore} / {questionScore}
                                    </span>
                                    {isExhausted ? (
                                        <span className="bg-rose-600 text-white text-[10px] px-1.5 py-0.5 rounded-md font-black">استُنفدت بالكامل</span>
                                    ) : (
                                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">درجة</span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* The Interactive Mushaf Viewer */}
                        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-1.5 sm:p-3 border border-slate-100 dark:border-slate-700 min-h-[480px] sm:min-h-[600px]">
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
                </div>

                {/* Bottom Section: Errors Summary Record, Submit Button & Keyboard Shortcuts */}
                <div className="space-y-4">
                    {/* Errors Record Card */}
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                            <h2 className="text-base font-black text-slate-800 dark:text-white flex items-center gap-2">
                                <span>سجل أخطاء السؤال {question.order}</span>
                            </h2>
                            <div className="flex items-center gap-3 flex-wrap">
                                <div className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border ${
                                    isExhausted 
                                        ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950 dark:text-rose-300' 
                                        : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300'
                                }`}>
                                    <span>صافي السؤال:</span>
                                    <span className="font-black text-sm">{remainingScore} من {questionScore}</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs font-bold px-3 py-1.5 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 rounded-xl border border-rose-200/50 dark:border-rose-900/40">
                                    <span>خصم الحفظ:</span>
                                    <span className="font-black text-sm">{hifzDeductions} درجة</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs font-bold px-3 py-1.5 bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-400 rounded-xl border border-sky-200/50 dark:border-sky-900/40">
                                    <span>خصم التجويد:</span>
                                    <span className="font-black text-sm">{tajweedDeductions} درجة</span>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2 max-h-52 overflow-y-auto pl-1 custom-scrollbar">
                            {errors.length === 0 ? (
                                <div className="text-center py-6 text-slate-400 text-sm font-bold">
                                    لا توجد أخطاء مسجلة لهذا السؤال حتى الآن (درجة كاملة)
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                                    {errors.map((error, idx) => (
                                        <div key={error.id || idx} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-700/50 shadow-xs">
                                            <div>
                                                <div className="font-bold text-xs text-slate-800 dark:text-slate-200">
                                                    {error.notes}
                                                </div>
                                                <div className="text-[11px] text-rose-500 font-bold mt-0.5">
                                                    خصم {error.deduction} درجة
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => handleDeleteError(error.id)}
                                                className="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                                                title="حذف هذا الخطأ"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Next Question or Finalize Button */}
                    <div>
                        <button
                            onClick={handleNextOrFinish}
                            disabled={isSubmitting}
                            className={`w-full py-4 px-6 rounded-2xl font-black text-lg shadow-xl transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-3 ${!isLastQuestion || (exam.tajweedTheoScore !== null && exam.tajweedTheoScore !== undefined)
                                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-emerald-500/20'
                                    : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-amber-500/20'
                                }`}
                        >
                            <span>
                                {isSubmitting
                                    ? 'جاري المعالجة...'
                                    : !isLastQuestion
                                        ? `حفظ والانتقال للسؤال التالي (${question.order + 1} من ${exam.questions.length})`
                                        : (exam.tajweedTheoWeight > 0 && (exam.tajweedTheoScore === null || exam.tajweedTheoScore === undefined))
                                            ? 'الانتقال للتجويد النظري (سؤالان - 5 درجات)'
                                            : 'إنهاء الاختبار واعتماد النتيجة'}
                            </span>
                            {!isSubmitting && (
                                <svg className="w-5 h-5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                            )}
                        </button>
                    </div>

                    {/* Quick Keyboard Shortcuts Legend Bar (Desktop only, hidden on mobile) */}
                    <div className="hidden md:flex p-3 bg-slate-100/70 dark:bg-slate-900/40 rounded-2xl border border-slate-200/60 dark:border-slate-800 text-[11px] font-bold text-slate-500 flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                        <span>⌨️ اختصارات لوحة المفاتيح:</span>
                        <span><kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border shadow-xs">1</kbd> تنبيه (-0.25)</span>
                        <span><kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border shadow-xs">2</kbd> فتح (-1.0)</span>
                        <span><kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border shadow-xs">3</kbd> لحن جلي (-0.25)</span>
                        <span><kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border shadow-xs">4</kbd> لحن خفي (-0.15)</span>
                        <span><kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border shadow-xs">X أو 0</kbd> لم يجب والتالي</span>
                        <span><kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border shadow-xs">⌫ Backspace</kbd> تراجع عن الخطأ</span>
                        <span><kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border shadow-xs">Enter أو ←</kbd> تقفيل والانتقال للتالي</span>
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
                                onClick={() => handleAddError('HIFZ', 0.25, `تنبيه | في كلمة: ${popover.text}`)}
                                className="py-2 bg-rose-50 text-rose-600 dark:bg-rose-900/10 dark:text-rose-300 rounded-lg font-bold text-sm hover:bg-rose-100 transition-colors border border-rose-100 dark:border-rose-900/30"
                            >
                                تنبيه (-0.25)
                            </button>
                            <button
                                onClick={() => handleAddError('TAJWEED', 0.25, `لحن جلي | في كلمة: ${popover.text}`)}
                                className="py-2 bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400 rounded-lg font-bold text-sm hover:bg-sky-200 transition-colors"
                            >
                                لحن جلي (-0.25)
                            </button>
                            <button
                                onClick={() => handleAddError('TAJWEED', 0.15, `لحن خفي | في كلمة: ${popover.text}`)}
                                className="py-2 bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300 rounded-lg font-bold text-sm hover:bg-slate-200 transition-colors"
                            >
                                لحن خفي (-0.15)
                            </button>
                        </div>
                    </div>
                )}
            </main>

            {/* Custom Modern Confirmation Modal for Skipping / No-Answer */}
            {showSkipModal && (
                <div 
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150 font-noto"
                    dir="rtl"
                    onClick={() => setShowSkipModal(false)}
                >
                    <div 
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center space-y-4 animate-in zoom-in-95 duration-150"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="w-16 h-16 bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400 rounded-2xl flex items-center justify-center mx-auto text-3xl shadow-inner">
                            🚫
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-slate-900 dark:text-white">
                                تجاوز هذا الموضع
                            </h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 font-bold mt-2 leading-relaxed">
                                سيُحسم <span className="text-red-600 dark:text-red-400">{questionHifzMax} درجة</span> (الحفظ فقط) من إجمالي {questionScore} درجة للموضع.
                                <span className="block text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-2 bg-emerald-50 dark:bg-emerald-950/40 py-1.5 px-2.5 rounded-xl border border-emerald-200/60 dark:border-emerald-800/40">
                                    ✓ درجة التجويد ({questionTajweedMax} درجة) لن تُحسم وتبقى للطالب
                                </span>
                            </p>
                        </div>
                        <div className="flex gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowSkipModal(false)}
                                className="flex-1 py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-sm transition-colors active:scale-95"
                            >
                                إلغاء
                            </button>
                            <button
                                type="button"
                                onClick={confirmSkipQuestion}
                                className="flex-1 py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-sm shadow-lg shadow-red-600/25 transition-all active:scale-95 flex items-center justify-center gap-1.5"
                            >
                                <span>تأكيد الحسم (-{questionHifzMax})</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
