'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '../../components/ThemeProvider';
import { db } from '../../lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';

const FAMILY_PALETTE = [
    {
        bar: 'bg-emerald-500',
        border: 'border-emerald-500/35',
        pill: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        dot: 'bg-emerald-500'
    },
    {
        bar: 'bg-sky-500',
        border: 'border-sky-500/35',
        pill: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
        dot: 'bg-sky-500'
    },
    {
        bar: 'bg-violet-500',
        border: 'border-violet-500/35',
        pill: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
        dot: 'bg-violet-500'
    },
    {
        bar: 'bg-amber-500',
        border: 'border-amber-500/35',
        pill: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        dot: 'bg-amber-500'
    },
    {
        bar: 'bg-rose-500',
        border: 'border-rose-500/35',
        pill: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
        dot: 'bg-rose-500'
    }
];

const TYPE_META = {
    HIFZ: {
        label: 'حفظ',
        cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
    },
    MURAJAAH: {
        label: 'مراجعة',
        cls: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
    },
    BOTH: {
        label: 'حفظ ومراجعة',
        cls: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30'
    }
};


function getFirstName(fullName) {
    if (!fullName) return '';
    return fullName.trim().split(/\s+/)[0] || fullName.trim();
}

function getSaudiTimeStr() {
    try {
        return new Intl.DateTimeFormat('ar-SA', {
            timeZone: 'Asia/Riyadh',
            hour: '2-digit',
            minute: '2-digit'
        }).format(new Date());
    } catch {
        return '';
    }
}

