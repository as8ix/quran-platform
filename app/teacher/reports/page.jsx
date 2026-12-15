'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { formatHijri } from '../../utils/dateUtils';
import { getSessionPagesBreakdown } from '@/app/utils/quranUtils';
import ComprehensiveReportCard, { getLatestHifzLabel } from '@/app/components/ComprehensiveReportCard';

function TeacherWeeklyReportContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const paramTeacherId = searchParams.get('teacherId');
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState([]);
    const [primaryHalaqaId, setPrimaryHalaqaId] = useState(null);
    const [mergedHalaqas, setMergedHalaqas] = useState([]);
    const [studentScope, setStudentScope] = useState('all'); // 'all' | 'my' | <halaqaId>
    const [mobileViewMode, setMobileViewMode] = useState('cards'); // 'cards' | 'table'
    const [showMobileFilters, setShowMobileFilters] = useState(false);

    const [visibleColumns, setVisibleColumns] = useState({
        attendance: true,
        absence: true,
        late: true,
        hifzDays: true,
        majorDays: true,
        minorDays: true,
        hifzPages: true,
        reviewPages: true,
        minorPages: true,
        sessions: true,
        separateSessions: false,
    });

    useEffect(() => {
        const savedCols = localStorage.getItem('reportVisibleColumns');
        if (savedCols) {
            try { setVisibleColumns(prev => ({ ...prev, ...JSON.parse(savedCols) })); } catch (e) { }
        }
    }, []);

    useEffect(() => {
        localStorage.setItem('reportVisibleColumns', JSON.stringify(visibleColumns));
    }, [visibleColumns]);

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

    // === Custom Period Stats ===
    const [statsStartDate, setStatsStartDate] = useState(() => {
        const d = new Date();
        d.setDate(1); // First of current month
        return d.toISOString().split('T')[0];
    });
    const [statsEndDate, setStatsEndDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [statsData, setStatsData] = useState(null);
    const [statsLoading, setStatsLoading] = useState(false);

    const [showCalendar, setShowCalendar] = useState(false);
    const [calYear, setCalYear] = useState(() => {
        const d = new Date();
        const day = d.getDay();
        const sun = new Date(d);
        sun.setDate(d.getDate() - day);
        return sun.getFullYear();
    });
    const [calMonth, setCalMonth] = useState(() => {
        const d = new Date();
        const day = d.getDay();
        const sun = new Date(d);
        sun.setDate(d.getDate() - day);
        return sun.getMonth();
    });

    const G_MONTHS_AR = [
        "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
        "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
    ];

    const generateCalendarDays = (year, month) => {
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const startDayOfWeek = new Date(year, month, 1).getDay();
        const daysInPrevMonth = new Date(year, month, 0).getDate();

        const grid = [];

        // Fill previous month days
        for (let i = startDayOfWeek - 1; i >= 0; i--) {
            grid.push({
                day: daysInPrevMonth - i,
                month: month === 0 ? 11 : month - 1,
                year: month === 0 ? year - 1 : year,
                isCurrentMonth: false
            });
        }

        // Fill current month days
        for (let i = 1; i <= daysInMonth; i++) {
            grid.push({
                day: i,
                month: month,
                year: year,
                isCurrentMonth: true
            });
        }

        // Fill next month days to complete 42 slots
        const remainingSlots = 42 - grid.length;
        for (let i = 1; i <= remainingSlots; i++) {
            grid.push({
                day: i,
                month: month === 11 ? 0 : month + 1,
                year: month === 11 ? year + 1 : year,
                isCurrentMonth: false
            });
        }

        return grid;
    };

    const handleDayClick = (dayObj) => {
        const dateStr = `${dayObj.year}-${String(dayObj.month + 1).padStart(2, '0')}-${String(dayObj.day).padStart(2, '0')}`;

        if (!startDate || (startDate && endDate)) {
            setStartDate(dateStr);
            setEndDate('');
        } else {
            const start = new Date(startDate);
            const clicked = new Date(dateStr);
            if (clicked < start) {
                setStartDate(dateStr);
                setEndDate('');
            } else {
                setEndDate(dateStr);
                setShowCalendar(false);
            }
        }
    };

    const prevMonth = () => {
        if (calMonth === 0) {
            setCalMonth(11);
            setCalYear(calYear - 1);
        } else {
            setCalMonth(calMonth - 1);
        }
    };

    const nextMonth = () => {
        if (calMonth === 11) {
            setCalMonth(0);
            setCalYear(calYear + 1);
        } else {
            setCalMonth(calMonth + 1);
        }
    };

    const formatDateCompact = (dateStr) => {
        if (!dateStr) return '';
        const [y, m, d] = dateStr.split('-');
        return `${d}/${m}/${y}`;
    };

    useEffect(() => {
        const handleOutsideClick = (e) => {
            if (!e.target.closest('.custom-calendar-dropdown')) {
                setShowCalendar(false);
            }
        };
        document.addEventListener('click', handleOutsideClick);
        return () => document.removeEventListener('click', handleOutsideClick);
    }, []);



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
                const res = await fetch(`/api/halaqas?teacherId=${targetId}`, { cache: 'no-store' });
                if (res.status === 401) {
                    localStorage.removeItem('user');
                    router.push('/login');
                    return;
                }
                if (res.ok) {
                    const myHalaqas = await res.json();
                    if (myHalaqas && myHalaqas.length > 0) {
                        const primH = myHalaqas.find(h => h.teacherId === parseInt(targetId)) || myHalaqas[0];
                        setPrimaryHalaqaId(primH.id);

                        // Fetch merged halaqas
                        const mergedRes = await fetch(`/api/halaqas/${primH.id}/merged-students`, { cache: 'no-store' });
                        if (mergedRes.ok) {
                            const data = await mergedRes.json();
                            if (data.mergedHalaqas && data.mergedHalaqas.length > 0) {
                                setMergedHalaqas(data.mergedHalaqas);
                            } else if (data.mergedHalaqaName) {
                                setMergedHalaqas([{ id: data.mergedHalaqaId, name: data.mergedHalaqaName }]);
                            }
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
        if (user && (paramTeacherId || user.id) && startDate && endDate) fetchReport();
    }, [user, startDate, endDate, paramTeacherId]);

    useEffect(() => {
        if (user && (paramTeacherId || user.id) && statsStartDate && statsEndDate) fetchCustomStats();
    }, [user, statsStartDate, statsEndDate, paramTeacherId]);

    const fetchCustomStats = async () => {
        const targetId = paramTeacherId || user?.id;
        if (!targetId || targetId === 'undefined' || targetId === 'null') return;
        setStatsLoading(true);
        try {
            const res = await fetch(`/api/reports/weekly?teacherId=${targetId}&startDate=${statsStartDate}&endDate=${statsEndDate}&t=${Date.now()}`, { cache: 'no-store' });
            if (res.status === 401) {
                localStorage.removeItem('user');
                router.push('/login');
                return;
            }
            if (res.ok) {
                const data = await res.json();
                let sessions = 0, hifzPages = 0, reviewPages = 0;
                data.forEach(s => {
                    sessions += s.sessions.length;
                    s.sessions.forEach(sess => {
                        const b = getSessionPagesBreakdown(sess);
                        hifzPages += b.hifzPages;
                        reviewPages += b.totalReviewPages;
                    });
                });
                setStatsData({ sessions, hifzPages: Number(hifzPages.toFixed(1)), reviewPages: Number(reviewPages.toFixed(1)) });
            }
        } catch (e) {
            console.error(e);
        } finally {
            setStatsLoading(false);
        }
    };

    const fetchReport = async () => {
        const targetId = paramTeacherId || user?.id;
        if (!targetId || targetId === 'undefined' || targetId === 'null') return;
        setLoading(true);
        try {
            const res = await fetch(`/api/reports/weekly?teacherId=${targetId}&startDate=${startDate}&endDate=${endDate}&t=${Date.now()}`, { cache: 'no-store' });
            if (res.status === 401) {
                localStorage.removeItem('user');
                router.push('/login');
                return;
            }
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
            else if (r.status === 'LATE') { late++; }
            else if (r.status === 'ABSENT_EXCUSED') absentExcused++;
            else if (r.status === 'ABSENT_UNEXCUSED') absentUnexcused++;
        });
        return { present, late, absentExcused, absentUnexcused, total: present + late + absentExcused + absentUnexcused };
    };

    const [sortBy, setSortBy] = useState('name'); // 'name', 'attendance', 'pages', 'combined', 'plan'

    const getPlanLabel = (reviewPlan) => {
        if (!reviewPlan) return 'غير محدد';
        if (reviewPlan === '10') return 'نصف جزء (10 صفحات)';
        if (reviewPlan === '20') return 'جزء كامل (20 صفحة)';
        if (reviewPlan === '40') return 'جزئين (40 صفحة)';
        if (reviewPlan === '60') return 'ثلاثة أجزاء (60 صفحة)';
        return `${reviewPlan} صفحات (مخصص)`;
    };

    const getPlanColor = (reviewPlan) => {
        if (!reviewPlan) return { bg: 'bg-slate-100', text: 'text-slate-600', border: 'border-slate-200', accent: 'bg-slate-50' };
        if (reviewPlan === '10') return { bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200', accent: 'bg-sky-100' };
        if (reviewPlan === '20') return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', accent: 'bg-emerald-100' };
        if (reviewPlan === '40') return { bg: 'bg-violet-50', text: 'text-violet-700', border: 'border-violet-200', accent: 'bg-violet-100' };
        if (reviewPlan === '60') return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', accent: 'bg-amber-100' };
        return { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', accent: 'bg-rose-100' };
    };

    const getGroupedByPlan = () => {
        const groups = {};
        filteredReportData.forEach(student => {
            const key = student.reviewPlan || '__none__';
            if (!groups[key]) groups[key] = [];
            groups[key].push(student);
        });
        Object.values(groups).forEach(students => {
            students.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        });
        // Sort groups: known plans first (10, 20, 40, 60), then custom DESCENDING, then unset
        const order = ['10', '20', '40', '60'];
        const sorted = Object.entries(groups).sort(([a], [b]) => {
            if (a === '__none__' && b !== '__none__') return 1;
            if (b === '__none__' && a !== '__none__') return -1;
            if (a === '__none__' && b === '__none__') return 0;

            const isAOrder = order.indexOf(a) >= 0;
            const isBOrder = order.indexOf(b) >= 0;

            if (isAOrder && isBOrder) return order.indexOf(a) - order.indexOf(b);
            if (isAOrder && !isBOrder) return -1;
            if (!isAOrder && isBOrder) return 1;

            // Both are custom, sort descending (larger numbers first)
            const numA = parseFloat(a) || 0;
            const numB = parseFloat(b) || 0;
            return numB - numA;
        });
        return sorted;
    };

    const filteredReportData = reportData.filter(s => {
        if (studentScope === 'all') return true;
        if (studentScope === 'my') return s.halaqaId === primaryHalaqaId;
        return s.halaqaId === studentScope;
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
    let totalHifzPages = 0;
    let totalReviewPages = 0;
    let totalMinorPages = 0;
    filteredReportData.forEach(s => {
        s.sessions.forEach(sess => {
            const b = getSessionPagesBreakdown(sess);
            totalHifzPages += b.hifzPages;
            totalReviewPages += b.majorPages;
            totalMinorPages += b.minorPages;
        });
    });
    totalHifzPages = Number(totalHifzPages.toFixed(1));
    const totalSessions = filteredReportData.reduce((sum, s) => sum + s.sessions.length, 0);

    const startHijri = formatHijri(startDate, 'noYear');
    const endHijri = formatHijri(endDate, 'long');
    const printDate = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

    return (
        <div className="min-h-screen bg-white font-noto p-3 sm:p-6 lg:p-8 text-right overflow-x-hidden" dir="rtl">
            <div className="no-print flex flex-col gap-4 sm:gap-6 mb-5 sm:mb-8 bg-slate-50 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-slate-100 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:flex-wrap justify-between items-stretch sm:items-center gap-3 sm:gap-4">
                    <div className="custom-calendar-dropdown relative w-full sm:w-auto">
                        <label className="block text-xs font-black text-slate-500 mb-2 mr-1">الفترة الزمنية للتقرير</label>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowCalendar(!showCalendar);
                            }}
                            className="flex items-center gap-3 px-4 py-2.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-800 hover:border-emerald-500 hover:bg-slate-50/50 transition-all shadow-sm outline-none cursor-pointer w-full sm:w-auto sm:min-w-[280px]"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-slate-400 shrink-0">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5m-9-6h.008v.008H12v-.008zM12 15h.008v.008H12V15zm0 2.25h.008v.008H12v-.008zM9.75 15h.008v.008H9.75V15zm0 2.25h.008v.008H9.75v-.008zM7.5 15h.008v.008H7.5V15zm0 2.25h.008v.008H7.5v-.008zm6.75-4.5h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008V15zm0 2.25h.008v.008h-.008v-.008zm2.25-4.5h.008v.008H16.5v-.008zm0 2.25h.008v.008H16.5V15z" />
                            </svg>
                            <span className="flex-1 text-right text-xs font-bold truncate">
                                {startDate ? formatDateCompact(startDate) : 'البداية'} - {endDate ? formatDateCompact(endDate) : 'النهاية'}
                            </span>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${showCalendar ? 'rotate-180' : ''}`}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                            </svg>
                        </button>

                        {showCalendar && (
                            <div className="absolute right-0 mt-2 w-[min(320px,calc(100vw-2rem))] max-w-full bg-white border border-slate-100 rounded-3xl shadow-2xl p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-200 select-none">
                                <div className="flex flex-col gap-3">
                                    {/* Calendar Header */}
                                    <div className="flex justify-between items-center px-1">
                                        <button
                                            type="button"
                                            onClick={prevMonth}
                                            className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-650 transition-all cursor-pointer font-bold"
                                        >
                                            →
                                        </button>
                                        <span className="font-black text-slate-800 text-sm">
                                            {G_MONTHS_AR[calMonth]} {calYear}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={nextMonth}
                                            className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-650 transition-all cursor-pointer font-bold"
                                        >
                                            ←
                                        </button>
                                    </div>

                                    {/* Week Days Header */}
                                    <div className="grid grid-cols-7 gap-1 text-center">
                                        {["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"].map((wd, i) => (
                                            <span key={i} className="text-[9px] sm:text-[10px] font-black text-slate-400 py-1 truncate">
                                                {wd}
                                            </span>
                                        ))}
                                    </div>

                                    {/* Days Grid */}
                                    <div className="grid grid-cols-7 gap-1">
                                        {generateCalendarDays(calYear, calMonth).map((d, idx) => {
                                            const cellDateStr = `${d.year}-${String(d.month + 1).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
                                            const isSelectedStart = startDate === cellDateStr;
                                            const isSelectedEnd = endDate === cellDateStr;
                                            const isBetween = startDate && endDate && new Date(cellDateStr) > new Date(startDate) && new Date(cellDateStr) < new Date(endDate);

                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => handleDayClick(d)}
                                                    className={`h-9 w-9 rounded-xl flex items-center justify-center text-xs font-bold transition-all relative cursor-pointer ${!d.isCurrentMonth
                                                            ? 'text-slate-300 hover:bg-slate-50/50'
                                                            : 'text-slate-700 hover:bg-slate-100'
                                                        } ${isBetween ? 'bg-emerald-50 text-emerald-700 rounded-none' : ''
                                                        } ${isSelectedStart ? 'bg-emerald-600 text-white shadow-md shadow-emerald-100 z-10' : ''
                                                        } ${isSelectedEnd ? 'bg-emerald-600 text-white shadow-md shadow-emerald-100 z-10' : ''
                                                        }`}
                                                >
                                                    {d.day}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {/* Current Selection Indicators */}
                                    <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold px-1 border-t border-slate-50 pt-2">
                                        <span>من: {startDate ? formatDateCompact(startDate) : '—'}</span>
                                        <span>إلى: {endDate ? formatDateCompact(endDate) : '—'}</span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="w-full sm:w-auto grid grid-cols-2 sm:flex gap-2.5 sm:gap-3">
                        <button onClick={() => router.push('/teacher')} className="px-3.5 sm:px-6 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold text-xs sm:text-sm hover:bg-slate-50 transition-colors shadow-sm text-center">← عودة للوحة المعلم</button>
                        <button onClick={() => window.print()} className="flex items-center justify-center gap-2 px-3.5 sm:px-6 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-xs sm:text-sm shadow-lg hover:bg-slate-800 transition-colors">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4 sm:w-5 sm:h-5 shrink-0">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" />
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 9V3h12v6" />
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 14h12v6H6z" />
                            </svg>
                            <span>طباعة / حفظ PDF</span>
                        </button>
                    </div>
                </div>

                {/* Mobile Bar: Collapsible Filters + Cards/Table Switcher */}
                <div className="flex md:hidden items-center justify-between gap-2 pt-3 border-t border-slate-200/60">
                    <button
                        type="button"
                        onClick={() => setShowMobileFilters(v => !v)}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black border transition-all ${showMobileFilters ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-700 border-slate-200'}`}
                    >
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                        </svg>
                        <span>الترتيب وتخصيص الأعمدة</span>
                        <svg className={`w-3.5 h-3.5 transition-transform ${showMobileFilters ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>

                    <div className="inline-flex bg-white border border-slate-200 p-1 rounded-xl shrink-0">
                        <button
                            type="button"
                            onClick={() => setMobileViewMode('cards')}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-black transition-all ${mobileViewMode === 'cards' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'}`}
                        >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                            </svg>
                            <span>بطاقات</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileViewMode('table')}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-black transition-all ${mobileViewMode === 'table' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'}`}
                        >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M3 10h18M3 14h18M10 3v18M4 5a2 2 0 012-2h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V5z" />
                            </svg>
                            <span>جدول</span>
                        </button>
                    </div>
                </div>

                <div className={`${showMobileFilters ? 'flex' : 'hidden'} md:flex flex-col gap-4`}>
                <div className="flex flex-col gap-3 pt-4 border-t border-slate-200/60">
                    <label className="text-xs font-black text-slate-500">ترتيب الطلاب حسب:</label>
                    <div className="flex flex-wrap gap-2">
                        <button
                            onClick={() => setSortBy('name')}
                            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all border ${sortBy === 'name' ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-200' : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'}`}
                        >
                            أبجديًا (الاسم)
                        </button>
                        <button
                            onClick={() => setSortBy('attendance')}
                            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all border ${sortBy === 'attendance' ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-200' : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'}`}
                        >
                            الأكثر حضورًا
                        </button>
                        <button
                            onClick={() => setSortBy('pages')}
                            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all border ${sortBy === 'pages' ? 'bg-amber-600 text-white border-amber-600 shadow-md shadow-amber-200' : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300'}`}
                        >
                            الأكثر تسميعًا (أوجه)
                        </button>
                        <button
                            onClick={() => setSortBy('combined')}
                            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all border ${sortBy === 'combined' ? 'bg-slate-800 text-white border-slate-800 shadow-md shadow-slate-300' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'}`}
                        >
                            الأعلى إنجازاً (حضور + تسميع)
                        </button>
                        <button
                            onClick={() => setSortBy('plan')}
                            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all border ${sortBy === 'plan' ? 'bg-teal-600 text-white border-teal-600 shadow-md shadow-teal-200' : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300'}`}
                        >
                            📋 تجميع حسب الخطة
                        </button>
                    </div>
                </div>

                <div className="flex flex-col gap-3 pt-4 border-t border-slate-200/60 no-print">
                    <label className="text-xs font-black text-slate-500">الأعمدة المعروضة في الجدول:</label>
                    <div className="flex flex-wrap gap-2">
                        {[
                            { id: 'attendance', label: 'الحضور' },
                            { id: 'absence', label: 'الغياب' },
                            { id: 'late', label: 'التأخر' },
                            { id: 'hifzDays', label: 'أيام الحفظ' },
                            { id: 'majorDays', label: 'أيام المراجعة الكبرى' },
                            { id: 'minorDays', label: 'أيام المراجعة الصغرى' },
                            { id: 'hifzPages', label: 'أوجه الحفظ' },
                            { id: 'reviewPages', label: 'أوجه المراجعة الكبرى' },
                            { id: 'minorPages', label: 'أوجه المراجعة الصغرى' },
                            { id: 'sessions', label: 'عدد الجلسات' },
                            { id: 'separateSessions', label: 'تفصيل الجلسات (حفظ/مراجعة)' },
                        ].filter(col => col.id !== 'separateSessions' || sortBy === 'plan').map(col => (
                            <label key={col.id} className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${visibleColumns[col.id] ? 'bg-sky-50 text-sky-700 border-sky-200 shadow-sm' : 'bg-white text-slate-400 border-slate-200 hover:border-slate-300'}`}>
                                <input
                                    type="checkbox"
                                    className="hidden"
                                    checked={visibleColumns[col.id] || false}
                                    onChange={(e) => setVisibleColumns(prev => ({ ...prev, [col.id]: e.target.checked }))}
                                />
                                <div className={`w-3 h-3 rounded-full ${visibleColumns[col.id] ? 'bg-sky-500' : 'bg-slate-200'}`}></div>
                                {col.label}
                            </label>
                        ))}
                    </div>
                </div>
                </div>

                {/* Scope selector */}
                {/* Scope selector */}
                {mergedHalaqas.length > 0 && (
                    <div className="flex flex-col gap-3 pt-4 border-t border-slate-200/60">
                        <label className="text-xs font-black text-slate-500">عرض الطلاب:</label>
                        <div className="flex bg-slate-100/50 border border-slate-200/40 p-1.5 rounded-2xl w-full max-w-xl gap-1 overflow-x-auto custom-scrollbar">
                            <button
                                onClick={() => setStudentScope('all')}
                                className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap ${studentScope === 'all' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                الكل ({reportData.length})
                            </button>
                            <button
                                onClick={() => setStudentScope('my')}
                                className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap ${studentScope === 'my' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                طلابي ({reportData.filter(s => s.halaqaId === primaryHalaqaId).length})
                            </button>
                            {mergedHalaqas.map(h => {
                                const cleanName = h.name.replace(/^حلقة\s*:?\s*/, '');
                                return (
                                    <button
                                        key={h.id}
                                        onClick={() => setStudentScope(h.id)}
                                        className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap ${studentScope === h.id ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        طلاب حلقة {cleanName} ({reportData.filter(s => s.halaqaId === h.id).length})
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            <div className="bg-slate-50 rounded-2xl sm:rounded-[2rem] p-4 sm:p-6 lg:p-8 mb-6 sm:mb-8 border border-slate-100 shadow-sm print:shadow-none print:border-none print:bg-transparent print:p-0">
                <div className="flex flex-col-reverse sm:flex-row justify-between items-start gap-3 sm:gap-4 mb-5 sm:mb-8">
                    <div>
                        <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 mb-1 leading-snug">
                            التقرير المجمع الشامل {
                                studentScope === 'my'
                                    ? (reportData.find(s => s.halaqaId === primaryHalaqaId)?.halaqaName ? `(${(reportData.find(s => s.halaqaId === primaryHalaqaId).halaqaName).replace(/^حلقة\s*:?\s*/, '')})` : '')
                                    : studentScope !== 'all'
                                        ? `(${((mergedHalaqas.find(h => h.id === studentScope)?.name) || '').replace(/^حلقة\s*:?\s*/, '')})`
                                        : '(الكل)'
                            }
                        </h1>
                        <p className="text-slate-500 font-medium text-sm sm:text-lg">الفترة من: {startHijri} إلى {endHijri}</p>
                    </div>
                    {reportData.length > 0 && reportData[0].halaqaLogo ? (
                        <img src={reportData[0].halaqaLogo} alt="شعار الحلقة" className="w-16 h-16 sm:w-24 sm:h-24 object-contain shadow-sm rounded-xl shrink-0" />
                    ) : (
                        <img src="/logo-text.png" alt="شعار منصة مُعين" className="h-10 sm:h-14 object-contain shrink-0" />
                    )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5 sm:gap-3 md:gap-4 mb-6 sm:mb-8 print:grid-cols-4 print:gap-3">
                    <div className="bg-white px-3 py-3 sm:px-4 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-slate-800"><span className="text-slate-400 text-[11px] sm:text-xs font-bold mb-1 text-center">عدد الطلاب</span><span className="text-xl sm:text-2xl font-black">{filteredReportData.length}</span></div>
                    {visibleColumns.attendance && <div className="bg-white px-3 py-3 sm:px-4 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-emerald-600"><span className="text-slate-400 text-[11px] sm:text-xs font-bold mb-1 text-center">إجمالي الحضور</span><span className="text-xl sm:text-2xl font-black">{totalPresent}</span></div>}
                    {visibleColumns.absence && <div className="bg-white px-3 py-3 sm:px-4 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-rose-500"><span className="text-slate-400 text-[11px] sm:text-xs font-bold mb-1 text-center">إجمالي الغياب</span><span className="text-xl sm:text-2xl font-black">{totalAbsent}</span></div>}
                    {visibleColumns.late && <div className="bg-white px-3 py-3 sm:px-4 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-amber-500"><span className="text-slate-400 text-[11px] sm:text-xs font-bold mb-1 text-center">إجمالي التأخر</span><span className="text-xl sm:text-2xl font-black">{totalLate}</span></div>}
                    {visibleColumns.hifzPages && <div className="bg-white px-3 py-3 sm:px-4 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-indigo-600"><span className="text-slate-400 text-[11px] sm:text-xs font-bold mb-1 text-center">أوجه الحفظ</span><span className="text-xl sm:text-2xl font-black">{totalHifzPages}</span></div>}
                    {visibleColumns.reviewPages && <div className="bg-white px-3 py-3 sm:px-4 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-blue-600"><span className="text-slate-400 text-[11px] sm:text-xs font-bold mb-1 text-center">مراجعة كبرى</span><span className="text-xl sm:text-2xl font-black">{parseFloat(totalReviewPages.toFixed(2))}</span></div>}
                    {visibleColumns.minorPages && <div className="bg-white px-3 py-3 sm:px-4 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-sky-500"><span className="text-slate-400 text-[11px] sm:text-xs font-bold mb-1 text-center">مراجعة صغرى</span><span className="text-xl sm:text-2xl font-black">{parseFloat(totalMinorPages.toFixed(2))}</span></div>}
                    {visibleColumns.sessions && <div className="bg-white px-3 py-3 sm:px-4 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-cyan-600"><span className="text-slate-400 text-[11px] sm:text-xs font-bold mb-1 text-center">عدد الجلسات</span><span className="text-xl sm:text-2xl font-black">{totalSessions}</span></div>}
                </div>

                {/* ===== Custom Period Stats ===== */}
                <div className="no-print mt-4 sm:mt-6 mb-5 sm:mb-6 border-t border-slate-200/60 pt-5 sm:pt-6">
                    <div className="flex flex-wrap items-end gap-4 mb-4">
                        <div className="w-full sm:w-auto">
                            <label className="block text-xs font-black text-slate-500 mb-1.5">📊 إحصائيات لفترة مخصصة</label>
                            <div className="grid grid-cols-2 sm:flex items-center gap-2">
                                <div className="flex flex-col gap-1 min-w-0">
                                    <span className="text-[10px] text-slate-400 font-bold">من</span>
                                    <input
                                        type="date"
                                        value={statsStartDate}
                                        onChange={e => setStatsStartDate(e.target.value)}
                                        className="w-full sm:w-auto px-2.5 sm:px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-700 focus:outline-none focus:border-emerald-400 cursor-pointer shadow-sm"
                                    />
                                </div>
                                <span className="hidden sm:inline text-slate-400 font-bold pb-0.5">—</span>
                                <div className="flex flex-col gap-1 min-w-0">
                                    <span className="text-[10px] text-slate-400 font-bold">إلى</span>
                                    <input
                                        type="date"
                                        value={statsEndDate}
                                        onChange={e => setStatsEndDate(e.target.value)}
                                        className="w-full sm:w-auto px-2.5 sm:px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-700 focus:outline-none focus:border-emerald-400 cursor-pointer shadow-sm"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {statsLoading ? (
                        <div className="text-xs text-slate-400 font-bold animate-pulse py-2">جاري التحميل...</div>
                    ) : statsData ? (
                        <div className="grid grid-cols-3 gap-2 sm:gap-3">
                            <div className="bg-gradient-to-br from-cyan-50 to-sky-50 border border-cyan-100 rounded-2xl px-2.5 py-3 sm:px-5 sm:py-4 flex flex-col items-center shadow-sm">
                                <span className="text-lg sm:text-2xl mb-1">🎯</span>
                                <span className="text-xl sm:text-3xl font-black text-cyan-700">{statsData.sessions}</span>
                                <span className="text-[10px] sm:text-xs font-black text-slate-500 mt-1 text-center">عدد الجلسات</span>
                            </div>
                            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 rounded-2xl px-2.5 py-3 sm:px-5 sm:py-4 flex flex-col items-center shadow-sm">
                                <span className="text-lg sm:text-2xl mb-1">📖</span>
                                <span className="text-xl sm:text-3xl font-black text-blue-700">{parseFloat(statsData.reviewPages.toFixed(2))}</span>
                                <span className="text-[10px] sm:text-xs font-black text-slate-500 mt-1 text-center">صفحات المراجعة</span>
                            </div>
                            <div className="bg-gradient-to-br from-indigo-50 to-violet-50 border border-indigo-100 rounded-2xl px-2.5 py-3 sm:px-5 sm:py-4 flex flex-col items-center shadow-sm">
                                <span className="text-lg sm:text-2xl mb-1">⭐</span>
                                <span className="text-xl sm:text-3xl font-black text-indigo-700">{statsData.hifzPages}</span>
                                <span className="text-[10px] sm:text-xs font-black text-slate-500 mt-1 text-center">صفحات الحفظ</span>
                            </div>
                        </div>
                    ) : null}
                </div>

                {loading ? (
                    <div className="text-center py-20 text-emerald-600 font-bold animate-pulse">جاري صياغة التقرير...</div>
                ) : reportData.length === 0 ? (
                    <div className="text-center py-20 text-slate-400 font-bold">لا توجد بيانات لهذه الفترة</div>
                ) : (
                    sortBy === 'plan' ? (
                        <div className="space-y-8">
                            {getGroupedByPlan().map(([planKey, students]) => {
                                const label = getPlanLabel(planKey === '__none__' ? null : planKey);
                                const colors = getPlanColor(planKey === '__none__' ? null : planKey);
                                let groupHifzPages = 0;
                                let groupReviewPages = 0;
                                let groupMinorPages = 0;
                                students.forEach(s => {
                                    s.sessions.forEach(sess => {
                                        const b = getSessionPagesBreakdown(sess);
                                        groupHifzPages += b.hifzPages;
                                        groupReviewPages += b.majorPages;
                                        groupMinorPages += b.minorPages;
                                    });
                                });
                                groupHifzPages = Number(groupHifzPages.toFixed(1));
                                const groupPresent = students.reduce((sum, s) => sum + getAttendanceStats(s.attendance).present, 0);
                                const groupSessions = students.reduce((sum, s) => sum + s.sessions.length, 0);
                                return (
                                    <div key={planKey} className="mb-6 sm:mb-8">
                                        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 ${colors.bg} ${colors.border} border rounded-2xl px-4 py-3 sm:px-6 sm:py-4 mb-3`}>
                                            <div className="flex items-center gap-2.5 sm:gap-3">
                                                <span className="text-lg sm:text-xl">📋</span>
                                                <div>
                                                    <h3 className={`text-base sm:text-lg font-black ${colors.text}`}>{label}</h3>
                                                    <span className="text-xs text-slate-500 font-bold">{students.length} طالب</span>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap gap-1.5 sm:gap-3 text-[11px] sm:text-xs font-bold">
                                                {visibleColumns.attendance && <span className={`${colors.accent} ${colors.text} px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg`}>حضور: {groupPresent}</span>}
                                                {visibleColumns.hifzPages && <span className={`${colors.accent} ${colors.text} px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg`}>حفظ: {groupHifzPages}</span>}
                                                {visibleColumns.reviewPages && <span className={`${colors.accent} ${colors.text} px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg`}>مراجعة كبرى: {parseFloat(groupReviewPages.toFixed(2))}</span>}
                                                {visibleColumns.minorPages && <span className={`${colors.accent} ${colors.text} px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg`}>صغرى: {parseFloat(groupMinorPages.toFixed(2))}</span>}
                                                {visibleColumns.sessions && <span className={`${colors.accent} ${colors.text} px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg`}>جلسات: {groupSessions}</span>}
                                            </div>
                                        </div>

                                        {/* Mobile Cards View */}
                                        <div className={mobileViewMode === 'cards' ? 'md:hidden print:hidden space-y-2.5' : 'hidden'}>
                                            {students.map((student) => {
                                                const att = getAttendanceStats(student.attendance);
                                                const hifzDays = new Set(student.sessions.filter(s => s.hifzSurah).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                                const majorDays = new Set(student.sessions.filter(s => getSessionPagesBreakdown(s).hasMajor).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                                const minorDays = new Set(student.sessions.filter(s => getSessionPagesBreakdown(s).hasMinor).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                                const studentHifzPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).hifzPages, 0).toFixed(1));
                                                const studentReviewPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).majorPages, 0).toFixed(1));
                                                const studentMinorPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).minorPages, 0).toFixed(1));
                                                return (
                                                    <ComprehensiveReportCard
                                                        key={student.id}
                                                        student={student}
                                                        att={att}
                                                        hifzDays={hifzDays}
                                                        majorDays={majorDays}
                                                        minorDays={minorDays}
                                                        studentHifzPages={studentHifzPages}
                                                        studentReviewPages={studentReviewPages}
                                                        studentMinorPages={studentMinorPages}
                                                        visibleColumns={visibleColumns}
                                                        sortBy={sortBy}
                                                        latestHifzLabel={getLatestHifzLabel(student)}
                                                        hifzSessionsCount={student.sessions.filter(s => s.hifzSurah).length}
                                                        reviewSessionsCount={student.sessions.filter(s => getSessionPagesBreakdown(s).hasReview).length}
                                                    />
                                                );
                                            })}
                                        </div>

                                        {/* Desktop / Table / Print View */}
                                        <div className={`${mobileViewMode === 'cards' ? 'hidden md:block print:block' : 'block'} bg-white rounded-2xl sm:rounded-[1.5rem] shadow-xl shadow-slate-200/50 overflow-x-auto custom-scrollbar border border-slate-100 print:overflow-visible print:shadow-none print:rounded-none print:border-0 print:bg-transparent`}>
                                            <table className="w-full border-collapse text-xs sm:text-sm">
                                                <thead>
                                                    <tr className={`${colors.bg} border-b ${colors.border} print:bg-slate-100 print:border-slate-300`}>
                                                        <th className={`p-3 sm:p-4 font-black ${colors.text} text-right min-w-[155px] sm:min-w-[200px] sticky right-0 z-10 ${colors.bg} print:static print:bg-slate-100`}>الطالب</th>
                                                        {visibleColumns.attendance && <th className={`p-2.5 sm:p-4 font-black ${colors.text} text-center border-r ${colors.border} print:border-slate-300 whitespace-nowrap`}>الحضور</th>}
                                                        {visibleColumns.absence && <th className={`p-2.5 sm:p-4 font-black ${colors.text} text-center border-r ${colors.border} print:border-slate-300 whitespace-nowrap`}>الغياب</th>}
                                                        {visibleColumns.late && <th className={`p-2.5 sm:p-4 font-black ${colors.text} text-center border-r ${colors.border} print:border-slate-300 whitespace-nowrap`}>التأخر</th>}
                                                        {visibleColumns.hifzDays && <th className={`p-2.5 sm:p-4 font-black ${colors.text} text-center border-r ${colors.border} print:border-slate-300 whitespace-nowrap`}>الحفظ</th>}
                                                        {visibleColumns.majorDays && <th className={`p-2.5 sm:p-4 font-black ${colors.text} text-center border-r ${colors.border} print:border-slate-300 whitespace-nowrap`}>المراجعة الكبرى</th>}
                                                        {visibleColumns.minorDays && <th className={`p-2.5 sm:p-4 font-black ${colors.text} text-center border-r ${colors.border} print:border-slate-300 whitespace-nowrap`}>المراجعة الصغرى</th>}
                                                        {visibleColumns.hifzPages && <th className={`p-2.5 sm:p-4 font-black ${colors.text} text-center border-r ${colors.border} print:border-slate-300 whitespace-nowrap`}>أوجه الحفظ</th>}
                                                        {visibleColumns.reviewPages && <th className={`p-2.5 sm:p-4 font-black ${colors.text} text-center border-r ${colors.border} print:border-slate-300 whitespace-nowrap`}>أوجه المراجعة الكبرى</th>}
                                                        {visibleColumns.minorPages && <th className={`p-2.5 sm:p-4 font-black ${colors.text} text-center border-r ${colors.border} print:border-slate-300 whitespace-nowrap`}>أوجه المراجعة الصغرى</th>}
                                                        {visibleColumns.sessions && <th className={`p-2.5 sm:p-4 font-black ${colors.text} text-center border-r ${colors.border} print:border-slate-300 whitespace-nowrap`}>عدد الجلسات</th>}
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-50 print:divide-slate-200">
                                                    {students.map((student, idx) => {
                                                        const att = getAttendanceStats(student.attendance);
                                                        const hifzDays = new Set(student.sessions.filter(s => s.hifzSurah).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                                        const majorDays = new Set(student.sessions.filter(s => getSessionPagesBreakdown(s).hasMajor).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                                        const minorDays = new Set(student.sessions.filter(s => getSessionPagesBreakdown(s).hasMinor).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                                        const studentHifzPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).hifzPages, 0).toFixed(1));
                                                        const studentReviewPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).majorPages, 0).toFixed(1));
                                                        const studentMinorPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).minorPages, 0).toFixed(1));
                                                        const absTotal = att.absentExcused + att.absentUnexcused;
                                                        return (
                                                            <tr key={student.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'}>
                                                                <td className={`p-3 sm:p-4 font-bold text-slate-800 border-r border-slate-50 print:border-slate-200 sticky right-0 z-10 print:static ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'} print:bg-transparent`}>
                                                                    {student.name}
                                                                    <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                                                                        {getLatestHifzLabel(student)}
                                                                    </div>
                                                                </td>
                                                                {visibleColumns.attendance && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className="inline-flex items-center justify-center min-w-[2rem] h-8 px-2 bg-emerald-50 text-emerald-700 font-black rounded-lg text-xs sm:text-sm print:bg-transparent">{att.present}</span></td>}
                                                                {visibleColumns.absence && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-xs sm:text-sm print:bg-transparent ${absTotal > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-50 text-slate-400'}`}>{absTotal > 0 ? absTotal : '—'}</span></td>}
                                                                {visibleColumns.late && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-xs sm:text-sm print:bg-transparent ${att.late > 0 ? 'bg-amber-50 text-amber-600' : 'bg-slate-50 text-slate-400'}`}>{att.late > 0 ? att.late : '—'}</span></td>}
                                                                {visibleColumns.hifzDays && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-xs sm:text-sm print:bg-transparent ${hifzDays > 0 ? 'bg-emerald-50 text-emerald-700' : 'text-slate-300'}`}>{hifzDays > 0 ? `${hifzDays} أيام` : '—'}</span></td>}
                                                                {visibleColumns.majorDays && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-xs sm:text-sm print:bg-transparent ${majorDays > 0 ? 'bg-indigo-50 text-indigo-700' : 'text-slate-300'}`}>{majorDays > 0 ? `${majorDays} أيام` : '—'}</span></td>}
                                                                {visibleColumns.minorDays && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-xs sm:text-sm print:bg-transparent ${minorDays > 0 ? 'bg-blue-50 text-blue-700' : 'text-slate-300'}`}>{minorDays > 0 ? `${minorDays} أيام` : '—'}</span></td>}
                                                                {visibleColumns.hifzPages && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className="inline-flex items-center justify-center h-8 px-3 bg-emerald-50 text-emerald-700 font-black rounded-lg text-xs sm:text-sm print:bg-transparent print:border print:border-slate-300">{studentHifzPages}</span></td>}
                                                                {visibleColumns.reviewPages && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className="inline-flex items-center justify-center h-8 px-3 bg-indigo-50 text-indigo-700 font-black rounded-lg text-xs sm:text-sm print:bg-transparent print:border print:border-slate-300">{parseFloat(studentReviewPages.toFixed(2))}</span></td>}
                                                                {visibleColumns.minorPages && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className="inline-flex items-center justify-center h-8 px-3 bg-sky-50 text-sky-700 font-black rounded-lg text-xs sm:text-sm print:bg-transparent print:border print:border-slate-300">{parseFloat(studentMinorPages.toFixed(2))}</span></td>}
                                                                {visibleColumns.sessions && (
                                                                    <td className="p-2.5 sm:p-4 text-center whitespace-nowrap">
                                                                        {visibleColumns.separateSessions && sortBy === 'plan' ? (
                                                                            <div className="flex flex-col gap-1 items-center justify-center">
                                                                                <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg whitespace-nowrap">حفظ: {student.sessions.filter(s => s.hifzSurah).length}</span>
                                                                                <span className="text-[10px] font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg whitespace-nowrap">مراجعة: {student.sessions.filter(s => getSessionPagesBreakdown(s).hasReview).length}</span>
                                                                            </div>
                                                                        ) : (
                                                                            <span className="inline-flex items-center justify-center h-8 px-3 bg-slate-100 text-slate-700 font-black rounded-lg text-xs sm:text-sm print:bg-transparent print:border print:border-slate-300">{student.sessions.length}</span>
                                                                        )}
                                                                    </td>
                                                                )}
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <>
                        {/* Mobile Cards View */}
                        <div className={mobileViewMode === 'cards' ? 'md:hidden print:hidden space-y-2.5' : 'hidden'}>
                            {sortedData.map((student) => {
                                const att = getAttendanceStats(student.attendance);
                                const hifzDays = new Set(student.sessions.filter(s => s.hifzSurah).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                const majorDays = new Set(student.sessions.filter(s => getSessionPagesBreakdown(s).hasMajor).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                const minorDays = new Set(student.sessions.filter(s => getSessionPagesBreakdown(s).hasMinor).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                const studentHifzPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).hifzPages, 0).toFixed(1));
                                const studentReviewPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).majorPages, 0).toFixed(1));
                                const studentMinorPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).minorPages, 0).toFixed(1));
                                return (
                                    <ComprehensiveReportCard
                                        key={student.id}
                                        student={student}
                                        att={att}
                                        hifzDays={hifzDays}
                                        majorDays={majorDays}
                                        minorDays={minorDays}
                                        studentHifzPages={studentHifzPages}
                                        studentReviewPages={studentReviewPages}
                                        studentMinorPages={studentMinorPages}
                                        visibleColumns={visibleColumns}
                                        sortBy={sortBy}
                                        latestHifzLabel={getLatestHifzLabel(student)}
                                    />
                                );
                            })}
                        </div>

                        {/* Desktop / Table / Print View */}
                        <div className={`${mobileViewMode === 'cards' ? 'hidden md:block print:block' : 'block'} bg-white rounded-2xl sm:rounded-[1.5rem] shadow-xl shadow-slate-200/50 overflow-x-auto custom-scrollbar border border-slate-100 print:overflow-visible print:shadow-none print:rounded-none print:border-0 print:bg-transparent`}>
                            <table className="w-full border-collapse text-xs sm:text-sm">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-100 print:bg-slate-100 print:border-slate-300">
                                        <th className="p-3 sm:p-4 font-black text-slate-600 text-right min-w-[155px] sm:min-w-[200px] sticky right-0 z-10 bg-slate-50 print:static print:bg-slate-100">الطالب</th>
                                        {visibleColumns.attendance && <th className="p-2.5 sm:p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300 whitespace-nowrap">الحضور</th>}
                                        {visibleColumns.absence && <th className="p-2.5 sm:p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300 whitespace-nowrap">الغياب</th>}
                                        {visibleColumns.late && <th className="p-2.5 sm:p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300 whitespace-nowrap">التأخر</th>}
                                        {visibleColumns.hifzDays && <th className="p-2.5 sm:p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300 whitespace-nowrap">الحفظ</th>}
                                        {visibleColumns.majorDays && <th className="p-2.5 sm:p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300 whitespace-nowrap">المراجعة الكبرى</th>}
                                        {visibleColumns.minorDays && <th className="p-2.5 sm:p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300 whitespace-nowrap">المراجعة الصغرى</th>}
                                        {visibleColumns.hifzPages && <th className="p-2.5 sm:p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300 whitespace-nowrap">أوجه الحفظ</th>}
                                        {visibleColumns.reviewPages && <th className="p-2.5 sm:p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300 whitespace-nowrap">أوجه المراجعة الكبرى</th>}
                                        {visibleColumns.minorPages && <th className="p-2.5 sm:p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300 whitespace-nowrap">أوجه المراجعة الصغرى</th>}
                                        {visibleColumns.sessions && <th className="p-2.5 sm:p-4 font-black text-slate-600 text-center border-r border-slate-100 print:border-slate-300 whitespace-nowrap">عدد الجلسات</th>}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50 print:divide-slate-200">
                                    {sortedData.map((student, idx) => {
                                        const att = getAttendanceStats(student.attendance);
                                        const hifzDays = new Set(student.sessions.filter(s => s.hifzSurah).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                        const majorDays = new Set(student.sessions.filter(s => getSessionPagesBreakdown(s).hasMajor).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                        const minorDays = new Set(student.sessions.filter(s => getSessionPagesBreakdown(s).hasMinor).map(s => new Date(s.date).toISOString().split('T')[0])).size;
                                        const studentHifzPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).hifzPages, 0).toFixed(1));
                                        const studentReviewPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).majorPages, 0).toFixed(1));
                                        const studentMinorPages = Number(student.sessions.reduce((sum, s) => sum + getSessionPagesBreakdown(s).minorPages, 0).toFixed(1));
                                        const absTotal = att.absentExcused + att.absentUnexcused;
                                        return (
                                            <tr key={student.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'}>
                                                <td className={`p-3 sm:p-4 font-bold text-slate-800 border-r border-slate-50 print:border-slate-200 sticky right-0 z-10 print:static ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'} print:bg-transparent`}>
                                                    {student.name}
                                                    <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                                                        {getLatestHifzLabel(student)}
                                                    </div>
                                                </td>
                                                {visibleColumns.attendance && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className="inline-flex items-center justify-center min-w-[2rem] h-8 px-2 bg-emerald-50 text-emerald-700 font-black rounded-lg text-xs sm:text-sm print:bg-transparent">{att.present}</span></td>}
                                                {visibleColumns.absence && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-xs sm:text-sm print:bg-transparent ${absTotal > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-50 text-slate-400'}`}>{absTotal > 0 ? absTotal : '—'}</span></td>}
                                                {visibleColumns.late && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-xs sm:text-sm print:bg-transparent ${att.late > 0 ? 'bg-amber-50 text-amber-600' : 'bg-slate-50 text-slate-400'}`}>{att.late > 0 ? att.late : '—'}</span></td>}
                                                {visibleColumns.hifzDays && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-xs sm:text-sm print:bg-transparent ${hifzDays > 0 ? 'bg-emerald-50 text-emerald-700' : 'text-slate-300'}`}>{hifzDays > 0 ? `${hifzDays} أيام` : '—'}</span></td>}
                                                {visibleColumns.majorDays && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-xs sm:text-sm print:bg-transparent ${majorDays > 0 ? 'bg-indigo-50 text-indigo-700' : 'text-slate-300'}`}>{majorDays > 0 ? `${majorDays} أيام` : '—'}</span></td>}
                                                {visibleColumns.minorDays && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className={`inline-flex items-center justify-center min-w-[2rem] h-8 px-2 font-black rounded-lg text-xs sm:text-sm print:bg-transparent ${minorDays > 0 ? 'bg-blue-50 text-blue-700' : 'text-slate-300'}`}>{minorDays > 0 ? `${minorDays} أيام` : '—'}</span></td>}
                                                {visibleColumns.hifzPages && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className="inline-flex items-center justify-center h-8 px-3 bg-emerald-50 text-emerald-700 font-black rounded-lg text-xs sm:text-sm print:bg-transparent print:border print:border-slate-300">{studentHifzPages}</span></td>}
                                                {visibleColumns.reviewPages && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className="inline-flex items-center justify-center h-8 px-3 bg-indigo-50 text-indigo-700 font-black rounded-lg text-xs sm:text-sm print:bg-transparent print:border print:border-slate-300">{parseFloat(studentReviewPages.toFixed(2))}</span></td>}
                                                {visibleColumns.minorPages && <td className="p-2.5 sm:p-4 text-center border-r border-slate-50 print:border-slate-200 whitespace-nowrap"><span className="inline-flex items-center justify-center h-8 px-3 bg-sky-50 text-sky-700 font-black rounded-lg text-xs sm:text-sm print:bg-transparent print:border print:border-slate-300">{parseFloat(studentMinorPages.toFixed(2))}</span></td>}
                                                {visibleColumns.sessions && (
                                                    <td className="p-2.5 sm:p-4 text-center whitespace-nowrap">
                                                        {visibleColumns.separateSessions && sortBy === 'plan' ? (
                                                            <div className="flex flex-col gap-1 items-center justify-center">
                                                                <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg whitespace-nowrap">حفظ: {student.sessions.filter(s => s.hifzSurah).length}</span>
                                                                <span className="text-[10px] font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg whitespace-nowrap">مراجعة: {student.sessions.filter(s => s.murajaahFromSurah || s.minorMurajaahFromSurah).length}</span>
                                                            </div>
                                                        ) : (
                                                            <span className="inline-flex items-center justify-center h-8 px-3 bg-slate-100 text-slate-700 font-black rounded-lg text-xs sm:text-sm print:bg-transparent print:border print:border-slate-300">{student.sessions.length}</span>
                                                        )}
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        </>
                    )
                )}
            </div>
            <div className="mt-4 text-xs text-slate-400 flex flex-col sm:flex-row gap-1 sm:justify-between px-2 print:flex-row print:justify-between print:text-black"><span>تم استخراج هذا التقرير بتاريخ {printDate}</span><span>منصة تحفيظ القرآن الكريم</span></div>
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
