'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import LoadingScreen from '../../../components/LoadingScreen';
import AttendanceReportCard, { AttendanceLegend } from '../../../components/AttendanceReportCard';

const getHParts = (d) => {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', year: 'numeric' }).formatToParts(d);
    const m = parts.find(p => p.type === 'month')?.value;
    const y = parts.find(p => p.type === 'relatedYear' || p.type === 'year')?.value;
    return { m: parseInt(m), y: parseInt(y) };
};

const getGregorianDateFromHijri = (hijriYear, hijriMonthIndex) => {
    const estimateGYear = Math.floor(hijriYear - hijriYear / 33 + 622);
    let current = new Date(estimateGYear, 0, 1);
    
    let h = getHParts(current);
    let diff = (hijriYear - h.y) * 12 + (hijriMonthIndex - h.m);
    current.setDate(current.getDate() + diff * 29);
    
    current.setDate(current.getDate() - 35);
    let matches = [];
    for(let i=0; i<70; i++) {
        h = getHParts(current);
        if (h.y === hijriYear && h.m === hijriMonthIndex) {
            matches.push(new Date(current));
        }
        current.setDate(current.getDate() + 1);
    }
    
    const safeDate = matches[14] || matches[0] || new Date();
    const yyyy = safeDate.getFullYear();
    const mm = String(safeDate.getMonth() + 1).padStart(2, '0');
    const dd = String(safeDate.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

const HIJRI_MONTHS = [
    { value: 1, label: 'محرم' },
    { value: 2, label: 'صفر' },
    { value: 3, label: 'ربيع الأول' },
    { value: 4, label: 'ربيع الآخر' },
    { value: 5, label: 'جمادى الأولى' },
    { value: 6, label: 'جمادى الآخرة' },
    { value: 7, label: 'رجب' },
    { value: 8, label: 'شعبان' },
    { value: 9, label: 'رمضان' },
    { value: 10, label: 'شوال' },
    { value: 11, label: 'ذو القعدة' },
    { value: 12, label: 'ذو الحجة' }
];

function TeacherAttendanceReportContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const type = searchParams.get('type') || 'week';
    const dateParam = searchParams.get('date');
    const pivotDateForInput = dateParam ? new Date(dateParam) : new Date();
    
    const currentHParts = getHParts(pivotDateForInput);

    const handleHijriChange = (newYear, newMonth) => {
        const newDate = getGregorianDateFromHijri(newYear, newMonth);
        router.push(`?type=month&date=${newDate}&teacherId=${searchParams.get('teacherId') || ''}`);
    };

    const [students, setStudents] = useState([]);
    const [reportData, setReportData] = useState([]);
    const [dateRange, setDateRange] = useState([]);
    const [title, setTitle] = useState('');
    const [holidays, setHolidays] = useState([]);
    const [loading, setLoading] = useState(true);
    const [halaqaLogo, setHalaqaLogo] = useState(null);
    const [user, setUser] = useState(null);
    const [primaryHalaqaId, setPrimaryHalaqaId] = useState(null);
    const [mergedHalaqas, setMergedHalaqas] = useState([]);
    const [studentScope, setStudentScope] = useState('all'); // 'all' | 'my' | 'other'
    const [mobileViewMode, setMobileViewMode] = useState('cards'); // 'cards' | 'table'

    const [showMonthDropdown, setShowMonthDropdown] = useState(false);
    const [showYearDropdown, setShowYearDropdown] = useState(false);

    const [showCalendar, setShowCalendar] = useState(false);
    const [calYear, setCalYear] = useState(() => pivotDateForInput.getFullYear());
    const [calMonth, setCalMonth] = useState(() => pivotDateForInput.getMonth());

    const G_MONTHS_AR = [
        "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
        "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
    ];

    const generateCalendarDays = (year, month) => {
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const startDayOfWeek = new Date(year, month, 1).getDay();
        const daysInPrevMonth = new Date(year, month, 0).getDate();
        
        const grid = [];
        
        for (let i = startDayOfWeek - 1; i >= 0; i--) {
            grid.push({
                day: daysInPrevMonth - i,
                month: month === 0 ? 11 : month - 1,
                year: month === 0 ? year - 1 : year,
                isCurrentMonth: false
            });
        }
        
        for (let i = 1; i <= daysInMonth; i++) {
            grid.push({
                day: i,
                month: month,
                year: year,
                isCurrentMonth: true
            });
        }
        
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

    const formatDateCompact = (date) => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${d}/${m}/${y}`;
    };

    const handleDayClick = (dayObj) => {
        const dateStr = `${dayObj.year}-${String(dayObj.month + 1).padStart(2, '0')}-${String(dayObj.day).padStart(2, '0')}`;
        router.push(`?type=week&date=${dateStr}&teacherId=${searchParams.get('teacherId') || ''}`);
        setShowCalendar(false);
    };

    useEffect(() => {
        const handleOutsideClick = (e) => {
            if (!e.target.closest('.month-select-dropdown')) {
                setShowMonthDropdown(false);
            }
            if (!e.target.closest('.year-select-dropdown')) {
                setShowYearDropdown(false);
            }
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
        const fetchData = async () => {
            if (!user) return;

            try {
                const pivotDate = dateParam ? new Date(dateParam) : new Date();
                const getHijriMonthStr = (d) => new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', year: 'numeric' }).format(d);

                const currentHijriMonth = getHijriMonthStr(pivotDate);
                let startDate = new Date(pivotDate);
                let endDate = new Date(pivotDate);

                while (getHijriMonthStr(new Date(startDate.getTime() - 86400000)) === currentHijriMonth) {
                    startDate.setDate(startDate.getDate() - 1);
                }
                while (getHijriMonthStr(new Date(endDate.getTime() + 86400000)) === currentHijriMonth) {
                    endDate.setDate(endDate.getDate() + 1);
                }

                const reportTitle = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { month: 'long', year: 'numeric' }).format(pivotDate);
                if (type === 'week') {
                    const now = new Date(pivotDate);
                    const day = now.getDay();
                    const diffToSun = now.getDate() - day;
                    startDate = new Date(now);
                    startDate.setDate(diffToSun);
                    endDate = new Date(startDate);
                    endDate.setDate(startDate.getDate() + 3);

                    const startHijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long' }).format(startDate);
                    const endHijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long' }).format(endDate);
                    setTitle(`تقرير الحضور الأسبوعي: ${startHijri} - ${endHijri}`);
                } else {
                    setTitle(`تقرير الحضور الشهري: ${reportTitle}`);
                }

                const dates = [];
                let current = new Date(startDate);
                while (current <= endDate) {
                    dates.push({
                        iso: current.toISOString().split('T')[0],
                        display: new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { weekday: 'short', day: 'numeric' }).format(current)
                    });
                    current.setDate(current.getDate() + 1);
                }
                setDateRange(dates);

                const startStr = startDate.toISOString().split('T')[0];
                const endStr = endDate.toISOString().split('T')[0];

                const paramTeacherId = searchParams.get('teacherId') || user.id;
                const targetTeacherId = parseInt(paramTeacherId);

                // Find teacher's halaqaId
                let currentTeacherHalaqaId = null;
                const halaqasRes = await fetch(`/api/halaqas?t=${Date.now()}`, { cache: 'no-store' });
                if (halaqasRes.ok) {
                    const allHalaqas = await halaqasRes.json();
                    const myHalaqas = allHalaqas.filter(h =>
                        h.teacherId === targetTeacherId ||
                        (h.assistants && h.assistants.some(a => a.id === targetTeacherId))
                    );
                    if (myHalaqas.length > 0) {
                        const primH = myHalaqas.find(h => h.teacherId === targetTeacherId) || myHalaqas[0];
                        currentTeacherHalaqaId = primH.id;
                        setPrimaryHalaqaId(primH.id);
                        setHalaqaLogo(primH.logo || null);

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

                let studentsUrl = '/api/students';
                if (currentTeacherHalaqaId) {
                    studentsUrl += `?halaqaId=${currentTeacherHalaqaId}`;
                }
                const tParam = `t=${Date.now()}`;
                studentsUrl += (studentsUrl.includes('?') ? '&' : '?') + tParam;

                const [studentsRes, attendanceRes, holidaysRes] = await Promise.all([
                    fetch(studentsUrl, { cache: 'no-store' }),
                    fetch(`/api/attendance?startDate=${startStr}&endDate=${endStr}&${tParam}`, { cache: 'no-store' }),
                    fetch(`/api/holidays?${tParam}`, { cache: 'no-store' })
                ]);

                setStudents(await studentsRes.json());
                setReportData(await attendanceRes.json());
                setHolidays(await holidaysRes.json());
            } catch (error) {
                console.error("Error loading report:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [type, dateParam, user, searchParams]);

    const getStatus = (studentId, dateIso) => {
        const holiday = holidays.find(h => {
            const start = new Date(h.startDate).toISOString().split('T')[0];
            const end = new Date(h.endDate).toISOString().split('T')[0];
            return dateIso >= start && dateIso <= end;
        });
        if (holiday) return { type: 'HOLIDAY', name: holiday.name };

        const dayOfWeek = new Date(dateIso).getDay();
        if (dayOfWeek === 4 || dayOfWeek === 5 || dayOfWeek === 6) return 'OFF_DAY';

        const record = reportData.find(r => r.studentId === studentId && new Date(r.date).toISOString().split('T')[0] === dateIso);
        if (record) return record.status;

        const today = new Date().toISOString().split('T')[0];
        if (dateIso > today) return 'NONE';

        return 'NONE';
    };

    // Filter out students not in the chosen scope
    const scopedStudents = students.filter(s => {
        if (studentScope === 'all') return true;
        if (studentScope === 'my') return s.halaqaId === primaryHalaqaId;
        return s.halaqaId === studentScope;
    });

    const getStats = () => {
        let present = 0, late = 0, absentExcused = 0, absentUnexcused = 0, total = 0;
        scopedStudents.forEach(s => {
            dateRange.forEach(d => {
                const status = getStatus(s.id, d.iso);
                const statusType = typeof status === 'object' ? status.type : status;
                if (statusType === 'PRESENT') present++;
                else if (statusType === 'LATE') late++;
                else if (statusType === 'ABSENT_EXCUSED') absentExcused++;
                else if (statusType === 'ABSENT_UNEXCUSED') absentUnexcused++;

                if (statusType !== 'NONE' && statusType !== 'OFF_DAY' && statusType !== 'HOLIDAY') total++;
            });
        });
        return { present, late, absentExcused, absentUnexcused, total };
    };

    const stats = getStats();

    const getStatusDisplay = (status) => {
        switch (status) {
            case 'PRESENT': return {
                icon: <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>,
                bg: 'bg-emerald-50'
            };
            case 'LATE': return {
                icon: <svg className="w-5 h-5 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
                bg: 'bg-amber-50'
            };
            case 'ABSENT_EXCUSED': return { icon: <span className="text-orange-500 font-bold text-lg">ع</span>, bg: 'bg-orange-50' };
            case 'ABSENT_UNEXCUSED': return { icon: <svg className="w-5 h-5 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>, bg: 'bg-rose-50' };
            case 'OFF_DAY': return { icon: <span className="text-slate-400/50 text-xl font-bold">.</span>, bg: 'bg-slate-200/70' };
            case 'HOLIDAY': return { icon: null, bg: 'bg-slate-300' };
            default: return { icon: <span className="text-slate-300">-</span>, bg: 'bg-slate-50' };
        }
    };

    if (loading) return <LoadingScreen message="جاري إعداد التقرير..." />;

    return (
        <div className="min-h-screen bg-white font-noto p-3 sm:p-6 lg:p-8 text-right overflow-x-hidden print:p-0 print:overflow-visible" dir="rtl">
            <div className="no-print flex flex-col gap-3 sm:gap-4 mb-5 sm:mb-8 bg-slate-50 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 border border-slate-100 shadow-sm">
                <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 sm:gap-4">
                <div className="flex flex-wrap items-center gap-3 sm:gap-4 w-full md:w-auto">
                    {type === 'month' ? (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white p-3 sm:py-1.5 sm:px-3 border border-slate-200 rounded-2xl sm:rounded-xl shadow-sm w-full sm:w-auto">
                            <label className="text-sm font-bold text-slate-600 px-2 pb-2 sm:pb-0 sm:pl-3 sm:border-l sm:border-slate-100 text-center sm:text-right">اختر الشهر الهجري</label>
                            <div className="flex items-center gap-1 justify-center w-full sm:w-auto">
                                <div className="month-select-dropdown relative inline-block">
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setShowMonthDropdown(!showMonthDropdown);
                                            setShowYearDropdown(false);
                                        }}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100/70 border border-slate-200/50 rounded-xl font-bold text-slate-900 text-sm transition-all"
                                    >
                                        <span>{HIJRI_MONTHS.find(m => m.value === currentHParts.m)?.label}</span>
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showMonthDropdown ? 'rotate-180' : ''}`}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                                        </svg>
                                    </button>

                                    {showMonthDropdown && (
                                        <div className="absolute right-0 mt-1.5 w-44 bg-white border border-slate-100 rounded-2xl shadow-xl py-1.5 z-50 max-h-60 overflow-y-auto custom-scrollbar animate-in fade-in slide-in-from-top-1 duration-150 text-right">
                                            {HIJRI_MONTHS.map(m => (
                                                <button
                                                    key={m.value}
                                                    onClick={() => {
                                                        handleHijriChange(currentHParts.y, m.value);
                                                        setShowMonthDropdown(false);
                                                    }}
                                                    className={`w-full text-right px-4 py-2 text-sm font-bold transition-all ${
                                                        m.value === currentHParts.m
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'text-slate-700 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    {m.label}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <span className="text-slate-300 mx-1">/</span>
                                <div className="year-select-dropdown relative inline-block">
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setShowYearDropdown(!showYearDropdown);
                                            setShowMonthDropdown(false);
                                        }}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100/70 border border-slate-200/50 rounded-xl font-bold text-slate-900 text-sm transition-all"
                                    >
                                        <span>{currentHParts.y}</span>
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showYearDropdown ? 'rotate-180' : ''}`}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                                        </svg>
                                    </button>

                                    {showYearDropdown && (
                                        <div className="absolute right-0 mt-1.5 w-28 bg-white border border-slate-100 rounded-2xl shadow-xl py-1.5 z-50 max-h-60 overflow-y-auto custom-scrollbar animate-in fade-in slide-in-from-top-1 duration-150 text-center">
                                            {Array.from({ length: Math.max(15, (currentHParts.y + 5) - 1447 + 1) }, (_, i) => 1447 + i).map(year => (
                                                <button
                                                    key={year}
                                                    onClick={() => {
                                                        handleHijriChange(year, currentHParts.m);
                                                        setShowYearDropdown(false);
                                                    }}
                                                    className={`w-full text-center px-4 py-2 text-sm font-bold transition-all ${
                                                        year === currentHParts.y
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'text-slate-700 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    {year}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <span className="text-sm font-bold text-slate-500 pr-1">هـ</span>
                            </div>
                        </div>
                    ) : (
                        <div className="custom-calendar-dropdown relative w-full sm:w-auto">
                            <label className="block text-xs font-black text-slate-500 mb-2 mr-1">اختر تاريخاً ضمن الأسبوع</label>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setShowCalendar(!showCalendar);
                                }}
                                className="flex items-center gap-3 px-4 py-2.5 sm:py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-800 hover:border-emerald-500 hover:bg-slate-50/50 transition-all shadow-sm outline-none cursor-pointer w-full sm:w-auto sm:min-w-[200px]"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-slate-400">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5m-9-6h.008v.008H12v-.008zM12 15h.008v.008H12V15zm0 2.25h.008v.008H12v-.008zM9.75 15h.008v.008H9.75V15zm0 2.25h.008v.008H9.75v-.008zM7.5 15h.008v.008H7.5V15zm0 2.25h.008v.008H7.5v-.008zm6.75-4.5h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008V15zm0 2.25h.008v.008h-.008v-.008zm2.25-4.5h.008v.008H16.5v-.008zm0 2.25h.008v.008H16.5V15z" />
                                </svg>
                                <span className="flex-1 text-right text-xs font-bold">
                                    {formatDateCompact(pivotDateForInput)}
                                </span>
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className={`w-4 h-4 text-slate-400 transition-transform ${showCalendar ? 'rotate-180' : ''}`}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                                </svg>
                            </button>

                            {showCalendar && (
                                <div className="absolute right-0 mt-2 w-[min(320px,calc(100vw-2rem))] max-w-full bg-white border border-slate-100 rounded-3xl shadow-2xl p-3.5 sm:p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-200 select-none">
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
                                                const pivotDateStr = pivotDateForInput.toISOString().substring(0, 10);
                                                const isSelected = pivotDateStr === cellDateStr;

                                                return (
                                                    <button
                                                        key={idx}
                                                        type="button"
                                                        onClick={() => handleDayClick(d)}
                                                        className={`h-8 sm:h-9 w-full rounded-xl flex items-center justify-center text-xs font-bold transition-all relative cursor-pointer ${
                                                            !d.isCurrentMonth
                                                                ? 'text-slate-300 hover:bg-slate-50/50'
                                                                : 'text-slate-700 hover:bg-slate-100'
                                                        } ${
                                                            isSelected ? 'bg-emerald-600 text-white shadow-md shadow-emerald-100 z-10' : ''
                                                        }`}
                                                    >
                                                        {d.day}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
                <div className="grid grid-cols-2 sm:flex items-stretch sm:items-center gap-2.5 sm:gap-4 w-full md:w-auto">
                    <button
                        onClick={() => window.print()}
                        className="flex items-center justify-center gap-1.5 sm:gap-2 bg-slate-900 text-white px-3 sm:px-6 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-bold hover:bg-slate-800 transition-colors shadow-lg w-full sm:w-auto"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="w-4 h-4 sm:w-5 sm:h-5 shrink-0">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 9V3h12v6" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 14h12v6H6z" />
                        </svg>
                        <span className="truncate">طباعة / حفظ PDF</span>
                    </button>
                    <button 
                        onClick={() => router.push('/teacher')} 
                        className="print:hidden px-3 sm:px-6 py-2.5 sm:py-3 bg-white border border-slate-200 text-slate-600 rounded-xl text-xs sm:text-sm font-bold hover:bg-slate-50 transition-colors shadow-sm w-full sm:w-auto text-center truncate"
                    >
                        ← عودة للوحة المعلم
                    </button>
                </div>
                </div>
                {/* Scope selector */}
                {mergedHalaqas.length > 0 && (
                    <div className="flex flex-col gap-2.5 sm:gap-3 pt-3 sm:pt-4 border-t border-slate-200/60 no-print">
                        <label className="text-sm font-bold text-slate-600">عرض الطلاب:</label>
                        <div className="flex bg-slate-100/50 border border-slate-200/40 p-1.5 rounded-2xl w-full max-w-xl gap-1 overflow-x-auto custom-scrollbar">
                            <button 
                                onClick={() => setStudentScope('all')}
                                className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap ${studentScope === 'all' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                الكل ({students.length})
                            </button>
                            <button 
                                onClick={() => setStudentScope('my')}
                                className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap ${studentScope === 'my' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                طلابي ({students.filter(s => s.halaqaId === primaryHalaqaId).length})
                            </button>
                            {mergedHalaqas.map(h => {
                                const cleanName = h.name.replace(/^حلقة\s*:?\s*/, '');
                                return (
                                    <button 
                                        key={h.id}
                                        onClick={() => setStudentScope(h.id)}
                                        className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap ${studentScope === h.id ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        طلاب حلقة {cleanName} ({students.filter(s => s.halaqaId === h.id).length})
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
                {/* Mobile view switcher */}
                <div className="md:hidden flex items-center justify-between gap-2 pt-3 border-t border-slate-200/60">
                    <span className="text-xs font-bold text-slate-500">طريقة العرض:</span>
                    <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm">
                        <button
                            type="button"
                            onClick={() => setMobileViewMode('cards')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                mobileViewMode === 'cards' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                            </svg>
                            بطاقات
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileViewMode('table')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                mobileViewMode === 'table' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 01-1.125-1.125M3.375 19.5h7.5c.621 0 1.125-.504 1.125-1.125m-9.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-7.5A1.125 1.125 0 0112 18.375m9.75-12.75c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125m19.5 0v1.5c0 .621-.504 1.125-1.125 1.125M2.25 5.625v1.5c0 .621.504 1.125 1.125 1.125m0 0h17.25m-17.25 0h7.5c.621 0 1.125.504 1.125 1.125M3.375 8.25c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m17.25-3.75h-7.5c-.621 0-1.125.504-1.125 1.125m8.625-1.125c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125M12 10.875v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 10.875c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125M13.125 12h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125M20.625 12c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5M12 14.625v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 14.625c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125m0 1.5v-1.5m0 0c0-.621.504-1.125 1.125-1.125m0 0h7.5" />
                            </svg>
                            جدول
                        </button>
                    </div>
                </div>
            </div>

            <div className="bg-slate-50 rounded-2xl sm:rounded-[2rem] p-4 sm:p-6 lg:p-8 mb-6 sm:mb-8 border border-slate-100 shadow-sm print:shadow-none print:border-none print:bg-transparent print:p-0">
                <div className="flex flex-col-reverse sm:flex-row justify-between items-start gap-3 sm:gap-4 mb-5 sm:mb-8">
                    <div>
                        <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 mb-1 sm:mb-2 leading-[1.35]">
                            تقرير الحضور والغياب {
                                studentScope === 'my'
                                    ? (students.find(s => s.halaqaId === primaryHalaqaId)?.halaqa?.name ? `(${(students.find(s => s.halaqaId === primaryHalaqaId).halaqa.name).replace(/^حلقة\s*:?\s*/, '')})` : '')
                                    : studentScope !== 'all'
                                        ? `(${((mergedHalaqas.find(h => h.id === studentScope)?.name) || '').replace(/^حلقة\s*:?\s*/, '')})`
                                        : '(الكل)'
                            }
                        </h1>
                        <p className="text-slate-500 font-medium text-sm sm:text-base lg:text-lg">{title}</p>
                    </div>
                    {halaqaLogo ? (
                        <img src={halaqaLogo} alt="شعار الحلقة" className="w-16 h-16 sm:w-24 sm:h-24 object-contain shadow-sm rounded-xl" />
                    ) : (
                        <img src="/logo-text.png" alt="شعار منصة مُعين" className="h-10 sm:h-14 object-contain" />
                    )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4 mb-5 sm:mb-8 print:grid-cols-4">
                    <div className="bg-white px-3 py-3 sm:px-6 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-emerald-600">
                        <span className="text-slate-400 text-xs font-bold mb-1">حاضر</span>
                        <span className="text-xl sm:text-2xl font-black">{stats.present}</span>
                    </div>
                    <div className="bg-white px-3 py-3 sm:px-6 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-amber-500">
                        <span className="text-slate-400 text-xs font-bold mb-1">متأخر</span>
                        <span className="text-xl sm:text-2xl font-black">{stats.late}</span>
                    </div>
                    <div className="bg-white px-3 py-3 sm:px-6 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-rose-500">
                        <span className="text-slate-400 text-xs font-bold mb-1">غياب بدون عذر</span>
                        <span className="text-xl sm:text-2xl font-black">{stats.absentUnexcused}</span>
                    </div>
                    <div className="bg-white px-3 py-3 sm:px-6 sm:py-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center print:border-slate-300 print:bg-white text-orange-500">
                        <span className="text-slate-400 text-xs font-bold mb-1">غياب بعذر</span>
                        <span className="text-xl sm:text-2xl font-black">{stats.absentExcused}</span>
                    </div>
                </div>
                {mobileViewMode === 'cards' && (
                    <div className="md:hidden print:hidden">
                        <AttendanceLegend />
                        {scopedStudents.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-sm font-bold text-slate-400">
                                لا يوجد طلاب لعرضهم في هذا النطاق
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {scopedStudents.map((student) => (
                                    <AttendanceReportCard
                                        key={student.id}
                                        student={student}
                                        dateRange={dateRange}
                                        getStatus={getStatus}
                                        type={type}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                )}
                <div className={mobileViewMode === 'cards' ? 'hidden md:block print:block' : 'block'}>
                    <div className="md:hidden print:hidden text-[11px] font-bold text-slate-500 mb-2 flex items-center gap-1.5">
                        <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                        </svg>
                        <span>اسحب الجدول أفقياً لاستعراض جميع الأيام</span>
                    </div>
{(() => {
                    const chunkSize = 8;
                    const chunks = [];
                    for (let i = 0; i < dateRange.length; i += chunkSize) {
                        chunks.push(dateRange.slice(i, i + chunkSize));
                    }

                    return chunks.map((chunk, chunkIndex) => (
                        <div key={chunkIndex} className={`bg-white rounded-2xl sm:rounded-[1.5rem] shadow-xl shadow-slate-200/50 overflow-hidden border border-slate-100 mb-5 sm:mb-8 print:shadow-none print:rounded-none print:border-0 ${chunkIndex > 0 ? 'print:break-before-page' : ''}`}>
                            <div className="overflow-x-auto">
                                <table className="w-full border-collapse text-sm">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-100 print:bg-slate-100 print:border-slate-300">
                                            <th className="p-3 sm:p-4 font-black text-slate-600 text-right min-w-[140px] sm:min-w-[200px] sticky right-0 bg-slate-50 z-10 shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)] sm:shadow-none print:static print:shadow-none">الطالب</th>
                                            {chunk.map(d => (
                                                <th key={d.iso} className="p-3 font-bold text-slate-500 text-center border-l border-slate-50 last:border-0 print:border-slate-200">
                                                    <div className="flex flex-col min-w-[3rem]">
                                                        <span className="text-xs text-slate-400">{d.display.split(' ').slice(0, -1).join(' ')}</span>
                                                        <span className="text-lg text-slate-700 font-bold">{d.display.split(' ').slice(-1)}</span>
                                                    </div>
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {scopedStudents.map((student, idx) => (
                                            <tr key={student.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}>
                                                <td className={`p-3 sm:p-4 font-bold text-slate-800 border-l border-slate-100 sticky right-0 z-10 print:static print:bg-transparent print:border-slate-200 shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)] sm:shadow-none print:shadow-none ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}`}>
                                                    {student.name}
                                                </td>
                                                {chunk.map(d => {
                                                    const status = getStatus(student.id, d.iso);
                                                    const statusType = typeof status === 'object' ? status.type : status;
                                                    const display = getStatusDisplay(statusType);
                                                    return (
                                                        <td key={d.iso} className={`p-2 text-center border-l border-slate-100 print:border-slate-200 relative ${display.bg}`}>
                                                            <div className="flex justify-center items-center h-full min-h-[40px]">
                                                                {statusType === 'HOLIDAY' ? (
                                                                    idx === 0 ? (
                                                                        <div className="absolute inset-0 flex items-center justify-center z-20" style={{ height: `${scopedStudents.length * 56}px`, width: '100%' }}>
                                                                            <span className="whitespace-nowrap font-black text-slate-700 text-lg uppercase tracking-widest" style={{ transform: 'rotate(-90deg)' }}>{status.name}</span>
                                                                        </div>
                                                                    ) : null
                                                                ) : display.icon}
                                                            </div>
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ));
                })()}
                </div>
            </div>
            <style jsx global>{`
                @media print {
                    @page { size: landscape; margin: 0.5cm; }
                    .no-print { display: none !important; }
                    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; background: white; }
                }
            `}</style>
        </div>
    );
}

export default function TeacherAttendanceReport() {
    return (
        <Suspense fallback={<LoadingScreen message="جاري التحميل..." />}>
            <TeacherAttendanceReportContent />
        </Suspense>
    );
}
