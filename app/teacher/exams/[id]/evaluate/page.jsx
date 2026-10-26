'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../../../../components/Navbar';
import LoadingScreen from '../../../../components/LoadingScreen';
import BackButton from '../../../../components/BackButton';
import { quranData } from '../../../../data/quranData';
import { formatExamResultMessage, copyToClipboard, openWhatsAppShare, getExamGradeInfo } from '../../../../utils/examMessage';
import MoeenExamCertificateModal from '../../../../components/MoeenExamCertificateModal';
import { calculateQuestionScores } from '../../../../utils/khayrukumBranches';

export default function EvaluateExamPage() {
    const { id } = useParams();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [exam, setExam] = useState(null);
    const [user, setUser] = useState(null);
    const [finalizing, setFinalizing] = useState(false);
    const [confirmModal, setConfirmModal] = useState(null);
    const [copied, setCopied] = useState(false);
    const [showCertificateModal, setShowCertificateModal] = useState(false);
    const [addingQuestion, setAddingQuestion] = useState(false);
    const [showChangeCountModal, setShowChangeCountModal] = useState(false);
    const [newTargetCount, setNewTargetCount] = useState(5);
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
    const scoreInfo = calculateQuestionScores(exam);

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

    const handleAddExtraQuestion = async () => {
        setAddingQuestion(true);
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
                toast.success(`تمت إضافة موضع جديد بنجاح! أصبح عدد المواضع (${updatedQuestions.length}) 🎯`);
            } else {
                const errData = await res.json().catch(() => ({}));
                toast.error(errData.error || 'تعذر إضافة موضع إضافي');
            }
        } catch (e) {
            console.error(e);
            toast.error('خطأ في الاتصال بالخادم');
        } finally {
            setAddingQuestion(false);
        }
    };

    const handleApplyCustomCount = async () => {
        if (!newTargetCount || newTargetCount < 1) {
            toast.error('يرجى تحديد عدد مواضع صحيح');
            return;
        }
        setShowChangeCountModal(false);
        setGenerating(true);
        try {
            const res = await fetch(`/api/quran-exams/${id}/generate-questions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    regenerate: true,
                    questionsCount: newTargetCount
                })
            });
            if (res.ok) {
                const updatedQuestions = await res.json();
                setExam(prev => ({
                    ...prev,
                    questions: updatedQuestions,
                    questionsCount: updatedQuestions.length
                }));
                toast.success(`تم تحديث الاختبار وتوليد ${updatedQuestions.length} مواضع بنجاح ✨`);
            } else {
                const errData = await res.json().catch(() => ({}));
                toast.error(errData.error || 'فشل تحديث عدد المواضع');
            }
        } catch (e) {
            console.error(e);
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

    const maxScore = (exam.hifzScoreWeight ?? 80) + (exam.tajweedAppWeight ?? 20) + (exam.tajweedTheoWeight ?? 0);
    const grade = getExamGradeInfo(exam.finalScore, maxScore);

    const handleCopyResult = async () => {
        const msg = formatExamResultMessage(exam, exam.student?.name);
        const success = await copyToClipboard(msg);
        if (success) {
            setCopied(true);
            toast.success('تم نسخ رسالة النتيجة بنجاح! 📋');
            setTimeout(() => setCopied(false), 2500);
        } else {
            toast.error('تعذر نسخ الرسالة، يرجى التحديد والنسخ يدوياً');
        }
    };

    const handleShareWhatsApp = () => {
        const msg = formatExamResultMessage(exam, exam.student?.name);
        openWhatsAppShare(msg);
    };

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
                            <div className="w-24 h-24 bg-gradient-to-tr from-emerald-500 to-teal-400 text-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-emerald-500/20">
                                <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                                </svg>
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
                            <div className={`grid grid-cols-1 ${exam.tajweedTheoWeight > 0 ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4 max-w-2xl mx-auto mb-8`}>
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
                                {exam.tajweedTheoWeight > 0 && (
                                    <div className="p-4 bg-purple-50/50 dark:bg-purple-950/20 rounded-2xl border border-purple-100 dark:border-purple-900/30">
                                        <div className="text-xs font-bold text-purple-700 dark:text-purple-400 mb-1">التجويد النظري</div>
                                        <div className="text-2xl font-black text-purple-600 dark:text-purple-300">
                                            {exam.tajweedTheoScore ?? exam.tajweedTheoWeight} <span className="text-sm text-slate-400">/ {exam.tajweedTheoWeight}</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Share / Copy Result Box */}
                            <div className="max-w-xl mx-auto p-5 bg-slate-50 dark:bg-slate-800/40 rounded-3xl border border-slate-200/80 dark:border-slate-700/80 mb-8 space-y-4">
                                <div className="text-sm font-bold text-slate-700 dark:text-slate-200 text-center pb-1">
                                    <span>📨 إرسال ومشاركة النتيجة لولي الأمر</span>
                                </div>

                                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                                    <button
                                        type="button"
                                        onClick={handleCopyResult}
                                        className={`w-full sm:flex-1 py-3.5 px-6 rounded-2xl font-black text-sm flex items-center justify-center gap-2.5 transition-all shadow-md active:scale-95 ${
                                            copied 
                                                ? 'bg-emerald-600 text-white shadow-emerald-600/30' 
                                                : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/20'
                                        }`}
                                    >
                                        {copied ? (
                                            <>
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" /></svg>
                                                <span>تم نسخ الرسالة بنجاح!</span>
                                            </>
                                        ) : (
                                            <>
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>
                                                <span>نسخ رسالة النتيجة</span>
                                            </>
                                        )}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleShareWhatsApp}
                                        className="w-full sm:flex-1 py-3.5 px-6 bg-[#25D366] hover:bg-[#20ba59] text-white rounded-2xl font-black text-sm flex items-center justify-center gap-2.5 transition-all shadow-md shadow-[#25D366]/20 active:scale-95"
                                    >
                                        <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                                            <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
                                        </svg>
                                        <span>إرسال عبر واتساب</span>
                                    </button>
                                </div>
                            </div>

                            {/* View / Print Official Moeen Certificate (مؤجل مبدئياً) */}
                            {/* 
                            <div className="max-w-xl mx-auto mb-6">
                                <button
                                    type="button"
                                    onClick={() => setShowCertificateModal(true)}
                                    className="w-full py-4 px-6 bg-gradient-to-r from-[#b38428] via-[#cfa842] to-[#b38428] hover:from-[#9c711d] hover:to-[#9c711d] text-white rounded-2xl font-black text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-xl shadow-amber-500/20 hover:shadow-amber-500/30 transition-all active:scale-98 cursor-pointer"
                                >
                                    <span className="text-xl">📜</span>
                                    <span>عرض وطباعة شهادة الإتمام والاجتياز (A4)</span>
                                    <span className="text-[11px] font-bold bg-white/20 px-2 py-0.5 rounded-full hidden sm:inline">
                                        معتمدة مع باركود QR
                                    </span>
                                </button>
                            </div>
                            */}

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
                        <div className="w-20 h-20 bg-amber-500/10 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm">
                            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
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
                        <div className="flex flex-wrap justify-center items-center gap-2.5 sm:gap-3 mb-10">
                            <span className="bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 px-4 py-2 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <svg className="w-4 h-4 text-amber-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                </svg>
                                <span>الفرع: {exam.branchName}</span>
                            </span>
                            <span className="bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 px-4 py-2 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                                </svg>
                                <span>أسئلة الحفظ: {totalCount} مواضع</span>
                            </span>
                            <span className="bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 px-4 py-2 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <svg className="w-4 h-4 text-sky-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                                </svg>
                                <span>مقدار السؤال: {exam.linesPerQuestion} أسطر</span>
                            </span>
                            <span className="bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 px-4 py-2 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <span>التجويد النظري: {exam.tajweedTheoWeight > 0 ? 'سؤالان (5 درجات)' : 'معفي'}</span>
                            </span>
                            <span className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 px-4 py-2 rounded-2xl text-sm font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                                <span>🎯 درجة الموضع الواحد: {scoreInfo.questionScore} درجة</span>
                            </span>

                            {/* Quick Add Extra Question Button */}
                            {exam.status !== 'APPROVED' && (
                                <button
                                    type="button"
                                    onClick={handleAddExtraQuestion}
                                    disabled={addingQuestion}
                                    className="px-3.5 py-2 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-300/70 dark:border-amber-700/70 text-xs sm:text-sm font-black transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-50"
                                    title="إضافة موضع (سؤال) جديد للاختبار"
                                >
                                    <span className="text-base leading-none">+</span>
                                    <span>{addingQuestion ? 'جاري الإضافة...' : 'إضافة موضع إضافي'}</span>
                                </button>
                            )}

                            {/* Adjust Total Questions if not started */}
                            {exam.status !== 'APPROVED' && answeredCount === 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setNewTargetCount(totalCount || exam.questionsCount || 5);
                                        setShowChangeCountModal(true);
                                    }}
                                    className="px-3 py-2 rounded-2xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold transition-all flex items-center gap-1.5 active:scale-95"
                                    title="تعديل ورفع عدد مواضع الاختبار"
                                >
                                    <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                                    <span>تعديل عدد المواضع</span>
                                </button>
                            )}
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
                            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                                <svg className="w-5 h-5 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                            </div>
                            <div className="text-xs md:text-sm leading-relaxed">
                                <span className="block font-black text-amber-950 dark:text-amber-100 text-sm mb-0.5">
                                    تنبيه هام قبل بدء الاختبار:
                                </span>
                                يُفضّل استخدام <strong>جهاز الحاسب الآلي (كمبيوتر أو لابتوب)</strong> للحصول على تجربة مثالية في تصفح المصحف، وسرعة رصد الخصمات، وتقفيل الأسئلة بسلاسة.
                            </div>
                        </div>

                        {/* Primary Action Buttons: Examiner's choice to start with Hifz or Theoretical Tajweed */}
                        {firstUnansweredQuestion ? (
                            <div className="flex flex-col items-center gap-3 max-w-md mx-auto">
                                <button
                                    onClick={() => router.push(`/teacher/exams/${id}/evaluate/${firstUnansweredQuestion.id}`)}
                                    className="w-full py-4 px-8 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl font-black text-lg md:text-xl shadow-xl shadow-emerald-500/25 transition-all active:scale-[0.98] inline-flex items-center justify-center gap-3"
                                >
                                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                                    <span>
                                        {answeredCount === 0 
                                            ? (exam.tajweedTheoWeight > 0 ? 'بدء أسئلة الحفظ والتلاوة أولاً' : 'بدء الاختبار الآن') 
                                            : `متابعة الحفظ والتلاوة (السؤال ${firstUnansweredQuestion.order})`}
                                    </span>
                                    <svg className="w-5 h-5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                                </button>

                                {/* Optional choice to take Theoretical Tajweed at the beginning */}
                                {exam.tajweedTheoWeight > 0 && (
                                    exam.tajweedTheoScore !== null && exam.tajweedTheoScore !== undefined ? (
                                        <div className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center justify-center gap-2">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" /></svg>
                                            <span>تم رصد التجويد النظري: {exam.tajweedTheoScore} من {exam.tajweedTheoWeight} درجات</span>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => router.push(`/teacher/exams/${id}/evaluate/tajweed-theo`)}
                                            className="w-full py-3.5 px-6 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-2xl font-black text-sm md:text-base shadow-lg shadow-amber-500/20 transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2.5"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                                            <span>{answeredCount === 0 ? 'أو بدء التجويد النظري أولاً (سؤالان)' : 'أو الانتقال للتجويد النظري الآن'}</span>
                                        </button>
                                    )
                                )}
                            </div>
                        ) : (exam.tajweedTheoWeight > 0 && (exam.tajweedTheoScore === null || exam.tajweedTheoScore === undefined)) ? (
                            <div className="space-y-4">
                                <div className="text-sm font-bold text-emerald-600 mb-2 flex items-center justify-center gap-1.5">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" /></svg>
                                    <span>اكتملت أسئلة الحفظ والتلاوة!</span>
                                </div>
                                <button
                                    onClick={() => router.push(`/teacher/exams/${id}/evaluate/tajweed-theo`)}
                                    className="w-full max-w-sm py-4 px-8 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-2xl font-black text-xl shadow-xl shadow-amber-500/25 transition-all active:scale-[0.98] inline-flex items-center justify-center gap-3"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                                    <span>محطة التجويد النظري (سؤالان)</span>
                                    <svg className="w-5 h-5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                                </button>
                            </div>
                        ) : (
                            <button
                                onClick={handleFinalize}
                                disabled={finalizing}
                                className="w-full max-w-sm py-4 px-8 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl font-black text-xl shadow-xl shadow-emerald-500/25 transition-all active:scale-[0.98] inline-flex items-center justify-center gap-3"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                <span>اعتماد النتيجة النهائية</span>
                            </button>
                        )}
                    </div>
                )}
            </main>

            {/* Custom Change Count Modal */}
            {showChangeCountModal && (
                <div 
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150 font-noto"
                    dir="rtl"
                    onClick={() => setShowChangeCountModal(false)}
                >
                    <div 
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4 animate-in zoom-in-95 duration-150 text-right"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                                <span className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-black">#</span>
                                <span>تعديل ورفع عدد المواضع</span>
                            </h3>
                            <button
                                onClick={() => setShowChangeCountModal(false)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                            حدد عدد الأسئلة (المواضع) المراد توليدها لاختبار الطالب في هذا الفرع:
                        </p>

                        <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-950 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => setNewTargetCount(prev => Math.max(1, prev - 1))}
                                disabled={newTargetCount <= 1}
                                className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-black text-lg hover:bg-slate-100 disabled:opacity-30"
                            >
                                -
                            </button>

                            <div className="text-center">
                                <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                                    {newTargetCount}
                                </div>
                                <div className="text-[11px] font-bold text-slate-400">
                                    {newTargetCount === 1 ? 'موضع واحد' : newTargetCount === 2 ? 'موضعان' : newTargetCount <= 10 ? 'مواضع' : 'موضعاً'}
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setNewTargetCount(prev => Math.min(40, prev + 1))}
                                disabled={newTargetCount >= 40}
                                className="w-10 h-10 rounded-xl bg-amber-500 text-white font-black text-lg hover:bg-amber-600 disabled:opacity-30"
                            >
                                +
                            </button>
                        </div>

                        {/* Quick presets */}
                        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                            {[5, 7, 8, 10, 12, 15, 20].map(cnt => (
                                <button
                                    key={cnt}
                                    type="button"
                                    onClick={() => setNewTargetCount(cnt)}
                                    className={`text-xs px-2.5 py-1 rounded-xl font-bold border transition-colors ${
                                        newTargetCount === cnt
                                            ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                                    }`}
                                >
                                    {cnt} مواضع
                                </button>
                            ))}
                        </div>

                        <div className="flex gap-2.5 pt-3">
                            <button
                                type="button"
                                onClick={() => setShowChangeCountModal(false)}
                                className="flex-1 py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-sm"
                            >
                                إلغاء
                            </button>
                            <button
                                type="button"
                                onClick={handleApplyCustomCount}
                                className="flex-[2] py-3 px-4 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white font-black text-sm shadow-lg shadow-amber-500/20 active:scale-95"
                            >
                                تطبيق وتوليد الأسئلة
                            </button>
                        </div>
                    </div>
                </div>
            )}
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

            {/* Certificate Modal (مؤجل مبدئياً) */}
            {/* 
            <MoeenExamCertificateModal
                isOpen={showCertificateModal}
                onClose={() => setShowCertificateModal(false)}
                exam={exam}
            />
            */}
        </div>
    );
}

