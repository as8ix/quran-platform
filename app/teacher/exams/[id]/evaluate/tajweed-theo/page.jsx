'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import LoadingScreen from '@/app/components/LoadingScreen';
import { getRandomTajweedQuestions, getBranchTajweedLevel } from '@/app/data/khayrukumTajweedQuestions';

export default function TajweedTheoEvaluationPage() {
    const params = useParams();
    const router = useRouter();
    const id = params?.id;

    const [exam, setExam] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Questions state
    const [questions, setQuestions] = useState([]);
    // Scores for each question: default 2.5 (full score)
    const [scores, setScores] = useState({});

    useEffect(() => {
        if (!id) return;

        const fetchExam = async () => {
            try {
                const res = await fetch(`/api/quran-exams/${id}`);
                if (!res.ok) {
                    toast.error('تعذر تحميل بيانات الاختبار');
                    router.push('/teacher/exams');
                    return;
                }

                const data = await res.json();

                // If already approved, go to results hub
                if (data.status === 'APPROVED') {
                    router.push(`/teacher/exams/${id}/evaluate`);
                    return;
                }

                // If branch has no theoretical tajweed, redirect
                if (data.tajweedTheoWeight === 0) {
                    toast('هذا الفرع معفي من التجويد النظري');
                    router.push(`/teacher/exams/${id}/evaluate`);
                    return;
                }

                setExam(data);

                // Load questions from rulesSnapshot or generate them
                let qList = data.rulesSnapshot?.tajweedQuestions || [];
                if (!qList || qList.length === 0) {
                    qList = getRandomTajweedQuestions(data.branchName, 2);
                }
                setQuestions(qList);

                // Initialize scores
                const initialScores = {};
                qList.forEach(q => {
                    initialScores[q.id] = 2.5; // default full score
                });
                setScores(initialScores);
            } catch (err) {
                console.error(err);
                toast.error('حدث خطأ أثناء تحميل الاختبار');
            } finally {
                setLoading(false);
            }
        };

        fetchExam();
    }, [id, router]);

    const handleSetScore = (qId, scoreVal) => {
        setScores(prev => ({ ...prev, [qId]: scoreVal }));
    };

    const totalTheoScore = Object.values(scores).reduce((acc, curr) => acc + Number(curr || 0), 0);

    const answeredQuestionsCount = exam?.questions?.filter(q => q.isAnswered).length || 0;
    const totalQuestionsCount = exam?.questions?.length || 0;
    const isHifzCompleted = totalQuestionsCount > 0 && answeredQuestionsCount === totalQuestionsCount;
    const firstUnansweredQuestion = exam?.questions?.find(q => !q.isAnswered) || exam?.questions?.[0];

    // Save Tajweed score and proceed to Hifz questions (when Tajweed is taken at the beginning)
    const handleSaveAndGoToHifz = async () => {
        setIsSubmitting(true);
        try {
            const res = await fetch(`/api/quran-exams/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tajweedTheoScore: totalTheoScore,
                    rulesSnapshot: {
                        ...(exam.rulesSnapshot || {}),
                        tajweedQuestions: questions,
                        tajweedAnswers: scores
                    }
                })
            });

            if (res.ok) {
                toast.success('تم حفظ درجة التجويد النظري! جاري الانتقال لأسئلة الحفظ... 📖');
                if (firstUnansweredQuestion) {
                    router.push(`/teacher/exams/${id}/evaluate/${firstUnansweredQuestion.id}`);
                } else {
                    router.push(`/teacher/exams/${id}/evaluate`);
                }
            } else {
                toast.error('حدث خطأ أثناء حفظ درجة التجويد');
            }
        } catch (err) {
            console.error(err);
            toast.error('خطأ في الاتصال بالخادم');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Finalize exam (when Tajweed is taken at the end)
    const handleFinalize = async () => {
        setIsSubmitting(true);
        try {
            const res = await fetch(`/api/quran-exams/${id}/finalize`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tajweedTheoScore: totalTheoScore,
                    tajweedAnswers: scores
                })
            });

            if (res.ok) {
                toast.success('تم إنهاء الاختبار واعتماد النتيجة النهائية بنجاح! 🏆');
                router.push(`/teacher/exams/${id}/evaluate`);
            } else {
                const errData = await res.json().catch(() => ({}));
                toast.error(errData.error || 'حدث خطأ أثناء اعتماد النتيجة');
            }
        } catch (err) {
            console.error(err);
            toast.error('خطأ في الاتصال بالخادم');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (loading) return <LoadingScreen message="جاري تجهيز أسئلة التجويد النظري..." />;
    if (!exam) return null;

    const level = getBranchTajweedLevel(exam.branchName);

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-noto text-slate-800 dark:text-slate-100 p-4 md:p-8" dir="rtl">
            <div className="max-w-3xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <Link
                        href={`/teacher/exams/${id}/evaluate`}
                        className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
                    >
                        <span>→</span>
                        <span>العودة لمركز الاختبار</span>
                    </Link>
                    <div className="flex items-center gap-2">
                        <span className="text-xs px-3 py-1 rounded-full font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                            منهج التجويد (ص 1 إلى 55)
                        </span>
                        <span className="text-xs px-3 py-1 rounded-full font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                            المستوى {level}
                        </span>
                    </div>
                </div>

                {/* Banner Card */}
                <div className="bg-gradient-to-br from-amber-600 via-amber-700 to-orange-700 rounded-3xl p-6 md:p-8 text-white shadow-xl shadow-amber-900/10 mb-8 relative overflow-hidden">
                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-2">
                            <span className="text-3xl">📖</span>
                            <h1 className="text-2xl md:text-3xl font-black">
                                محطة التجويد النظري الشفوي
                            </h1>
                        </div>
                        <p className="text-amber-100 text-sm md:text-base font-medium max-w-xl">
                            سؤالان شفهيان محددان وفق معايير جمعية خيركم بجدة (لكل سؤال 2.5 درجة). المعيار هو فهم الطالب للحكم ومعناه.
                        </p>
                        
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-6 pt-6 border-t border-amber-500/30 text-xs md:text-sm">
                            <div>
                                <span className="text-amber-200 block">الطالب المختبر:</span>
                                <span className="font-bold text-white text-base">{exam.student?.name}</span>
                            </div>
                            <div>
                                <span className="text-amber-200 block">الفرع:</span>
                                <span className="font-bold text-white text-base">{exam.branchName}</span>
                            </div>
                            <div className="col-span-2 md:col-span-1">
                                <span className="text-amber-200 block">مجموع الدرجة:</span>
                                <span className="font-black text-amber-200 text-base">{totalTheoScore} من 5 درجات</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Questions List */}
                <div className="space-y-6 mb-8">
                    {questions.map((q, idx) => {
                        const currentScore = scores[q.id] ?? 2.5;

                        return (
                            <div
                                key={q.id || idx}
                                className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 border border-slate-200 dark:border-slate-800 shadow-sm"
                            >
                                <div className="flex items-center justify-between mb-4">
                                    <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40">
                                        السؤال ({idx + 1} من {questions.length})
                                    </span>
                                    <span className="text-xs font-bold text-slate-400">
                                        الباب: {q.topic}
                                    </span>
                                </div>

                                {/* Question Title */}
                                <h3 className="text-lg md:text-xl font-black text-slate-800 dark:text-white mb-4 leading-relaxed">
                                    « {q.question} »
                                </h3>

                                {/* Model Answer */}
                                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 mb-6">
                                    <div className="text-xs font-black text-amber-600 dark:text-amber-400 mb-1 flex items-center gap-1.5">
                                        <span>💡</span>
                                        <span>الإجابة النموذجية (دليل المعلم):</span>
                                    </div>
                                    <p className="text-sm text-slate-700 dark:text-slate-300 font-medium whitespace-pre-line leading-relaxed">
                                        {q.answer}
                                    </p>
                                </div>

                                {/* Grading Action Buttons */}
                                <div>
                                    <span className="text-xs font-black text-slate-500 block mb-2">
                                        تقييم إجابة الطالب:
                                    </span>
                                    <div className="grid grid-cols-3 gap-2 md:gap-3">
                                        <button
                                            type="button"
                                            onClick={() => handleSetScore(q.id, 2.5)}
                                            className={`p-3 rounded-2xl font-black text-xs md:text-sm transition-all border flex flex-col items-center gap-1 ${
                                                currentScore === 2.5
                                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-500/20 scale-[1.02]'
                                                    : 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800/40 hover:bg-emerald-100'
                                            }`}
                                        >
                                            <span>✅ إجابة صحيحة</span>
                                            <span className="text-[11px] opacity-80">(2.5 درجة)</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleSetScore(q.id, 1.25)}
                                            className={`p-3 rounded-2xl font-black text-xs md:text-sm transition-all border flex flex-col items-center gap-1 ${
                                                currentScore === 1.25
                                                    ? 'bg-amber-500 text-white border-amber-500 shadow-md shadow-amber-500/20 scale-[1.02]'
                                                    : 'bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 border-amber-200/60 dark:border-amber-800/40 hover:bg-amber-100'
                                            }`}
                                        >
                                            <span>⚠️ إجابة جزئية</span>
                                            <span className="text-[11px] opacity-80">(1.25 درجة)</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleSetScore(q.id, 0)}
                                            className={`p-3 rounded-2xl font-black text-xs md:text-sm transition-all border flex flex-col items-center gap-1 ${
                                                currentScore === 0
                                                    ? 'bg-rose-600 text-white border-rose-600 shadow-md shadow-rose-500/20 scale-[1.02]'
                                                    : 'bg-rose-50 dark:bg-rose-950/20 text-rose-800 dark:text-rose-300 border-rose-200/60 dark:border-rose-800/40 hover:bg-rose-100'
                                            }`}
                                        >
                                            <span>❌ لم يُجب / خطأ</span>
                                            <span className="text-[11px] opacity-80">(0 درجة)</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Bottom Finalize Button */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-bold block">
                            درجة التجويد النظري النهائية:
                        </span>
                        <div className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                            <span>{totalTheoScore}</span>
                            <span className="text-sm text-slate-400 font-bold">/ 5 درجات</span>
                        </div>
                    </div>

                    <button
                        onClick={isHifzCompleted ? handleFinalize : handleSaveAndGoToHifz}
                        disabled={isSubmitting}
                        className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-lg rounded-2xl shadow-xl shadow-emerald-600/20 active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {isSubmitting ? (
                            <>
                                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg>
                                <span>جاري المعالجة...</span>
                            </>
                        ) : isHifzCompleted ? (
                            <>
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                <span>اعتماد النتيجة النهائية للاختبار</span>
                                <span className="text-xl">←</span>
                            </>
                        ) : (
                            <>
                                <span>حفظ درجة التجويد والانتقال لأسئلة الحفظ والتلاوة</span>
                                <span className="text-xl">←</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
