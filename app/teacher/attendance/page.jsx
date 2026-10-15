'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { FiCalendar } from 'react-icons/fi';
import Navbar from '../../components/Navbar';
import { formatHijri } from '../../utils/dateUtils';
import LoadingScreen from '../../components/LoadingScreen';
import BackButton from '../../components/BackButton';

export default function AttendancePage() {
    const router = useRouter();
    const [students, setStudents] = useState([]);
    const [attendance, setAttendance] = useState({}); // { studentId: status }
    const [initialAttendance, setInitialAttendance] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [user, setUser] = useState(null);
    const [holidays, setHolidays] = useState([]);

    // Custom Criteria States
    const [viewMode, setViewMode] = useState('ATTENDANCE'); // 'ATTENDANCE' | 'CUSTOM'
    const [halaqaCriteria, setHalaqaCriteria] = useState([]);
    const [customResults, setCustomResults] = useState({}); // { studentId: { c1: true, c2: false } }
    const [initialCustomResults, setInitialCustomResults] = useState({});

    // Scoped merged Halaqa states
    const [primaryHalaqaId, setPrimaryHalaqaId] = useState(null);
    const [mergedHalaqas, setMergedHalaqas] = useState([]);
    const [activeTab, setActiveTab] = useState('my'); // 'my' | <halaqaId>

    const getFirstName = (fullName) => {
        if (!fullName) return '';
        return fullName.trim().split(/\s+/)[0];
    };

    const teacherName = user ? `أهلًا ${getFirstName(user.name)} 👋` : 'أهلًا 👋';

    // Helper: Generate PDF Report
    const openReport = (type) => { // type = 'week' | 'month'
        const url = `/teacher/attendance/report?type=${type}&date=${date}`;
        toast.success(type === 'week' ? 'جاري فتح التقرير الأسبوعي...' : 'جاري فتح التقرير الشهري...', { icon: '📄' });
        window.open(url, '_blank');
    };

    // Get user from localStorage on mount
    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        }
    }, []);

    // Initial Fetch of Students
    useEffect(() => {
        const fetchStudents = async () => {
            if (!user) return;

            setLoading(true);
            try {
                let currentTeacherHalaqaId = null;

                const halaqasRes = await fetch(`/api/halaqas?teacherId=${user.id}`, { cache: 'no-store' });
                if (halaqasRes.ok) {
                    const myHalaqas = await halaqasRes.json();
                    if (myHalaqas.length > 0) {
                        const primaryHalaqa = myHalaqas[0];
                        currentTeacherHalaqaId = primaryHalaqa.id;
                        setPrimaryHalaqaId(primaryHalaqa.id);
                        
                        if (primaryHalaqa.customCriteria) {
                            try {
                                const parsed = typeof primaryHalaqa.customCriteria === 'string' 
                                    ? JSON.parse(primaryHalaqa.customCriteria) 
                                    : primaryHalaqa.customCriteria;
                                setHalaqaCriteria(Array.isArray(parsed) ? parsed : []);
                            } catch (e) {
                                setHalaqaCriteria([]);
                            }
                        }

                        // Fetch merged halaqas
                        const mergedRes = await fetch(`/api/halaqas/${primaryHalaqa.id}/merged-students`, { cache: 'no-store' });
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

                let url = '/api/students';
                if (currentTeacherHalaqaId) {
                    url += `?halaqaId=${currentTeacherHalaqaId}`;
                }

                const response = await fetch(url);
                const data = await response.json();
                setStudents(data);

                // After getting students, fetch attendance for today
                fetchAttendanceForDate(date, data);
            } catch (error) {
                console.error("Error fetching students:", error);
                toast.error("فشل تحميل قائمة الطلاب");
            } finally {
                setLoading(false);
            }
        };
        fetchStudents();
    }, [user]);

    useEffect(() => {
        const loadAll = async () => {
            if (students.length > 0) {
                const fetchedHolidays = await fetchHolidays();
                fetchAttendanceForDate(date, students, fetchedHolidays);
            }
        };
        loadAll();
    }, [date, students.length]);

    const fetchHolidays = async () => {
        try {
            const res = await fetch('/api/holidays');
            if (res.ok) {
                const data = await res.json();
                setHolidays(data);
                return data;
            }
        } catch (error) { }
        return [];
    };

    const isHoliday = holidays.some(h => {
        const start = new Date(h.startDate).toISOString().split('T')[0];
        const end = new Date(h.endDate).toISOString().split('T')[0];
        const isInRange = date >= start && date <= end;
        const isRelevant = !h.halaqaId || students.some(s => s.halaqaId === h.halaqaId);
        return isInRange && isRelevant;
    });

    const currentHoliday = holidays.find(h => {
        const start = new Date(h.startDate).toISOString().split('T')[0];
        const end = new Date(h.endDate).toISOString().split('T')[0];
        const isInRange = date >= start && date <= end;
        const isRelevant = !h.halaqaId || students.some(s => s.halaqaId === h.halaqaId);
        return isInRange && isRelevant;
    });

    const fetchAttendanceForDate = async (selectedDate, currentStudents, providedHolidays) => {
        try {
            const hList = providedHolidays || holidays;
            const isDateHoliday = hList.some(h => {
                const start = new Date(h.startDate).toISOString().split('T')[0];
                const end = new Date(h.endDate).toISOString().split('T')[0];
                return selectedDate >= start && selectedDate <= end;
            });

            const response = await fetch(`/api/attendance?date=${selectedDate}`, { cache: 'no-store' });
            if (response.ok) {
                const data = await response.json();

                // Map existing records
                const newMap = {};
                const newCustomMap = {};

                // Default based on holiday status
                const defaultStatus = isDateHoliday ? 'HOLIDAY' : 'NONE';
                currentStudents.forEach(s => {
                    newMap[s.id] = defaultStatus;
                    newCustomMap[s.id] = {};
                });

                data.forEach(record => {
                    newMap[record.studentId] = record.status;
                    if (record.customResults) {
                        try {
                            newCustomMap[record.studentId] = typeof record.customResults === 'string' 
                                ? JSON.parse(record.customResults) 
                                : record.customResults;
                        } catch (e) {}
                    }
                });

                setAttendance(newMap);
                setInitialAttendance({...newMap});
                setCustomResults(newCustomMap);
                setInitialCustomResults(JSON.parse(JSON.stringify(newCustomMap)));
            }
        } catch (e) {
            console.error(e);
            toast.error("فشل تحميل بيانات الحضور");
        }
    };

    const handleStatusChange = (studentId, status) => {
        setAttendance(prev => {
            if (prev[studentId] === status) {
                return { ...prev, [studentId]: 'NONE' };
            }
            return { ...prev, [studentId]: status };
        });
    };

    const handleCustomChange = (studentId, criterionId) => {
        setCustomResults(prev => {
            const studentResults = prev[studentId] || {};
            return {
                ...prev,
                [studentId]: {
                    ...studentResults,
                    [criterionId]: !studentResults[criterionId]
                }
            };
        });

        // If attendance was not yet set, default to PRESENT when giving a custom assessment
        setAttendance(prev => {
            if (!prev[studentId] || prev[studentId] === 'NONE') {
                return { ...prev, [studentId]: 'PRESENT' };
            }
            return prev;
        });
    };

    const toggleAllPresent = () => {
        const newAttendance = { ...attendance };
        if (allPresent) {
            displayedStudents.forEach(student => {
                newAttendance[student.id] = 'NONE';
            });
        } else {
            displayedStudents.forEach(student => {
                newAttendance[student.id] = 'PRESENT';
            });
        }
        setAttendance(newAttendance);
    };

    const toggleAllLate = () => {
        const newAttendance = { ...attendance };
        if (allLate) {
            displayedStudents.forEach(student => {
                newAttendance[student.id] = 'NONE';
            });
        } else {
            displayedStudents.forEach(student => {
                newAttendance[student.id] = 'LATE';
            });
        }
        setAttendance(newAttendance);
    };

    const toggleAllCustom = () => {
        const newResults = { ...customResults };
        const newAttendance = { ...attendance };
        if (allCustom) {
            displayedStudents.forEach(student => {
                const current = newResults[student.id] || {};
                const updated = { ...current };
                halaqaCriteria.forEach(c => updated[c.id] = false);
                newResults[student.id] = updated;
            });
        } else {
            displayedStudents.forEach(student => {
                const current = newResults[student.id] || {};
                const updated = { ...current };
                halaqaCriteria.forEach(c => updated[c.id] = true);
                newResults[student.id] = updated;
                if (!newAttendance[student.id] || newAttendance[student.id] === 'NONE') {
                    newAttendance[student.id] = 'PRESENT';
                }
            });
            setAttendance(newAttendance);
        }
        setCustomResults(newResults);
    };

    const saveAttendance = async () => {
        setSaving(true);
        try {
            const attendanceData = Object.entries(attendance)
                .filter(([id, status]) => status !== 'HOLIDAY')
                .map(([id, status]) => {
                    const sCustom = customResults[id] || {};
                    const hasActiveCustom = Object.values(sCustom).some(Boolean);
                    let finalStatus = status;
                    if ((!finalStatus || finalStatus === 'NONE') && hasActiveCustom) {
                        finalStatus = 'PRESENT';
                    }
                    return {
                        studentId: parseInt(id),
                        status: finalStatus === 'NONE' ? null : finalStatus,
                        customResults: sCustom,
                        date
                    };
                });

            const response = await fetch('/api/attendance', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ attendanceData })
            });

            if (response.ok) {
                // Auto points logic
                try {
                    let settings = null;
                    if (primaryHalaqaId) {
                        const settingsRes = await fetch(`/api/auto-points/settings?halaqaId=${primaryHalaqaId}`);
                        if (settingsRes.ok) {
                            settings = await settingsRes.json();
                        }
                    }

                    const autoPointsToCreate = [];

                    // 1. Regular Attendance points (if settings.isActive is true)
                    if (settings && settings.isActive) {
                        Object.entries(attendance).forEach(([id, status]) => {
                            const initialStatus = initialAttendance[id];
                            if (status !== initialStatus && status !== 'HOLIDAY' && status !== 'NONE') {
                                let amount = 0;
                                let reason = '';
                                if (status === 'PRESENT') { amount = settings.presentPoints; reason = 'حضور'; }
                                else if (status === 'LATE') { amount = settings.latePoints; reason = 'تأخر'; }
                                else if (status === 'ABSENT') { amount = settings.absentPoints; reason = 'غياب'; }
                                
                                if (amount !== 0) {
                                    autoPointsToCreate.push({
                                        studentId: parseInt(id),
                                        amount,
                                        reason: `رصد آلي (${reason})`,
                                        teacherId: user.id,
                                        createdAt: date ? new Date(date).toISOString() : new Date().toISOString()
                                    });
                                }
                            }
                        });
                    }

                    // 2. Custom Criteria Points (independent of settings.isActive - always awarded when checked)
                    if (halaqaCriteria.length > 0) {
                        const pointDateStr = date ? new Date(date).toISOString() : new Date().toISOString();
                        Object.entries(customResults).forEach(([id, cResults]) => {
                            const status = attendance[id];
                            if (status === 'HOLIDAY') return;

                            const iResults = initialCustomResults[id] || {};
                            
                            halaqaCriteria.forEach(crit => {
                                const isChecked = !!cResults?.[crit.id];
                                const wasChecked = !!iResults?.[crit.id];
                                
                                // Only award points if it was just checked (not checked before)
                                if (isChecked && !wasChecked && crit.points > 0) {
                                    autoPointsToCreate.push({
                                        studentId: parseInt(id),
                                        amount: crit.points,
                                        reason: `تقييم مخصص (${crit.name})`,
                                        teacherId: user.id,
                                        createdAt: pointDateStr
                                    });
                                }
                            });
                        });
                    }

                    if (autoPointsToCreate.length > 0) {
                        await fetch('/api/auto-points', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ points: autoPointsToCreate })
                        });
                    }
                } catch (e) { console.error('Auto points error:', e); }

                toast.success('تم تسجيل الحضور بنجاح');
                router.refresh(); // Purge Next.js client cache
                setTimeout(() => router.push('/teacher'), 1000); // Wait a bit for toast
            } else {
                const errData = await response.json();
                throw new Error(errData.error || 'Failed to save');
            }
        } catch (error) {
            console.error('Save Error:', error);
            toast.error(error.message || 'حدث خطأ أثناء الحفظ');
        } finally {
            setSaving(false);
        }
    };

    const displayedStudents = students.filter(student => {
        if (!primaryHalaqaId) return true;
        return activeTab === 'my'
            ? student.halaqaId === primaryHalaqaId
            : student.halaqaId === activeTab;
    });

    const hasAnySelection = displayedStudents.some(s => {
        const st = attendance[s.id];
        const hasCustom = customResults[s.id] && Object.values(customResults[s.id]).some(Boolean);
        return (st && st !== 'NONE' && st !== 'HOLIDAY') || hasCustom;
    });

    const allPresent = displayedStudents.length > 0 && displayedStudents.every(s => attendance[s.id] === 'PRESENT');
    const allLate = displayedStudents.length > 0 && displayedStudents.every(s => attendance[s.id] === 'LATE');
    const allCustom = displayedStudents.length > 0 && halaqaCriteria.length > 0 && displayedStudents.every(s => 
        halaqaCriteria.every(c => customResults[s.id]?.[c.id])
    );

    if (loading) return <LoadingScreen message="جاري تحميل كشف الحضور..." />;

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 font-noto transition-colors duration-300 overflow-x-hidden">
            <Navbar userType="teacher" userName={teacherName} onLogout={() => router.push('/login')} />

            <main className="max-w-4xl mx-auto px-3 sm:px-4 pt-24 sm:pt-28 pb-12 w-full box-border">
                {/* Back Button */}
                <BackButton
                    href="/teacher"
                    text="عودة للقائمة الرئيسية"
                    className="mb-6"
                />

                <div className="mb-8 space-y-4 sm:space-y-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-800 dark:text-white tracking-tight">كشف الحضور والغياب</h1>
                        <p className="text-slate-500 dark:text-slate-400 mt-1.5 text-xs sm:text-sm md:text-base">قم بتحديد حالة حضور الطلاب لهذا اليوم</p>
                    </div>

                    <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 sm:gap-4">
                        <style>{`
                            .custom-date-picker::-webkit-calendar-picker-indicator {
                                background-color: transparent;
                                padding: 5px;
                                cursor: pointer;
                                border-radius: 8px;
                                transition: all 0.3s ease;
                                opacity: 0.7;
                                margin-left: 0;
                                background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="%23059669" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" stroke-width="3" stroke="%23059669" stroke-linecap="round"/></svg>');
                            }
                            .custom-date-picker::-webkit-calendar-picker-indicator:hover {
                                opacity: 1;
                                background-color: rgba(52, 211, 153, 0.1);
                            }
                            .dark .custom-date-picker::-webkit-calendar-picker-indicator {
                                background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="%2334d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" stroke-width="3" stroke="%2334d399" stroke-linecap="round"/></svg>');
                            }
                        `}</style>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                            {/* Outer container for contrast */}
                            <div className="p-1 sm:p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 transition-all shadow-sm w-full md:w-auto">
                                {/* Inner container */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 sm:px-4 py-2 shadow-inner">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="text-slate-500 dark:text-slate-400 font-bold text-xs sm:text-sm shrink-0">التاريخ:</span>
                                        <div className="font-black text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm truncate">
                                            {formatHijri(date, 'long')}
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800/80 pt-1.5 sm:pt-0">
                                        <div className="hidden sm:block h-5 w-[2px] bg-slate-200 dark:bg-slate-700 mx-1"></div>
                                        <input
                                            type="date"
                                            value={date}
                                            onChange={(e) => setDate(e.target.value)}
                                            className="bg-transparent outline-none font-black text-xs sm:text-sm tracking-wider text-slate-800 dark:text-white cursor-pointer dark:[color-scheme:dark] custom-date-picker text-left w-full sm:w-auto"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex gap-2 w-full md:w-auto">
                            <button
                                onClick={() => openReport('week')}
                                className="flex-1 md:flex-none px-3 sm:px-5 py-2.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-xl font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/30 transition-all flex items-center justify-center gap-1.5 whitespace-nowrap text-xs sm:text-sm"
                            >
                                <span>📄</span>
                                <span>تقرير أسبوعي</span>
                            </button>
                            <button
                                onClick={() => openReport('month')}
                                className="flex-1 md:flex-none px-3 sm:px-5 py-2.5 bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 rounded-xl font-bold hover:bg-purple-100 dark:hover:bg-purple-900/30 transition-all flex items-center justify-center gap-1.5 whitespace-nowrap text-xs sm:text-sm"
                            >
                                <span>📊</span>
                                <span>تقرير شهري</span>
                            </button>
                        </div>
                    </div>
                </div>

                {isHoliday && (
                    <div className="mb-8 p-4 sm:p-6 bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-200 dark:border-amber-800 rounded-2xl sm:rounded-[2rem] flex items-center gap-3 sm:gap-4 animate-pulse">
                        <span className="p-2.5 sm:p-3 bg-amber-100 dark:bg-amber-900/40 rounded-xl sm:rounded-2xl shrink-0">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-6 h-6 sm:w-8 sm:h-8 text-amber-600 dark:text-amber-400">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
                            </svg>
                        </span>
                        <div>
                            <h3 className="text-base sm:text-xl font-black text-amber-800 dark:text-amber-400">إجازة رسمية: {currentHoliday.name}</h3>
                            <p className="text-amber-600 dark:text-amber-500 font-bold text-xs sm:text-sm">تم إيقاف التحضير لهذا اليوم لوجود إجازة مجدولة.</p>
                        </div>
                    </div>
                )}

                {mergedHalaqas.length > 0 && (
                    <div className="flex bg-slate-100 dark:bg-slate-900/50 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs mb-6 w-full sm:max-w-md mx-auto overflow-x-auto gap-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                        <button
                            onClick={() => setActiveTab('my')}
                            className={`flex-1 min-w-[80px] px-3 py-2 rounded-lg font-black transition-all whitespace-nowrap text-center ${activeTab === 'my' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 dark:text-slate-500 hover:text-slate-700'}`}
                        >
                            👥 طلابي
                        </button>
                        {mergedHalaqas.map(h => {
                            const cleanName = h.name.replace(/^حلقة\s*:?\s*/, '');
                            return (
                                <button
                                    key={h.id}
                                    onClick={() => setActiveTab(h.id)}
                                    className={`flex-1 min-w-[120px] px-3 py-2 rounded-lg font-black transition-all whitespace-nowrap text-center ${activeTab === h.id ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 dark:text-slate-500 hover:text-slate-700'}`}
                                >
                                    👥 طلاب {cleanName}
                                </button>
                            );
                        })}
                    </div>
                )}

                <div className={`premium-glass rounded-2xl sm:rounded-[2.5rem] shadow-xl shadow-slate-200/50 dark:shadow-none overflow-hidden border border-white/20 dark:border-slate-800/50 ${isHoliday ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                    <div className="overflow-x-auto custom-scrollbar p-1 md:p-2">
                        <table className="w-full text-right border-collapse min-w-[310px] md:min-w-[600px]">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700">
                                    <th className="px-3 py-3 sm:px-6 sm:py-4 font-black text-slate-400 text-xs sm:text-sm uppercase tracking-wider whitespace-nowrap">اسم الطالب</th>
                                    <th className="px-3 py-3 sm:px-6 sm:py-4 font-black text-slate-400 text-xs sm:text-sm uppercase tracking-wider text-center whitespace-nowrap">
                                        {viewMode === 'ATTENDANCE' ? 'حالة الحضور' : 'معايير التقييم المخصصة'}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50 dark:divide-slate-700/50">
                                {displayedStudents.map((student) => (
                                    <tr key={student.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                                        <td className="px-3 py-2.5 sm:px-6 sm:py-4">
                                            <div className="font-bold text-slate-700 dark:text-slate-200 text-sm sm:text-base leading-snug">{student.name}</div>
                                            <div className="text-slate-400 text-[11px] sm:text-xs mt-0.5 whitespace-nowrap">محفوظات: {student.juzCount} جزء</div>
                                        </td>
                                        <td className="px-2 py-2.5 sm:px-6 sm:py-4">
                                            <div className="flex items-center justify-center gap-1 sm:gap-2">
                                                {viewMode === 'ATTENDANCE' ? (
                                                    [
                                                        { id: 'PRESENT', label: 'حاضر', color: 'bg-emerald-500', shadow: 'shadow-emerald-200' },
                                                        { id: 'LATE', label: 'متأخر', color: 'bg-amber-400', shadow: 'shadow-amber-200' },
                                                        { id: 'ABSENT_EXCUSED', label: 'بعذر', color: 'bg-orange-500', shadow: 'shadow-orange-200' },
                                                        { id: 'ABSENT_UNEXCUSED', label: 'غياب', color: 'bg-rose-500', shadow: 'shadow-rose-200' }
                                                    ].map((status) => (
                                                        <button
                                                            key={status.id}
                                                            onClick={() => handleStatusChange(student.id, status.id)}
                                                            className={`
                                                                px-2 py-1.5 sm:px-3 sm:py-2 rounded-lg sm:rounded-xl font-bold text-[11px] sm:text-xs transition-all whitespace-nowrap flex-1 sm:flex-none
                                                                ${attendance[student.id] === status.id
                                                                    ? `${status.color} text-white shadow-md ${status.shadow}`
                                                                    : 'bg-slate-100 dark:bg-slate-700 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600'
                                                                }
                                                            `}
                                                        >
                                                            {status.label}
                                                        </button>
                                                    ))
                                                ) : (
                                                    halaqaCriteria.map((criterion) => {
                                                        const isChecked = customResults[student.id]?.[criterion.id];
                                                        return (
                                                            <button
                                                                key={criterion.id}
                                                                onClick={() => handleCustomChange(student.id, criterion.id)}
                                                                className={`
                                                                    flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl font-bold text-xs transition-all flex-1 sm:flex-none min-w-[65px]
                                                                    ${isChecked 
                                                                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-200 dark:shadow-none' 
                                                                        : 'bg-slate-100 dark:bg-slate-700/50 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600'
                                                                    }
                                                                `}
                                                            >
                                                                <span className="text-base sm:text-lg mb-0.5">{criterion.icon}</span>
                                                                <span className="text-[11px] sm:text-xs truncate max-w-[80px]">{criterion.name}</span>
                                                            </button>
                                                        );
                                                    })
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="sticky bottom-3 sm:bottom-6 mt-6 sm:mt-8 p-2.5 sm:p-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700 shadow-2xl rounded-2xl sm:rounded-3xl flex justify-center items-center gap-2 sm:gap-4 z-40 w-full max-w-full box-border">
                    {halaqaCriteria.length > 0 && viewMode === 'CUSTOM' ? (
                        <div className="flex gap-2 flex-1 sm:flex-none">
                            <button
                                onClick={toggleAllCustom}
                                disabled={isHoliday}
                                className={`px-2 py-2.5 sm:px-5 sm:py-3 rounded-xl sm:rounded-2xl font-black text-xs sm:text-base transition-all flex items-center justify-center gap-1 sm:gap-2 shadow-sm disabled:opacity-50 flex-1 sm:flex-none sm:w-auto ${allCustom
                                        ? 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/30'
                                        : 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/30'
                                    }`}
                            >
                                <span>{allCustom ? '❌' : '🌟'}</span>
                                <span className="hidden sm:inline">{allCustom ? 'إلغاء التحديد' : 'تحديد الكل'}</span>
                                <span className="sm:hidden">{allCustom ? 'إلغاء' : 'تحديد'}</span>
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={toggleAllLate}
                            disabled={isHoliday}
                            className={`px-2 py-2.5 sm:px-5 sm:py-3 rounded-xl sm:rounded-2xl font-black text-xs sm:text-base transition-all flex items-center justify-center gap-1 sm:gap-2 shadow-sm disabled:opacity-50 flex-1 sm:flex-none sm:w-auto ${allLate
                                    ? 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/30'
                                    : 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/30'
                                }`}
                        >
                            <span>{allLate ? '❌' : '⏱️'}</span>
                            <span className="hidden sm:inline">{allLate ? 'إلغاء التأخير' : 'تأخير الكل'}</span>
                            <span className="sm:hidden">{allLate ? 'إلغاء' : 'تأخير'}</span>
                        </button>
                    )}
                    
                    {halaqaCriteria.length > 0 && viewMode === 'CUSTOM' ? null : (
                        <button
                            onClick={toggleAllPresent}
                            disabled={isHoliday}
                            className={`px-2 py-2.5 sm:px-5 sm:py-3 rounded-xl sm:rounded-2xl font-black text-xs sm:text-base transition-all flex items-center justify-center gap-1 sm:gap-2 shadow-sm disabled:opacity-50 flex-1 sm:flex-none sm:w-auto ${allPresent
                                    ? 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/30'
                                    : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/30'
                                }`}
                        >
                            <span>{allPresent ? '❌' : '✅'}</span>
                            <span className="hidden sm:inline">{allPresent ? 'إلغاء الحضور' : 'تحضير الكل'}</span>
                            <span className="sm:hidden">{allPresent ? 'إلغاء' : 'حضور'}</span>
                        </button>
                    )}
                    <button
                        onClick={saveAttendance}
                        disabled={saving || isHoliday}
                        className={`px-3 py-2.5 sm:px-8 sm:py-3 text-white rounded-xl sm:rounded-2xl font-black text-xs sm:text-base transition-all duration-300 ease-out active:scale-95 disabled:opacity-50 flex-1 sm:flex-none whitespace-nowrap ${hasAnySelection
                                ? 'bg-emerald-600 shadow-xl shadow-emerald-500/40 sm:hover:bg-emerald-700 sm:hover:-translate-y-1 ring-4 ring-emerald-500/30 sm:scale-105'
                                : 'bg-emerald-500/90 sm:hover:bg-emerald-500 shadow-sm ring-0 ring-transparent scale-100 translate-y-0'
                            }`}
                    >
                        {saving ? (
                            <span className="inline-flex items-center justify-center gap-1.5">
                                <svg className="animate-spin h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                                </svg>
                                <span>جاري الحفظ...</span>
                            </span>
                        ) : (isHoliday ? 'التحضير مغلق' : 'حفظ الكشف النهائي')}
                    </button>
                </div>

                {/* Floating Button for Custom Criteria Toggle */}
                {halaqaCriteria.length > 0 && (
                    <button
                        onClick={() => setViewMode(viewMode === 'ATTENDANCE' ? 'CUSTOM' : 'ATTENDANCE')}
                        className={`fixed bottom-[100px] md:bottom-10 right-6 md:right-10 w-14 h-14 rounded-full shadow-2xl flex items-center justify-center text-3xl transition-all hover:scale-110 active:scale-95 z-50 animate-bounce-slow
                            ${viewMode === 'CUSTOM' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-800 text-indigo-500 border-2 border-indigo-100 dark:border-indigo-900'}`}
                        title="تغيير واجهة التقييم"
                    >
                        {viewMode === 'CUSTOM' ? '📝' : '🌟'}
                    </button>
                )}
            </main>
        </div>
    );
}
