'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import { formatHijri } from '../../utils/dateUtils';
import { KHAYRUKUM_BRANCHES } from '../../utils/khayrukumBranches';
import ViewKhayrukumCertificateModal from '../../components/ViewKhayrukumCertificateModal';

export default function StudentProgressPage() {
    const router = useRouter();
    const [student, setStudent] = useState(null);
    const [certificates, setCertificates] = useState([]);
    const [currentCertIndex, setCurrentCertIndex] = useState(0);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) { router.push('/login'); return; }
        const user = JSON.parse(storedUser);
        if (user.role !== 'STUDENT') { router.push('/login'); return; }
        fetchData(user.id);
    }, []);

    const fetchData = async (id) => {
        try {
            const [studentRes, certsRes] = await Promise.all([
                fetch(`/api/students?id=${id}&full=true`),
                fetch(`/api/certificates?studentId=${id}`)
            ]);

            if (studentRes.ok) {
                const data = await studentRes.json();
                const myData = Array.isArray(data) ? data.find(s => s.id === id || s.id === parseInt(id)) : data;
                if (myData && !myData.error) setStudent(myData);
            }
            if (certsRes.ok) {
                const certsData = await certsRes.json();
                setCertificates((certsData || []).sort((a, b) => parseInt(b.branchNumber) - parseInt(a.branchNumber)));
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
                <main className="max-w-2xl mx-auto px-4 pt-24 pb-24 space-y-6 animate-pulse">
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

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-noto rtl transition-colors duration-300" dir="rtl">
            <main className="max-w-2xl mx-auto px-4 pt-24 pb-24">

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
                                        <>سورة <span className="text-emerald-600 dark:text-emerald-500">{student.hifzProgress || 'الفاتحة'}</span></>
                                    )}
                                </div>
                            </div>

                            <div className="relative w-20 h-20 shrink-0">
                                <svg className="w-full h-full transform -rotate-90">
                                    <circle cx="40" cy="40" r="32" fill="transparent" stroke="currentColor" strokeWidth="7" className="text-slate-100 dark:text-slate-800" />
                                    <circle cx="40" cy="40" r="32" fill="transparent" stroke="currentColor" strokeWidth="7"
                                        strokeDasharray={2 * Math.PI * 32}
                                        strokeDashoffset={2 * Math.PI * 32 - ((student.juzCount / 30) * 2 * Math.PI * 32)}
                                        strokeLinecap="round"
                                        className={`${isKhatim ? 'text-amber-500' : 'text-emerald-500'} transition-all duration-1000 ease-out`}
                                    />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <span className={`text-base font-black ${isKhatim ? 'text-amber-600' : 'text-emerald-600'}`}>
                                        {Math.round((student.juzCount / 30) * 100)}%
                                    </span>
                                    <span className="text-[8px] text-slate-400 dark:text-slate-500 font-bold">إلى الختم</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80">
                            <span className={`px-3 py-1 rounded-full text-xs font-black ${isKhatim ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400' : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400'} border border-emerald-200/50 dark:border-emerald-800`}>
                                {student.juzCount} / 30 جزء
                            </span>
                            <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500">✨ مسيرة مباركة</span>
                        </div>
                    </div>

                    {/* Review Plan Card */}
                    <div className="premium-glass p-6 sm:p-7 rounded-[2.5rem] border border-white dark:border-slate-800 flex flex-col justify-between gap-4 group hover:border-amber-500/50 transition-all shadow-sm">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <h3 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wider mb-1">خطة المراجعة الكلية</h3>
                                <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-500 leading-tight">
                                    {student.reviewPlan || 'لم تحدد'}
                                </div>
                            </div>
                            <div className="w-20 h-20 bg-amber-50 dark:bg-amber-900/30 text-amber-500 dark:text-amber-400 rounded-2xl flex items-center justify-center text-3xl shadow-inner border border-amber-100 dark:border-amber-800 shrink-0 group-hover:rotate-12 transition-transform">
                                🔄
                            </div>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80">
                            <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800">
                                خطة دورية
                            </span>
                            <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500">المراجعة حياة الحفظ 🤍</span>
                        </div>
                    </div>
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
                        <div className="relative z-10">
                            <div className="text-6xl mb-4 inline-block">🎓</div>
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

                        <div className="flex justify-between items-center mb-8 relative z-10">
                            <div className="flex items-center gap-3">
                                <span className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xl shadow-inner border border-slate-200 dark:border-slate-700">📜</span>
                                <div>
                                    <h3 className="text-xl font-black text-slate-800 dark:text-white">مسار فروع خيركم</h3>
                                    <p className="text-xs text-slate-500 font-bold mt-1">تتبع تقدمك للوصول إلى ختم القرآن الكريم</p>
                                </div>
                            </div>
                        </div>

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

                            <div className="overflow-hidden rounded-[2.5rem] px-2 py-2">
                                <div className="transition-all duration-300 transform">
                                    {(() => {
                                        const cert = certificates[currentCertIndex];
                                        const isPdf = cert.fileUrl.endsWith('.pdf');
                                        return (
                                            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-sky-100 dark:border-slate-800 shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
                                                <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center shrink-0 text-right" dir="rtl">
                                                    <div>
                                                        <h4 className="text-xl md:text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                                                            <span className="text-3xl">📜</span>
                                                            {cert.title ? cert.title : `شهادة اجتياز الفرع ${cert.branchNumber}`}
                                                        </h4>
                                                        <p className="text-slate-500 dark:text-slate-400 mt-1 font-bold text-sm">
                                                            بتقدير {cert.grade}% - بتاريخ {new Date(cert.examDate).toLocaleDateString('ar-SA')}
                                                        </p>
                                                    </div>
                                                    <button
                                                        onClick={() => window.open(cert.fileUrl, '_blank')}
                                                        className="hidden md:flex py-3 px-5 bg-sky-600 text-white rounded-2xl font-black text-sm hover:bg-sky-700 shadow-xl items-center gap-2"
                                                    >
                                                        طباعة / حفظ
                                                    </button>
                                                </div>
                                                <div className="p-4 md:p-6 overflow-y-auto bg-slate-50/50 dark:bg-slate-950 flex-1 flex items-center justify-center min-h-[400px]">
                                                    {isPdf ? (
                                                        <iframe src={`${cert.fileUrl}#view=FitH`} className="w-full h-[500px] md:h-[600px] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-inner" title={`شهادة ${cert.branchNumber}`} />
                                                    ) : (
                                                        <img src={cert.fileUrl} alt={`شهادة الفرع ${cert.branchNumber}`} className="max-w-full max-h-[600px] rounded-2xl shadow-lg border-4 border-white dark:border-slate-800 object-contain" />
                                                    )}
                                                </div>
                                                <div className="md:hidden p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
                                                    <button onClick={() => window.open(cert.fileUrl, '_blank')} className="w-full py-3 bg-sky-600 text-white rounded-xl font-black text-sm hover:bg-sky-700 shadow-lg active:scale-95 flex items-center justify-center gap-2">
                                                        طباعة / حفظ الشهادة
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>

                            {certificates.length > 1 && (
                                <div className="flex justify-center gap-2 mt-4">
                                    {certificates.map((_, idx) => (
                                        <button key={idx} onClick={() => setCurrentCertIndex(idx)} className={`w-2.5 h-2.5 rounded-full transition-all ${idx === currentCertIndex ? 'bg-sky-500 w-6' : 'bg-slate-300 dark:bg-slate-700'}`} />
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
