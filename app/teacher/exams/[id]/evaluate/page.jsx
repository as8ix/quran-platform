'use client';

import { useState, useEffect } from 'react';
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

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) setUser(JSON.parse(storedUser));
    }, []);

    useEffect(() => {
        if (!id) return;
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
                            data.questions = newQuestions;
                            toast.success('تم توليد أسئلة الاختبار عشوائياً');
                        } else {
                            toast.error('فشل في توليد الأسئلة');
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

    const handleFinalize = async () => {
        if (!confirm('هل أنت متأكد من إنهاء الاختبار واعتماد النتيجة النهائية؟ لا يمكن التعديل بعد الاعتماد.')) return;
        setFinalizing(true);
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

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 font-noto" dir="rtl">
            <Navbar userType="teacher" userName={teacherName} onLogout={() => router.push('/login')} />
            
            <main className="max-w-5xl mx-auto px-4 pt-28 pb-12">
                <BackButton 
                    href="/teacher/exams" 
                    text="عودة للاختبارات" 
                    className="mb-6" 
                />

                <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden p-6 mb-6">
                    <div className="flex justify-between items-center mb-4">
                        <h1 className="text-2xl font-black text-slate-800 dark:text-white">
                            تقييم الاختبار - {exam.student?.name}
                        </h1>
                        <span className={`px-4 py-1.5 rounded-full text-sm font-bold ${
                            exam.status === 'DRAFT' ? 'bg-amber-100 text-amber-700' :
                            exam.status === 'IN_PROGRESS' ? 'bg-sky-100 text-sky-700' :
                            'bg-emerald-100 text-emerald-700'
                        }`}>
                            {exam.status === 'DRAFT' ? 'مسودة' : exam.status === 'IN_PROGRESS' ? 'قيد التقييم' : 'مكتمل'}
                        </span>
                    </div>
                    <div className="flex gap-4 text-sm font-bold text-slate-500">
                        <span className="bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-full">الفرع: {exam.branchName}</span>
                        <span className="bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-full">الأسئلة: {exam.questionsCount}</span>
                        <span className="bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-full">الأسطر للسؤال: {exam.linesPerQuestion}</span>
                    </div>
                </div>

                <div className="space-y-4">
                    <h2 className="text-xl font-black text-slate-800 dark:text-white px-2">أسئلة الاختبار</h2>
                    
                    {exam.questions.map((q, idx) => (
                        <div key={q.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col md:flex-row gap-4 items-center justify-between hover:border-amber-500/50 transition-colors shadow-sm">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-amber-50 dark:bg-amber-900/20 text-amber-600 rounded-xl flex items-center justify-center font-black text-xl shrink-0">
                                    {q.order}
                                </div>
                                <div>
                                    <div className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                                        سورة {getSurahName(q.surahId)}
                                    </div>
                                    <div className="text-sm text-slate-500 font-medium mt-1 flex flex-wrap gap-2 items-center">
                                        <span>من آية ({q.startAyah})</span>
                                        <span className="text-slate-300">←</span>
                                        <span>إلى سورة {getSurahName(q.endSurahId)} آية ({q.endAyah})</span>
                                    </div>
                                    <div className="text-xs text-slate-400 mt-2 font-bold bg-slate-50 dark:bg-slate-800 inline-block px-2 py-1 rounded-md">
                                        من صفحة {q.startPage} إلى صفحة {q.endPage}
                                    </div>
                                </div>
                            </div>
                            <div className="w-full md:w-auto flex flex-col gap-2">
                                <button 
                                    onClick={() => router.push(`/teacher/exams/${id}/evaluate/${q.id}`)}
                                    className={`px-6 py-2.5 rounded-xl font-bold shadow-lg transition-all active:scale-95 flex justify-center items-center gap-2 ${
                                        q.isAnswered 
                                        ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 shadow-none' 
                                        : 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-200/50 dark:shadow-none'
                                    }`}
                                >
                                    <span>{q.isAnswered ? 'مُقيَّم (تعديل)' : 'تقييم المقطع'}</span>
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5l7 7-7 7M5 5l7 7-7 7"></path></svg>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Finalize Button Section */}
                {allAnswered && exam.status !== 'APPROVED' && (
                    <div className="mt-8 flex justify-center">
                        <button 
                            onClick={handleFinalize}
                            disabled={finalizing}
                            className="w-full md:w-auto px-12 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xl shadow-xl shadow-indigo-200/50 dark:shadow-none transition-all active:scale-[0.98] disabled:opacity-50"
                        >
                            {finalizing ? 'جاري الاعتماد...' : 'إنهاء واعتماد النتيجة'}
                        </button>
                    </div>
                )}
                
                {exam.status === 'APPROVED' && (
                    <div className="mt-8 bg-emerald-50 dark:bg-emerald-900/20 border-2 border-emerald-200 dark:border-emerald-800 rounded-3xl p-8 text-center">
                        <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-800 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                        </div>
                        <h2 className="text-2xl font-black text-emerald-800 dark:text-emerald-400 mb-2">تم اعتماد الاختبار</h2>
                        <p className="text-emerald-600 dark:text-emerald-500 font-bold text-lg">
                            الدرجة النهائية: {exam.finalScore} / {exam.hifzScoreWeight + exam.tajweedAppWeight + exam.tajweedTheoWeight}
                        </p>
                    </div>
                )}
            </main>
        </div>
    );
}
