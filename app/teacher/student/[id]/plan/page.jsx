'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { formatHijri } from '../../../../utils/dateUtils';
import { quranData } from '../../../../data/quranData';
import { pageAyahMap } from '../../../../data/pageAyahMap';
import Navbar from '../../../../components/Navbar';
import BackButton from '../../../../components/BackButton';
import { ApiClient } from '@/app/services/apiClient';

// Helper to get first name
const getFirstName = (name) => {
    if (!name) return '';
    return name.split(' ')[0];
};

export default function StudentQuranPlanPage() {
    const router = useRouter();
    const params = useParams();
    const { id } = params;

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [student, setStudent] = useState(null);
    const [planEntries, setPlanEntries] = useState([]);
    const [loadingStep, setLoadingStep] = useState('');
    
    // Generator parameters
    const [startSurahId, setStartSurahId] = useState(114); // Default to An-Nas for backward
    const [endSurahId, setEndSurahId] = useState(1); // Default to Al-Fatihah
    const [planDays, setPlanDays] = useState(30);
    const [khatimPlanDays, setKhatimPlanDays] = useState(30);
    const [dailyPages, setDailyPages] = useState('1.0');
    const [dailyReview, setDailyReview] = useState('0');

    // To check if student has valid plan info
    const [hasValidPlanSettings, setHasValidPlanSettings] = useState(true);

    const [startDate, setStartDate] = useState(() => {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        return tomorrow.toISOString().split('T')[0];
    });

    const [resetReviewToNas, setResetReviewToNas] = useState(false);

    // Custom searchable dropdown states for Surah Selectors
    const [isStartSurahOpen, setIsStartSurahOpen] = useState(false);
    const [startSurahSearch, setStartSurahSearch] = useState('');
    const [isEndSurahOpen, setIsEndSurahOpen] = useState(false);
    const [endSurahSearch, setEndSurahSearch] = useState('');

    // Khatim Plan states
    const [isKhatimPlan, setIsKhatimPlan] = useState(false);
    
    // Direction states
    const [hifzDirection, setHifzDirection] = useState('backward');
    const [reviewDirection, setReviewDirection] = useState('forward');

    // Operations states
    const [generating, setGenerating] = useState(false);
    const [clearing, setClearing] = useState(false);
    const [shifting, setShifting] = useState(false);
    const [showShiftConfirmModal, setShowShiftConfirmModal] = useState(false);
    const [printLimit, setPrintLimit] = useState(null);
    const [showPrintMenu, setShowPrintMenu] = useState(false);
    const [showTopPrintMenu, setShowTopPrintMenu] = useState(false);

    const topPrintMenuRef = useRef(null);
    const bottomPrintMenuRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (topPrintMenuRef.current && !topPrintMenuRef.current.contains(event.target)) {
                setShowTopPrintMenu(false);
            }
            if (bottomPrintMenuRef.current && !bottomPrintMenuRef.current.contains(event.target)) {
                setShowPrintMenu(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        } else {
            router.push('/login');
        }
    }, [router]);

    useEffect(() => {
        if (user && id) {
            fetchData();
        }
    }, [user, id]);

    const fetchData = async () => {
        setLoading(true);
        try {
            let found = null;
            // Fetch student profile
            const res = await fetch(`/api/students?id=${id}`);
            if (res.ok) {
                const students = await res.json();
                found = Array.isArray(students) ? students[0] : students;
                setStudent(found);
                if (found && found.currentHifzSurahId) {
                    setStartSurahId(found.currentHifzSurahId);
                }
                if (found) {
                    setDailyPages(found.dailyTargetPages?.toString() || '1.0');
                    setDailyReview(found.reviewPlan || '0');
                    
                    if (!found.dailyTargetPages || !found.reviewPlan) {
                        setHasValidPlanSettings(false);
                    } else {
                        setHasValidPlanSettings(true);
                    }
                }
            } else {
                toast.error('حدث خطأ في جلب بيانات الطالب');
            }

            // Fetch current plan entries
            const data = await ApiClient.getStudentPlans(id);
            if (data) {
                setPlanEntries(data);
            }
        } catch (error) {
            console.error(error);
            toast.error('خطأ في الاتصال بالخادم');
        } finally {
            setLoading(false);
        }
    };

    const handleGeneratePlan = async (e = null) => {
        if (e) e.preventDefault();
        setGenerating(true);
        setLoadingStep('جاري البدء وتصفية خطة الطالب...');

        const steps = [
            'جاري مسح وحذف سجلات الخطة القرآنية القديمة من قاعدة البيانات...',
            'جاري تهيئة خادم التوليد وتدقيق المدخلات...',
            'جاري فحص رصيد الحفظ التراكمي وتعيين اتجاه الجدولة...',
            'جاري حساب وتوزيع مقرر الحفظ والآيات على الأيام النشطة...',
            'جاري ضبط مراجعة الصفحات الدورية المتوافقة مع الحفظ الفعلي...',
            'جاري إنشاء السجلات وحفظ المعاملات بقاعدة البيانات...',
            'جاري ترتيب وعرض تفاصيل الخطة القرآنية الجديدة الآن...'
        ];
        
        let currentStepIdx = 0;
        const intervalId = setInterval(() => {
            if (currentStepIdx < steps.length) {
                setLoadingStep(steps[currentStepIdx]);
                currentStepIdx++;
            }
        }, 1200);

        try {
            const reqBody = {
                action: isKhatimPlan ? 'generate_review_only' : 'generate',
                studentId: id,
                startDate: startDate,
                direction: hifzDirection, // 'forward' or 'backward'
                reviewDirection: reviewDirection // 'forward' or 'backward'
            };

            if (isKhatimPlan) {
                reqBody.days = planDays;
            } else {
                reqBody.startSurahId = startSurahId;
                reqBody.planDays = planDays;
                reqBody.resetReviewToNas = resetReviewToNas;
            }

            const res = await fetch('/api/students/plan', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(reqBody)
            });

            const data = await res.json();
            clearInterval(intervalId);

            if (res.ok) {
                setLoadingStep('تم التوليد بنجاح! جاري تحديث الجدول...');
                toast.success('تم توليد الخطة القرآنية بنجاح! 🎉');
                await fetchData();
            } else {
                toast.error(data.error || 'حدث خطأ أثناء توليد الخطة');
            }
        } catch (error) {
            clearInterval(intervalId);
            console.error('Fetch error:', error);
            const errMsg = error?.message || (typeof error === 'string' ? error : JSON.stringify(error));
            toast.error('خطأ: ' + errMsg);
        } finally {
            setGenerating(false);
            setLoadingStep('');
        }
    };

    const handleClearPlan = async () => {
        if (!window.confirm('هل أنت متأكد من رغبتك في حذف الخطة الحالية بالكامل؟ لا يمكن التراجع عن هذا الإجراء.')) {
            return;
        }

        setClearing(true);
        const toastId = toast.loading('جاري مسح وحذف الخطة القرآنية...');
        try {
            const res = await fetch(`/api/students/plan?studentId=${id}&clearAll=true`, {
                method: 'DELETE'
            });

            if (res.ok) {
                toast.success('تم مسح الخطة القرآنية بنجاح 🎉', { id: toastId });
                setPlanEntries([]);
            } else {
                toast.error('حدث خطأ أثناء مسح الخطة ❌', { id: toastId });
            }
        } catch (error) {
            console.error(error);
            toast.error('خطأ في الاتصال بالخادم ❌', { id: toastId });
        } finally {
            setClearing(false);
        }
    };

    // Shift logic removed as it's now handled automatically via Cron Job

    const handleDeleteEntry = async (entryId) => {
        try {
            const res = await fetch(`/api/students/plan?id=${entryId}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                toast.success('تم حذف البند بنجاح');
                setPlanEntries(planEntries.filter(entry => entry.id !== entryId));
            } else {
                toast.error('حدث خطأ أثناء حذف البند');
            }
        } catch (error) {
            console.error(error);
            toast.error('خطأ في الاتصال');
        }
    };

    const handlePrint = (days) => {
        setShowPrintMenu(false);
        setShowTopPrintMenu(false);
        if (days === null) {
            setPrintLimit(null);
            setTimeout(() => window.print(), 100);
        } else {
            setPrintLimit(days);
            setTimeout(() => {
                window.print();
                // We keep the limit so the print stays trimmed, and reset it after printing dialog closes
                setTimeout(() => setPrintLimit(null), 1000); 
            }, 300);
        }
    };

    const handleDeleteDay = async (entryIds) => {
        if (!window.confirm('هل أنت متأكد من رغبتك في حذف جدول هذا اليوم بالكامل؟')) {
            return;
        }
        try {
            const deletePromises = entryIds.map(entryId => 
                fetch(`/api/students/plan?id=${entryId}`, { method: 'DELETE' })
            );
            await Promise.all(deletePromises);
            toast.success('تم حذف جدول اليوم بنجاح');
            setPlanEntries(planEntries.filter(entry => !entryIds.includes(entry.id)));
        } catch (error) {
            console.error(error);
            toast.error('حدث خطأ في الاتصال بالخادم');
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-emerald-600 animate-pulse text-xl">
                جاري تحميل الخطة القرآنية...
            </div>
        );
    }

    if (!student) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-slate-400 text-xl">
                الطالب غير موجود
            </div>
        );
    }

    // Filter surahs list based on searches
    const filteredStartSurahs = quranData.filter(s => s.name.includes(startSurahSearch));
    const filteredEndSurahs = quranData.filter(s => s.name.includes(endSurahSearch));

    const selectedStartSurahName = quranData.find(s => s.id === startSurahId)?.name || 'غير محدد';
    const selectedEndSurahName = quranData.find(s => s.id === endSurahId)?.name || 'غير محدد';

    // Group plan entries by date to simplify UI display
    const groupedEntries = [];
    const dateGroups = {};

    planEntries.forEach(entry => {
        try {
            const dateKey = new Date(entry.date).toISOString().split('T')[0];
            if (!dateGroups[dateKey]) {
                dateGroups[dateKey] = {
                    date: entry.date,
                    hifzEntries: [],
                    reviewEntries: [],
                    isCompleted: true,
                    ids: []
                };
                groupedEntries.push(dateGroups[dateKey]);
            }
            
            dateGroups[dateKey].ids.push(entry.id);
            if (entry.isCompleted === false) {
                dateGroups[dateKey].isCompleted = false;
            }

            if (entry.type === 'HIFZ') {
                dateGroups[dateKey].hifzEntries.push(entry);
            } else if (entry.type === 'MURAJAAH') {
                dateGroups[dateKey].reviewEntries.push(entry);
            }
        } catch (e) {
            console.error("Error grouping entry:", e);
        }
    });

    const displayEntries = printLimit ? groupedEntries.slice(0, printLimit) : groupedEntries;

    return (
        <>
        <style dangerouslySetInnerHTML={{__html: `
            @media print {
                @page {
                    margin-top: 10mm !important;
                    margin-bottom: 10mm !important;
                    margin-left: 10mm !important;
                    margin-right: 10mm !important;
                }
            }
        `}} />
        {/* ===================== Screen UI ===================== */}
        <div className="print:hidden min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] font-noto rtl transition-colors duration-300" dir="rtl">
            <Navbar
                userType="teacher"
                userName={user ? `أهلًا أستاذ ${getFirstName(user.name)} 👋` : 'أهلًا أستاذ 👋'}
                onLogout={() => router.push('/login')}
            />

            <main className="max-w-6xl mx-auto px-4 pt-28 pb-12">
                {/* Back & Print Controls - Hidden on print */}
                <div className="no-print flex justify-between items-center gap-4 mb-6">
                    <BackButton
                        href={`/teacher/student/${id}`}
                        text="عودة لملف الطالب"
                    />
                    {planEntries.length > 0 && (
                        <div className="relative" ref={topPrintMenuRef}>
                            <button
                                onClick={() => setShowTopPrintMenu(!showTopPrintMenu)}
                                className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold shadow-lg hover:bg-slate-800 transition-all transform hover:-translate-y-0.5"
                            >
                                <span>🖨️</span> طباعة الخطة القرآنية / PDF
                            </button>
                            
                            {showTopPrintMenu && (
                                <div className="absolute top-full mt-2 left-0 w-56 bg-white border border-slate-200 rounded-xl shadow-lg p-2 z-50">
                                    <button onClick={() => handlePrint(4)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">أسبوع (4 أيام خطة)</button>
                                    <button onClick={() => handlePrint(8)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">أسبوعين (8 أيام خطة)</button>
                                    <button onClick={() => handlePrint(16)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">شهر (16 يوم خطة)</button>
                                    <button onClick={() => handlePrint(32)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">شهرين (32 يوم خطة)</button>
                                    <button onClick={() => handlePrint(64)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">فصل دراسي (64 يوم خطة)</button>
                                    <hr className="my-1 border-slate-100" />
                                    <button onClick={() => handlePrint(null)} className="w-full text-right px-4 py-2 hover:bg-blue-50 rounded-lg text-sm font-bold text-blue-600">الخطة كاملة</button>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Header Profile Card - Sleek Glassmorphism */}
                <div className="premium-glass rounded-[2.5rem] p-8 mb-8 relative overflow-hidden">
                    <div className="absolute -top-24 -left-24 w-56 h-56 bg-emerald-500/10 dark:bg-emerald-500/15 rounded-full blur-3xl pointer-events-none"></div>
                    <div className="flex flex-col md:flex-row justify-between items-center gap-6 relative z-10">
                        <div className="flex items-center gap-6">
                            <div className="w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-2xl flex items-center justify-center text-3xl font-black shadow-lg shadow-emerald-200 dark:shadow-none">
                                📅
                            </div>
                            <div>
                                <h1 className="text-2xl font-black text-slate-800 dark:text-white">الخطة القرآنية للطالب</h1>
                                <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mt-1">
                                    الطالب: {student.name} • {student.hifzProgress || 'بداية الحفظ'}
                                    {student.currentHifzPage ? ` • صفحة ${student.currentHifzPage}` : ''}
                                    {student.currentHifzAyah ? ` • آية ${student.currentHifzAyah}` : ''}
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <span className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-black border border-emerald-100/50 dark:border-emerald-900/30">
                                🎯 الخطة المعتمدة: الأحد إلى الأربعاء
                            </span>
                        </div>
                    </div>
                </div>

                {/* Work In Progress Banner */}
                <div className="mb-8 p-6 rounded-[2rem] bg-gradient-to-r from-amber-500/10 to-orange-500/10 border-2 border-amber-500/30 shadow-lg relative overflow-hidden group">
                    <div className="absolute -right-10 -top-10 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl group-hover:scale-150 transition-all duration-1000"></div>
                    <div className="flex items-center gap-4 relative z-10">
                        <span className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center text-2xl shadow-[0_0_15px_rgba(245,158,11,0.4)] animate-bounce-subtle shrink-0">
                            🛠️
                        </span>
                        <div className="text-right">
                            <h3 className="text-base font-black text-amber-800 dark:text-amber-400 leading-tight">هذه الصفحة قيد التطوير والتحسين المستمر</h3>
                            <p className="text-xs text-amber-600 dark:text-amber-500/80 font-bold mt-1">يجري العمل حالياً على ترقية خوارزميات التوليد التلقائي لجدولة الحفظ والمراجعة بشكل أكثر دقة وتفاعلية.</p>
                        </div>
                    </div>
                </div>

                {/* Auto Plan Generator Message - Hidden on print */}
                <div className="no-print grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
                    <div className="lg:col-span-1 premium-glass rounded-[2rem] p-6 border border-white/20 dark:border-slate-800 relative">
                        <h2 className="text-lg font-black text-emerald-800 dark:text-emerald-400 mb-5 flex items-center gap-2">
                            <span>⚡</span> توليد الخطة التلقائية
                        </h2>

                        {planEntries.length === 0 && !generating && (
                            <div className="mt-4 p-5 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 border border-indigo-100 dark:border-indigo-800/50 rounded-2xl shadow-sm relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-4 opacity-10">
                                    <span className="text-6xl">⚙️</span>
                                </div>
                                
                                <h3 className="text-sm font-black text-indigo-800 dark:text-indigo-400 mb-4 flex items-center gap-2 relative z-10">
                                    <span>🎯</span> خيارات التوليد
                                </h3>

                                <div className="space-y-4 relative z-10">
                                    {/* Plan Type Selector */}
                                    <div className="flex gap-2 p-1 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                                        <button 
                                            onClick={() => setIsKhatimPlan(false)}
                                            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${!isKhatimPlan ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                                        >
                                            حفظ ومراجعة
                                        </button>
                                        <button 
                                            onClick={() => setIsKhatimPlan(true)}
                                            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${isKhatimPlan ? 'bg-purple-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                                        >
                                            مراجعة فقط
                                        </button>
                                    </div>

                                    {/* Options based on type */}
                                    {!isKhatimPlan ? (
                                        <div className="space-y-3 p-3 bg-white/50 dark:bg-slate-800/50 rounded-xl border border-indigo-50 dark:border-indigo-900/30">
                                            <div className="flex flex-col gap-1">
                                                <label className="text-[10px] font-bold text-slate-500">سورة البداية (الحفظ)</label>
                                                <select 
                                                    value={startSurahId}
                                                    onChange={(e) => setStartSurahId(parseInt(e.target.value))}
                                                    className="text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                                >
                                                    {quranData.map(s => <option key={s.id} value={s.id}>{s.id} - سورة {s.name}</option>)}
                                                </select>
                                            </div>
                                            <div className="flex flex-col gap-1">
                                                <label className="text-[10px] font-bold text-slate-500">سورة النهاية (الهدف)</label>
                                                <select 
                                                    value={endSurahId}
                                                    onChange={(e) => setEndSurahId(parseInt(e.target.value))}
                                                    className="text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                                >
                                                    {quranData.map(s => <option key={s.id} value={s.id}>{s.id} - سورة {s.name}</option>)}
                                                </select>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-3 p-3 bg-white/50 dark:bg-slate-800/50 rounded-xl border border-purple-50 dark:border-purple-900/30">
                                            <div className="flex flex-col gap-1">
                                                <label className="text-[10px] font-bold text-purple-600">مدة خطة المراجعة (بالأيام)</label>
                                                <input 
                                                    type="number" 
                                                    min="1" 
                                                    max="365"
                                                    placeholder="مثال: 30" 
                                                    value={khatimPlanDays || ''}
                                                    onChange={(e) => setKhatimPlanDays(parseInt(e.target.value))}
                                                    className="text-xs p-2 rounded-lg border border-purple-200 dark:border-purple-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex flex-col gap-1">
                                        <label className="text-[10px] font-bold text-slate-500">تاريخ البدء</label>
                                        <input 
                                            type="date"
                                            value={startDate}
                                            onChange={(e) => setStartDate(e.target.value)}
                                            className="text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                        />
                                    </div>
                                    
                                    {!isKhatimPlan && (
                                        <div className="flex items-center gap-2 mt-2">
                                            <input
                                                type="checkbox"
                                                id="resetReview"
                                                checked={resetReviewToNas}
                                                onChange={(e) => setResetReviewToNas(e.target.checked)}
                                                className="w-4 h-4 text-indigo-600 bg-slate-100 border-slate-300 rounded focus:ring-indigo-500 dark:focus:ring-indigo-600 dark:ring-offset-slate-800 focus:ring-2 dark:bg-slate-700 dark:border-slate-600 cursor-pointer"
                                            />
                                            <label htmlFor="resetReview" className="text-[10px] font-bold text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                                                إعادة تعيين مسار المراجعة للبدء من سورة الناس (تجاهل الإنجاز السابق)
                                            </label>
                                        </div>
                                    )}

                                    <button 
                                        onClick={handleGeneratePlan}
                                        disabled={generating || (isKhatimPlan && !khatimPlanDays)}
                                        className={`w-full py-3 rounded-xl text-white text-sm font-bold shadow-lg transition-all ${!isKhatimPlan ? 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-indigo-500/30' : 'bg-purple-600 hover:bg-purple-700 hover:shadow-purple-500/30'} disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2`}
                                    >
                                        <span>✨</span> توليد الخطة الآن
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Daily Pages & Review Options (Read-Only) */}
                        <div className="grid grid-cols-2 gap-3 mt-4">
                            <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/50 rounded-xl">
                                <label className="block text-[10px] font-bold text-emerald-600 dark:text-emerald-500 mb-1">الحفظ اليومي</label>
                                <div className="font-black text-slate-700 dark:text-slate-200 text-sm">
                                    {student?.dailyTargetPages ? `${student.dailyTargetPages} صفحة` : 'غير محدد'}
                                </div>
                            </div>
                            <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/50 rounded-xl">
                                <label className="block text-[10px] font-bold text-indigo-600 dark:text-indigo-500 mb-1">المراجعة اليومية</label>
                                <div className="font-black text-slate-700 dark:text-slate-200 text-sm truncate" title={student?.reviewPlan || 'غير محدد'}>
                                    {student?.reviewPlan || 'غير محدد'}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Quick Guidance / Instructions Card */}
                    <div className="lg:col-span-2 flex flex-col justify-between">
                        <div className="premium-glass rounded-[2rem] p-8 border border-white/20 dark:border-slate-800/50 flex-1 flex flex-col justify-center">
                            <h3 className="text-xl font-black text-slate-800 dark:text-white mb-4">💡 ذكاء الخطة القرآنية المخصصة:</h3>
                            <ul className="space-y-3.5 text-slate-600 dark:text-slate-400 font-medium text-sm leading-relaxed">
                                <li className="flex items-start gap-2.5">
                                    <span className="text-emerald-500 mt-1">✓</span>
                                    <span>**جدول الحضور والعمل:** تمت هندسة المولد ليعتمد فقط الدوام الرسمي **(الأحد إلى الأربعاء)**، وسيتم تلقائياً ترحيل وتخطّي الخميس، الجمعة والسبت من التسميع!</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <span className="text-emerald-500 mt-1">✓</span>
                                    <span>**محاذاة نصف الوجه:** عند اختيار نصف وجه، سيقوم النظام تلقائياً بقسمة آيات الصفحة بشكل عادل ودقيق جداً على مدى يومين متتاليين!</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <span className="text-emerald-500 mt-1">✓</span>
                                    <span>**التناغم والتوافق:** الخطة مدمجة تماماً مع الاتجاه التنازلي للحفظ المعتمد للطالب في المنصة لمتابعة دقيقة.</span>
                                </li>
                            </ul>
                        </div>

                        {planEntries.length > 0 && (
                            <div className="mt-6 flex justify-end gap-3 items-center no-print">
                                {student?.delayedDaysCount > 0 && (
                                    <div className="px-4 py-3 bg-rose-50 text-rose-600 rounded-xl font-bold flex items-center gap-2 shadow-sm border border-rose-100">
                                        <span>⚠️</span> عدد الأيام المتأخرة: {student.delayedDaysCount}
                                    </div>
                                )}
                                <div className="relative" ref={bottomPrintMenuRef}>
                                    <button
                                        onClick={() => setShowPrintMenu(!showPrintMenu)}
                                        className="px-6 py-3 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl font-bold transition-all flex items-center gap-2 shadow-sm disabled:opacity-50"
                                    >
                                        <span>🖨️</span> طباعة التقرير
                                    </button>
                                    
                                    {showPrintMenu && (
                                        <div className="absolute top-full mt-2 right-0 w-56 bg-white border border-slate-200 rounded-xl shadow-lg p-2 z-50">
                                            <button onClick={() => handlePrint(4)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">أسبوع (4 أيام خطة)</button>
                                            <button onClick={() => handlePrint(8)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">أسبوعين (8 أيام خطة)</button>
                                            <button onClick={() => handlePrint(16)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">شهر (16 يوم خطة)</button>
                                            <button onClick={() => handlePrint(32)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">شهرين (32 يوم خطة)</button>
                                            <button onClick={() => handlePrint(64)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">فصل دراسي (64 يوم خطة)</button>
                                            <hr className="my-1 border-slate-100" />
                                            <button onClick={() => handlePrint(null)} className="w-full text-right px-4 py-2 hover:bg-blue-50 rounded-lg text-sm font-bold text-blue-600">الخطة كاملة</button>
                                        </div>
                                    )}
                                </div>
                                <button
                                    onClick={handleClearPlan}
                                    disabled={clearing || generating}
                                    className="px-6 py-3 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl font-bold transition-all flex items-center gap-2 shadow-sm disabled:opacity-50"
                                >
                                    <span>🗑️</span> مسح الخطة بالكامل
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Plan Overview Table */}
                <div className="bg-white dark:bg-slate-900/60 rounded-[2.5rem] p-8 border border-slate-100 dark:border-slate-800/80 shadow-xl shadow-slate-200/50 dark:shadow-none">
                    <h2 className="text-xl font-black text-slate-800 dark:text-white mb-6 flex items-center gap-2">
                        <span>📅</span> جدول تفاصيل الخطة
                        <span className="text-xs font-bold text-slate-400">({displayEntries.length} يومًا مجدولًا)</span>
                    </h2>

                    {generating ? (
                        <div className="p-16 text-center bg-slate-50/50 dark:bg-slate-900/30 rounded-3xl border-2 border-emerald-500/30 border-dashed animate-pulse flex flex-col justify-center items-center">
                            <span className="text-5xl mb-6 animate-spin block">⚡</span>
                            <h3 className="text-lg font-black text-slate-800 dark:text-white mb-2">جاري التوليد التلقائي للخطة القرآنية...</h3>
                            <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-2 px-6 py-2.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl shadow-sm border border-emerald-100 dark:border-emerald-900/50 max-w-md">
                                ⏳ {loadingStep || 'جاري معالجة البيانات وبناء الجدول...'}
                            </p>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-4 font-semibold block">يتم الآن تهيئة الخوارزميات وتدوير المراجعة بشكل آمن. برجاء عدم إغلاق الصفحة.</span>
                        </div>
                    ) : planEntries.length > 0 ? (
                        <div className="overflow-x-auto rounded-2xl border border-slate-100 dark:border-slate-800 print:border-slate-300">
                            <table className="w-full border-collapse text-sm text-right">
                                <thead>
                                    <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 print:bg-slate-100 print:border-slate-300">
                                        <th className="p-4 font-black text-slate-600 dark:text-slate-400">اليوم والتاريخ</th>
                                        <th className="p-4 font-black text-slate-600 dark:text-slate-400 text-center border-r border-slate-100/50 dark:border-slate-800">الحفظ اليومي</th>
                                        <th className="p-4 font-black text-slate-600 dark:text-slate-400 text-center border-r border-slate-100/50 dark:border-slate-800">المراجعة اليومية</th>
                                        <th className="p-4 font-black text-slate-600 dark:text-slate-400 text-center border-r border-slate-100/50 dark:border-slate-800">حالة اليوم</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 print:divide-slate-200">
                                    {displayEntries.map((group, idx) => {
                                        const entryDate = new Date(group.date);
                                        const isBackward = startSurahId > endSurahId;

                                        // Helper to get range text for Hifz surahs
                                        let hifzDisplayText = '';
                                        if (group.hifzEntries.length > 0) {
                                            const sortedH = [...group.hifzEntries].sort((a, b) => isBackward ? b.surahId - a.surahId : a.surahId - b.surahId);
                                            hifzDisplayText = sortedH.map(h => {
                                                const surah = quranData.find(s => s.id === h.surahId);
                                                return `سورة ${surah ? surah.name : h.surahId} (الآيات:\u00A0${h.fromAyah}\u00A0\u2011\u00A0${h.toAyah})`;
                                            }).join(' و ');
                                        }

                                        // Helper to get range text for Review surahs using pageAyahMap
                                        const getReviewRangeText = (r) => {
                                            const fromPage = r.fromAyah;
                                            const toPage = r.toAyah;
                                            if (!fromPage || !toPage || fromPage <= 0 || toPage <= 0) {
                                                return `مراجعة عامة (${r.toAyah}) صفحات`;
                                            }
                                            
                                            const minP = Math.min(fromPage, toPage);
                                            const maxP = Math.max(fromPage, toPage);

                                            const minMapping = pageAyahMap[minP.toString()];
                                            const maxMapping = pageAyahMap[maxP.toString()];
                                            
                                            if (!minMapping || !maxMapping) return `مراجعة صفحات (${minP} - ${maxP})`;

                                            if (r.surahId) {
                                                if (minMapping[r.surahId.toString()] && maxMapping[r.surahId.toString()]) {
                                                    const surah = quranData.find(s => s.id === r.surahId);
                                                    if (surah) {
                                                        const startAyah = minMapping[r.surahId.toString()].start;
                                                        const endAyah = maxMapping[r.surahId.toString()].end;
                                                        if (startAyah === 1 && endAyah === surah.ayahs) {
                                                            return `سورة ${surah.name}`;
                                                        }
                                                        return `سورة ${surah.name} (الآيات: ${startAyah} - ${endAyah})`;
                                                    }
                                                }
                                            }

                                            const sIdsMin = Object.keys(minMapping).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(Number).sort((a, b) => a - b);
                                            if(sIdsMin.length === 0) return `مراجعة صفحات (${minP} - ${maxP})`;
                                            const firstSId = sIdsMin[sIdsMin.length - 1];
                                            const firstAyah = minMapping[firstSId.toString()].start;
                                            const firstSurah = quranData.find(s => s.id === firstSId);

                                            const sIdsMax = Object.keys(maxMapping).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(Number).sort((a, b) => a - b);
                                            if(sIdsMax.length === 0) return `مراجعة صفحات (${minP} - ${maxP})`;
                                            const lastSId = sIdsMax[sIdsMax.length - 1];
                                            const lastAyah = maxMapping[lastSId.toString()].end;
                                            const lastSurah = quranData.find(s => s.id === lastSId);

                                            let startText = firstSurah ? firstSurah.name : firstSId;
                                            if (firstAyah !== 1) {
                                                startText += ` (آية ${firstAyah})`;
                                            }

                                            let endText = lastSurah ? lastSurah.name : lastSId;
                                            if (lastSurah && lastAyah !== lastSurah.ayahs) {
                                                endText += ` (آية ${lastAyah})`;
                                            }

                                            if (firstSId === lastSId) {
                                                if (firstAyah === 1 && lastSurah && lastAyah === lastSurah.ayahs) {
                                                    return `سورة ${firstSurah.name}`;
                                                }
                                                return `سورة ${firstSurah.name} (آية ${firstAyah} - آية ${lastAyah})`;
                                            }

                                            return `من سورة ${startText} إلى ${endText}`;
                                        };

                                        const getCombinedReviewText = (entries) => {
                                            if (!entries || entries.length === 0) return null;
                                            if (entries.length === 1) return getReviewRangeText(entries[0]);

                                            const firstE = entries[0];
                                            const lastE = entries[entries.length - 1];

                                            const formatPoint = (page, surahId, isEnd) => {
                                                const mapping = pageAyahMap[page.toString()];
                                                if (!mapping) return `صفحة ${page}`;
                                                
                                                let sId = surahId;
                                                if (!sId || !mapping[sId.toString()]) {
                                                    const sIds = Object.keys(mapping).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(Number).sort((a,b)=>a-b);
                                                    if (sIds.length === 0) return `صفحة ${page}`;
                                                    sId = sIds[sIds.length - 1];
                                                }

                                                const surah = quranData.find(s => s.id === sId);
                                                const ayah = isEnd ? mapping[sId.toString()].end : mapping[sId.toString()].start;
                                                
                                                if (!surah) return `صفحة ${page}`;
                                                if (isEnd && ayah === surah.ayahs) return `سورة ${surah.name}`;
                                                if (!isEnd && ayah === 1) return `سورة ${surah.name}`;
                                                
                                                return `سورة ${surah.name} (آية ${ayah})`;
                                            };

                                            const startText = formatPoint(firstE.fromAyah, firstE.surahId, false);
                                            const endText = formatPoint(lastE.toAyah, lastE.surahId, true);

                                            return `من ${startText} إلى ${endText}`;
                                        };

                                        return (
                                            <tr key={group.date} className={`${idx % 2 === 0 ? 'bg-white dark:bg-slate-900/10' : 'bg-slate-50/30 dark:bg-slate-800/20'} print:break-inside-avoid print:bg-white`}>
                                                {/* Date & Day */}
                                                <td className="p-4 font-bold text-slate-800 dark:text-slate-200">
                                                    {formatHijri(group.date, 'long')}
                                                    <span className="text-xs text-slate-400 dark:text-slate-500 font-normal mr-2">
                                                        ({entryDate.toLocaleDateString('ar-SA', { weekday: 'long' })})
                                                    </span>
                                                </td>

                                                {/* Hifz Column */}
                                                <td className="p-4 text-center border-r border-slate-100/50 dark:border-slate-800">
                                                    {group.hifzEntries.length > 0 ? (
                                                        <div className="flex flex-col gap-1.5 justify-center items-center">
                                                            <span className="inline-flex items-center px-3 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-black shadow-sm">
                                                                📖 {hifzDisplayText}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-400 dark:text-slate-500 font-bold italic">بدون حفظ جديد</span>
                                                    )}
                                                </td>

                                                {/* Review Column */}
                                                <td className="p-4 text-center border-r border-slate-100/50 dark:border-slate-800">
                                                    {group.reviewEntries.length > 0 ? (
                                                        <div className="flex flex-col gap-1.5 justify-center items-center">
                                                            {group.reviewEntries.map(r => (
                                                                <span key={r.id} className="inline-flex items-center px-3 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-black shadow-sm">
                                                                    🔄 {getReviewRangeText(r)}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-400 dark:text-slate-500 font-bold italic">بدون مراجعة</span>
                                                    )}
                                                </td>

                                                {/* Status Column */}
                                                <td className="p-4 text-center border-r border-slate-100/50 dark:border-slate-800">
                                                    <div className="flex flex-col items-center gap-1.5">
                                                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black ${group.isCompleted ? 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-450'}`}>
                                                            {group.isCompleted ? '✅ مكتمل' : '⏳ قيد الانتظار'}
                                                        </span>
                                                        {group.isCompleted && (() => {
                                                            const sessionData = [...group.hifzEntries, ...group.reviewEntries].find(e => e.sessionData)?.sessionData;
                                                            if (sessionData) {
                                                                return (
                                                                    <div className="text-[10px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 rounded-lg text-slate-500 dark:text-slate-400 font-bold flex gap-2">
                                                                        <span>أخطاء: {sessionData.hifzErrors + sessionData.errorsCount}</span>
                                                                        <span>تنبيهات: {sessionData.hifzAlerts + sessionData.alertsCount}</span>
                                                                    </div>
                                                                );
                                                            }
                                                            return null;
                                                        })()}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="p-12 text-center text-slate-400 dark:text-slate-500 font-bold bg-slate-50 dark:bg-slate-900/30 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800">
                            <span className="text-4xl mb-4 block">📅</span>
                            لا توجد خطة قرآنية معينة لهذا الطالب حالياً. 
                            <span className="block text-xs text-slate-400 dark:text-slate-500 mt-2">استخدم نموذج التوليد التلقائي لإنشاء خطة مخصصة في ثوانٍ!</span>
                        </div>
                    )}
                </div>
            </main>

            {/* Shift Confirmation Modal */}
            {showShiftConfirmModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 dark:border-slate-800 transform transition-all">
                        <div className="flex items-center justify-center w-16 h-16 mx-auto bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full mb-4">
                            <span className="text-2xl">⏩</span>
                        </div>
                        <h3 className="text-xl font-bold text-center text-slate-800 dark:text-white mb-2">
                            تأكيد ترحيل الخطة
                        </h3>
                        <p className="text-slate-600 dark:text-slate-400 text-center text-sm mb-6 leading-relaxed">
                            هل أنت متأكد من ترحيل الخطة؟ سيتم نقل جميع الواجبات المعلقة ابتداءً من اليوم إلى الأيام النشطة التالية وتخطي أيام العطل.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={executeShiftPlan}
                                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl transition-colors"
                            >
                                نعم، ترحيل
                            </button>
                            <button
                                onClick={() => setShowShiftConfirmModal(false)}
                                className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold py-3 px-4 rounded-xl transition-colors"
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>

        {/* ===================== Dedicated Print UI ===================== */}
        <div className="hidden print:block w-full min-h-screen bg-white text-black rtl relative z-0" dir="rtl" style={{ fontFamily: "'Tajawal', sans-serif" }}>
            {/* Elegant Islamic Watermark Background */}
            <div className="absolute inset-0 z-[-1] opacity-5 pointer-events-none" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg width=\\'60\\' height=\\'60\\' viewBox=\\'0 0 60 60\\' xmlns=\\'http://www.w3.org/2000/svg\\'%3E%3Cg fill=\\'none\\' fill-rule=\\'evenodd\\'%3E%3Cg fill=\\'%23059669\\' fill-opacity=\\'1\\'%3E%3Cpath d=\\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')", backgroundSize: "100px 100px" }}></div>

            {/* Premium Teal Header Bar */}
            <div className="h-4 bg-teal-600 w-full mb-8"></div>

            <div className="px-10 pb-10">
                {/* Print Header Profile */}
                <div className="flex justify-between items-center mb-10 border-b-2 border-teal-600/20 pb-8">
                    <div className="flex items-center gap-6">
                        {student?.halaqa?.logo && (
                            <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-teal-50 shadow-sm flex-shrink-0">
                                <img src={student.halaqa.logo} alt="شعار الحلقة" className="w-full h-full object-cover" />
                            </div>
                        )}
                        <div>
                            <h1 className="text-2xl font-black text-teal-700 mb-1">{student?.halaqa?.name || 'الخطة القرآنية'}</h1>
                            <p className="text-base font-bold text-slate-800">الاسم: {student?.name}</p>
                        </div>
                    </div>
                    <div className="text-left bg-teal-50/80 p-3 rounded-xl border border-teal-100">
                        <div className="text-xs font-bold text-teal-800 mb-1">المقدار اليومي المعتمد</div>
                        <div className="text-base font-black text-teal-900">
                            {student?.dailyTargetPages || '1'} حفظ / {student?.reviewPlan || '0'} مراجعة
                        </div>
                        <div className="text-xs font-bold text-teal-600 mt-2">تاريخ الإصدار: {new Date().toLocaleDateString('ar-SA')}</div>
                    </div>
                </div>

                {/* Print Table */}
                {planEntries.length > 0 ? (
                    <div className="rounded-2xl overflow-hidden border-2 border-teal-600">
                        <table className="w-full border-collapse text-xs text-right">
                            <thead>
                                <tr className="bg-teal-600 text-white">
                                    <th className="px-3 py-2 font-black border-l border-teal-500/50 w-24">التاريخ</th>
                                    <th className="px-3 py-2 font-black border-l border-teal-500/50 w-20">اليوم</th>
                                    <th className="px-3 py-2 font-black border-l border-teal-500/50">الحفظ المقرر</th>
                                    <th className="px-3 py-2 font-black border-l border-teal-500/50">المراجعة</th>
                                    <th className="px-3 py-2 font-black w-20 text-center">الإنجاز</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-teal-100">
                                {displayEntries.map((group, idx) => {
                                    const entryDate = new Date(group.date);
                                    const isBackward = startSurahId > endSurahId;
                                    
                                    const formatHijri = (dateStr) => {
                                        const d = new Date(dateStr);
                                        return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
                                            day: 'numeric',
                                            month: 'short'
                                        }).format(d);
                                    };

                                    const dayName = new Intl.DateTimeFormat('ar-SA', { weekday: 'long' }).format(entryDate);

                                    // Helper to get range text for Hifz surahs
                                    let hifzDisplayText = '';
                                    if (group.hifzEntries.length > 0) {
                                        const sortedH = [...group.hifzEntries].sort((a, b) => isBackward ? b.surahId - a.surahId : a.surahId - b.surahId);
                                        hifzDisplayText = sortedH.map(h => {
                                            const surah = quranData.find(s => s.id === h.surahId);
                                            return `سورة ${surah ? surah.name : h.surahId} (الآيات:\u00A0${h.fromAyah}\u00A0\u2011\u00A0${h.toAyah})`;
                                        }).join(' و ');
                                    }

                                    // Helper to get range text for Review surahs using pageAyahMap
                                    const getReviewRangeText = (r) => {
                                        const fromPage = r.fromAyah;
                                        const toPage = r.toAyah;
                                        if (!fromPage || !toPage || fromPage <= 0 || toPage <= 0) {
                                            return `مراجعة عامة (${r.toAyah}) صفحات`;
                                        }
                                        
                                        const minP = Math.min(fromPage, toPage);
                                        const maxP = Math.max(fromPage, toPage);

                                        const minMapping = pageAyahMap[minP.toString()];
                                        const maxMapping = pageAyahMap[maxP.toString()];
                                        
                                        if (!minMapping || !maxMapping) return `مراجعة صفحات (${minP} - ${maxP})`;

                                        if (r.surahId) {
                                            if (minMapping[r.surahId.toString()] && maxMapping[r.surahId.toString()]) {
                                                const surah = quranData.find(s => s.id === r.surahId);
                                                if (surah) {
                                                    const startAyah = minMapping[r.surahId.toString()].start;
                                                    const endAyah = maxMapping[r.surahId.toString()].end;
                                                    if (startAyah === 1 && endAyah === surah.ayahs) {
                                                        return `سورة ${surah.name}`;
                                                    }
                                                    return `سورة ${surah.name} (الآيات: ${startAyah} - ${endAyah})`;
                                                }
                                            }
                                        }

                                        const sIdsMin = Object.keys(minMapping).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(Number).sort((a, b) => a - b);
                                        if(sIdsMin.length === 0) return `مراجعة صفحات (${minP} - ${maxP})`;
                                        const firstSId = sIdsMin[sIdsMin.length - 1];
                                        const firstAyah = minMapping[firstSId.toString()].start;
                                        const firstSurah = quranData.find(s => s.id === firstSId);

                                        const sIdsMax = Object.keys(maxMapping).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(Number).sort((a, b) => a - b);
                                        if(sIdsMax.length === 0) return `مراجعة صفحات (${minP} - ${maxP})`;
                                        const lastSId = sIdsMax[sIdsMax.length - 1];
                                        const lastAyah = maxMapping[lastSId.toString()].end;
                                        const lastSurah = quranData.find(s => s.id === lastSId);

                                        let startText = firstSurah ? firstSurah.name : firstSId;
                                        if (firstAyah !== 1) {
                                            startText += ` (آية ${firstAyah})`;
                                        }

                                        let endText = lastSurah ? lastSurah.name : lastSId;
                                        if (lastSurah && lastAyah !== lastSurah.ayahs) {
                                            endText += ` (آية ${lastAyah})`;
                                        }

                                        if (firstSId === lastSId) {
                                            if (firstAyah === 1 && lastSurah && lastAyah === lastSurah.ayahs) {
                                                return `سورة ${firstSurah.name}`;
                                            }
                                            return `سورة ${firstSurah.name} (آية ${firstAyah} - آية ${lastAyah})`;
                                        }

                                        return `من سورة ${startText} إلى ${endText}`;
                                    };

                                    return (
                                        <tr key={group.date} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-teal-50/40'} break-inside-avoid text-slate-800`}>
                                            <td className="px-3 py-2 font-bold border-l border-teal-100">{formatHijri(group.date)}</td>
                                            <td className="px-3 py-2 font-bold border-l border-teal-100">{dayName}</td>
                                            <td className="px-3 py-2 border-l border-teal-100">
                                                {group.hifzEntries.length > 0 ? (
                                                    <div className="font-bold text-xs leading-relaxed">{hifzDisplayText}</div>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400 font-bold italic">-</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 border-l border-teal-100">
                                                {group.reviewEntries.length > 0 ? (
                                                    <div className="space-y-1">
                                                        {group.reviewEntries.map((entry, i) => (
                                                            <div key={i} className="font-semibold text-xs">{getReviewRangeText(entry)}</div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400 font-bold italic">-</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 text-center">
                                                {group.isCompleted ? (() => {
                                                    const sessionData = [...group.hifzEntries, ...group.reviewEntries].find(e => e.sessionData)?.sessionData;
                                                    return (
                                                        <div className="flex flex-col items-center justify-center gap-1">
                                                            <div className="w-5 h-5 rounded border border-teal-500 bg-teal-50 text-teal-600 flex items-center justify-center font-black text-sm">
                                                                ✓
                                                            </div>
                                                            {sessionData && (
                                                                <div className="text-[8px] text-slate-500 font-bold whitespace-nowrap">
                                                                    {`أخطاء: ${sessionData.hifzErrors + sessionData.errorsCount} | تنبيهات: ${sessionData.hifzAlerts + sessionData.alertsCount}`}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })() : (
                                                    <div className="w-5 h-5 rounded border border-slate-300 mx-auto"></div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="text-center p-10 text-slate-500 font-bold text-xl">لا توجد خطة مطبوعة حالياً</div>
                )}

                {/* Footer */}
                <div className="mt-12 text-center text-slate-400 text-xs font-bold border-t border-slate-200 pt-6">
                    تم إنشاء هذه الخطة تلقائياً بواسطة منصة مُعِين - جميع الحقوق محفوظة
                </div>
            </div>
        </div>
        </>
    );
}
