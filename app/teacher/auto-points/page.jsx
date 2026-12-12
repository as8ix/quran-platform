'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import { useTheme } from '../../components/ThemeProvider';
import LoadingScreen from '../../components/LoadingScreen';
import BackButton from '../../components/BackButton';
import PlanLockScreen from '../../components/PlanLockScreen';
import { toast } from 'react-hot-toast';

export default function AutoPointsPage() {
    const router = useRouter();
    const { isDarkMode, mounted } = useTheme();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [subscription, setSubscription] = useState(null);
    const [activeTab, setActiveTab] = useState('leaderboard'); // leaderboard, history, settings

    // Data states
    const [halaqas, setHalaqas] = useState([]);
    const [selectedHalaqa, setSelectedHalaqa] = useState('');
    const [settings, setSettings] = useState({
        presentPoints: 1, latePoints: 0, absentPoints: -1, hifzPoints: 2, murajaahPoints: 1, doubleMurajaahIfHifzLocked: false, isActive: false, isMergedWithPoints: false, customCriteria: []
    });
    const [leaderboard, setLeaderboard] = useState([]);
    const [history, setHistory] = useState([]);
    const [historySearch, setHistorySearch] = useState('');
    const [historyTypeFilter, setHistoryTypeFilter] = useState('all');
    // Date filter for history log
    const [historyStartDate, setHistoryStartDate] = useState('');
    const [historyEndDate, setHistoryEndDate] = useState('');
    const [showHistoryCalendar, setShowHistoryCalendar] = useState(false);
    const [histCalYear, setHistCalYear] = useState(() => new Date().getFullYear());
    const [histCalMonth, setHistCalMonth] = useState(() => new Date().getMonth());
    const [isSaving, setIsSaving] = useState(false);
    const [isResetting, setIsResetting] = useState(false);
    const [showResetConfirm, setShowResetConfirm] = useState(false);
    const [resetMode, setResetMode] = useState('all'); // 'all' | 'from_date' | 'before_date'
    const [resetDateTime, setResetDateTime] = useState(() => {
        const now = new Date();
        const offset = now.getTimezoneOffset() * 60000;
        return new Date(now.getTime() - offset).toISOString().slice(0, 16);
    });

    // Date filter for leaderboard - custom calendar picker
    const [lbStartDate, setLbStartDate] = useState('');
    const [lbEndDate, setLbEndDate] = useState('');
    const [showLbCalendar, setShowLbCalendar] = useState(false);
    const [lbSelectedTypes, setLbSelectedTypes] = useState([]);
    const [showLbTypeDropdown, setShowLbTypeDropdown] = useState(false);
    const [showHalaqaDropdown, setShowHalaqaDropdown] = useState(false);
    const halaqaDropdownRef = useRef(null);
    const [lbCalYear, setLbCalYear] = useState(() => new Date().getFullYear());
    const [lbCalMonth, setLbCalMonth] = useState(() => new Date().getMonth());

    const POINT_TYPES = [
        { id: 'positive', label: 'نقاط موجبة', icon: '➕' },
        { id: 'negative', label: 'نقاط سالبة', icon: '➖' },
        { id: 'attendance', label: 'حضور', icon: '✅' },
        { id: 'late', label: 'تأخر', icon: '⏰' },
        { id: 'absent', label: 'غياب', icon: '❌' },
        { id: 'hifz', label: 'حفظ', icon: '📖' },
        { id: 'murajaah', label: 'مراجعة', icon: '🔄' },
    ];

    const G_MONTHS_AR = [
        'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
        'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
    ];

    const generateCalendarDays = (year, month) => {
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const startDayOfWeek = new Date(year, month, 1).getDay();
        const daysInPrevMonth = new Date(year, month, 0).getDate();
        const grid = [];
        for (let i = startDayOfWeek - 1; i >= 0; i--) {
            grid.push({ day: daysInPrevMonth - i, month: month === 0 ? 11 : month - 1, year: month === 0 ? year - 1 : year, isCurrentMonth: false });
        }
        for (let i = 1; i <= daysInMonth; i++) {
            grid.push({ day: i, month, year, isCurrentMonth: true });
        }
        const remainingSlots = 42 - grid.length;
        for (let i = 1; i <= remainingSlots; i++) {
            grid.push({ day: i, month: month === 11 ? 0 : month + 1, year: month === 11 ? year + 1 : year, isCurrentMonth: false });
        }
        return grid;
    };

    const handleLbDayClick = (dayObj) => {
        const dateStr = `${dayObj.year}-${String(dayObj.month + 1).padStart(2, '0')}-${String(dayObj.day).padStart(2, '0')}`;
        if (!lbStartDate || (lbStartDate && lbEndDate)) {
            setLbStartDate(dateStr);
            setLbEndDate('');
        } else {
            const start = new Date(lbStartDate);
            const clicked = new Date(dateStr);
            if (clicked < start) {
                setLbStartDate(dateStr);
                setLbEndDate('');
            } else {
                setLbEndDate(dateStr);
                setShowLbCalendar(false);
                // auto-fetch when range is complete
                fetchLeaderboard(lbStartDate, dateStr);
            }
        }
    };

    const lbPrevMonth = () => {
        if (lbCalMonth === 0) { setLbCalMonth(11); setLbCalYear(lbCalYear - 1); }
        else setLbCalMonth(lbCalMonth - 1);
    };
    const lbNextMonth = () => {
        if (lbCalMonth === 11) { setLbCalMonth(0); setLbCalYear(lbCalYear + 1); }
        else setLbCalMonth(lbCalMonth + 1);
    };

    const formatDateCompact = (dateStr) => {
        if (!dateStr) return '';
        const [y, m, d] = dateStr.split('-');
        return `${d}/${m}/${y}`;
    };

    const getHalaqaCustomCriteria = useCallback(() => {
        const currentHalaqaObj = halaqas.find(h => h.id.toString() === selectedHalaqa.toString()) || halaqas[0];
        let criteriaList = [];
        if (settings.customCriteria && Array.isArray(settings.customCriteria) && settings.customCriteria.length > 0) {
            criteriaList = [...settings.customCriteria];
        } else if (currentHalaqaObj?.customCriteria) {
            try {
                const parsed = typeof currentHalaqaObj.customCriteria === 'string'
                    ? JSON.parse(currentHalaqaObj.customCriteria)
                    : currentHalaqaObj.customCriteria;
                if (Array.isArray(parsed)) criteriaList = [...parsed];
            } catch (e) { }
        }

        const existingNames = new Set(criteriaList.map(c => c.name));
        history.forEach(item => {
            if (item.reason && item.reason.includes('تقييم مخصص (')) {
                const match = item.reason.match(/تقييم مخصص \(([^)]+)\)/);
                if (match && match[1]) {
                    const name = match[1].trim();
                    if (!existingNames.has(name)) {
                        existingNames.add(name);
                        criteriaList.push({ id: name, name, icon: '🌟' });
                    }
                }
            }
        });

        return criteriaList;
    }, [halaqas, selectedHalaqa, settings.customCriteria, history]);

    const halaqaCustomCriteriaList = getHalaqaCustomCriteria();

    useEffect(() => {
        const handleOutsideClick = (e) => {
            if (halaqaDropdownRef.current && !halaqaDropdownRef.current.contains(e.target)) {
                setShowHalaqaDropdown(false);
            }
            if (!e.target.closest('.lb-calendar-dropdown')) setShowLbCalendar(false);
            if (!e.target.closest('.lb-type-dropdown')) setShowLbTypeDropdown(false);
            if (!e.target.closest('.hist-calendar-dropdown')) setShowHistoryCalendar(false);
        };
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setShowHalaqaDropdown(false);
                setShowLbCalendar(false);
                setShowLbTypeDropdown(false);
                setShowHistoryCalendar(false);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('touchstart', handleOutsideClick);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('touchstart', handleOutsideClick);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    useEffect(() => {
        fetch('/api/subscription')
            .then(res => res.json())
            .then(data => {
                if (data?.subscription) setSubscription(data.subscription);
            })
            .catch(console.error);

        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            try {
                const parsedUser = JSON.parse(storedUser);
                setUser(parsedUser);
                fetchTeacherHalaqas(parsedUser.id);
            } catch (e) {
                console.error("Failed to parse user from local storage", e);
                localStorage.removeItem('user');
                router.push('/login');
            }
        } else {
            router.push('/login');
        }
    }, []);

    async function fetchTeacherHalaqas(teacherId) {
        try {
            const res = await fetch(`/api/halaqas?teacherId=${teacherId}&includeMerged=true`, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                setHalaqas(data);
                if (data.length > 0) {
                    const defaultHalaqa = data.find(h => !h.isMerged) || data[0];
                    setSelectedHalaqa(defaultHalaqa.id.toString());
                }
            }
        } catch (e) { console.error(e); }
        setLoading(false);
    };

    useEffect(() => {
        if (selectedHalaqa) {
            fetchSettings();
            if (activeTab === 'leaderboard') fetchLeaderboard();
            if (activeTab === 'history') fetchHistory();
        }
    }, [selectedHalaqa, activeTab]);

    async function fetchSettings() {
        const targetId = selectedHalaqa === 'all'
            ? (halaqas.find(h => !h.isMerged)?.id || halaqas[0]?.id)
            : selectedHalaqa;
        if (!targetId) return;

        try {
            const res = await fetch(`/api/auto-points/settings?halaqaId=${targetId}`);
            if (res.ok) {
                const data = await res.json();
                setSettings({
                    presentPoints: data.presentPoints ?? 1,
                    latePoints: data.latePoints ?? 0,
                    absentPoints: data.absentPoints ?? -1,
                    hifzPoints: data.hifzPoints ?? 2,
                    murajaahPoints: data.murajaahPoints ?? 1,
                    doubleMurajaahIfHifzLocked: data.doubleMurajaahIfHifzLocked ?? false,
                    isActive: data.isActive ?? false,
                    isMergedWithPoints: data.isMergedWithPoints ?? false,
                    customCriteria: data.customCriteria ?? [],
                });
            }
        } catch (e) { }
    };

    async function fetchLeaderboard(sDate = lbStartDate, eDate = lbEndDate, types = lbSelectedTypes) {
        try {
            let url = `/api/auto-points?aggregate=true`;
            if (selectedHalaqa === 'all') {
                const allIds = halaqas.map(h => h.id).join(',');
                url += `&halaqaIds=${allIds}`;
            } else {
                url += `&halaqaId=${selectedHalaqa}`;
            }
            if (sDate && eDate) {
                url += `&startDate=${sDate}&endDate=${eDate}`;
            }
            if (types.length > 0) {
                url += `&types=${types.join(',')}`;
            }
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                setLeaderboard(data);
            }
        } catch (e) { }
    };

    const handleApplyLbFilter = () => {
        fetchLeaderboard(lbStartDate, lbEndDate);
    };

    const handleClearLbFilter = () => {
        setLbStartDate('');
        setLbEndDate('');
        fetchLeaderboard('', '', lbSelectedTypes);
    };

    const toggleLbType = (typeId) => {
        setLbSelectedTypes(prev => {
            const newTypes = prev.includes(typeId)
                ? prev.filter(t => t !== typeId)
                : [...prev, typeId];
            fetchLeaderboard(lbStartDate, lbEndDate, newTypes);
            return newTypes;
        });
    };

    async function fetchHistory() {
        try {
            let url = `/api/auto-points?`;
            if (selectedHalaqa === 'all') {
                const allIds = halaqas.map(h => h.id).join(',');
                url += `halaqaIds=${allIds}`;
            } else {
                url += `halaqaId=${selectedHalaqa}`;
            }
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                setHistory(data);
            }
        } catch (e) { }
    };

    const handleSaveSettings = async () => {
        setIsSaving(true);
        const targetId = selectedHalaqa === 'all'
            ? (halaqas.find(h => !h.isMerged)?.id || halaqas[0]?.id)
            : selectedHalaqa;
        try {
            const res = await fetch('/api/auto-points/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ halaqaId: targetId, ...settings })
            });
            if (res.ok) {
                toast.success('تم حفظ إعدادات النقاط التلقائية بنجاح!');
            } else {
                toast.error('حدث خطأ أثناء الحفظ');
            }
        } catch (e) {
            toast.error('حدث خطأ في الاتصال');
        }
        setIsSaving(false);
    };

    const handleReset = async () => {
        if (selectedHalaqa === 'all') {
            toast.error('يرجى تحديد حلقة معينة لتصفير نقاطها');
            return;
        }
        setIsResetting(true);
        try {
            let url = `/api/auto-points?halaqaId=${selectedHalaqa}`;
            if (resetMode === 'from_date' && resetDateTime) {
                url += `&fromDate=${new Date(resetDateTime).toISOString()}`;
            } else if (resetMode === 'before_date' && resetDateTime) {
                url += `&toDate=${new Date(resetDateTime).toISOString()}`;
            }

            const res = await fetch(url, {
                method: 'DELETE'
            });
            if (res.ok) {
                const data = await res.json();
                toast.success(`تم تصفير ${data.deleted} نقطة بنجاح!`);
                if (activeTab === 'leaderboard') fetchLeaderboard();
                if (activeTab === 'history') fetchHistory();
            } else {
                toast.error('حدث خطأ أثناء التصفير');
            }
        } catch (e) {
            toast.error('حدث خطأ في الاتصال');
        }
        setIsResetting(false);
        setShowResetConfirm(false);
    };

    if (!mounted || loading) return <LoadingScreen />;

    if (subscription && subscription.plan === 'BASIC') {
        return (
            <PlanLockScreen
                plan="ADVANCED"
                featureTitle="نظام النقاط التلقائية 🤖"
                featureDescription="نظام النقاط التلقائي المتزامن مع تحضير الحفظ والمراجعة ومضاعفة نقاط الإنجاز متاح في الباقة المتقدمة وما فوق."
                backUrl="/teacher"
                backLabel="العودة للوحة المعلم"
                userType={user?.role === 'SUPERVISOR' ? 'supervisor' : 'teacher'}
                userName={user?.name}
            />
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 rtl font-noto pb-20">
            <Navbar userType={user?.role === 'SUPERVISOR' ? 'supervisor' : 'teacher'} userName={user?.name} />

            <main className="max-w-4xl mx-auto px-4 pt-24">
                <BackButton href="/teacher" text="العودة للرئيسية" className="mb-6" />

                <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-200/60 dark:border-slate-800 p-6 mb-8">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                        <div>
                            <div className="flex items-center gap-3">
                                <h1 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                                    🤖 نظام النقاط التلقائية (02)
                                </h1>
                                <span className={`text-xs font-black px-3 py-1 rounded-full ${settings.isMergedWithPoints
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                                    }`}>
                                    {settings.isMergedWithPoints ? '🪙 مدمج مع نظام النقاط' : '🔒 مستقل'}
                                </span>
                            </div>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1 font-medium">
                                {settings.isMergedWithPoints
                                    ? 'يتم رصد النقاط آلياً وتُدمج مباشرة في «نظام النقاط» العام شاملة جميع المعايير الإضافية.'
                                    : 'هذا النظام مستقل حالياً عن نظام النقاط العام. يمكنك تفعيل الدمج في أي وقت من تبويب الإعدادات.'}
                            </p>
                        </div>

                        {halaqas.length > 0 && (() => {
                            const currentHalaqa = halaqas.find(h => h.id.toString() === selectedHalaqa);
                            const hasMerged = halaqas.some(h => h.isMerged);

                            return (
                                <div ref={halaqaDropdownRef} className="halaqa-dropdown relative shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setShowHalaqaDropdown(!showHalaqaDropdown)}
                                        className="flex items-center gap-3 px-4 py-2.5 bg-slate-100/90 dark:bg-slate-800/90 hover:bg-slate-200/70 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 hover:border-indigo-500/50 dark:hover:border-indigo-500/50 rounded-2xl font-bold text-slate-800 dark:text-slate-100 shadow-sm hover:shadow transition-all outline-none cursor-pointer w-full sm:w-auto min-w-[220px] max-w-full justify-between backdrop-blur-md"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className="text-xs sm:text-sm font-black truncate text-right">
                                                {selectedHalaqa === 'all'
                                                    ? 'جميع الحلقات (شامل المدمجة)'
                                                    : (currentHalaqa?.name || 'اختر الحلقة')}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0 mr-2">
                                            {currentHalaqa?.isMerged && (
                                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60">
                                                    مدمجة
                                                </span>
                                            )}
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                strokeWidth={2.5}
                                                stroke="currentColor"
                                                className={`w-4 h-4 text-slate-400 dark:text-slate-500 transition-transform duration-200 ${showHalaqaDropdown ? 'rotate-180 text-indigo-500' : ''}`}
                                            >
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                                            </svg>
                                        </div>
                                    </button>

                                    {showHalaqaDropdown && (
                                        <div className="absolute left-0 mt-2 w-full min-w-[260px] sm:min-w-[320px] bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/90 rounded-2xl shadow-2xl z-50 overflow-hidden py-1.5 backdrop-blur-xl animate-fade-in select-none">
                                            <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                                                <span className="text-[11px] font-black text-slate-400 dark:text-slate-500">اختر الحلقة المعروضة</span>
                                                <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-full">
                                                    {hasMerged ? `${halaqas.length} حلقات` : `${halaqas.length} حلقة`}
                                                </span>
                                            </div>

                                            <div className="p-1.5 space-y-1 max-h-[300px] overflow-y-auto">
                                                {hasMerged && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedHalaqa('all');
                                                            setShowHalaqaDropdown(false);
                                                        }}
                                                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-right transition-all cursor-pointer ${selectedHalaqa === 'all'
                                                                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-black'
                                                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-bold'
                                                            }`}
                                                    >
                                                        <div className="flex-1 min-w-0">
                                                            <div className="text-xs sm:text-sm font-black truncate">جميع الحلقات (شامل المدمجة)</div>
                                                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-medium truncate">عرض مشترك لكافة الطلاب والنقاط</div>
                                                        </div>
                                                        {selectedHalaqa === 'all' && (
                                                            <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-black shrink-0">
                                                                ✓
                                                            </span>
                                                        )}
                                                    </button>
                                                )}

                                                {halaqas.map(h => {
                                                    const isSelected = selectedHalaqa === h.id.toString();
                                                    return (
                                                        <button
                                                            key={h.id}
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedHalaqa(h.id.toString());
                                                                setShowHalaqaDropdown(false);
                                                            }}
                                                            className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-right transition-all cursor-pointer ${isSelected
                                                                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-black'
                                                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-bold'
                                                                }`}
                                                        >
                                                            <div className="flex-1 min-w-0">
                                                                <div className="text-xs sm:text-sm font-black truncate">{h.name}</div>
                                                                <div className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                                                                    {h.isMerged ? 'حلقة شريكة مدمجة' : 'حلقتك الأساسية'}
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-2 shrink-0">
                                                                {h.isMerged && (
                                                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60">
                                                                        مدمجة
                                                                    </span>
                                                                )}
                                                                {isSelected && (
                                                                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-black">
                                                                        ✓
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}
                    </div>

                    {/* Tabs */}
                    <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl mb-8">
                        <button
                            onClick={() => setActiveTab('leaderboard')}
                            className={`flex-1 py-2.5 rounded-xl font-bold transition-all text-sm sm:text-base ${activeTab === 'leaderboard' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
                        >
                            🏆 لوحة الصدارة
                        </button>
                        <button
                            onClick={() => setActiveTab('history')}
                            className={`flex-1 py-2.5 rounded-xl font-bold transition-all text-sm sm:text-base ${activeTab === 'history' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
                        >
                            📜 سجل العمليات
                        </button>
                        <button
                            onClick={() => setActiveTab('settings')}
                            className={`flex-1 py-2.5 rounded-xl font-bold transition-all text-sm sm:text-base ${activeTab === 'settings' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
                        >
                            ⚙️ الإعدادات
                        </button>
                    </div>

                    {/* Content */}
                    {activeTab === 'settings' && (
                        <div className="space-y-6 animate-fade-in">
                            {selectedHalaqa === 'all' && (
                                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 text-amber-800 dark:text-amber-200 text-sm font-bold flex items-center gap-2">
                                    <span className="text-lg">💡</span>
                                    <span>
                                        أنت تستعرض حالياً إعدادات الحلقة الأساسية ({halaqas.find(h => !h.isMerged)?.name || halaqas[0]?.name}). لحفظ إعدادات حلقة مدمجة محددة، يرجى اختيارها من القائمة المنسدلة بالأعلى.
                                    </span>
                                </div>
                            )}
                            {/* تفعيل الرصد الآلي */}
                            {/* تفعيل الرصد الآلي */}
                            <div className="flex items-center justify-between gap-4 bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-bold text-slate-800 dark:text-white text-base sm:text-lg flex items-center gap-2">
                                        تفعيل النظام
                                    </h3>
                                    <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-1 leading-relaxed">
                                        عند تفعيل هذا الخيار سيتم رصد النقاط للطلاب بناءً على القيم المحددة بالأسفل تلقائياً.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={settings.isActive}
                                    onClick={() => setSettings({ ...settings, isActive: !settings.isActive })}
                                    dir="ltr"
                                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out focus:outline-none ${settings.isActive ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                                        }`}
                                >
                                    <span
                                        className={`pointer-events-none inline-block h-6 w-6 rounded-full bg-white shadow-md transform transition-transform duration-200 ease-in-out ${settings.isActive ? 'translate-x-5' : 'translate-x-0'
                                            }`}
                                    />
                                </button>
                            </div>

                            {/* خيار دمج النقاط مع نظام النقاط العام */}
                            <div className="flex items-center justify-between gap-4 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent dark:from-amber-500/20 dark:via-slate-800 dark:to-slate-800 p-4 sm:p-5 rounded-2xl border-2 border-amber-300 dark:border-amber-500/30 shadow-sm">
                                <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xl">🪙</span>
                                        <h3 className="font-black text-slate-800 dark:text-white text-base sm:text-lg">
                                            دمج النقاط مع «نظام النقاط»
                                        </h3>
                                        <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${settings.isMergedWithPoints
                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                                            : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                            }`}>
                                            {settings.isMergedWithPoints ? 'مفعل (مدمج)' : 'معطل (مستقل)'}
                                        </span>
                                    </div>
                                    <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm mt-1.5 leading-relaxed font-medium">
                                        عند تفعيل الدمج، ستصل جميع نقاط هذا النظام (الحضور والغياب، الحفظ والمراجعة، بالإضافة إلى <strong>جميع معايير التقييم الإضافية المخصصة</strong>) تلقائياً إلى «نظام النقاط» العام وتظهر في لوحة الصدارة ورصيد الطالب.
                                    </p>
                                    <p className="text-xs text-amber-700 dark:text-amber-400 font-bold mt-1">
                                        {settings.isMergedWithPoints
                                            ? '✅ الدمج مفعّل: تظهر كل النقاط التلقائية والمعايير الإضافية في نظام النقاط العام.'
                                            : '🔒 النظامان منفصلان: النقاط هنا مستقلة تماماً ولن تتدخل في نظام النقاط العام.'}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={settings.isMergedWithPoints}
                                    onClick={() => setSettings({ ...settings, isMergedWithPoints: !settings.isMergedWithPoints })}
                                    dir="ltr"
                                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out focus:outline-none ${settings.isMergedWithPoints ? 'bg-amber-500 shadow-md shadow-amber-500/30' : 'bg-slate-300 dark:bg-slate-700'
                                        }`}
                                >
                                    <span
                                        className={`pointer-events-none inline-block h-6 w-6 rounded-full bg-white shadow-md transform transition-transform duration-200 ease-in-out ${settings.isMergedWithPoints ? 'translate-x-5' : 'translate-x-0'
                                            }`}
                                    />
                                </button>
                            </div>

                            <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-2xl p-4 text-amber-800 dark:text-amber-300 text-sm font-medium">
                                قم بتحديد قيمة النقاط (سواء موجبة أو سالبة) لكل حدث. سيتم رصد هذه النقاط للطلاب في هذه الحلقة تلقائياً.
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-right border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-sm">
                                            <th className="py-3 px-4 font-bold">الحدث التلقائي</th>
                                            <th className="py-3 px-4 font-bold w-32">النقاط</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-emerald-600 dark:text-emerald-400">✅ الحضور (مبكر)</td>
                                            <td className="py-3 px-4">
                                                <input type="number" value={settings.presentPoints} onChange={e => setSettings({ ...settings, presentPoints: e.target.value })} className="w-20 bg-slate-100 dark:bg-slate-900 border-0 rounded-lg px-3 py-2 text-center font-bold text-slate-800 dark:text-white outline-none ring-2 ring-transparent focus:ring-indigo-500/50" />
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-amber-500 dark:text-amber-400">⏳ التأخر</td>
                                            <td className="py-3 px-4">
                                                <input type="number" value={settings.latePoints} onChange={e => setSettings({ ...settings, latePoints: e.target.value })} className="w-20 bg-slate-100 dark:bg-slate-900 border-0 rounded-lg px-3 py-2 text-center font-bold text-slate-800 dark:text-white outline-none ring-2 ring-transparent focus:ring-indigo-500/50" />
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-red-500 dark:text-red-400">❌ الغياب</td>
                                            <td className="py-3 px-4">
                                                <input type="number" value={settings.absentPoints} onChange={e => setSettings({ ...settings, absentPoints: e.target.value })} className="w-20 bg-slate-100 dark:bg-slate-900 border-0 rounded-lg px-3 py-2 text-center font-bold text-slate-800 dark:text-white outline-none ring-2 ring-transparent focus:ring-indigo-500/50" />
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-indigo-500 dark:text-indigo-400">📖 تسميع حفظ جديد</td>
                                            <td className="py-3 px-4">
                                                <input type="number" value={settings.hifzPoints} onChange={e => setSettings({ ...settings, hifzPoints: e.target.value })} className="w-20 bg-slate-100 dark:bg-slate-900 border-0 rounded-lg px-3 py-2 text-center font-bold text-slate-800 dark:text-white outline-none ring-2 ring-transparent focus:ring-indigo-500/50" />
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-blue-500 dark:text-blue-400">🔄 تسميع مراجعة</td>
                                            <td className="py-3 px-4">
                                                <input type="number" value={settings.murajaahPoints} onChange={e => setSettings({ ...settings, murajaahPoints: e.target.value })} className="w-20 bg-slate-100 dark:bg-slate-900 border-0 rounded-lg px-3 py-2 text-center font-bold text-slate-800 dark:text-white outline-none ring-2 ring-transparent focus:ring-indigo-500/50" />
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-emerald-600 dark:text-emerald-400">
                                                <div className="flex items-center gap-2">
                                                    <span>🔒 مضاعفة المراجعة إذا الحفظ مقفل</span>
                                                </div>
                                            </td>
                                            <td className="py-3 px-4">
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        className="sr-only peer"
                                                        checked={settings.doubleMurajaahIfHifzLocked || false}
                                                        onChange={(e) => setSettings({ ...settings, doubleMurajaahIfHifzLocked: e.target.checked })}
                                                    />
                                                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-emerald-500"></div>
                                                </label>
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            {/* Custom Assessment Criteria Section */}
                            <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <label className="block text-sm font-black text-slate-700 dark:text-slate-300 ml-1">معايير التقييم المخصصة 🌟</label>
                                        <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-1">مثل: اللباس، التجهيز المسبق، إلخ.</p>
                                    </div>
                                    <button
                                        onClick={() => {
                                            setSettings({
                                                ...settings,
                                                customCriteria: [
                                                    ...(settings.customCriteria || []),
                                                    { id: `c_${Date.now()}`, name: '', points: 1, icon: '🌟' }
                                                ]
                                            });
                                        }}
                                        className="px-3 py-1.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 text-xs font-black rounded-lg hover:bg-emerald-200 dark:hover:bg-emerald-900/50 transition-colors flex items-center gap-1"
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>
                                        إضافة معيار
                                    </button>
                                </div>

                                <div className="space-y-3">
                                    {!settings.customCriteria || settings.customCriteria.length === 0 ? (
                                        <div className="text-center py-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700">
                                            <span className="text-2xl opacity-50 mb-2 block">📋</span>
                                            <p className="text-xs font-bold text-slate-400">لا توجد معايير مخصصة مضافة بعد</p>
                                        </div>
                                    ) : (
                                        settings.customCriteria.map((criterion, index) => (
                                            <div key={criterion.id} className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 p-3 sm:p-4 bg-white/50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-2xl items-stretch sm:items-center w-full min-w-0 box-border">
                                                <div className="flex-1 min-w-0 flex items-center gap-2 w-full">
                                                    <input
                                                        type="text"
                                                        value={criterion.icon}
                                                        onChange={(e) => {
                                                            const newC = [...settings.customCriteria];
                                                            newC[index].icon = e.target.value;
                                                            setSettings({ ...settings, customCriteria: newC });
                                                        }}
                                                        placeholder="أيقونة"
                                                        className="w-12 sm:w-14 h-10 px-1 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 rounded-xl focus:border-emerald-500 outline-none text-center font-bold text-base shrink-0"
                                                    />
                                                    <input
                                                        type="text"
                                                        value={criterion.name}
                                                        onChange={(e) => {
                                                            const newC = [...settings.customCriteria];
                                                            newC[index].name = e.target.value;
                                                            setSettings({ ...settings, customCriteria: newC });
                                                        }}
                                                        placeholder="اسم المعيار (مثال: اللباس)"
                                                        className="flex-1 min-w-0 w-full h-10 px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 rounded-xl focus:border-emerald-500 outline-none font-bold text-sm sm:text-base dark:text-white"
                                                    />
                                                </div>
                                                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 justify-between sm:justify-start">
                                                    <div className="relative flex-1 sm:w-28 min-w-0">
                                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">نقاط:</span>
                                                        <input
                                                            type="number"
                                                            value={criterion.points}
                                                            onChange={(e) => {
                                                                const newC = [...settings.customCriteria];
                                                                newC[index].points = parseInt(e.target.value) || 0;
                                                                setSettings({ ...settings, customCriteria: newC });
                                                            }}
                                                            min="0"
                                                            className="w-full h-10 pl-3 pr-12 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 rounded-xl focus:border-emerald-500 outline-none font-bold text-left dark:text-white text-sm"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const newC = settings.customCriteria.filter((_, i) => i !== index);
                                                            setSettings({ ...settings, customCriteria: newC });
                                                        }}
                                                        className="h-10 w-10 flex items-center justify-center text-red-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors shrink-0"
                                                        title="حذف المعيار"
                                                    >
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                    </button>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            <div className="flex justify-end mt-6">
                                <button
                                    onClick={handleSaveSettings}
                                    disabled={isSaving}
                                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-8 rounded-xl transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-70 flex items-center gap-2"
                                >
                                    {isSaving ? 'جاري الحفظ...' : '💾 حفظ الإعدادات'}
                                </button>
                            </div>
                        </div>
                    )}

                    {activeTab === 'leaderboard' && (
                        <div className="animate-fade-in">

                            {/* Filters Bar */}
                            <div className="flex flex-col sm:flex-row gap-4 mb-6 relative z-10">
                                {/* Custom Calendar Date Picker */}
                                <div className="lb-calendar-dropdown relative flex-1 sm:flex-none">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">الفترة الزمنية للتقرير</label>
                                    <div className="flex items-center">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setShowLbCalendar(!showLbCalendar); setShowLbTypeDropdown(false); }}
                                            className="flex items-center gap-3 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-white hover:border-emerald-500 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shadow-sm outline-none cursor-pointer w-full sm:w-[260px]"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-slate-400 shrink-0">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                                            </svg>
                                            <span className="flex-1 text-right text-xs font-bold truncate">
                                                {lbStartDate ? formatDateCompact(lbStartDate) : 'البداية'} - {lbEndDate ? formatDateCompact(lbEndDate) : (lbStartDate ? 'اختر النهاية' : 'كل الوقت')}
                                            </span>
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${showLbCalendar ? 'rotate-180' : ''}`}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                                            </svg>
                                        </button>

                                        {/* Clear button */}
                                        {(lbStartDate || lbEndDate) && (
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleClearLbFilter(); }}
                                                className="mr-2 shrink-0 text-xs font-bold text-slate-400 hover:text-rose-500 transition-colors p-2 rounded-lg hover:bg-rose-50"
                                                title="مسح التاريخ"
                                            >
                                                ✕
                                            </button>
                                        )}
                                    </div>

                                    {showLbCalendar && (
                                        <div className="absolute right-0 mt-2 w-[320px] bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-3xl shadow-2xl p-4 z-50 select-none">
                                            <div className="flex flex-col gap-3">
                                                {/* Calendar Header */}
                                                <div className="flex justify-between items-center px-1">
                                                    <button type="button" onClick={lbPrevMonth} className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 flex items-center justify-center text-slate-600 dark:text-white transition-all cursor-pointer font-bold">
                                                        →
                                                    </button>
                                                    <span className="font-black text-slate-800 dark:text-white text-sm">
                                                        {G_MONTHS_AR[lbCalMonth]} {lbCalYear}
                                                    </span>
                                                    <button type="button" onClick={lbNextMonth} className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 flex items-center justify-center text-slate-600 dark:text-white transition-all cursor-pointer font-bold">
                                                        ←
                                                    </button>
                                                </div>

                                                {/* Week Days Header */}
                                                <div className="grid grid-cols-7 gap-1 text-center">
                                                    {["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"].map((wd, i) => (
                                                        <span key={i} className="text-[9px] sm:text-[10px] font-black text-slate-400 py-1 truncate">{wd}</span>
                                                    ))}
                                                </div>

                                                {/* Days Grid */}
                                                <div className="grid grid-cols-7 gap-1">
                                                    {generateCalendarDays(lbCalYear, lbCalMonth).map((d, idx) => {
                                                        const cellDateStr = `${d.year}-${String(d.month + 1).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
                                                        const isStart = lbStartDate === cellDateStr;
                                                        const isEnd = lbEndDate === cellDateStr;
                                                        const isBetween = lbStartDate && lbEndDate && new Date(cellDateStr) > new Date(lbStartDate) && new Date(cellDateStr) < new Date(lbEndDate);
                                                        return (
                                                            <button
                                                                key={idx}
                                                                type="button"
                                                                onClick={() => handleLbDayClick(d)}
                                                                className={`h-9 w-9 rounded-xl flex items-center justify-center text-xs font-bold transition-all cursor-pointer ${!d.isCurrentMonth ? 'text-slate-300 hover:bg-slate-50' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                                                                    } ${isBetween ? 'bg-emerald-50 text-emerald-700 rounded-none' : ''} ${isStart ? 'bg-emerald-600 text-white shadow-md shadow-emerald-100' : ''} ${isEnd ? 'bg-emerald-600 text-white shadow-md shadow-emerald-100' : ''}`}
                                                            >
                                                                {d.day}
                                                            </button>
                                                        );
                                                    })}
                                                </div>

                                                {/* Current Selection Indicators */}
                                                <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold px-1 border-t border-slate-100 dark:border-slate-700 pt-2">
                                                    <span>من: {lbStartDate ? formatDateCompact(lbStartDate) : '—'}</span>
                                                    <span>إلى: {lbEndDate ? formatDateCompact(lbEndDate) : '—'}</span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Filter Types Dropdown */}
                                <div className="lb-type-dropdown relative flex-1 sm:flex-none">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">تصفية حسب نوع النقاط</label>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setShowLbTypeDropdown(!showLbTypeDropdown); setShowLbCalendar(false); }}
                                        className="flex items-center gap-3 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-white hover:border-blue-500 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shadow-sm outline-none cursor-pointer w-full sm:w-[220px]"
                                    >
                                        <span className="flex-1 text-right text-xs font-bold text-blue-700 dark:text-blue-400 truncate">
                                            {lbSelectedTypes.length === 0 ? 'كل الأنواع' : `${lbSelectedTypes.length} نوع محدد`}
                                        </span>
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className={`w-4 h-4 text-blue-600 shrink-0 transition-transform ${showLbTypeDropdown ? 'rotate-180' : ''}`}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                                        </svg>
                                    </button>

                                    {showLbTypeDropdown && (
                                        <div className="absolute right-0 mt-2 w-[220px] bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-3xl shadow-2xl z-50 overflow-hidden py-2 select-none">
                                            <div className="px-4 pb-2 pt-1 border-b border-slate-100 dark:border-slate-700 mb-1 flex justify-between items-center">
                                                <span className="text-[11px] font-black text-slate-400">الأنواع المحددة</span>
                                                <span className="text-[10px] font-bold bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">{lbSelectedTypes.length === 0 ? 'الكل' : lbSelectedTypes.length}</span>
                                            </div>
                                            <div className="flex flex-col">
                                                {POINT_TYPES.map(type => (
                                                    <label
                                                        key={type.id}
                                                        className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors w-full cursor-pointer"
                                                    >
                                                        <span className="text-xl opacity-90 drop-shadow-sm">{type.icon}</span>
                                                        <span className="flex-1 text-sm font-bold text-slate-700 dark:text-slate-300 text-right">{type.label}</span>
                                                        <input
                                                            type="checkbox"
                                                            checked={lbSelectedTypes.includes(type.id)}
                                                            onChange={() => toggleLbType(type.id)}
                                                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 cursor-pointer"
                                                        />
                                                    </label>
                                                ))}
                                                {halaqaCustomCriteriaList.length > 0 && (
                                                    <>
                                                        <div className="px-4 py-1.5 border-t border-b border-slate-100 dark:border-slate-700 my-1 bg-slate-50/50 dark:bg-slate-800/50">
                                                            <span className="text-[10px] font-black text-indigo-500 dark:text-indigo-400">التقييمات المخصصة للحلقة</span>
                                                        </div>
                                                        {halaqaCustomCriteriaList.map(crit => (
                                                            <label
                                                                key={crit.id || crit.name}
                                                                className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors w-full cursor-pointer"
                                                            >
                                                                <span className="text-xl opacity-90 drop-shadow-sm">{crit.icon || '🌟'}</span>
                                                                <span className="flex-1 text-sm font-bold text-slate-700 dark:text-slate-300 text-right">{crit.name}</span>
                                                                <input
                                                                    type="checkbox"
                                                                    checked={lbSelectedTypes.includes(crit.name)}
                                                                    onChange={() => toggleLbType(crit.name)}
                                                                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 cursor-pointer"
                                                                />
                                                            </label>
                                                        ))}
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center justify-between mb-4">
                                <p className="text-sm text-slate-500 dark:text-slate-400">
                                    {leaderboard.length > 0 ? `${leaderboard.length} طالب في الترتيب` : 'لا يوجد نقاط بعد'}
                                </p>
                                {leaderboard.length > 0 && (
                                    <button
                                        onClick={() => setShowResetConfirm(true)}
                                        className="flex items-center gap-2 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 font-bold text-sm py-2 px-4 rounded-xl border border-red-200 dark:border-red-800 transition-all"
                                    >
                                        🗑️ تصفير النقاط
                                    </button>
                                )}
                            </div>
                            {leaderboard.length === 0 ? (
                                <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                                    <div className="text-4xl mb-3"></div>
                                    لا توجد نقاط تلقائية حتى الآن.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {leaderboard.map((item, index) => (
                                        <div key={item.studentId} className={`flex items-center p-4 rounded-2xl border ${index < 3 ? 'bg-gradient-to-l from-amber-50/50 to-transparent dark:from-amber-900/10 border-amber-200/50 dark:border-amber-700/30' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/50'}`}>
                                            <div className="w-10 h-10 shrink-0 flex items-center justify-center font-black text-xl">
                                                {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : <span className="text-slate-400">{index + 1}</span>}
                                            </div>
                                            <div className="flex-grow pr-4 border-r border-slate-200 dark:border-slate-700 mx-4">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-bold text-slate-800 dark:text-white">{item.studentName}</h3>
                                                    {item.halaqaName && selectedHalaqa === 'all' && (
                                                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                                            {item.halaqaName}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="shrink-0 flex items-center gap-2 bg-indigo-50 dark:bg-indigo-500/10 px-4 py-2 rounded-xl">
                                                <span className="font-black text-xl text-indigo-600 dark:text-indigo-400" dir="ltr">{item.totalPoints > 0 ? `+${item.totalPoints}` : item.totalPoints}</span>
                                                <span className="text-xs text-indigo-500">نقطة</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}


                    {activeTab === 'history' && (
                        <div className="animate-fade-in space-y-4">

                            {/* Custom Calendar Date Picker (Matching Leaderboard UI) */}
                            <div className="mb-2 hist-calendar-dropdown relative inline-block">
                                <label className="block text-xs font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">الفترة الزمنية للتقرير</label>
                                <button
                                    onClick={(e) => { e.stopPropagation(); setShowHistoryCalendar(!showHistoryCalendar); }}
                                    className="flex items-center gap-3 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-white hover:border-emerald-500 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shadow-sm outline-none cursor-pointer min-w-[260px]"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-slate-400">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                                    </svg>
                                    <span className="flex-1 text-right text-xs font-bold">
                                        {historyStartDate ? formatDateCompact(historyStartDate) : 'البداية'} - {historyEndDate ? formatDateCompact(historyEndDate) : (historyStartDate ? 'اختر النهاية' : 'كل الوقت')}
                                    </span>
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className={`w-4 h-4 text-slate-400 transition-transform ${showHistoryCalendar ? 'rotate-180' : ''}`}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                                    </svg>
                                </button>

                                {/* Clear button */}
                                {(historyStartDate || historyEndDate) && (
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setHistoryStartDate(''); setHistoryEndDate(''); }}
                                        className="mr-2 text-xs font-bold text-slate-400 hover:text-rose-500 transition-colors px-2 py-1 rounded-lg hover:bg-rose-50"
                                    >
                                        ✕ مسح
                                    </button>
                                )}

                                {showHistoryCalendar && (
                                    <div className="absolute right-0 mt-2 w-[320px] bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-3xl shadow-2xl p-4 z-50 select-none">
                                        <div className="flex flex-col gap-3">
                                            {/* Calendar Header */}
                                            <div className="flex justify-between items-center px-1">
                                                <button type="button" onClick={() => { if (histCalMonth === 0) { setHistCalMonth(11); setHistCalYear(histCalYear - 1); } else setHistCalMonth(histCalMonth - 1); }} className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 flex items-center justify-center text-slate-600 dark:text-white transition-all cursor-pointer font-bold">→</button>
                                                <span className="font-black text-slate-800 dark:text-white text-sm">{G_MONTHS_AR[histCalMonth]} {histCalYear}</span>
                                                <button type="button" onClick={() => { if (histCalMonth === 11) { setHistCalMonth(0); setHistCalYear(histCalYear + 1); } else setHistCalMonth(histCalMonth + 1); }} className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 flex items-center justify-center text-slate-600 dark:text-white transition-all cursor-pointer font-bold">←</button>
                                            </div>
                                            {/* Week Days Header */}
                                            <div className="grid grid-cols-7 gap-1 text-center">
                                                {["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"].map((wd, i) => (
                                                    <span key={i} className="text-[9px] sm:text-[10px] font-black text-slate-400 py-1 truncate">{wd}</span>
                                                ))}
                                            </div>
                                            {/* Days Grid */}
                                            <div className="grid grid-cols-7 gap-1">
                                                {generateCalendarDays(histCalYear, histCalMonth).map((d, idx) => {
                                                    const cellStr = `${d.year}-${String(d.month + 1).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
                                                    const isStart = historyStartDate === cellStr;
                                                    const isEnd = historyEndDate === cellStr;
                                                    const isBetween = historyStartDate && historyEndDate && new Date(cellStr) > new Date(historyStartDate) && new Date(cellStr) < new Date(historyEndDate);
                                                    return (
                                                        <button key={idx} type="button"
                                                            onClick={() => {
                                                                if (!historyStartDate || (historyStartDate && historyEndDate)) {
                                                                    setHistoryStartDate(cellStr); setHistoryEndDate('');
                                                                } else {
                                                                    if (new Date(cellStr) < new Date(historyStartDate)) { setHistoryStartDate(cellStr); setHistoryEndDate(''); }
                                                                    else { setHistoryEndDate(cellStr); setShowHistoryCalendar(false); }
                                                                }
                                                            }}
                                                            className={`h-9 w-9 rounded-xl flex items-center justify-center text-xs font-bold transition-all cursor-pointer ${!d.isCurrentMonth ? 'text-slate-300 hover:bg-slate-50' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                                                                } ${isBetween ? 'bg-emerald-50 text-emerald-700 rounded-none' : ''} ${isStart ? 'bg-emerald-600 text-white shadow-md shadow-emerald-100' : ''} ${isEnd ? 'bg-emerald-600 text-white shadow-md shadow-emerald-100' : ''}`}
                                                        >{d.day}</button>
                                                    );
                                                })}
                                            </div>
                                            {/* Current Selection Indicators */}
                                            <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold px-1 border-t border-slate-100 dark:border-slate-700 pt-2">
                                                <span>من: {historyStartDate ? formatDateCompact(historyStartDate) : '—'}</span>
                                                <span>إلى: {historyEndDate ? formatDateCompact(historyEndDate) : '—'}</span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Filters Bar */}
                            <div className="flex flex-col sm:flex-row gap-3">
                                {/* Student search */}
                                <div className="relative flex-1">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
                                    <input
                                        type="text"
                                        placeholder="ابحث عن طالب..."
                                        value={historySearch}
                                        onChange={(e) => setHistorySearch(e.target.value)}
                                        className="w-full pr-9 pl-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-800 dark:text-white outline-none focus:border-indigo-400 dark:focus:border-indigo-500 transition-colors"
                                    />
                                </div>
                                {/* Type filter */}
                                <div className="relative">
                                    <select
                                        value={historyTypeFilter}
                                        onChange={(e) => setHistoryTypeFilter(e.target.value)}
                                        className="w-full sm:w-auto pr-4 pl-8 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-800 dark:text-white outline-none focus:border-indigo-400 appearance-none cursor-pointer transition-colors"
                                    >
                                        <option value="all">كل الأنواع</option>
                                        <option value="positive">➕ نقاط موجبة</option>
                                        <option value="negative">➖ نقاط سالبة</option>
                                        <option value="حضور">✅ حضور</option>
                                        <option value="تأخر">⏰ تأخر</option>
                                        <option value="غياب">❌ غياب</option>
                                        <option value="حفظ">📖 حفظ</option>
                                        <option value="مراجعة">🔄 مراجعة</option>
                                        {halaqaCustomCriteriaList.length > 0 && (
                                            <optgroup label="التقييمات المخصصة للحلقة">
                                                {halaqaCustomCriteriaList.map(crit => (
                                                    <option key={crit.id || crit.name} value={crit.name}>
                                                        {crit.icon || '🌟'} {crit.name}
                                                    </option>
                                                ))}
                                            </optgroup>
                                        )}
                                    </select>
                                    <div className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-3.5 h-3.5"><path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg>
                                    </div>
                                </div>
                            </div>

                            {/* Results */}
                            {(() => {
                                const filtered = history.filter(item => {
                                    const nameMatch = !historySearch || item.student?.name?.includes(historySearch) || item.reason?.includes(historySearch);
                                    let typeMatch = true;
                                    if (historyTypeFilter === 'positive') typeMatch = item.amount > 0;
                                    else if (historyTypeFilter === 'negative') typeMatch = item.amount < 0;
                                    else if (historyTypeFilter !== 'all') typeMatch = item.reason?.includes(historyTypeFilter);
                                    let dateMatch = true;
                                    if (historyStartDate) {
                                        const itemDate = new Date(item.createdAt);
                                        const start = new Date(historyStartDate);
                                        start.setHours(0, 0, 0, 0);
                                        dateMatch = itemDate >= start;
                                    }
                                    if (historyEndDate && dateMatch) {
                                        const itemDate = new Date(item.createdAt);
                                        const end = new Date(historyEndDate);
                                        end.setHours(23, 59, 59, 999);
                                        dateMatch = itemDate <= end;
                                    }
                                    return nameMatch && typeMatch && dateMatch;
                                });
                                if (history.length === 0) return (
                                    <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                                        <div className="text-4xl mb-3">📭</div>
                                        سجل العمليات فارغ.
                                    </div>
                                );
                                if (filtered.length === 0) return (
                                    <div className="text-center py-10 text-slate-400 dark:text-slate-500">
                                        <div className="text-3xl mb-2">🔍</div>
                                        <p className="font-bold text-sm">لا توجد نتائج مطابقة</p>
                                    </div>
                                );
                                return (
                                    <div className="space-y-3">
                                        <p className="text-xs text-slate-400 font-bold">{filtered.length} نتيجة</p>
                                        {filtered.map((item) => (
                                            <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                                                <div className="flex items-center gap-3 mb-2 sm:mb-0">
                                                    <div className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center font-bold text-lg ${item.amount > 0 ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'}`}>
                                                        {item.amount > 0 ? '+' : ''}{item.amount}
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-bold text-slate-800 dark:text-white text-sm">{item.student.name}</span>
                                                            {item.student?.halaqa?.name && selectedHalaqa === 'all' && (
                                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                                                    {item.student.halaqa.name}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                                            {item.reason}
                                                            {item.teacher && <span className="mr-1 inline-block opacity-75">({item.teacher.name})</span>}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-xs text-slate-400 dark:text-slate-500 text-left sm:text-right" dir="ltr">
                                                    {new Date(item.createdAt).toLocaleString('ar-EG')}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                );
                            })()}
                        </div>
                    )}

                </div>
            </main>

            {/* Reset Options & Confirmation Modal */}
            {showResetConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in" dir="rtl">
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 sm:p-8 shadow-2xl max-w-lg w-full border border-slate-200 dark:border-slate-800 text-right overflow-y-auto max-h-[90vh]">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 flex items-center justify-center text-2xl shrink-0">
                                    🗑️
                                </div>
                                <div>
                                    <h2 className="text-xl font-black text-slate-800 dark:text-white">
                                        تصفير النقاط التلقائية
                                    </h2>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                        {selectedHalaqa === 'all'
                                            ? '⚠️ يرجى تحديد حلقة معينة أولاً لتصفير نقاطها'
                                            : (halaqas.find(h => h.id.toString() === selectedHalaqa)?.name ? `الحلقة: ${halaqas.find(h => h.id.toString() === selectedHalaqa).name}` : 'حدد نطاق التصفير')}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowResetConfirm(false)}
                                disabled={isResetting}
                                className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Reset Options Selector */}
                        <div className="space-y-3 mb-6">
                            <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                                نوع التصفير المطلوب:
                            </label>

                            {/* Option 1: Delete All */}
                            <label
                                onClick={() => setResetMode('all')}
                                className={`flex items-start gap-3.5 p-4 rounded-2xl border-2 transition-all cursor-pointer ${resetMode === 'all'
                                    ? 'border-red-500 bg-red-50/50 dark:bg-red-950/20 shadow-sm'
                                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                    }`}
                            >
                                <input
                                    type="radio"
                                    name="resetMode"
                                    checked={resetMode === 'all'}
                                    onChange={() => setResetMode('all')}
                                    className="mt-1 text-red-600 focus:ring-red-500 h-4 w-4"
                                />
                                <div className="flex-1">
                                    <div className="font-black text-slate-800 dark:text-white text-sm">
                                        🗑️ حذف الكل
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                        حذف جميع النقاط التلقائية لطلاب هذه الحلقة.
                                    </p>
                                </div>
                            </label>

                            {/* Option 2: From Date Onwards */}
                            <label
                                onClick={() => setResetMode('from_date')}
                                className={`flex items-start gap-3.5 p-4 rounded-2xl border-2 transition-all cursor-pointer ${resetMode === 'from_date'
                                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20 shadow-sm'
                                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                    }`}
                            >
                                <input
                                    type="radio"
                                    name="resetMode"
                                    checked={resetMode === 'from_date'}
                                    onChange={() => setResetMode('from_date')}
                                    className="mt-1 text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                                />
                                <div className="flex-1">
                                    <div className="font-black text-slate-800 dark:text-white text-sm">
                                        📅 من تاريخ فصاعداً
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                        حذف النقاط المسجلة من هذا التاريخ وحتى الآن.
                                    </p>
                                </div>
                            </label>

                            {/* Option 3: Before Date */}
                            <label
                                onClick={() => setResetMode('before_date')}
                                className={`flex items-start gap-3.5 p-4 rounded-2xl border-2 transition-all cursor-pointer ${resetMode === 'before_date'
                                    ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/20 shadow-sm'
                                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                    }`}
                            >
                                <input
                                    type="radio"
                                    name="resetMode"
                                    checked={resetMode === 'before_date'}
                                    onChange={() => setResetMode('before_date')}
                                    className="mt-1 text-amber-600 focus:ring-amber-500 h-4 w-4"
                                />
                                <div className="flex-1">
                                    <div className="font-black text-slate-800 dark:text-white text-sm">
                                        ⏳ قبل تاريخ
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                        حذف النقاط القديمة المسجلة قبل هذا التاريخ.
                                    </p>
                                </div>
                            </label>
                        </div>

                        {/* Date Picker (When not deleting all) */}
                        {resetMode !== 'all' && (
                            <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 mb-6 space-y-3 animate-fade-in">
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                                    {resetMode === 'from_date' ? 'حذف النقاط المسجلة ابتداءً من:' : 'حذف النقاط المسجلة قبل:'}
                                </label>

                                <input
                                    type="datetime-local"
                                    value={resetDateTime}
                                    onChange={(e) => setResetDateTime(e.target.value)}
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl px-4 py-2.5 font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                                    dir="ltr"
                                />

                                {/* Quick Presets */}
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const d = new Date();
                                            d.setHours(0, 0, 0, 0);
                                            const offset = d.getTimezoneOffset() * 60000;
                                            setResetDateTime(new Date(d.getTime() - offset).toISOString().slice(0, 16));
                                        }}
                                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
                                    >
                                        🌅 بداية اليوم
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const d = new Date();
                                            d.setDate(1);
                                            d.setHours(0, 0, 0, 0);
                                            const offset = d.getTimezoneOffset() * 60000;
                                            setResetDateTime(new Date(d.getTime() - offset).toISOString().slice(0, 16));
                                        }}
                                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
                                    >
                                        📅 أول الشهر
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const now = new Date();
                                            const offset = now.getTimezoneOffset() * 60000;
                                            setResetDateTime(new Date(now.getTime() - offset).toISOString().slice(0, 16));
                                        }}
                                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
                                    >
                                        ⏱️ الوقت الحالي
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Confirmation Warning Notice */}
                        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-2 mb-6">
                            <span className="text-base shrink-0">⚠️</span>
                            <span>تنبيه: سيتم حذف السجلات نهائياً ولا يمكن التراجع عن هذه العملية بعد التأكيد.</span>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowResetConfirm(false)}
                                disabled={isResetting}
                                className="flex-1 py-3 px-4 rounded-xl font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all disabled:opacity-50 text-sm"
                            >
                                إلغاء
                            </button>
                            <button
                                onClick={handleReset}
                                disabled={isResetting || selectedHalaqa === 'all'}
                                className={`flex-1 py-3 px-4 rounded-xl font-bold text-white transition-all shadow-lg disabled:opacity-50 flex items-center justify-center gap-2 text-sm ${resetMode === 'all'
                                    ? 'bg-red-600 hover:bg-red-700 shadow-red-500/20'
                                    : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20'
                                    }`}
                            >
                                {isResetting ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                        <span>جاري التصفير...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>🗑️ تأكيد التصفير</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