export default function QueueDisplayPage() {
    const router = useRouter();
    const { isDarkMode, toggleDarkMode } = useTheme();

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [queueConfig, setQueueConfig] = useState({ isEnabled: false, mode: 'UNIFIED' });
    const [entries, setEntries] = useState([]);
    const [triggerKey, setTriggerKey] = useState(null);
    const [displayStats, setDisplayStats] = useState({
        halaqaName: '',
        halaqaLogo: null,
        totalStudentsCount: 0,
        recitedTodayCount: 0,
        familyRace: []
    });
    const [clockStr, setClockStr] = useState('');
    const [rotationTick, setRotationTick] = useState(0);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(false);

    const soundEnabledRef = useRef(false);
    const audioCtxRef = useRef(null);
    const snapshotInitRef = useRef(false);
    const hasLoadedOnceRef = useRef(false);
    const prevInProgressIdsRef = useRef(new Set());
    const prevUpNextIdRef = useRef(null);

    const playChime = useCallback(() => {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            if (!audioCtxRef.current) {
                audioCtxRef.current = new AudioCtx();
            }
            const ctx = audioCtxRef.current;
            if (ctx.state === 'suspended') {
                ctx.resume();
            }
            const now = ctx.currentTime;
            const notes = [523.25, 659.25]; // C5 -> E5 soft call chime
            notes.forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + idx * 0.14);
                gain.gain.setValueAtTime(0.001, now + idx * 0.14);
                gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.45);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.14);
                osc.stop(now + idx * 0.14 + 0.48);
            });
        } catch {
            // Audio blocked or unsupported
        }
    }, []);

    const toggleSound = () => {
        const next = !soundEnabled;
        setSoundEnabled(next);
        soundEnabledRef.current = next;
        if (next) {
            playChime();
        }
    };

    const toggleFullscreen = async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }
        } catch {
            // Fullscreen may be restricted by browser policy
        }
    };

    const fetchDisplayData = useCallback(async (teacherIdToUse) => {
        if (!teacherIdToUse) return;
        try {
            const res = await fetch(`/api/recitation-queue?teacherId=${teacherIdToUse}&view=display&t=${Date.now()}`, {
                cache: 'no-store'
            });
            if (!res.ok) return;
            const data = await res.json();

            if (data.config) setQueueConfig(data.config);
            const nextEntries = Array.isArray(data.entries) ? data.entries : [];
            setEntries(nextEntries);
            if (data.triggerKey) setTriggerKey(data.triggerKey);
            if (data.display) setDisplayStats(data.display);

            const nextInProgress = nextEntries.filter(e => e.status === 'IN_PROGRESS');
            const nextWaiting = nextEntries.filter(e => e.status !== 'IN_PROGRESS');
            const nextUpId = nextWaiting[0]?.studentId || null;

            if (hasLoadedOnceRef.current && soundEnabledRef.current) {
                const enteredInProgress = nextInProgress.some(e => !prevInProgressIdsRef.current.has(e.id));
                const upNextChanged = nextUpId && nextUpId !== prevUpNextIdRef.current;
                if (enteredInProgress || upNextChanged) {
                    playChime();
                }
            }

            prevInProgressIdsRef.current = new Set(nextInProgress.map(e => e.id));
            prevUpNextIdRef.current = nextUpId;
            hasLoadedOnceRef.current = true;
        } catch (err) {
            console.error('Queue display fetch error:', err);
        } finally {
            setLoading(false);
        }
    }, [playChime]);

    useEffect(() => {
        const uStr = localStorage.getItem('user');
        if (!uStr) {
            router.push('/login');
            return;
        }
        try {
            const parsed = JSON.parse(uStr);
            if (!parsed || parsed.role === 'STUDENT') {
                router.push('/login');
                return;
            }
            Promise.resolve().then(() => setUser(parsed));
        } catch {
            router.push('/login');
        }
    }, [router]);

    useEffect(() => {
        if (!user?.id) return;
        Promise.resolve().then(() => fetchDisplayData(user.id));

        const interval = setInterval(() => {
            fetchDisplayData(user.id);
        }, 45000);

        return () => clearInterval(interval);
    }, [user?.id, fetchDisplayData]);

    useEffect(() => {
        if (!user?.id || !triggerKey) return;
        snapshotInitRef.current = false;

        const unsubscribe = onSnapshot(
            doc(db, 'recitation_queue_triggers', triggerKey),
            () => {
                if (!snapshotInitRef.current) {
                    snapshotInitRef.current = true;
                    return;
                }
                fetchDisplayData(user.id);
            },
            (err) => {
                console.error('Queue display realtime listener error:', err);
            }
        );

        return () => unsubscribe();
    }, [user?.id, triggerKey, fetchDisplayData]);

    useEffect(() => {
        Promise.resolve().then(() => setClockStr(getSaudiTimeStr()));
        const timer = setInterval(() => {
            setClockStr(getSaudiTimeStr());
        }, 30000);

        const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', onFsChange);

        return () => {
            clearInterval(timer);
            document.removeEventListener('fullscreenchange', onFsChange);
        };
    }, []);

    useEffect(() => {
        const rotateTimer = setInterval(() => {
            setRotationTick(prev => prev + 1);
        }, 8000);
        return () => clearInterval(rotateTimer);
    }, []);

    const familyColorMap = new Map();
    (displayStats.familyRace || []).forEach((fam, idx) => {
        familyColorMap.set(Number(fam.id), FAMILY_PALETTE[idx % FAMILY_PALETTE.length]);
    });

    const getPaletteForEntry = (entry, idx) => {
        if (entry?.familyId && familyColorMap.has(Number(entry.familyId))) {
            return familyColorMap.get(Number(entry.familyId));
        }
        return FAMILY_PALETTE[idx % FAMILY_PALETTE.length];
    };

    const inProgressEntries = entries.filter(e => e.status === 'IN_PROGRESS');
    const waitingEntries = entries.filter(e => e.status !== 'IN_PROGRESS');
    const upNextEntry = waitingEntries[0] || null;
    const remainingWaiting = waitingEntries.slice(1);

    const activeCount = inProgressEntries.length;
    const activeDensity = activeCount >= 6 ? 'grid' : activeCount >= 3 ? 'stretch' : 'normal';
    const ACTIVE_PAGE_SIZE = 10;
    const activeTotalPages = Math.max(1, Math.ceil(activeCount / ACTIVE_PAGE_SIZE));
    const activePage = activeTotalPages > 1 ? (rotationTick % activeTotalPages) : 0;
    const visibleInProgress = inProgressEntries.slice(
        activePage * ACTIVE_PAGE_SIZE,
        (activePage + 1) * ACTIVE_PAGE_SIZE
    );

    const QUEUE_PAGE_SIZE = 10;
    const queueTotalPages = Math.max(1, Math.ceil(remainingWaiting.length / QUEUE_PAGE_SIZE));
    const queuePage = queueTotalPages > 1 ? (rotationTick % queueTotalPages) : 0;
    const visibleWaiting = remainingWaiting.slice(
        queuePage * QUEUE_PAGE_SIZE,
        (queuePage + 1) * QUEUE_PAGE_SIZE
    );
    const isWaitingCompact = visibleWaiting.length >= 8;

    const recitedTodayCount = displayStats.recitedTodayCount || 0;
    const totalStudentsCount = displayStats.totalStudentsCount || 0;
    const progressPct = totalStudentsCount > 0 ? Math.min(100, Math.round((recitedTodayCount / totalStudentsCount) * 100)) : 0;

    return (
        <div
            className="min-h-screen lg:h-screen lg:overflow-hidden bg-[var(--bg-main)] text-[var(--text-main)] font-noto rtl transition-colors duration-300 relative overflow-x-hidden flex flex-col"
            dir="rtl"
        >
            {/* Islamic Geometric Pattern Overlay */}
            <div className="fixed inset-0 pointer-events-none z-0 islamic-bg-pattern" aria-hidden="true" />

            {/* Animated Multi-Color Ambient Background Halos */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
                <div className="queue-halo queue-halo-1" />
                <div className="queue-halo queue-halo-2" />
                <div className="queue-halo queue-halo-3" />
                <div className="queue-halo queue-halo-4" />
                <div className="queue-halo queue-halo-5" />
            </div>

            <div className="relative z-10 w-full max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-5 lg:h-full flex-1 flex flex-col gap-4 lg:overflow-hidden">
                {/* Top Display Header */}
                <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 shrink-0">
                    {/* Brand + Halaqa Title */}
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                            {displayStats.halaqaLogo ? (
                                <div
                                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-cover bg-center border-2 border-emerald-500/30 shadow-lg shrink-0"
                                    style={{ backgroundImage: `url(${displayStats.halaqaLogo})` }}
                                />
                            ) : (
                                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25 shrink-0">
                                    <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 6h16M4 10h16M4 14h10m-10 4h6" />
                                    </svg>
                                </div>
                            )}

                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-[1.45]">
                                        قائمة انتظار التسميع
                                    </h1>
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-black">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                        <span>مباشر</span>
                                    </span>
                                    {clockStr && (
                                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 text-xs font-black">
                                            {clockStr}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 mt-0.5 leading-[1.55] py-0.5 truncate">
                                    {displayStats.halaqaName || 'الحلقة القرآنية'}
                                    {queueConfig.mode === 'PER_TEACHER' ? ' • قائمة خاصة بالمعلم' : ''}
                                </p>
                            </div>
                        </div>

                        {/* Mobile Utility Buttons */}
                        <div className="flex xl:hidden items-center gap-1.5 shrink-0">
                            <button
                                type="button"
                                onClick={toggleSound}
                                className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all ${soundEnabled
                                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                                        : 'bg-white/70 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                                    }`}
                                title={soundEnabled ? 'إيقاف نغمة التنبيه' : 'تفعيل نغمة التنبيه عند تغير الدور'}
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    {soundEnabled ? (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                                    ) : (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15zM17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                                    )}
                                </svg>
                            </button>
                            <button
                                type="button"
                                onClick={toggleDarkMode}
                                className="w-10 h-10 rounded-xl bg-white/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all"
                                title={isDarkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    {isDarkMode ? (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                                    ) : (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                                    )}
                                </svg>
                            </button>
                            <button
                                type="button"
                                onClick={() => router.push('/teacher')}
                                className="px-3 h-10 rounded-xl bg-white/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black flex items-center gap-1"
                            >
                                <span>رجوع</span>
                            </button>
                        </div>
                    </div>

                    {/* Top KPI Stat Cards + Desktop Controls */}
                    <div className="flex flex-wrap items-center gap-3">
                        {/* Stat 1: Recited Today */}
                        <div className="premium-glass shadow-none px-4 py-2.5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 min-w-[145px] flex-1 sm:flex-initial">
                            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">سمّع اليوم</div>
                            <div className="flex items-baseline gap-1.5 mt-0.5">
                                <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">{recitedTodayCount}</span>
                                <span className="text-xs font-bold text-slate-400">من {totalStudentsCount}</span>
                            </div>
                            <div className="mt-1.5 h-1 w-full rounded-full bg-slate-200 dark:bg-slate-700/80 overflow-hidden">
                                <div
                                    className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                                    style={{ width: `${progressPct}%` }}
                                />
                            </div>
                        </div>

                        {/* Stat 2: Waiting Count */}
                        <div className="premium-glass shadow-none px-4 py-2.5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 min-w-[110px] flex-1 sm:flex-initial text-center">
                            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">في الانتظار</div>
                            <div className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-0.5">
                                {waitingEntries.length}
                            </div>
                        </div>

                        {/* Desktop Utility Controls */}
                        <div className="hidden xl:flex items-center gap-2">
                            <button
                                type="button"
                                onClick={toggleSound}
                                className={`px-3 py-2.5 rounded-2xl border text-xs font-black flex items-center gap-1.5 transition-all ${soundEnabled
                                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-white/70 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                                    }`}
                                title={soundEnabled ? 'إيقاف نغمة التنبيه' : 'تفعيل نغمة التنبيه عند تغير الدور'}
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    {soundEnabled ? (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                                    ) : (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15zM17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                                    )}
                                </svg>
                                <span>{soundEnabled ? 'التنبيه مفعل' : 'صامت'}</span>
                            </button>

                            <button
                                type="button"
                                onClick={toggleDarkMode}
                                className="w-10 h-10 rounded-2xl bg-white/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400 flex items-center justify-center transition-all"
                                title={isDarkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    {isDarkMode ? (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                                    ) : (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                                    )}
                                </svg>
                            </button>

                            <button
                                type="button"
                                onClick={toggleFullscreen}
                                className="px-3.5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5 shadow-lg shadow-indigo-500/20 transition-all"
                                title={isFullscreen ? 'إنهاء ملء الشاشة' : 'عرض ملء الشاشة'}
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    {isFullscreen ? (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M15 9h4.5M15 9V4.5M15 9l5.25-5.25M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25" />
                                    ) : (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5" />
                                    )}
                                </svg>
                                <span>{isFullscreen ? 'تصغير' : 'ملء الشاشة'}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => router.push('/teacher')}
                                className="px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 text-xs font-black flex items-center gap-1.5 transition-all"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.3" d="M9 5l7 7-7 7" />
                                </svg>
                                <span>لوحة المعلم</span>
                            </button>
                        </div>
                    </div>
                </header>

                {/* Main Content Area */}
                {loading ? (
                    <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5">
                        <div className="lg:col-span-6 space-y-4">
                            <div className="h-32 rounded-3xl bg-slate-200/60 dark:bg-slate-800/50 animate-pulse" />
                            <div className="h-32 rounded-3xl bg-slate-200/60 dark:bg-slate-800/50 animate-pulse" />
                            <div className="h-28 rounded-3xl bg-emerald-500/20 animate-pulse" />
                        </div>
                        <div className="lg:col-span-6 h-96 rounded-3xl bg-slate-200/60 dark:bg-slate-800/50 animate-pulse" />
                    </div>
                ) : !queueConfig.isEnabled && entries.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="premium-glass max-w-lg w-full p-8 rounded-[2.5rem] border border-slate-200/80 dark:border-slate-700/80 text-center space-y-4">
                            <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 10h16M4 14h10m-10 4h6" />
                                </svg>
                            </div>
                            <h2 className="text-2xl font-black text-slate-900 dark:text-white">قائمة انتظار التسميع مغلقة حالياً</h2>
                            <p className="text-sm font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                                فعّل ميزة قائمة انتظار التسميع من إعدادات الحلقة لتظهر أدوار الطلاب مباشرة على شاشة المسجد.
                            </p>
                            <div className="flex items-center justify-center gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => router.push('/teacher/settings')}
                                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-black transition-all"
                                >
                                    الذهاب إلى إعدادات الحلقة
                                </button>
                                <button
                                    type="button"
                                    onClick={() => router.push('/teacher')}
                                    className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold transition-all"
                                >
                                    عودة للوحة المعلم
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch lg:overflow-hidden">
                        {/* Right Column: Reciting Now + Up Next Highlight */}
                        <section className="lg:col-span-6 flex flex-col gap-3 min-h-0 lg:overflow-hidden">
                            <div className="flex items-center justify-between px-1 shrink-0">
                                <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                                    <h2 className="text-sm sm:text-base font-black text-slate-600 dark:text-slate-300">
                                        يسمّع الآن
                                    </h2>
                                </div>
                                <div className="flex items-center gap-2">
                                    {activeTotalPages > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => setRotationTick(t => t + 1)}
                                            className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-black text-slate-600 dark:text-slate-300"
                                        >
                                            صفحة {activePage + 1} / {activeTotalPages}
                                        </button>
                                    )}
                                    <span className="text-xs font-bold text-slate-400">
                                        {inProgressEntries.length > 0 ? `${inProgressEntries.length} طالب` : 'متاح'}
                                    </span>
                                </div>
                            </div>

                            {/* Active Reciting Cards (Dynamic Density) */}
                            <div
                                className={`flex-1 min-h-0 overflow-hidden grid ${activeDensity === 'grid'
                                    ? 'grid-cols-1 sm:grid-cols-2 lg:auto-rows-fr gap-3'
                                    : activeDensity === 'stretch'
                                        ? 'grid-cols-1 lg:auto-rows-fr gap-2.5'
                                        : 'grid-cols-1 content-start gap-4'
                                    }`}
                            >
                                {inProgressEntries.length === 0 ? (
                                    <div className="col-span-full premium-glass shadow-none p-7 rounded-3xl border border-dashed border-slate-300/80 dark:border-slate-700/80 text-center">
                                        <p className="text-base sm:text-lg font-bold text-slate-500 dark:text-slate-400">
                                            بانتظار بدء التسميع عند المعلم...
                                        </p>
                                    </div>
                                ) : (
                                    visibleInProgress.map((entry, idx) => {
                                        const pal = getPaletteForEntry(entry, activePage * ACTIVE_PAGE_SIZE + idx);
                                        const typeBadge = TYPE_META[entry.recitationType] || TYPE_META.BOTH;

                                        if (activeDensity === 'grid') {
                                            return (
                                                <div
                                                    key={entry.id}
                                                    className="premium-glass relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-700/80 px-5 py-3.5 shadow-none flex items-center justify-between gap-2.5 h-full"
                                                >
                                                    <div className={`absolute top-0 right-0 bottom-0 w-1.5 ${pal.bar}`} />
                                                    <div className="pr-3 min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <h3 className="text-lg sm:text-xl xl:text-2xl font-black text-slate-900 dark:text-white leading-[1.42] py-0.5 truncate min-w-0">
                                                                {entry.studentName}
                                                            </h3>
                                                            <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 ${typeBadge.cls}`}>
                                                                {typeBadge.label}
                                                            </span>
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 mt-1">
                                                            {entry.assignedTeacherName && (
                                                                <span className="text-slate-700 dark:text-slate-200 truncate">
                                                                    عند أ. {getFirstName(entry.assignedTeacherName)}
                                                                </span>
                                                            )}
                                                            {entry.familyName && (
                                                                <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 ${pal.pill}`}>
                                                                    {entry.familyName}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        }

                                        if (activeDensity === 'stretch') {
                                            return (
                                                <div
                                                    key={entry.id}
                                                    className="premium-glass relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-700/80 px-6 py-4 shadow-none flex items-center justify-between gap-4 h-full"
                                                >
                                                    {/* Colored Right Accent Strip */}
                                                    <div className={`absolute top-0 right-0 bottom-0 w-2 ${pal.bar}`} />

                                                    <div className="pr-4 min-w-0 flex-1">
                                                        <div className="flex flex-wrap items-center gap-2.5">
                                                            <h3 className={`${activeCount >= 5 ? 'text-xl sm:text-2xl xl:text-[1.6rem] leading-[1.38]' : 'text-xl sm:text-2xl xl:text-[1.85rem] leading-[1.42]'} font-black text-slate-900 dark:text-white py-0.5 truncate max-w-full`}>
                                                                {entry.studentName}
                                                            </h3>
                                                            <span className={`px-2.5 py-0.5 rounded-xl border text-xs font-black shrink-0 ${typeBadge.cls}`}>
                                                                {typeBadge.label}
                                                            </span>
                                                        </div>

                                                        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 mt-1.5">
                                                            {entry.assignedTeacherName && (
                                                                <span className="text-slate-700 dark:text-slate-200">
                                                                    عند أ. {getFirstName(entry.assignedTeacherName)}
                                                                </span>
                                                            )}
                                                            {entry.familyName && (
                                                                <>
                                                                    <span className="opacity-40">•</span>
                                                                    <span className={`px-2.5 py-0.5 rounded-lg border text-xs font-black ${pal.pill}`}>
                                                                        {entry.familyName}
                                                                    </span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {(entry.todayPages > 0 || entry.reviewPlan) && (
                                                        <div className="flex flex-col items-end gap-2 shrink-0">
                                                            <span className="px-3 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 text-xs sm:text-sm font-bold shrink-0">
                                                                {entry.todayPages > 0
                                                                    ? `أنجز اليوم: ${entry.todayPages} ص`
                                                                    : `المراجعة: ${entry.reviewPlan}`}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        }

                                        return (
                                            <div
                                                key={entry.id}
                                                className="premium-glass relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-700/80 p-5 sm:p-6 shadow-none flex items-center justify-between gap-4"
                                            >
                                                {/* Colored Right Accent Strip */}
                                                <div className={`absolute top-0 right-0 bottom-0 w-2 ${pal.bar}`} />

                                                <div className="pr-4 min-w-0 flex-1 space-y-1.5">
                                                    <div className="flex flex-wrap items-center gap-2.5">
                                                        <h3 className="text-2xl sm:text-3xl xl:text-4xl font-black text-slate-900 dark:text-white leading-[1.5] py-1 truncate max-w-full">
                                                            {entry.studentName}
                                                        </h3>
                                                        <span className={`px-2.5 py-0.5 rounded-xl border text-xs font-black shrink-0 ${typeBadge.cls}`}>
                                                            {typeBadge.label}
                                                        </span>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400">
                                                        {entry.assignedTeacherName && (
                                                            <span className="text-slate-700 dark:text-slate-200">
                                                                عند أ. {getFirstName(entry.assignedTeacherName)}
                                                            </span>
                                                        )}
                                                        {entry.familyName && (
                                                            <>
                                                                <span className="opacity-40">•</span>
                                                                <span className={`px-2.5 py-0.5 rounded-lg border text-xs font-black ${pal.pill}`}>
                                                                    {entry.familyName}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>

                                                {(entry.todayPages > 0 || entry.reviewPlan) && (
                                                    <div className="flex flex-col items-end gap-2 shrink-0">
                                                        <span className="px-3 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 text-xs sm:text-sm font-bold">
                                                            {entry.todayPages > 0
                                                                ? `أنجز اليوم: ${entry.todayPages} ص`
                                                                : `المراجعة: ${entry.reviewPlan}`}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            {/* Pinned Up Next Highlight Banner */}
                            {upNextEntry && (
                                <div className={`shrink-0 mt-auto rounded-3xl bg-gradient-to-l from-emerald-600 to-teal-600 text-white border border-emerald-400/30 flex flex-wrap items-center justify-between gap-4 ${activeCount <= 4 ? 'px-6 py-5 sm:py-6' : 'px-6 py-3.5'
                                    }`}>
                                    <div className="space-y-1 min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="px-3 py-0.5 rounded-full bg-white/20 text-white text-xs font-black">
                                                استعد، أنت التالي • #{upNextEntry.position}
                                            </span>
                                            <span className="px-2.5 py-0.5 rounded-full bg-black/15 text-emerald-50 text-xs font-bold">
                                                {(TYPE_META[upNextEntry.recitationType] || TYPE_META.BOTH).label}
                                            </span>
                                            {upNextEntry.familyName && (
                                                <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-white text-xs font-bold">
                                                    {upNextEntry.familyName}
                                                </span>
                                            )}
                                        </div>
                                        <div className={`${activeDensity === 'normal'
                                                ? 'text-3xl sm:text-4xl xl:text-5xl'
                                                : activeCount >= 5
                                                    ? 'text-2xl sm:text-3xl xl:text-[2.15rem]'
                                                    : 'text-2xl sm:text-3xl xl:text-4xl'
                                            } font-black leading-[1.48] py-0.5 truncate`}>
                                            {upNextEntry.studentName}
                                        </div>
                                    </div>

                                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                                        <span className="text-sm sm:text-base font-black text-emerald-50">
                                            لأول معلم يفضى
                                        </span>
                                        {upNextEntry.reviewPlan && (
                                            <span className="px-3 py-1 rounded-xl bg-white/15 text-white text-xs font-bold">
                                                المطلوب: {upNextEntry.reviewPlan}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )}
                        </section>

                        {/* Left Column: Waiting Queue Table */}
                        <section className="lg:col-span-6 premium-glass rounded-3xl border border-slate-200/80 dark:border-slate-700/80 p-4 sm:p-5 shadow-none flex flex-col min-h-0 lg:overflow-hidden">
                            <div className="flex items-center justify-between gap-3 pb-3 mb-2 border-b border-slate-200/70 dark:border-slate-700/70 shrink-0">
                                <div className="flex items-center gap-2.5">
                                    <h2 className="text-base sm:text-lg font-black text-slate-800 dark:text-white">الطابور</h2>
                                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-xs font-black">
                                        {remainingWaiting.length}
                                    </span>
                                    {queueTotalPages > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => setRotationTick(t => t + 1)}
                                            className="px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/70 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-[11px] font-black"
                                        >
                                            صفحة {queuePage + 1} / {queueTotalPages}
                                        </button>
                                    )}
                                </div>
                                <div className="text-xs font-bold text-slate-400">
                                    <span>المراجعة المطلوبة</span>
                                </div>
                            </div>

                            {remainingWaiting.length === 0 ? (
                                <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
                                    <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/80 text-slate-400 flex items-center justify-center mb-3">
                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                    </div>
                                    <p className="text-base font-bold text-slate-500 dark:text-slate-400">
                                        {upNextEntry ? 'لا يوجد طلاب إضافيون بعد الطالب التالي' : 'قائمة الانتظار فارغة حالياً'}
                                    </p>
                                </div>
                            ) : (
                                <div className="flex-1 min-h-0 overflow-hidden divide-y divide-slate-200/70 dark:divide-slate-700/60 flex flex-col justify-start">
                                    {visibleWaiting.map((entry, idx) => {
                                        const pal = getPaletteForEntry(entry, queuePage * QUEUE_PAGE_SIZE + idx);
                                        const typeBadge = TYPE_META[entry.recitationType] || TYPE_META.BOTH;
                                        return (
                                            <div
                                                key={entry.id}
                                                className={`${isWaitingCompact ? 'py-2 px-2' : 'py-3 px-2'} flex items-center justify-between gap-3 hover:bg-white/40 dark:hover:bg-slate-800/40 rounded-2xl transition-colors`}
                                            >
                                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                                    <span className={`${isWaitingCompact ? 'w-8 h-8 text-xs' : 'w-9 h-9 text-sm'} rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-black flex items-center justify-center shrink-0`}>
                                                        {entry.position}
                                                    </span>

                                                    {entry.familyName && (
                                                        <span className={`hidden sm:inline-flex px-2.5 py-1 rounded-xl border text-xs font-black shrink-0 ${pal.pill}`}>
                                                            {entry.familyName}
                                                        </span>
                                                    )}

                                                    <span className={`${isWaitingCompact ? 'text-base sm:text-lg xl:text-xl' : 'text-lg sm:text-xl xl:text-2xl'} font-black text-slate-900 dark:text-white leading-[1.55] py-0.5 truncate`}>
                                                        {entry.studentName}
                                                    </span>

                                                    <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-black shrink-0 ${typeBadge.cls}`}>
                                                        {typeBadge.label}
                                                    </span>
                                                </div>

                                                <div className="shrink-0">
                                                    <span className="min-w-[68px] text-left text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
                                                        {entry.reviewPlan || '—'}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    </main>
                )}

                {/* Bottom Footer Strip: Family Race (only when families exist) */}
                {!loading && (displayStats.familyRace || []).length > 0 && (
                    <footer className="w-full shrink-0">
                        <div className="w-full premium-glass shadow-none px-5 py-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center gap-4">
                            <span className="text-xs sm:text-sm font-black text-slate-600 dark:text-slate-300 shrink-0">
                                سباق الأسر
                            </span>
                            <div className="flex-1 flex flex-wrap items-center gap-4 min-w-0">
                                {displayStats.familyRace.map((fam, idx) => {
                                    const pal = familyColorMap.get(Number(fam.id)) || FAMILY_PALETTE[idx % FAMILY_PALETTE.length];
                                    const pct = Math.max(0, Math.min(100, Number(fam.progressPct) || 0));
                                    const completed = Number(fam.completedCount) || 0;
                                    const total = Number(fam.totalCount) || 0;
                                    return (
                                        <div key={fam.id} className="flex items-center gap-2.5 min-w-[140px] flex-1">
                                            <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-black leading-[1.4] shrink-0 ${pal.pill}`}>
                                                {fam.name}
                                            </span>
                                            <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-700/80 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${pal.bar} transition-all duration-500`}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <span className={`text-xs font-black ${pct === 100 && total > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'}`}>
                                                    {pct}%
                                                </span>
                                                {total > 0 && (
                                                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
                                                        ({completed}/{total})
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </footer>
                )}
            </div>
        </div>
    );
}
