'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { formatHijri } from '../../utils/dateUtils';

function TeacherWeeklyReportContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const paramTeacherId = searchParams.get('teacherId');
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState([]);
    const [primaryHalaqaId, setPrimaryHalaqaId] = useState(null);
    const [mergedHalaqaName, setMergedHalaqaName] = useState(null);
    const [studentScope, setStudentScope] = useState('all'); // 'all' | 'my' | 'other'

    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        const day = d.getDay();
        const sun = new Date(d);
        sun.setDate(d.getDate() - day);
        return sun.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(() => {
        const d = new Date();
        const day = d.getDay();
        const sun = new Date(d);
        sun.setDate(d.getDate() - day);
        const wed = new Date(sun);
        wed.setDate(sun.getDate() + 3); // To Wednesday
        return wed.toISOString().split('T')[0];
    });

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const parsed = JSON.parse(storedUser);
            if (parsed.role !== 'TEACHER') {
                router.push('/login');
            }
            setUser(parsed);
        } else {
            router.push('/login');
        }
    }, [router]);

    useEffect(() => {
        if (!user) return;
        const fetchHalaqaInfo = async () => {
            try {
                const targetId = paramTeacherId || user.id;
                const res = await fetch('/api/halaqas');
                if (res.ok) {
                    const allHalaqas = await res.json();
                    const myHalaqas = allHalaqas.filter(h =>
                        h.teacherId === parseInt(targetId) ||
                        (h.assistants && h.assistants.some(a => a.id === parseInt(targetId)))
                    );
                    if (myHalaqas.length > 0) {
                        const primH = myHalaqas.find(h => h.teacherId === parseInt(targetId)) || myHalaqas[0];
                        setPrimaryHalaqaId(primH.id);
                        
                        const mergedH = myHalaqas.find(h => h.id !== primH.id);
                        if (mergedH) {
                            setMergedHalaqaName(mergedH.name);
                        } else {
                            // Check if primary has merged partner
                            const fullPrimary = allHalaqas.find(h => h.id === primH.id);
                            const mH = fullPrimary?.mergedWith || fullPrimary?.mergedPartner;
                            if (mH) setMergedHalaqaName(mH.name);
                        }
                    }
                }
            } catch (e) {
                console.error(e);
            }
        };
        fetchHalaqaInfo();
    }, [user, paramTeacherId]);

    useEffect(() => {
        if (user && (paramTeacherId || user.id)) fetchReport();
    }, [user, startDate, endDate, paramTeacherId]);

    const fetchReport = async () => {
        const targetId = paramTeacherId || user?.id;
        if (!targetId) return;
        setLoading(true);
        try {
            const res = await fetch(`/api/reports/weekly?teacherId=${targetId}&startDate=${startDate}&endDate=${endDate}`);
            if (res.ok) {
                setReportData(await res.json());
            } else {
                toast.error('حدث خطأ أثناء جلب التقرير');
            }
        } catch (error) {
            toast.error('حدث خطأ في الاتصال');
        } finally {
            setLoading(false);
        }
    };

    const getAttendanceStats = (records) => {
        let present = 0, late = 0, absentExcused = 0, absentUnexcused = 0;
        records.forEach(r => {
            if (r.status === 'PRESENT') present++;
            else if (r.status === 'LATE') { present++; late++; }
            else if (r.status === 'ABSENT_EXCUSED') absentExcused++;
            else if (r.status === 'ABSENT_UNEXCUSED') absentUnexcused++;
        });
        return { present, late, absentExcused, absentUnexcused, total: present + absentExcused + absentUnexcused };
    };

    const [sortBy, setSortBy] = useState('name'); // 'name', 'attendance', 'pages', 'combined'

    const filteredReportData = reportData.filter(s => {
        if (studentScope === 'my') return s.halaqaId === primaryHalaqaId;
        if (studentScope === 'other') return s.halaqaId !== primaryHalaqaId;
        return true;
    });

    const sortedData = [...filteredReportData].sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name, 'ar');
        
        const attA = getAttendanceStats(a.attendance);
        const attB = getAttendanceStats(b.attendance);
        const pagesA = a.sessions.reduce((sum, s) => sum + (s.pagesCount || 0), 0);
        const pagesB = b.sessions.reduce((sum, s) => sum + (s.pagesCount || 0), 0);

        if (sortBy === 'attendance') return attB.present - attA.present;
        if (sortBy === 'pages') return pagesB - pagesA;
        if (sortBy === 'combined') {
            const scoreA = attA.present + pagesA;
            const scoreB = attB.present + pagesB;
            return scoreB - scoreA;
        }
        return 0;
    });

    const totalPresent = filteredReportData.reduce((sum, s) => sum + getAttendanceStats(s.attendance).present, 0);
    const totalLate = filteredReportData.reduce((sum, s) => sum + getAttendanceStats(s.attendance).late, 0);
    const totalAbsent = filteredReportData.reduce((sum, s) => {
        const { absentExcused, absentUnexcused } = getAttendanceStats(s.attendance);
        return sum + absentExcused + absentUnexcused;
    }, 0);
    const totalPages = filteredReportData.reduce((sum, s) => sum + s.sessions.reduce((acc, sess) => acc + (sess.pagesCount || 0), 0), 0);

    const startHijri = formatHijri(startDate, 'noYear');
    const endHijri = formatHijri(endDate, 'long');
    const printDate = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

    return (
        <div className="min-h-screen bg-white font-noto p-8 text-right" dir="rtl">
            <div className="no-print flex flex-col gap-6 mb-8 bg-slate-50 rounded-3xl p-6 border border-slate-100 shadow-sm">
                <div className="flex flex-wrap justify-between items-center gap-4">
                    <div className="flex gap-4 items-end flex-wrap">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 mb-2">من تاريخ</label>
                            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-4 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-emerald-500 shadow-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 mb-2">إلى تاريخ</label>
                            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-4 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-emerald-500 shadow-sm" />
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={() => router.push('/teacher')} className="px-6 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-colors shadow-sm">← عودة للوحة المعلم</button>
                        <button onClick={() => window.print()} className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-xl font-bold shadow-lg hover:bg-slate-800 transition-colors">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 00-2 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                            طباعة / PDF
                        </button>
                    </div>
                </div>

                <div className="flex flex-col gap-3 pt-4 border-t border-slate-200/60">
                    <label className="text-xs font-black text-slate-500">ترتيب الطلاب حسب:</label>
                    <div className="flex flex-wrap gap-2">
                        <button 
                            onClick={() => setSortBy('name')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${sortBy === 'name' ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-200' : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'}`}
                        >
                            أبجديًا (الاسم)
                        </button>
                        <button 
                            onClick={() => setSortBy('attendance')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${sortBy === 'attendance' ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-200' : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'}`}
                        >
                            الأكثر حضورًا
                        </button>
                        <button 
                            onClick={() => setSortBy('pages')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${sortBy === 'pages' ? 'bg-amber-600 text-white border-amber-600 shadow-md shadow-amber-200' : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300'}`}
                        >
                            الأكثر تسميعًا (أوجه)
                        </button>
                        <button 
                            onClick={() => setSortBy('combined')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${sortBy === 'combined' ? 'bg-slate-800 text-white border-slate-800 shadow-md shadow-slate-300' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'}`}
                        >
                            الأعلى إنجازاً (حضور + تسميع)
                        </button>
                    </div>
                </div>

                {/* Scope selector */}
                {mergedHalaqaName && (
                    <div className="flex flex-col gap-3 pt-4 border-t border-slate-200/60">
                        <label className="text-xs font-black text-slate-500">عرض الطلاب:</label>
                        <div className="flex bg-slate-100/50 border border-slate-200/40 p-1.5 rounded-2xl w-full max-w-lg gap-1">
                            <button 
                                onClick={() => setStudentScope('all')}
                                className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all ${studentScope === 'all' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                الكل ({reportData.length})
                            </button>
                            <button 
                                onClick={() => setStudentScope('my')}
                                className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all ${studentScope === 'my' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                طلابي ({reportData.filter(s => s.halaqaId === primaryHalaqaId).length})
                            </button>
                            <button 
                                onClick={() => setStudentScope('other')}
                                className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all ${studentScope === 'other' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                طلاب حلقة {mergedHalaqaName} ({reportData.filter(s => s.halaqaId !== primaryHalaqaId).length})
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <div className="bg-slate-50 rounded-[2rem] p-8 mb-8 border border-slate-100 shadow-sm print:shadow-none print:border-none print:bg-transparent print:p-0">
                <div className="flex justify-between items-start mb-8">
                    <div>
                        <h1 className="text-3xl font-black text-slate-900 mb-1">
                            التقرير المجمع الشامل {
                                studentScope === 'my' 
                                    ? (reportData.find(s => s.halaqaId === primaryHalaqaId)?.halaqaName ? `(${reportData.find(s => s.halaqaId === primaryHalaqaId).halaqaName})` : '')
                                    : studentScope === 'other'
                                        ? (mergedHalaqaName ? `(${mergedHalaqaName})` : '')
                                        : '(الكل)'
                            }
                        </h1>
                        <p className="text-slate-500 font-medium text-lg">الفترة من: {startHijri} إلى {endHijri}</p>
                    </div>
                    {reportData.length > 0 && reportData[0].halaqaLogo ? (
                        <img src={reportData[0].halaqaLogo} alt="شعار الحلقة" className="w-24 h-24 object-contain shadow-sm rounded-xl" />
                    ) : (
                        <img src="/mosque-logo.png" alt="شعار المسجد" className="w-16 h-16 object-contain opacity-70" />
                    )}
                </div>

                <div className="flex gap-4 mb-8 flex-wrap">
                    <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center min-w-[110px] print:border-slate-300 print:bg-white text-slate-800"><span className="text-slate-400 text-xs font-bold mb-1">عدد الطلاب</span><span className="text-2xl font-black">{filteredReportData.length}</span></div>
                    <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center min-w-[110px] print:border-slate-300 print:bg-white text-emerald-600"><span className="text-slate-400 text-xs font-bold mb-1">إجمالي الحضور</span><span className="text-2xl font-black">{totalPresent}</span></div>
                    <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center min-w-[110px] print:border-slate-300 print:bg-white text-rose-500"><span className="text-slate-400 text-xs font-bold mb-1">إجمالي الغياب</span><span className="text-2xl font-black">{totalAbsent}</span></div>
                    <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center min-w-[110px] print:border-slate-300 print:bg-white text-amber-500"><span className="text-slate-400 text-xs font-bold mb-1">إجمالي التأخر</span><span className="text-2xl font-black">{totalLate}</span></div>
                    <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center min-w-[110px] print:border-slate-300 print:bg-white text-indigo-600"><span className="text-slate-400 text-xs font-bold mb-1">الأوجه المقروءة</span><span className="text-2xl font-black">{totalPages}</span></div>
                </div>

                {loading ? (
                    <div className="text-center py-20 text-emerald-600 font-bold animate-pulse">جاري صياغة التقرير...</div>
                ) : reportData.length === 0 ? (
                    <div className="text-center py-20 text-slate-400 font-bold">لا توجد بيانات لهذه الفترة</div>
                ) : (
                    <div className="bg-white rounded-[1.5rem] shadow-xl shadow-slate-200/50 overflow-hidden border border-slate-100 print:shadow-none print:rounded-none print:border-0 print:bg-transparent">
                        <table className="w-full border-collapse text-sm">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-100 print:bg-slate-100 print:border-slate-300">
                                    <th className="p-4 font-black text-slate-600 text-right min-w-[200px]">الطالب</th>
                                    <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300">الحضور</th>
                                    <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300">الغياب</th>
                                    <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300">التأخر</th>
                                    <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300">أيام الحفظ</th>
                                    <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300">المراجعة الكبرى</th>
                                    <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300">المراجعة الصغرى</th>
                                    <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300">الأوجه</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50 print:divide-slate-200">
                                {sortedData.map((student, idx) => {
                                    const att = getAttendanceStats(student.attendance);
                                    const hifzDays = new Set(student.sessions.filter(s => s.hifzSurah).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                    const majorDays = new Set(student.sessions.filter(s => s.murajaahFromSurah).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                    const minorDays = new Set(student.sessions.filter(s => s.minorMurajaahFromSurah).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                    const totalStudentPages = student.sessions.reduce((sum, s) => sum + (s.pagesCount || 0), 0);
                                    const absTotal = att.absentExcused + att.absentUnexcused;
                                    return (
                                        <tr key={student.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'}>
                                            <td className="p-4 font-bold text-slate-800 border-r border-slate-50 print:border-slate-200">{student.name}<div className="text-[10px] text-slate-400 font-normal mt-0.5">{student.hifzProgress || 'لم يُحدَّد بعد'}</div></td>
                                            <td className="p-4 text-center border-r border-slate-50 print:border-slate-200"><span className="inline-flex items-center justify-center min-w-[2rem] h-8 px-2 bg-emerald-50 text-emerald-700 font-black rounded-lg text-sm print:bg-transparent">{att.present}</span></td>
                                            <td className="p-4 text-center border-r border-slate-50 print:border-slate-200"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-sm print:bg-transparent ${absTotal > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-50 text-slate-400'}`}>{absTotal > 0 ? absTotal : '—'}</span></td>
                                            <td className="p-4 text-center border-r border-slate-50 print:border-slate-200"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-sm print:bg-transparent ${att.late > 0 ? 'bg-amber-50 text-amber-600' : 'bg-slate-50 text-slate-400'}`}>{att.late > 0 ? att.late : '—'}</span></td>
                                            <td className="p-4 text-center border-r border-slate-50 print:border-slate-200"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-sm print:bg-transparent ${hifzDays > 0 ? 'bg-emerald-50 text-emerald-700' : 'text-slate-300'}`}>{hifzDays > 0 ? `${hifzDays} أيام` : '—'}</span></td>
                                            <td className="p-4 text-center border-r border-slate-50 print:border-slate-200"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-sm print:bg-transparent ${majorDays > 0 ? 'bg-indigo-50 text-indigo-700' : 'text-slate-300'}`}>{majorDays > 0 ? `${majorDays} أيام` : '—'}</span></td>
                                            <td className="p-4 text-center border-r border-slate-50 print:border-slate-200"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-sm print:bg-transparent ${minorDays > 0 ? 'bg-blue-50 text-blue-700' : 'text-slate-300'}`}>{minorDays > 0 ? `${minorDays} أيام` : '—'}</span></td>
                                            <td className="p-4 text-center"><span className="inline-flex items-center justify-center h-8 px-3 bg-slate-100 text-slate-700 font-black rounded-lg text-sm print:bg-transparent print:border print:border-slate-300">{totalStudentPages}</span></td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            <div className="mt-4 text-xs text-slate-400 flex justify-between px-2 print:text-black"><span>تم استخراج هذا التقرير بتاريخ {printDate}</span><span>منصة تحفيظ القرآن الكريم</span></div>
            <style jsx global>{` @media print { @page { size: A4 landscape; margin: 0.8cm; } .no-print { display: none !important; } body { background: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; } } `}</style>
        </div>
    );
}

export default function TeacherWeeklyReport() {
    return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div></div>}>
            <TeacherWeeklyReportContent />
        </Suspense>
    );
}
