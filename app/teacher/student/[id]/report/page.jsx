'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { formatHijri } from '../../../../utils/dateUtils';
import { quranData } from '../../../../data/quranData';
import { ApiClient } from '@/app/services/apiClient';
import { getSessionPagesBreakdown, parseSessionStations } from '@/app/utils/quranUtils';

const normalizeSurahName = (name) => {
    if (!name) return '';
    return name.replace('سورة ', '').trim();
};

export default function StudentReportPage() {
    const router = useRouter();
    const params = useParams();
    const { id } = params;

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [student, setStudent] = useState(null);
    const [history, setHistory] = useState([]);
    const [attendance, setAttendance] = useState([]);
    const [reportType, setReportType] = useState('detailed'); // 'detailed' or 'comprehensive'

    // Date Filters (default to current week)
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        const day = d.getDay(); // 0 (Sun) to 6 (Sat)
        const sun = new Date(d);
        sun.setDate(d.getDate() - day);
        return sun.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });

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
            fetchStudentData();
        }
    }, [user, id]);

    const fetchStudentData = async () => {
        setLoading(true);
        try {
            const studentData = await ApiClient.getStudentFull(id);
            if (studentData) {
                const found = Array.isArray(studentData) ? studentData[0] : studentData;
                setStudent(found);
            } else {
                toast.error('حدث خطأ أثناء جلب بيانات الطالب');
            }

            try {
                const historyData = await ApiClient.getStudentSessions(id);
                if (historyData && !historyData.error) {
                    setHistory(historyData.sort((a, b) => new Date(b.date) - new Date(a.date)));
                }
            } catch (e) { console.error(e); }

            const attendanceData = await ApiClient.getStudentAttendance(id);
            if (attendanceData) {
                setAttendance(attendanceData);
            }
        } catch (error) {
            console.error(error);
            toast.error('حدث خطأ أثناء جلب البيانات');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <div className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-emerald-600 animate-pulse text-xl">جاري صياغة التقرير...</div>;
    }

    if (!student) {
        return <div className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-slate-400 text-xl">الطالب غير موجود</div>;
    }

    // Filter history based on dates
    const filteredHistory = history.filter(session => {
        const sessionDate = new Date(session.date).setHours(0, 0, 0, 0);

        if (startDate) {
            const start = new Date(startDate).setHours(0, 0, 0, 0);
            if (sessionDate < start) return false;
        }

        if (endDate) {
            const end = new Date(endDate).setHours(23, 59, 59, 999);
            if (sessionDate > end) return false;
        }

        return true;
    }).sort((a, b) => {
        const dateDiff = new Date(b.date) - new Date(a.date);
        if (dateDiff !== 0) return dateDiff;

        // Tie-breaker: Higher Surah ID first (assuming 1->114 progression)
        const sA = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(a.murajaahFromSurah))?.id
            || parseSessionStations(a.stations)[0]?.fromSurah
            || 0;
        const sB = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(b.murajaahFromSurah))?.id
            || parseSessionStations(b.stations)[0]?.fromSurah
            || 0;
        if (sA !== sB) return sB - sA;

        return (b.id || 0) - (a.id || 0);
    });

    const startHijri = startDate ? formatHijri(startDate, 'noYear') : '';
    const endHijri = endDate ? formatHijri(endDate, 'noYear') : '';

    const filteredAttendance = attendance.filter(record => {
        const recordDate = new Date(record.date).setHours(0, 0, 0, 0);
        if (startDate && recordDate < new Date(startDate).setHours(0, 0, 0, 0)) return false;
        if (endDate && recordDate > new Date(endDate).setHours(23, 59, 59, 999)) return false;
        return true;
    });

    // Calculations for Comprehensive Report
    const getAttendanceStats = () => {
        let presentCount = 0, lateCount = 0, absentExcused = 0, absentUnexcused = 0;
        const processedDates = new Set();

        // 1. Process explicit attendance records
        filteredAttendance.forEach(r => {
            const d = new Date(r.date).toISOString().split('T')[0];
            processedDates.add(d);
            if (r.status === 'PRESENT') presentCount++;
            else if (r.status === 'LATE') lateCount++;
            else if (r.status === 'ABSENT_EXCUSED') absentExcused++;
            else if (r.status === 'ABSENT_UNEXCUSED') absentUnexcused++;
        });

        // 2. Process sessions as evidence of presence (if no attendance record exists)
        filteredHistory.forEach(s => {
            const d = new Date(s.date).toISOString().split('T')[0];
            if (!processedDates.has(d)) {
                presentCount++;
                processedDates.add(d);
            }
        });

        const absent = absentExcused + absentUnexcused;
        return {
            present: presentCount,
            late: lateCount,
            absentExcused,
            absentUnexcused,
            absent,
            total: processedDates.size
        };
    };

    const getProgressStats = () => {
        const breakdownList = filteredHistory.map(s => ({ s, b: getSessionPagesBreakdown(s) }));
        const hifzDays = new Set(breakdownList.filter(x => x.b.hasHifz).map(x => new Date(x.s.date).toISOString().split('T')[0])).size;
        const majorDays = new Set(breakdownList.filter(x => x.b.hasMajor).map(x => new Date(x.s.date).toISOString().split('T')[0])).size;
        const minorDays = new Set(breakdownList.filter(x => x.b.hasMinor).map(x => new Date(x.s.date).toISOString().split('T')[0])).size;
        const reviewDays = new Set(breakdownList.filter(x => x.b.hasReview).map(x => new Date(x.s.date).toISOString().split('T')[0])).size;
        const hifzPages = Number(breakdownList.reduce((sum, x) => sum + x.b.hifzPages, 0).toFixed(1));
        const majorPages = Number(breakdownList.reduce((sum, x) => sum + x.b.majorPages, 0).toFixed(1));
        const minorPages = Number(breakdownList.reduce((sum, x) => sum + x.b.minorPages, 0).toFixed(1));
        const totalPages = Number(breakdownList.reduce((sum, x) => sum + x.b.totalPages, 0).toFixed(1));
        return { hifzDays, majorDays, minorDays, reviewDays, hifzPages, majorPages, minorPages, totalPages };
    };

    const attStats = getAttendanceStats();
    const progStats = getProgressStats();

    const renderDetailedSessionsTable = () => (
        <div className="bg-white rounded-[1.5rem] shadow-xl shadow-slate-200/50 overflow-hidden border border-slate-100 print:shadow-none print:rounded-none print:border print:border-slate-300 print:bg-transparent">
            <table className="w-full border-collapse text-sm">
                <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 print:bg-slate-100 print:border-slate-300">
                        <th className="p-4 font-black text-slate-600 text-right min-w-[140px]">التاريخ واليوم</th>
                        <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300">الحفظ الجديد</th>
                        <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300 min-w-[210px]">المراجعة الكبرى</th>
                        <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300">المراجعة الصغرى</th>
                        <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300">الأوجه</th>
                        <th className="p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300">مقاييس الجودة</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 print:divide-slate-200">
                    {filteredHistory.length > 0 ? filteredHistory.map((session, idx) => {
                        const b = getSessionPagesBreakdown(session);
                        const totalErrors = b.totalErrors;
                        const totalAlerts = b.totalAlerts;
                        const totalClean = b.totalCleanPages;

                        return (
                            <tr key={session.id || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'}>
                                <td className="p-4 font-bold text-slate-800 border-r border-slate-50 print:border-slate-200 text-right">
                                    {formatHijri(session.date, 'long')}
                                    <div className="text-[10px] text-slate-400 font-normal mt-0.5">{new Date(session.date).toLocaleTimeString('ar-SA', { hour: 'numeric', minute: '2-digit' })}</div>
                                </td>
                                <td className="p-4 text-center border-r border-slate-50 print:border-slate-200">
                                    {b.hasHifz ? (
                                        <div className="text-emerald-700 font-black space-y-1">
                                            <div>سورة {session.hifzSurah}</div>
                                            <div className="text-xs text-emerald-600/80 font-normal">
                                                {session.hifzFromPage === session.hifzToPage ? `(ص ${session.hifzFromPage})` : `(ص ${session.hifzFromPage} - ${session.hifzToPage})`}
                                            </div>
                                            {b.hifzPages > 0 && (
                                                <div>
                                                    <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-black border border-emerald-200/70 print:border-slate-300">
                                                        {b.hifzPages} ص
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <span className="text-slate-300">—</span>
                                    )}
                                </td>
                                <td className="p-4 text-center border-r border-slate-50 print:border-slate-200">
                                    {b.hasMajor ? (
                                        <div className="space-y-2">
                                            {b.hasPrimaryMajor && (
                                                <div className="text-indigo-700 font-black space-y-0.5">
                                                    <div>
                                                        من {session.murajaahFromSurah}
                                                        {session.murajaahFromAyah ? <span className="text-[11px] font-bold text-indigo-500 mr-1">({session.murajaahFromAyah})</span> : null}
                                                    </div>
                                                    <div className="text-xs font-bold">
                                                        إلى {session.murajaahToSurah || session.murajaahFromSurah}
                                                        {session.murajaahToAyah ? <span className="text-[11px] font-normal text-indigo-500 mr-1">({session.murajaahToAyah === 999 ? 'نهاية السورة' : session.murajaahToAyah})</span> : null}
                                                    </div>
                                                    {b.primaryMajorPages > 0 && (
                                                        <div>
                                                            <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-black border border-indigo-200/70 print:border-slate-300">
                                                                {b.primaryMajorPages} ص
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {b.hasStations && b.stationsList.map((st, sIdx) => (
                                                <div
                                                    key={st.id || sIdx}
                                                    className={`${b.hasPrimaryMajor || sIdx > 0 ? 'pt-2 border-t border-dashed border-slate-200' : ''} text-teal-700 font-black space-y-0.5`}
                                                >
                                                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200/70 text-[10px] font-black mb-0.5">
                                                        <span>+</span>
                                                        <span>محطة إضافية {b.stationsList.length > 1 ? sIdx + 1 : ''}</span>
                                                    </div>
                                                    <div className="text-xs font-black text-slate-800">
                                                        من {st.fromSurahName}
                                                        <span className="text-[11px] font-bold text-teal-600 mr-1">({st.fromAyah})</span>
                                                    </div>
                                                    <div className="text-xs font-bold text-slate-700">
                                                        إلى {st.toSurahName}
                                                        <span className="text-[11px] font-normal text-teal-600 mr-1">({st.toAyah})</span>
                                                    </div>
                                                    {st.pagesCount > 0 && (
                                                        <div>
                                                            <span className="inline-block px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 text-[11px] font-black border border-teal-200/70 print:border-slate-300">
                                                                {st.pagesCount} ص
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}

                                            {((b.hasPrimaryMajor && b.hasStations) || b.stationsList.length > 1) && (
                                                <div className="pt-1.5 border-t border-slate-100">
                                                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-[11px] font-black print:bg-slate-800">
                                                        إجمالي الكبرى: {b.majorPages} ص
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <span className="text-slate-300">—</span>
                                    )}
                                </td>
                                <td className="p-4 text-center border-r border-slate-50 print:border-slate-200">
                                    {b.hasMinor ? (
                                        <div className="text-sky-700 font-black space-y-0.5">
                                            <div>
                                                من {session.minorMurajaahFromSurah}
                                                {session.minorMurajaahFromAyah ? <span className="text-[11px] font-bold text-sky-500 mr-1">({session.minorMurajaahFromAyah})</span> : null}
                                            </div>
                                            <div className="text-xs font-bold">
                                                إلى {session.minorMurajaahToSurah || session.minorMurajaahFromSurah}
                                                {session.minorMurajaahToAyah ? <span className="text-[11px] font-normal text-sky-500 mr-1">({session.minorMurajaahToAyah === 999 ? 'نهاية السورة' : session.minorMurajaahToAyah})</span> : null}
                                            </div>
                                            {b.minorPages > 0 && (
                                                <div>
                                                    <span className="inline-block px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 text-[11px] font-black border border-sky-200/70 print:border-slate-300">
                                                        {b.minorPages} ص
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <span className="text-slate-300">—</span>
                                    )}
                                </td>
                                <td className="p-4 text-center border-r border-slate-50 print:border-slate-200">
                                    <span className="inline-flex items-center justify-center h-8 px-3 bg-slate-100 text-slate-700 font-black rounded-lg text-sm print:bg-transparent print:border print:border-slate-300">
                                        {b.totalPages || 0}
                                    </span>
                                </td>
                                <td className="p-4 text-center text-xs border-r border-slate-50 print:border-slate-200">
                                    <div className="flex flex-col gap-1 items-center">
                                        <div className="flex flex-wrap justify-center gap-1 mb-1">
                                            {totalErrors > 0 && <span className="bg-red-50 text-red-600 px-2 py-0.5 rounded font-black">أخطاء: {totalErrors}</span>}
                                            {totalAlerts > 0 && <span className="bg-amber-50 text-amber-600 px-2 py-0.5 rounded font-black">تنبيهات: {totalAlerts}</span>}
                                            {totalClean > 0 && <span className="bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded font-black">نقية: {totalClean}</span>}
                                        </div>
                                        {session.notes && <span className="text-slate-500 mt-1 text-center border-t border-slate-100 print:border-slate-300 pt-1 w-full truncate max-w-[150px]">{session.notes}</span>}
                                        {totalErrors === 0 && totalAlerts === 0 && totalClean === 0 && !session.notes && <span className="text-slate-300">—</span>}
                                    </div>
                                </td>
                            </tr>
                        );
                    }) : (
                        <tr>
                            <td colSpan="6" className="p-8 text-center text-slate-400 font-bold">لا يوجد سجل إنجاز لهذا الطالب بعد</td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );

    return (
        <div className="min-h-screen bg-white font-noto p-8 text-right" dir="rtl">

            {/* ===== Controls - hidden on print ===== */}
            <div className="no-print flex flex-wrap justify-between items-center gap-4 mb-8 bg-slate-50 rounded-3xl p-6 border border-slate-100 shadow-sm">
                <div className="flex gap-4 items-center flex-wrap">
                    <div className="flex items-center gap-3 ml-6">
                        <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-2xl shadow-sm border border-slate-100">
                            📜
                        </div>
                        <div>
                            <h2 className="text-lg font-black text-slate-800">تقرير سجل الإنجاز</h2>
                            <p className="text-sm font-bold text-slate-500">للطالب: {student.name}</p>
                        </div>
                    </div>

                    <div className="flex items-end gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 mb-2">
                                من تاريخ <span className="text-emerald-600 font-black ml-1">{startHijri ? `(${startHijri})` : ''}</span>
                            </label>
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="px-4 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-emerald-500 shadow-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 mb-2">
                                إلى تاريخ <span className="text-emerald-600 font-black ml-1">{endHijri ? `(${endHijri})` : ''}</span>
                            </label>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="px-4 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-emerald-500 shadow-sm"
                            />
                        </div>
                    </div>

                    <div className="flex bg-white p-1 rounded-2xl border border-slate-200 shadow-inner">
                        <button
                            onClick={() => setReportType('detailed')}
                            className={`px-6 py-2 rounded-xl text-sm font-black transition-all ${reportType === 'detailed' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            تقرير مفصل
                        </button>
                        <button
                            onClick={() => setReportType('comprehensive')}
                            className={`px-6 py-2 rounded-xl text-sm font-black transition-all ${reportType === 'comprehensive' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            تقرير شامل
                        </button>
                    </div>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => router.push(`/teacher/student/${id}`)}
                        className="px-6 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-colors shadow-sm"
                    >
                        ← عودة لملف الطالب
                    </button>
                    <button
                        onClick={() => window.print()}
                        className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-xl font-bold shadow-lg hover:bg-slate-800 transition-colors"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 00-2 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                        طباعة / PDF
                    </button>
                </div>
            </div>

            {/* ===== Printable Report ===== */}
            <div className="bg-slate-50 rounded-[2rem] p-8 mb-8 border border-slate-100 shadow-sm print:shadow-none print:border-none print:bg-transparent print:p-0">

                {/* Report Header */}
                <div className="flex justify-between items-start mb-8">
                    <div>
                        <h1 className="text-3xl font-black text-slate-900 mb-1">سجل إنجاز الطالب</h1>
                        <p className="text-slate-500 font-medium text-lg">
                            {student.name}
                        </p>
                        {(startDate || endDate) && (
                            <p className="text-slate-400 font-bold text-sm mt-2">
                                للفترة من: {startHijri || 'البداية'} إلى {endHijri || 'الآن'}
                            </p>
                        )}
                    </div>
                    <img src="/logo-text.png" alt="شعار منصة مُعين" className="h-12 sm:h-14 object-contain" />
                </div>

                {/* Summary Stats */}
                <div className="flex gap-4 mb-8 flex-wrap">
                    <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center min-w-[110px] print:border-slate-300 print:bg-white">
                        <span className="text-slate-400 text-xs font-bold mb-1">عدد الجلسات</span>
                        <span className="text-2xl font-black text-slate-800">{filteredHistory.length}</span>
                    </div>
                    <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center min-w-[110px] print:border-slate-300 print:bg-white">
                        <span className="text-slate-400 text-xs font-bold mb-1">إجمالي الحفظ</span>
                        <span className="text-2xl font-black text-emerald-600">{student.juzCount || 0} أجزاء</span>
                    </div>
                    <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center min-w-[110px] print:border-slate-300 print:bg-white">
                        <span className="text-slate-400 text-xs font-bold mb-1">خطة الحفظ</span>
                        <span className="text-xl font-black text-emerald-600">
                            {student.dailyTargetPages === 0.5 ? 'نصف وجه' : student.dailyTargetPages === 1 ? 'وجه واحد' : `${student.dailyTargetPages || 0} أوجه`}
                        </span>
                    </div>
                    <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center min-w-[110px] print:border-slate-300 print:bg-white">
                        <span className="text-slate-400 text-xs font-bold mb-1">خطة المراجعة</span>
                        <span className="text-xl font-black text-indigo-600">{student.reviewPlan || 'غير محدد'}</span>
                    </div>
                </div>

                {/* Table or Comprehensive View */}
                {reportType === 'detailed' ? (
                    renderDetailedSessionsTable()
                ) : (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center print:border-slate-300">
                                <span className="text-slate-400 text-xs font-bold mb-2">الحضور والغياب</span>
                                <div className="flex gap-4">
                                    <div className="text-center">
                                        <div className="text-2xl font-black text-emerald-600">{attStats.present}</div>
                                        <div className="text-[10px] text-slate-400 font-bold uppercase">حضور</div>
                                    </div>
                                    <div className="text-center">
                                        <div className="text-2xl font-black text-rose-500">{attStats.absent}</div>
                                        <div className="text-[10px] text-slate-400 font-bold uppercase">غياب</div>
                                    </div>
                                    <div className="text-center">
                                        <div className="text-2xl font-black text-amber-500">{attStats.late}</div>
                                        <div className="text-[10px] text-slate-400 font-bold uppercase">تأخر</div>
                                    </div>
                                </div>
                            </div>
                            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center print:border-slate-300">
                                <span className="text-slate-400 text-xs font-bold mb-2">الحفظ الجديد</span>
                                <div className="text-2xl font-black text-emerald-600">{progStats.hifzPages} وجه</div>
                                <span className="text-[10px] text-slate-400 font-bold mt-1">{progStats.hifzDays} يوم إنجاز</span>
                            </div>
                            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center print:border-slate-300">
                                <span className="text-slate-400 text-xs font-bold mb-2">أوجه المراجعة (كبرى + صغرى)</span>
                                <div className="flex gap-5">
                                    <div className="text-center">
                                        <div className="text-2xl font-black text-indigo-600">{progStats.majorPages}</div>
                                        <div className="text-[10px] text-slate-400 font-bold">كبرى ({progStats.majorDays} ي)</div>
                                    </div>
                                    <div className="text-center">
                                        <div className="text-2xl font-black text-sky-600">{progStats.minorPages}</div>
                                        <div className="text-[10px] text-slate-400 font-bold">صغرى ({progStats.minorDays} ي)</div>
                                    </div>
                                </div>
                            </div>
                            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center text-slate-800 print:border-slate-300">
                                <span className="text-slate-400 text-xs font-bold mb-2">إجمالي الصفحات</span>
                                <div className="text-2xl font-black">{progStats.totalPages}</div>
                                <span className="text-[10px] text-slate-400 font-bold uppercase mt-1">وجه تسميع</span>
                            </div>
                        </div>

                        {/* Summary Table Style (like General Report) */}
                        <div className="bg-white rounded-[1.5rem] shadow-xl shadow-slate-200/50 overflow-hidden border border-slate-100 print:shadow-none print:rounded-none print:border print:border-slate-300">
                            <table className="w-full border-collapse text-sm text-center">
                                <thead className="bg-slate-50 border-b border-slate-100 print:bg-slate-100 print:border-slate-300">
                                    <tr>
                                        <th className="p-4 font-black text-slate-600">اسم الطالب</th>
                                        <th className="p-4 font-black text-slate-600 border-r border-slate-100 print:border-slate-300">الحضور</th>
                                        <th className="p-4 font-black text-slate-600 border-r border-slate-100 print:border-slate-300">الغياب</th>
                                        <th className="p-4 font-black text-slate-600 border-r border-slate-100 print:border-slate-300">التأخر</th>
                                        <th className="p-4 font-black text-slate-600 border-r border-slate-100 print:border-slate-300">أوجه الحفظ</th>
                                        <th className="p-4 font-black text-slate-600 border-r border-slate-100 print:border-slate-300">أوجه المراجعة الكبرى</th>
                                        <th className="p-4 font-black text-slate-600 border-r border-slate-100 print:border-slate-300">أوجه المراجعة الصغرى</th>
                                        <th className="p-4 font-black text-slate-600 border-r border-slate-100 print:border-slate-300">أيام المراجعة</th>
                                        <th className="p-4 font-black text-slate-600 border-r border-slate-100 print:border-slate-300">إجمالي الأوجه</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr className="hover:bg-slate-50/50 transition-colors">
                                        <td className="p-5 font-bold text-slate-800 text-right">
                                            {student.name}
                                            <div className="text-[10px] text-slate-400 font-normal mt-1">
                                                {student.hifzProgress || 'بداية الحفظ'}
                                                {student.currentHifzPage ? ` - صفحة ${student.currentHifzPage}` : ''}
                                                {student.currentHifzAyah ? ` - آية ${student.currentHifzAyah}` : ''}
                                            </div>
                                        </td>
                                        <td className="p-4 border-r border-slate-50 print:border-slate-200"><span className="inline-flex items-center justify-center min-w-[2.5rem] h-10 px-3 bg-emerald-50 text-emerald-700 font-black rounded-xl text-lg">{attStats.present}</span></td>
                                        <td className="p-4 border-r border-slate-50 print:border-slate-200"><span className={`inline-flex items-center justify-center min-w-[2.5rem] h-10 px-3 font-black rounded-xl text-lg ${attStats.absent > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-50 text-slate-300'}`}>{attStats.absent > 0 ? attStats.absent : '—'}</span></td>
                                        <td className="p-4 border-r border-slate-50 print:border-slate-200"><span className={`inline-flex items-center justify-center min-w-[2.5rem] h-10 px-3 font-black rounded-xl text-lg ${attStats.late > 0 ? 'bg-amber-50 text-amber-600' : 'bg-slate-50 text-slate-300'}`}>{attStats.late > 0 ? attStats.late : '—'}</span></td>
                                        <td className="p-4 border-r border-slate-50 print:border-slate-200"><span className={`inline-flex items-center justify-center min-w-[2.5rem] h-10 px-3 font-black rounded-xl text-lg ${progStats.hifzPages > 0 ? 'bg-emerald-50 text-emerald-700' : 'text-slate-300'}`}>{progStats.hifzPages > 0 ? progStats.hifzPages : '—'}</span></td>
                                        <td className="p-4 border-r border-slate-50 print:border-slate-200"><span className={`inline-flex items-center justify-center min-w-[2.5rem] h-10 px-3 font-black rounded-xl text-lg ${progStats.majorPages > 0 ? 'bg-indigo-50 text-indigo-700' : 'text-slate-300'}`}>{progStats.majorPages > 0 ? progStats.majorPages : '—'}</span></td>
                                        <td className="p-4 border-r border-slate-50 print:border-slate-200"><span className={`inline-flex items-center justify-center min-w-[2.5rem] h-10 px-3 font-black rounded-xl text-lg ${progStats.minorPages > 0 ? 'bg-sky-50 text-sky-700' : 'text-slate-300'}`}>{progStats.minorPages > 0 ? progStats.minorPages : '—'}</span></td>
                                        <td className="p-4 border-r border-slate-50 print:border-slate-200">
                                            <span className={`inline-flex items-center justify-center min-w-[2.5rem] h-10 px-3 font-black rounded-xl text-sm ${progStats.reviewDays > 0 ? 'bg-indigo-50 text-indigo-700' : 'text-slate-300'}`}>
                                                {progStats.reviewDays > 0 ? `${progStats.majorDays} ك / ${progStats.minorDays} ص` : '—'}
                                            </span>
                                        </td>
                                        <td className="p-4 border-r border-slate-50 print:border-slate-200 font-black text-lg text-slate-800">{progStats.totalPages}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <div className="pt-2 space-y-3">
                            <div className="flex items-center gap-2 text-slate-800 font-black text-base">
                                <svg className="w-5 h-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                </svg>
                                <h3>سجل جلسات التسميع والمراجعة (شامل المحطات الإضافية)</h3>
                            </div>
                            {renderDetailedSessionsTable()}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
