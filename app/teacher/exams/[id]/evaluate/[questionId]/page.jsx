'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../../../../../components/Navbar';
import LoadingScreen from '../../../../../components/LoadingScreen';
import BackButton from '../../../../../components/BackButton';
import { quranData } from '../../../../../data/quranData';
import ExamMushafViewer from '../../../../../components/ExamMushafViewer';

export default function QuestionEvaluatePage() {
    const { id, questionId } = useParams();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [exam, setExam] = useState(null);
    const [question, setQuestion] = useState(null);
    const [user, setUser] = useState(null);
    const [errors, setErrors] = useState([]);
    
    // For submitting
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // For word touch popover
    const [popover, setPopover] = useState(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) setUser(JSON.parse(storedUser));
    }, []);

    useEffect(() => {
        if (!id || !questionId) return;
        const fetchExamAndQuestion = async () => {
            try {
                const res = await fetch(`/api/quran-exams/${id}`);
                if (res.ok) {
                    const data = await res.json();
                    setExam(data);
                    const targetQ = data.questions.find(q => q.id === parseInt(questionId));
                    if (targetQ) {
                        setQuestion(targetQ);
                        setErrors(targetQ.errors || []);
                    } else {
                        toast.error('السؤال غير موجود');
                        router.push(`/teacher/exams/${id}/evaluate`);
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

    const handleAddError = async (type, deduction, notes) => {
        const tempId = Date.now();
        const newError = { id: tempId, examId: exam.id, questionId: question.id, errorType: type, deduction, notes, isTemp: true };
        
        // Optimistic update
        setErrors(prev => [...prev, newError]);
        setPopover(null); // Close popover if open

        try {
            const res = await fetch(`/api/quran-exams/${id}/errors`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ questionId: question.id, type, deduction, notes })
            });

            if (res.ok) {
                const savedError = await res.json();
                setErrors(prev => prev.map(e => e.id === tempId ? savedError : e));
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

    // Listen for word clicks from the Mushaf Viewer
    useEffect(() => {
        window.handleWordClickCallback = (word, e) => {
            const rect = e.target.getBoundingClientRect();
            // Position it below the word
            setPopover({ 
                word, 
                text: word.text,
                x: rect.left + rect.width / 2, 
                y: rect.bottom + window.scrollY + 10 
            });
        };
        return () => { delete window.handleWordClickCallback; };
    }, []);

    const handleDeleteError = async (errorId) => {
        const errorToDelete = errors.find(e => e.id === errorId);
        if (errorToDelete?.isTemp) return; // Wait for it to save

        // Optimistic delete
        setErrors(prev => prev.filter(e => e.id !== errorId));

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

    const handleCompleteQuestion = async () => {
        setIsSubmitting(true);
        try {
            const res = await fetch(`/api/quran-exams/${id}/questions/${question.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isAnswered: true })
            });

            if (res.ok) {
                toast.success('تم إنهاء المقطع بنجاح');
                router.push(`/teacher/exams/${id}/evaluate`);
            } else {
                toast.error('حدث خطأ أثناء حفظ الحالة');
            }
        } catch (err) {
            console.error(err);
            toast.error('خطأ في الاتصال');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (loading) return <LoadingScreen message="جاري تجهيز المقطع..." />;
    if (!exam || !question) return null;

    const teacherName = user ? `أهلًا ${user.name.split(' ')[0]} 👋` : 'أهلًا 👋';
    const getSurahName = (sid) => quranData.find(s => s.id === sid)?.name || '';

    const hifzDeductions = errors.filter(e => e.errorType === 'HIFZ').reduce((acc, curr) => acc + curr.deduction, 0);
    const tajweedDeductions = errors.filter(e => e.errorType === 'TAJWEED').reduce((acc, curr) => acc + curr.deduction, 0);

    // Navigation logic
    const currentIndex = exam.questions.findIndex(q => q.id === question.id);
    const prevQuestion = currentIndex > 0 ? exam.questions[currentIndex - 1] : null;
    const nextQuestion = currentIndex < exam.questions.length - 1 ? exam.questions[currentIndex + 1] : null;

    const allAnswered = exam.questions.every(q => q.id === question.id ? true : q.isAnswered);

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 font-noto" dir="rtl">
            <Navbar userType="teacher" userName={teacherName} onLogout={() => router.push('/login')} />
            
            <main className="max-w-5xl mx-auto px-4 pt-28 pb-12 relative" onClick={() => setPopover(null)}>
                <div className="flex justify-between items-center mb-6">
                    <BackButton 
                        href={`/teacher/exams/${id}/evaluate`} 
                        text="عودة لقائمة الأسئلة" 
                    />
                    
                    {/* Inline Navigation */}
                    <div className="flex gap-2" onClick={e => e.stopPropagation()}>
                        <button 
                            onClick={() => {
                                if (prevQuestion) {
                                    router.push(`/teacher/exams/${id}/evaluate/${prevQuestion.id}`);
                                    setQuestion(null); // Trigger loading state
                                }
                            }}
                            disabled={!prevQuestion}
                            className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-sm text-slate-700 dark:text-slate-300 disabled:opacity-50 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        >
                            السؤال السابق
                        </button>
                        <button 
                            onClick={() => {
                                if (nextQuestion) {
                                    router.push(`/teacher/exams/${id}/evaluate/${nextQuestion.id}`);
                                    setQuestion(null); // Trigger loading state
                                }
                            }}
                            disabled={!nextQuestion}
                            className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-sm text-slate-700 dark:text-slate-300 disabled:opacity-50 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        >
                            السؤال التالي
                        </button>
                    </div>
                </div>

                {/* Question Info Header & Mushaf Viewer */}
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
                    
                    {/* The Interactive Viewer */}
                    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-700">
                        <ExamMushafViewer 
                            startPage={question.startPage}
                            endPage={question.endPage}
                            startSurah={question.surahId}
                            startAyah={question.startAyah}
                            endSurah={question.endSurahId}
                            endAyah={question.endAyah}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    
                    {/* Error Buttons */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Hifz Errors */}
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm">
                            <h2 className="text-lg font-black text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                                <span className="w-2 h-6 bg-rose-500 rounded-full"></span>
                                أخطاء الحفظ
                            </h2>
                            <div className="grid grid-cols-2 sm:grid-cols-2 gap-4">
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
                            <h2 className="text-lg font-black text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                                <span className="w-2 h-6 bg-sky-500 rounded-full"></span>
                                أخطاء التجويد
                            </h2>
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

                        {/* Complete Question Button */}
                        <div className="pt-4 flex flex-col gap-3">
                            <button 
                                onClick={handleCompleteQuestion}
                                disabled={isSubmitting}
                                className={`w-full py-4 rounded-2xl font-black text-lg transition-all active:scale-[0.98] disabled:opacity-50 ${
                                    question.isAnswered 
                                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-2 border-slate-200 dark:border-slate-700' 
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl shadow-emerald-200/50 dark:shadow-none'
                                }`}
                            >
                                {isSubmitting ? 'جاري الحفظ...' : question.isAnswered ? 'تحديث حالة المقطع' : 'اعتماد تقييم المقطع'}
                            </button>
                            
                            {/* Auto Next if completed */}
                            {question.isAnswered && nextQuestion && (
                                <button 
                                    onClick={() => router.push(`/teacher/exams/${id}/evaluate/${nextQuestion.id}`)}
                                    className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-lg shadow-xl shadow-indigo-200/50 dark:shadow-none transition-all active:scale-[0.98]"
                                >
                                    الانتقال للسؤال التالي
                                </button>
                            )}
                            
                            {/* Finalize if last question */}
                            {question.isAnswered && !nextQuestion && allAnswered && (
                                <button 
                                    onClick={() => router.push(`/teacher/exams/${id}/evaluate`)}
                                    className="w-full py-4 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-black text-lg shadow-xl shadow-amber-200/50 dark:shadow-none transition-all active:scale-[0.98]"
                                >
                                    الذهاب لاعتماد النتيجة النهائية
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Summary Sidebar */}
                    <div className="lg:col-span-1">
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm sticky top-28">
                            <h2 className="text-lg font-black text-slate-800 dark:text-white mb-4">
                                سجل الأخطاء
                            </h2>
                            
                            <div className="space-y-4 mb-6">
                                <div className="flex justify-between items-center text-sm font-bold p-3 bg-rose-50 dark:bg-rose-900/10 rounded-xl text-rose-700 dark:text-rose-400">
                                    <span>مجموع خصم الحفظ:</span>
                                    <span>{hifzDeductions} درجة</span>
                                </div>
                                <div className="flex justify-between items-center text-sm font-bold p-3 bg-sky-50 dark:bg-sky-900/10 rounded-xl text-sky-700 dark:text-sky-400">
                                    <span>مجموع خصم التجويد:</span>
                                    <span>{tajweedDeductions} درجة</span>
                                </div>
                            </div>

                            <div className="space-y-2 max-h-60 overflow-y-auto pl-2 custom-scrollbar">
                                {errors.length === 0 ? (
                                    <div className="text-center py-6 text-slate-400 text-sm font-bold">
                                        لا توجد أخطاء مسجلة
                                    </div>
                                ) : (
                                    errors.map((error, idx) => (
                                        <div key={error.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/50">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-2 h-2 rounded-full ${error.errorType === 'HIFZ' ? 'bg-rose-500' : 'bg-sky-500'}`}></div>
                                                <div>
                                                    <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                                                        {error.notes}
                                                    </div>
                                                    <div className="text-xs text-slate-500">
                                                        خصم {error.deduction}
                                                    </div>
                                                </div>
                                            </div>
                                            <button 
                                                onClick={() => handleDeleteError(error.id)}
                                                disabled={error.isTemp}
                                                className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors disabled:opacity-50"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>

                </div>

                {/* Word Touch Popover */}
                {popover && (
                    <div 
                        className="absolute z-50 bg-white dark:bg-slate-800 shadow-2xl rounded-2xl p-4 border border-slate-100 dark:border-slate-700 transform -translate-x-1/2 flex flex-col gap-3 min-w-[280px]"
                        style={{ left: popover.x, top: popover.y }}
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="text-center font-bold text-slate-700 dark:text-slate-300 pb-2 border-b border-slate-100 dark:border-slate-700">
                            الخطأ في كلمة: <span className="text-indigo-600 dark:text-indigo-400">{popover.text}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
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
