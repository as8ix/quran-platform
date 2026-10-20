'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import { formatHijri } from '../../utils/dateUtils';
import { KHAYRUKUM_BRANCHES } from '../../utils/khayrukumBranches';
import ViewKhayrukumCertificateModal from '../../components/ViewKhayrukumCertificateModal';
import { quranData } from '../../data/quranData';

export default function StudentProgressPage() {
    const router = useRouter();
    const [student, setStudent] = useState(null);
    const [certificates, setCertificates] = useState([]);
    const [planEntries, setPlanEntries] = useState([]);
    const [currentCertIndex, setCurrentCertIndex] = useState(0);
    const [loading, setLoading] = useState(true);
    const [isPrinting, setIsPrinting] = useState(false);
    const [murajaahSurah, setMurajaahSurah] = useState('');
    const [showBranchesInfo, setShowBranchesInfo] = useState(false);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) { router.push('/login'); return; }
        const user = JSON.parse(storedUser);
        if (user.role !== 'STUDENT') { router.push('/login'); return; }
        fetchData(user.id);
    }, []);

    const fetchData = async (id) => {
        try {
            const [studentRes, certsRes, planRes, sessionsRes] = await Promise.all([
                fetch(`/api/students?id=${id}&full=true`),
                fetch(`/api/certificates?studentId=${id}`),
                fetch(`/api/students/plan?studentId=${id}`),
                fetch(`/api/sessions?studentId=${id}`)
            ]);

            if (sessionsRes && sessionsRes.ok) {
                const sessionsData = await sessionsRes.json();
                if (Array.isArray(sessionsData)) {
                    const sorted = [...sessionsData].sort((a, b) => new Date(b.date) - new Date(a.date));
                    const latestM = sorted.find(s => s.murajaahToSurah);
                    if (latestM?.murajaahToSurah) {
                        setMurajaahSurah(latestM.murajaahToSurah);
                    }
                }
            }

            if (studentRes.ok) {
                const data = await studentRes.json();
                const myData = Array.isArray(data) ? data.find(s => s.id === id || s.id === parseInt(id)) : data;
                if (myData && !myData.error) {
                    setStudent(myData);
                    if (myData.murajaahToSurah) {
                        setMurajaahSurah(prev => prev || myData.murajaahToSurah);
                    }
                }
            }
            if (certsRes.ok) {
                const certsData = await certsRes.json();
                setCertificates((certsData || []).sort((a, b) => parseInt(b.branchNumber) - parseInt(a.branchNumber)));
            }
            if (planRes.ok) {
                const data = await planRes.json();
                if (data && !data.error) setPlanEntries(data);
            }
        } catch (error) {
            console.error("Error fetching data", error);
        } finally {
            setLoading(false);
        }
    };

    if (loading || !student) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-noto rtl" dir="rtl">
                <main className="max-w-2xl mx-auto px-4 pt-8 pb-24 space-y-6 animate-pulse">
                    <div className="h-48 bg-slate-200 dark:bg-slate-900 rounded-[2.5rem]"></div>
                    <div className="h-36 bg-slate-200 dark:bg-slate-900 rounded-[2.5rem]"></div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="h-32 bg-slate-200 dark:bg-slate-900 rounded-[2rem]"></div>
                        <div className="h-32 bg-slate-200 dark:bg-slate-900 rounded-[2rem]"></div>
                    </div>
                </main>
            </div>
        );
    }

    const isKhatim = student.juzCount === 30;

    const cleanSurahName = (name) => {
        if (!name) return '';
        return name.toString().replace(/^سورة\s+/, '').trim();
    };

    const getSurahName = (id) => quranData.find(s => s.id === id)?.name || 'غير معروف';
    const getDayName = (dateObj) => new Intl.DateTimeFormat('ar-SA', { weekday: 'long' }).format(dateObj);
    const getHifzRangeText = (entry) => `سورة ${getSurahName(entry.surahId)} (الآيات: ${entry.fromAyah} - ${entry.toAyah})`;
    const getReviewRangeText = (entry) => {
        if (!entry.toSurahId) return `سورة ${getSurahName(entry.surahId)} (الآيات: ${entry.fromAyah} - ${entry.toAyah})`;
        if (entry.surahId === entry.toSurahId) return `سورة ${getSurahName(entry.surahId)} (الآيات: ${entry.fromAyah} - ${entry.toAyah})`;
        return `من سورة ${getSurahName(entry.surahId)} (صفحة ${entry.fromAyah}) إلى سورة ${getSurahName(entry.toSurahId)} (صفحة ${entry.toAyah})`;
    };

    const groupedPlans = [];
    if (planEntries && planEntries.length > 0) {
        const sorted = [...planEntries].sort((a, b) => new Date(a.date) - new Date(b.date));
        const dates = [...new Set(sorted.map(e => e.date.split('T')[0]))];
        
        dates.forEach(dateStr => {
            const dayEntries = sorted.filter(e => e.date.split('T')[0] === dateStr);
            const hifzEntries = dayEntries.filter(e => e.type === 'HIFZ');
            const reviewEntries = dayEntries.filter(e => e.type === 'MURAJAAH');
            
            const dateObj = new Date(dateStr);
            groupedPlans.push({
                dateStr,
                dateObj,
                hifzEntries,
                reviewEntries
            });
        });
    }

    const handlePrintPlan = () => {
        setIsPrinting(true);
        setTimeout(() => {
            window.print();
            setIsPrinting(false);
        }, 100);
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white print:bg-white print:text-black font-noto rtl transition-colors duration-300" dir="rtl">
            <style jsx global>{`
                @media print {
                    body { background: white !important; }
                    .no-print { display: none !important; }
                    .print-only { display: block !important; }
                    table { width: 100%; border-collapse: collapse; }
                    th, td { border: 1px solid #ddd; padding: 8px; text-align: center; }
                    th { background-color: #f3f4f6 !important; -webkit-print-color-adjust: exact; }
                }
            `}</style>

            <div className="no-print">
                <main className="max-w-2xl mx-auto px-4 pt-8 pb-24">
                    {/* Page Title */}
                    <div className="flex items-center gap-4 mb-8">
                        <h1 className="text-3xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                            <span className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl flex items-center justify-center text-xl shadow-inner border border-indigo-100 dark:border-indigo-800">🏆</span>
                            تقدمي وإنجازاتي
                        </h1>
                    </div>

                    {/* ═══════════════ القسم الأول: مستوى الحفظ ═══════════════ */}
                    <div className="flex items-center gap-4 mb-6">
                        <div className="flex items-center gap-3">
                            <span className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl flex items-center justify-center text-lg border border-emerald-200 dark:border-emerald-800">📖</span>
                            <h2 className="text-xl font-black text-slate-800 dark:text-white">مستوى الحفظ</h2>
                        </div>
                        <div className="flex-1 h-px bg-gradient-to-l from-transparent via-emerald-200 dark:via-emerald-800 to-transparent"></div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mb-10">
                        {/* Hifz Progress Card */}
                        <div className="premium-glass p-6 sm:p-7 rounded-[2.5rem] border border-white dark:border-slate-800 flex flex-col justify-between gap-4 group hover:border-emerald-500/50 transition-all shadow-sm">
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <h3 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wider mb-1">الحفظ الحالي</h3>
                                    <div className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white leading-tight">
                                        {isKhatim ? (
                                            <span className="text-amber-600">كامل القرآن</span>
                                        ) : (
                                            <>سورة <span className="text-emerald-600 dark:text-emerald-500">{cleanSurahName(student.hifzProgress) || 'الفاتحة'}</span></>
                                        )}
                                    </div>
                                </div>
                                <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center border-4 border-white dark:border-slate-800 shadow-inner group-hover:scale-110 transition-transform">
                                    <span className="text-lg">🌿</span>
                                </div>
                            </div>
                        </div>

                        {/* Review Progress Card */}
                        <div className="premium-glass p-6 sm:p-7 rounded-[2.5rem] border border-white dark:border-slate-800 flex flex-col justify-between gap-4 group hover:border-amber-500/50 transition-all shadow-sm">
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <h3 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wider mb-1">المراجعة الحالية</h3>
                                    <div className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white leading-tight">
                                        {isKhatim ? (
                                            <span className="text-amber-600">كامل القرآن</span>
                                        ) : (
                                            <>سورة <span className="text-amber-600 dark:text-amber-500">{cleanSurahName(murajaahSurah || student.murajaahToSurah) || 'الناس'}</span></>
                                        )}
                                    </div>
                                </div>
                                <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center border-4 border-white dark:border-slate-800 shadow-inner group-hover:scale-110 transition-transform">
                                    <span className="text-lg">🔄</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ═══════════════ الخطة القرآنية ═══════════════ */}
                    <div className="flex flex-col md:flex-row items-start md:items-center gap-4 mb-6 mt-12 w-full">
                        <div className="flex items-center gap-3">
                            <span className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl flex items-center justify-center text-lg border border-emerald-200 dark:border-emerald-800 shadow-sm shrink-0">🎯</span>
                            <h2 className="text-lg sm:text-xl font-black text-slate-800 dark:text-white">الخطة القرآنية المجدولة</h2>
                        </div>
                        <div className="hidden md:block flex-1 h-px bg-gradient-to-l from-transparent via-emerald-200 dark:via-emerald-800 to-transparent"></div>
                        <button onClick={handlePrintPlan} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 sm:px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 transition-all hover:scale-105 active:scale-95 shrink-0 w-full md:w-auto">
                            🖨️ طباعة أو تحميل الخطة كاملة
                        </button>
                    </div>

                    {/* ═══════════════ القسم الثاني: مسار خيركم والشهادات ═══════════════ */}
                    <div className="flex items-center gap-4 mb-6 mt-12">
                        <div className="flex items-center gap-3">
                            <span className="w-10 h-10 bg-sky-100 dark:bg-sky-900/30 rounded-xl flex items-center justify-center text-lg border border-sky-200 dark:border-sky-800">📜</span>
                            <h2 className="text-xl font-black text-slate-800 dark:text-white">مسار خيركم والاختبارات</h2>
                        </div>
                        <div className="flex-1 h-px bg-gradient-to-l from-transparent via-sky-200 dark:via-sky-800 to-transparent"></div>
                    </div>

                    {/* Khatim Special Card */}
                    {isKhatim && (
                        <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-2 border-amber-200 dark:border-amber-800 rounded-[2.5rem] p-8 mb-10 text-center shadow-lg relative overflow-hidden">
                            <div className="absolute inset-0 opacity-5 pointer-events-none select-none overflow-hidden flex flex-wrap gap-4 items-center justify-center text-4xl">
                                {Array(20).fill('🏆')}
                            </div>
                            <div className="relative z-10 flex flex-col items-center">
                                <img src="/371819.png" alt="شعار خيركم" className="w-20 h-20 mb-4 object-contain filter drop-shadow-md" />
                                <h3 className="text-3xl font-black text-amber-900 dark:text-amber-100 mb-2">لقد أتممت حفظ القرآن كاملاً!</h3>
                                <p className="text-amber-700 dark:text-amber-400 font-bold max-w-2xl mx-auto">
                                    "خيركم من تعلم القرآن وعلمه"، نفع الله بك وبعلمك الأمة.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Khayrukum Branches Progress */}
                    <div className="mb-10">
                        <div className="bg-white dark:bg-slate-900 rounded-[3rem] p-6 sm:p-8 shadow-xl border border-slate-200 dark:border-slate-800 relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-64 h-64 bg-emerald-500/5 blur-[100px] pointer-events-none rounded-full"></div>
                            <div className="flex justify-between items-center mb-6 relative z-10">
                                <div className="flex items-center gap-3">
                                    <span className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xl shadow-inner border border-slate-200 dark:border-slate-700">📜</span>
                                    <div>
                                        <h3 className="text-xl font-black text-slate-800 dark:text-white">مسار فروع خيركم</h3>
                                        <p className="text-xs text-slate-500 font-bold mt-1">تتبع تقدمك للوصول إلى ختم القرآن الكريم</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowBranchesInfo(true)}
                                    className="w-10 h-10 rounded-2xl border flex items-center justify-center transition-all shadow-sm bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 active:scale-95"
                                    title="دليل دلالات ألوان الفروع"
                                    aria-label="دليل دلالات ألوان الفروع"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </button>
                            </div>

                            {/* Pop-up Modal */}
                            {showBranchesInfo && (
                                <div 
                                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150" 
                                    onClick={() => setShowBranchesInfo(false)}
                                >
                                    <div 
                                        className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 max-w-md w-full relative z-10 animate-in zoom-in-95 duration-150 text-right" 
                                        dir="rtl"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-100 dark:border-slate-800">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                    </svg>
                                                </div>
                                                <div>
                                                    <h4 className="text-base font-black text-slate-800 dark:text-white leading-tight">دليل ألوان مسار الفروع</h4>
                                                    <p className="text-[11px] text-slate-400 font-bold mt-0.5">توضيح دلالة كل لون في مسار خيركم</p>
                                                </div>
                                            </div>
                                            <button 
                                                type="button"
                                                onClick={() => setShowBranchesInfo(false)}
                                                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 flex items-center justify-center text-xs font-bold transition-colors"
                                            >
                                                ✕
                                            </button>
                                        </div>

                                        <div className="space-y-3">
                                            <div className="flex items-center gap-3.5 p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl">
                                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-white font-black flex items-center justify-center text-sm shrink-0 shadow-md shadow-emerald-500/20 border-2 border-emerald-200 dark:border-emerald-700">
                                                    ✓
                                                </div>
                                                <div>
                                                    <span className="font-black text-emerald-800 dark:text-emerald-300 block text-xs sm:text-sm">الأخضر (مجتاز)</span>
                                                    <span className="text-[11px] text-emerald-700/80 dark:text-emerald-400 font-medium leading-snug block mt-0.5">تم اجتياز اختبار الفرع بنجاح واعتماد الشهادة.</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-3.5 p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded-2xl">
                                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 font-black flex items-center justify-center text-sm shrink-0 shadow-md shadow-amber-500/20 border-2 border-white dark:border-slate-800">
                                                    ★
                                                </div>
                                                <div>
                                                    <span className="font-black text-amber-800 dark:text-amber-300 block text-xs sm:text-sm">الذهبي (متاح للاختبار)</span>
                                                    <span className="text-[11px] text-amber-700/80 dark:text-amber-400 font-medium leading-snug block mt-0.5">أتممت مقدار الحفظ المطلوب ومؤهل للاختبار في هذا الفرع.</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-3.5 p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl">
                                                <div className="w-10 h-10 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 text-slate-400 font-black flex items-center justify-center text-sm shrink-0">
                                                    •
                                                </div>
                                                <div>
                                                    <span className="font-black text-slate-700 dark:text-slate-300 block text-xs sm:text-sm">العادي (متبقي)</span>
                                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-snug block mt-0.5">فرع قادم لم يكتمل مقدار حفظه المطلوب بعد.</span>
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => setShowBranchesInfo(false)}
                                            className="w-full mt-5 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs transition-colors"
                                        >
                                            إغلاق
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="relative pt-4 pb-6 overflow-x-auto pb-scrollbar" dir="ltr">
                                <div className="min-w-[1000px] flex justify-between relative px-6 mx-auto">
                                    {/* Track Line */}
                                    <div className="absolute top-6 left-6 right-6 h-3 bg-slate-100 dark:bg-slate-800 -translate-y-1/2 rounded-full z-0 shadow-inner"></div>
                                    {/* Active Track Line */}
                                    <div
                                        className="absolute top-6 right-6 h-3 bg-gradient-to-l from-emerald-400 to-emerald-600 -translate-y-1/2 rounded-full z-0 transition-all duration-1000 shadow-[0_0_10px_rgba(16,185,129,0.3)]"
                                        style={{ width: `calc(${(Math.min(student.juzCount, 30) / 30) * 100}% - 48px)` }}
                                    ></div>

                                    {[...KHAYRUKUM_BRANCHES].reverse().map((branch) => {
                                        const isEarned = certificates.some(c => parseInt(c.branchNumber) === branch.number);
                                        const isEligible = student.juzCount >= branch.juzRequired && !isEarned;

                                        return (
                                            <div key={branch.number} className="relative z-10 flex flex-col items-center group w-14 cursor-help" title={`نهاية الفرع: سورة ${branch.endSurah}`}>
                                                <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-lg mb-3 transition-all duration-300 ${isEarned ? 'bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-lg shadow-emerald-500/40 border-2 border-emerald-200 dark:border-emerald-800' :
                                                    isEligible ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-amber-900 shadow-lg shadow-amber-500/40 animate-bounce-subtle border-2 border-white dark:border-slate-900' :
                                                        'bg-white dark:bg-slate-900 text-slate-400 border-4 border-slate-100 dark:border-slate-800 group-hover:border-slate-200 dark:group-hover:border-slate-700'
                                                    }`}>
                                                    {isEarned ? '✓' : branch.number}
                                                </div>
                                                <div className="absolute -top-12 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-800 text-white text-[10px] py-1 px-3 rounded-lg whitespace-nowrap pointer-events-none z-20">
                                                    سورة {branch.endSurah}
                                                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
                                                </div>
                                                <div className="text-[11px] font-black text-center text-slate-700 dark:text-slate-300 mt-1 w-20 leading-tight">{branch.label}</div>
                                                <div className="text-[9px] font-bold text-center text-slate-400 mt-1 w-20 leading-tight">{branch.parts}</div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Khayrukum Certificates */}
                    {certificates && certificates.length > 0 && (
                        <div className="mb-10">
                            <div className="flex items-center gap-4 mb-6">
                                <h3 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                                    <span className="text-3xl">📜</span>
                                    شهادات خيركم
                                </h3>
                                <div className="flex-1 h-0.5 bg-gradient-to-r from-slate-200 to-transparent dark:from-slate-800"></div>
                            </div>

                            <div className="relative">
                                {certificates.length > 1 && (
                                    <>
                                        <button
                                            onClick={() => setCurrentCertIndex(prev => prev === 0 ? certificates.length - 1 : prev - 1)}
                                            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-3 md:translate-x-6 z-10 w-10 h-10 md:w-12 md:h-12 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center shadow-lg border border-slate-100 dark:border-slate-700 text-sky-600 hover:scale-110 transition-transform"
                                        >
                                            <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"></path></svg>
                                        </button>
                                        <button
                                            onClick={() => setCurrentCertIndex(prev => prev === certificates.length - 1 ? 0 : prev + 1)}
                                            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-3 md:-translate-x-6 z-10 w-10 h-10 md:w-12 md:h-12 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center shadow-lg border border-slate-100 dark:border-slate-700 text-sky-600 hover:scale-110 transition-transform"
                                        >
                                            <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7"></path></svg>
                                        </button>
                                    </>
                                )}

                                <div className="overflow-hidden rounded-[2.5rem] p-4">
                                        <div
                                            className="flex transition-transform duration-500 ease-in-out"
                                            style={{ transform: `translateX(-${currentCertIndex * 100}%)`, direction: 'ltr' }}
                                        >
                                            {certificates.map((cert) => (
                                                <div key={cert.id} className="w-full flex-shrink-0" dir="rtl">
                                                    <div
                                                        onClick={() => document.getElementById(`modal-${cert.id}`).showModal()}
                                                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-6 flex flex-col sm:flex-row items-center gap-6 cursor-pointer hover:shadow-xl hover:-translate-y-1 transition-all group"
                                                    >
                                                        <div className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-700 rounded-[1.5rem] p-3 flex flex-col items-center justify-center relative overflow-hidden group-hover:scale-105 transition-transform shadow-inner">
                                                            <img src="/371819.png" alt="شعار خيركم" className="w-10 h-10 sm:w-12 sm:h-12 mb-2 object-contain filter drop-shadow-sm" />
                                                            <div className="text-[10px] font-black text-slate-500 dark:text-slate-400">فرع {cert.branchNumber}</div>
                                                        </div>

                                                        <div className="flex-1 text-center sm:text-right">
                                                            <h4 className="text-xl font-black text-slate-800 dark:text-white mb-2 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">{cert.title || `فرع ${cert.branchNumber}`}</h4>
                                                            <div className="inline-flex flex-wrap justify-center sm:justify-start gap-2 mb-3">
                                                                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">التقدير: {cert.grade}%</span>
                                                                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">التاريخ: {cert.examDate ? String(cert.examDate).split('T')[0] : 'غير محدد'}</span>
                                                                {cert.teacher?.name && (
                                                                    <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">المعلم: {cert.teacher.name}</span>
                                                                )}
                                                            </div>
                                                            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">اضغط لعرض الشهادة وتفاصيل الاختبار</p>
                                                        </div>
                                                    </div>

                                                    <dialog id={`modal-${cert.id}`} className="modal">
                                                        <div className="modal-box w-11/12 max-w-4xl bg-transparent shadow-none p-0 overflow-hidden rounded-[2rem]">
                                                            <ViewKhayrukumCertificateModal
                                                                isOpen={true}
                                                                certificate={cert}
                                                                studentName={student?.name}
                                                                onClose={() => document.getElementById(`modal-${cert.id}`).close()}
                                                            />
                                                        </div>
                                                        <form method="dialog" className="modal-backdrop bg-slate-900/60 backdrop-blur-sm">
                                                            <button>close</button>
                                                        </form>
                                                    </dialog>
                                                </div>
                                            ))}
                                        </div>
                                </div>
                            </div>
                            {/* Dots Indicator */}
                            {certificates.length > 1 && (
                                <div className="flex justify-center gap-2 mt-4">
                                    {certificates.map((_, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => setCurrentCertIndex(idx)}
                                            className={`w-2.5 h-2.5 rounded-full transition-all ${idx === currentCertIndex ? 'bg-sky-600 w-6' : 'bg-slate-300 dark:bg-slate-700'}`}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </main>
            </div>

            {/* Print Only Section for the Plan */}
            <div className="hidden print:block bg-white text-black p-8">
                <div className="text-center mb-8">
                    <h2 className="text-2xl font-black text-emerald-700 mb-2">الخطة القرآنية للمقرر والمراجعة</h2>
                    {student && <p className="text-lg font-bold text-slate-600">الطالب: {student.name}</p>}
                </div>

                {groupedPlans.length > 0 ? (
                    <table className="w-full text-sm border-collapse border border-gray-300">
                        <thead>
                            <tr className="bg-gray-100">
                                <th className={`p-4 text-center font-black border border-gray-300 ${(student?.juzCount === 30 || student?.currentHifzSurahId === 1) ? 'w-1/3' : 'w-1/4'}`}>اليوم والتاريخ</th>
                                {!(student?.juzCount === 30 || student?.currentHifzSurahId === 1) && (
                                    <th className="p-4 text-center font-black border border-gray-300 w-3/8">الحفظ اليومي</th>
                                )}
                                <th className={`p-4 text-center font-black border border-gray-300 ${(student?.juzCount === 30 || student?.currentHifzSurahId === 1) ? 'w-2/3' : 'w-3/8'}`}>المراجعة اليومية</th>
                            </tr>
                        </thead>
                        <tbody>
                            {groupedPlans.map((group, idx) => (
                                <tr key={idx} className="border-b border-gray-300">
                                    <td className="p-4 text-center border border-gray-300">
                                        <div className="font-bold text-black">{getDayName(group.dateObj)}</div>
                                        <div className="text-xs text-gray-600 mt-1">{formatHijri(group.dateObj)}</div>
                                    </td>
                                    {!(student?.juzCount === 30 || student?.currentHifzSurahId === 1) && (
                                        <td className="p-4 text-center border border-gray-300">
                                            {group.hifzEntries.length > 0 ? (
                                                <div className="flex flex-col gap-1.5 justify-center items-center">
                                                    {group.hifzEntries.map(r => (
                                                        <span key={r.id} className="inline-block text-black font-bold">
                                                            {getHifzRangeText(r)}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : <span className="text-xs text-gray-400 italic">بدون حفظ</span>}
                                        </td>
                                    )}
                                    <td className="p-4 text-center border border-gray-300">
                                        {group.reviewEntries.length > 0 ? (
                                            <div className="flex flex-col gap-1.5 justify-center items-center">
                                                {group.reviewEntries.map(r => (
                                                    <span key={r.id} className="inline-block text-black font-bold">
                                                        {getReviewRangeText(r)}
                                                    </span>
                                                ))}
                                            </div>
                                        ) : <span className="text-xs text-gray-400 italic">بدون مراجعة</span>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <div className="text-center py-12 text-gray-500">لا توجد خطة قرآنية مجدولة حالياً.</div>
                )}
            </div>

        </div>
    );
}
