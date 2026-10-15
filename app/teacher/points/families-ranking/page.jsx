'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../../../components/Navbar';
import { useTheme } from '../../../components/ThemeProvider';
import LoadingScreen from '../../../components/LoadingScreen';
import BackButton from '../../../components/BackButton';
import { motion, AnimatePresence } from 'framer-motion';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';

const CountUp = ({ end, duration = 2500, delay = 0 }) => {
    const [count, setCount] = useState(0);
    const startRef = useRef(0);
    const hasMounted = useRef(false);

    useEffect(() => {
        let startTime = null;
        let animationFrame;

        const currentStart = startRef.current;
        const targetEnd = end;

        // If it's an update, don't use delay and use a faster duration
        const actualDelay = hasMounted.current ? 0 : delay;
        const actualDuration = hasMounted.current ? 1000 : duration;

        hasMounted.current = true;

        if (currentStart === targetEnd) {
            const t = setTimeout(() => setCount(targetEnd), 0);
            return () => clearTimeout(t);
        }

        const animate = (currentTime) => {
            if (!startTime) startTime = currentTime;
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / actualDuration, 1);

            // easeOutExpo
            const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);

            const currentVal = Math.floor(currentStart + (targetEnd - currentStart) * easeProgress);
            setCount(currentVal);

            if (progress < 1) {
                animationFrame = requestAnimationFrame(animate);
            } else {
                startRef.current = targetEnd;
            }
        };

        const timeoutId = setTimeout(() => {
            animationFrame = requestAnimationFrame(animate);
        }, actualDelay);

        return () => {
            clearTimeout(timeoutId);
            if (animationFrame) cancelAnimationFrame(animationFrame);
        };
    }, [end, duration, delay]);

    return <span>{count}</span>;
};

export default function FamiliesRankingPage() {
    const router = useRouter();
    const { isDarkMode, mounted } = useTheme();
    const [user, setUser] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const storedUser = localStorage.getItem('user');
                if (storedUser) return JSON.parse(storedUser);
            } catch (e) { }
        }
        return null;
    });
    const [families, setFamilies] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const storedUser = localStorage.getItem('user');
                if (storedUser) {
                    const u = JSON.parse(storedUser);
                    const cached = localStorage.getItem(`teacher_families_ranking_${u.id}`);
                    if (cached) return JSON.parse(cached);
                }
            } catch (e) { }
        }
        return [];
    });

    // Reveal Mode States
    const [revealMode, setRevealMode] = useState('idle'); // 'idle', 'gathering', 'shuffling', 'distributing', 'ready'
    const [revealedIds, setRevealedIds] = useState([]);
    const [deckState, setDeckState] = useState({});

    const { width, height } = useWindowSize();
    const [showConfetti, setShowConfetti] = useState(false);
    const prevFirstPlaceId = useRef(null);

    // Trigger confetti when first place changes (only in normal mode) or when 1st place is revealed (in reveal mode)
    useEffect(() => {
        if (families.length > 0) {
            const currentFirstPlaceId = families[0].id;

            if (revealMode === 'idle') {
                if (prevFirstPlaceId.current && prevFirstPlaceId.current !== currentFirstPlaceId) {
                    setShowConfetti(true);
                    setTimeout(() => setShowConfetti(false), 5000);
                }
                prevFirstPlaceId.current = currentFirstPlaceId;
            } else if (revealMode === 'ready') {
                // In reveal mode, trigger confetti if the 1st place is revealed
                if (revealedIds.includes(currentFirstPlaceId) && prevFirstPlaceId.current !== 'REVEALED') {
                    setShowConfetti(true);
                    setTimeout(() => setShowConfetti(false), 7000);
                    prevFirstPlaceId.current = 'REVEALED';
                }
            }
        }
    }, [families, revealMode, revealedIds]);

    const [loading, setLoading] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const storedUser = localStorage.getItem('user');
                if (storedUser) {
                    const u = JSON.parse(storedUser);
                    if (localStorage.getItem(`teacher_families_ranking_${u.id}`)) return false;
                }
            } catch (e) { }
        }
        return true;
    });
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showFullscreenPrompt, setShowFullscreenPrompt] = useState(false);
    const [isSharing, setIsSharing] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const captureRef = useRef(null);

    useEffect(() => {
        const handleFullscreenChange = () => {
            const isFull = !!document.fullscreenElement;
            setIsFullscreen(isFull);
            if (isFull) {
                setShowFullscreenPrompt(true);
            } else {
                setShowFullscreenPrompt(false);
                setRevealMode('idle');
            }
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const toggleFullscreen = async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
            } else {
                if (document.exitFullscreen) {
                    await document.exitFullscreen();
                }
            }
        } catch (err) {
            console.error("Error attempting to enable fullscreen:", err);
        }
    };

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        } else {
            router.push('/login');
        }
    }, [router]);

    const fetchFamiliesData = useCallback(async (isInitial = false, bypassCache = false) => {
        if (isInitial) setLoading(true);
        try {
            const params = new URLSearchParams();
            const uid = user?.id || (typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}').id : null);
            if (uid) {
                params.append('teacherId', uid);
            }
            params.append('aggregate', 'true');
            params.append('groupBy', 'family');
            params.append('t', Date.now().toString()); // always bust HTTP cache

            const fetchOptions = { cache: 'no-store' };
            const res = await fetch(`/api/points?${params.toString()}`, fetchOptions);
            if (res.ok) {
                const data = await res.json();
                setFamilies(data);
                if (uid) {
                    try { localStorage.setItem(`teacher_families_ranking_${uid}`, JSON.stringify(data)); } catch (e) { }
                }
            }
        } catch (error) {
            console.error(error);
        } finally {
            if (isInitial) setLoading(false);
        }
    }, [user]);

    // Force refresh: clears ALL caches (localStorage + Service Worker) then re-fetches
    const forceRefresh = useCallback(async () => {
        setIsRefreshing(true);
        const toastId = toast.loading('جاري مسح الكاش وتحديث البيانات...');
        try {
            // 1. Clear localStorage cache for this page
            const uid = user?.id || (typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}').id : null);
            if (uid) {
                try { localStorage.removeItem(`teacher_families_ranking_${uid}`); } catch (e) { }
            }

            // 2. Clear Service Worker caches (api-live-cache & api-cache)
            if (typeof window !== 'undefined' && 'caches' in window) {
                const cacheNames = await caches.keys();
                await Promise.all(
                    cacheNames
                        .filter(name => name.includes('api'))
                        .map(name => caches.delete(name))
                );
            }

            // 3. Tell SW to purge if active
            if (navigator.serviceWorker && navigator.serviceWorker.controller) {
                navigator.serviceWorker.controller.postMessage({
                    type: 'CLEAR_CACHE',
                    urlPattern: '/api/points'
                });
            }

            // 4. Force hard re-fetch bypassing all caches
            await fetchFamiliesData(false, true);

            toast.success('تم التحديث وجلب أحدث البيانات بنجاح! 🔄', { id: toastId });
        } catch (err) {
            toast.error('حدث خطأ أثناء التحديث', { id: toastId });
        } finally {
            setIsRefreshing(false);
        }
    }, [user, fetchFamiliesData]);

    useEffect(() => {
        if (!user) return;

        const hasCache = typeof window !== 'undefined' && localStorage.getItem(`teacher_families_ranking_${user.id}`);
        fetchFamiliesData(!hasCache);

        // Refresh every 3 seconds for real-time updates ONLY if not in reveal mode
        let interval;
        if (revealMode === 'idle') {
            interval = setInterval(() => fetchFamiliesData(false), 3000);
        }
        return () => {
            if (interval) clearInterval(interval);
        }
    }, [fetchFamiliesData, user, revealMode]);

    // --- Reveal Mode Actions ---
    const startRevealMode = () => {
        setRevealMode('gathering');
        setRevealedIds([]);
        prevFirstPlaceId.current = null; // Reset confetti tracker

        // Initialize deck state to gather all cards in the center
        const initialDeck = {};
        families.forEach((f, i) => {
            initialDeck[f.id] = { z: families.length - i, r: (Math.random() - 0.5) * 8, x: 0 };
        });
        setDeckState(initialDeck);

        // Wait for gathering to finish, then start rapid shuffling
        setTimeout(() => {
            setRevealMode('shuffling');
            let shuffles = 0;
            const maxShuffles = 8;

            const interval = setInterval(() => {
                setDeckState(prev => {
                    const next = { ...prev };
                    const ids = Object.keys(next);
                    if (ids.length < 2) return next;

                    // Pick one random card to "pull out" like a dealer shuffling
                    const pullId = ids[Math.floor(Math.random() * ids.length)];
                    const direction = Math.random() > 0.5 ? 1 : -1;

                    ids.forEach(id => {
                        if (id === pullId) {
                            next[id].x = direction * (180 + Math.random() * 50);
                            next[id].z = ids.length + 1; // Put on top
                            next[id].r = (Math.random() - 0.5) * 15;
                        } else {
                            next[id].x = (Math.random() - 0.5) * 10; // slight jiggle
                            next[id].z = Math.max(1, next[id].z - 1);
                        }
                    });

                    // After a split second, put it back in the deck
                    setTimeout(() => {
                        setDeckState(curr => {
                            const back = { ...curr };
                            if (back[pullId]) {
                                back[pullId].x = (Math.random() - 0.5) * 6;
                                back[pullId].r = (Math.random() - 0.5) * 8;
                            }
                            return back;
                        });
                    }, 200);

                    return next;
                });

                shuffles++;
                if (shuffles >= maxShuffles) {
                    clearInterval(interval);

                    // Distribute cards back to their grid positions
                    setTimeout(() => {
                        setRevealMode('distributing');
                        setDeckState({}); // Reset transforms

                        setTimeout(() => {
                            setRevealMode('ready');
                        }, 800); // Wait for distribution to finish
                    }, 600); // Wait for last card to return to center
                }
            }, 500); // 500ms cycle
        }, 800); // 800ms gathering animation time
    };

    const cancelRevealMode = () => {
        setRevealMode('idle');
        setRevealedIds([]);
        setDeckState({});
        fetchFamiliesData(false, true); // re-fetch to restore normal
    };

    const handleRevealCard = (familyId) => {
        if (revealMode === 'ready' && !revealedIds.includes(familyId)) {
            setRevealedIds(prev => [...prev, familyId]);
        }
    };
    // ---------------------------

    const [currentPage, setCurrentPage] = useState(0);
    const STUDENTS_PER_PAGE = 5;

    const maxStudents = families.reduce((max, f) => Math.max(max, f.students.length), 0);
    const totalPages = Math.ceil(maxStudents / STUDENTS_PER_PAGE) || 1;

    // Auto-pagination effect for TV display
    useEffect(() => {
        if (totalPages <= 1) {
            setCurrentPage(0);
            return;
        }

        const interval = setInterval(() => {
            setCurrentPage(prev => (prev + 1) % totalPages);
        }, 8000); // Switch pages every 8 seconds

        return () => clearInterval(interval);
    }, [totalPages]);

    const handleShare = async () => {
        if (!captureRef.current) return;

        setIsSharing(true);
        toast.loading('جاري تجهيز الصورة...', { id: 'share' });

        try {
            await new Promise(resolve => setTimeout(resolve, 1000));
            const { toPng } = await import('html-to-image');
            const dataUrl = await toPng(captureRef.current, {
                cacheBust: true,
                backgroundColor: isDarkMode ? '#0f172a' : '#f8fafc',
                style: { padding: '40px', borderRadius: '0px' }
            });
            const link = document.createElement('a');
            link.download = `ترتيب-الاسر-${new Date().toLocaleDateString('ar-EG')}.png`;
            link.href = dataUrl;
            link.click();
            toast.success('تم الحفظ بنجاح! 🎉', { id: 'share' });
        } catch (err) {
            toast.error('حدث خطأ أثناء حفظ الصورة', { id: 'share' });
        } finally {
            setIsSharing(false);
        }
    };

    if (!mounted || loading) return <LoadingScreen />;

    return (
        <div className={`min-h-screen bg-slate-50 dark:bg-slate-950 rtl font-noto ${isFullscreen ? 'p-8' : 'pb-20'} relative overflow-hidden`} dir="rtl">
            {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={1500} gravity={0.12} style={{ position: 'fixed', top: 0, left: 0, zIndex: 999, pointerEvents: 'none' }} />}
            {!isFullscreen && <Navbar userType={user?.role === 'SUPERVISOR' ? 'supervisor' : 'teacher'} userName={user?.name || ''} />}

            <div className="fixed inset-0 pointer-events-none overflow-hidden opacity-30 dark:opacity-40">
                <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500 rounded-full blur-[150px] animate-pulse-slow"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-emerald-500 rounded-full blur-[150px] animate-pulse-slow"></div>
            </div>

            <main className={`max-w-7xl mx-auto px-4 ${isFullscreen ? '' : 'pt-6 sm:pt-8'} relative z-10`}>
                {!isFullscreen && (
                    <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 mb-8">
                        <BackButton
                            href="/teacher/points"
                            text="العودة لنظام النقاط"
                            className="!mb-0 self-start"
                        />
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                            {!isSharing && (
                                <button
                                    onClick={handleShare}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 rounded-2xl font-black shadow-lg transition-all active:scale-95 border border-slate-200 dark:border-slate-800 text-sm sm:text-base"
                                >
                                    <span>📸</span>
                                    حفظ كصورة
                                </button>
                            )}
                            <div className="flex flex-wrap gap-2">
                                {revealMode === 'idle' ? (
                                    <button
                                        onClick={startRevealMode}
                                        className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-2xl font-black shadow-lg shadow-amber-500/30 transition-all active:scale-95 border border-amber-600 text-sm sm:text-base"
                                        title="بدء الإعلان التشويقي"
                                    >
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                                        </svg>
                                        وضع الاعلان
                                    </button>
                                ) : (
                                    <button
                                        onClick={cancelRevealMode}
                                        className="flex items-center gap-2 px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 rounded-2xl font-black shadow-lg transition-all active:scale-95 border border-slate-300 dark:border-slate-700 text-sm sm:text-base"
                                    >
                                        إلغاء وضع الإعلان
                                    </button>
                                )}
                                <button
                                    onClick={forceRefresh}
                                    disabled={isRefreshing || revealMode !== 'idle'}
                                    className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl font-black shadow-lg transition-all active:scale-95 border text-sm sm:text-base ${isRefreshing
                                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-400 border-slate-300 dark:border-slate-600 cursor-not-allowed'
                                        : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500 shadow-emerald-200 dark:shadow-none'
                                        }`}
                                >
                                    <span className={isRefreshing ? 'animate-spin inline-block' : ''}>
                                        {isRefreshing ? '⏳' : '🔄'}
                                    </span>
                                    {isRefreshing ? 'جاري التحديث...' : 'تحديث جبري'}
                                </button>
                            </div>

                            <button
                                onClick={toggleFullscreen}
                                className="flex items-center gap-2 px-5 py-2.5 bg-slate-800 dark:bg-slate-800 text-white rounded-2xl font-black shadow-lg transition-all active:scale-95 border border-slate-700 text-sm sm:text-base"
                            >
                                <span>📺</span>
                                وضع الشاشة الكاملة
                            </button>
                        </div>
                    </div>
                )}

                {isFullscreen && (
                    <button
                        onClick={toggleFullscreen}
                        className="fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-2 bg-black/50 hover:bg-black/80 backdrop-blur-md text-white rounded-xl font-bold transition-all border border-white/10"
                    >
                        <span>✕</span>
                        إنهاء العرض
                    </button>
                )}

                {/* Fullscreen Reveal Mode Prompt Modal */}
                {showFullscreenPrompt && revealMode === 'idle' && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
                        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl border border-slate-100 dark:border-slate-800 text-center relative overflow-hidden">
                            <div className="text-6xl mb-4 animate-bounce-slow">✨</div>
                            <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">عرض تشويقي؟</h3>
                            <p className="text-slate-500 dark:text-slate-400 font-bold mb-6">
                                هل ترغب في بدء العرض بوضع الإعلان التشويقي وإخفاء النتائج للكشف عنها تباعاً؟
                            </p>
                            <div className="flex flex-col gap-3">
                                <button
                                    onClick={() => {
                                        setShowFullscreenPrompt(false);
                                        startRevealMode();
                                    }}
                                    className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-lg transition-all shadow-lg shadow-indigo-200 dark:shadow-none hover:scale-105 active:scale-95"
                                >
                                    نعم، شغل التشويق! ✨
                                </button>
                                <button
                                    onClick={() => {
                                        setShowFullscreenPrompt(false);
                                    }}
                                    className="w-full py-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold transition-all hover:scale-105 active:scale-95"
                                >
                                    لا، اعرض الترتيب مباشرة
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                <div ref={captureRef} className={`relative flex flex-col items-center w-full ${isSharing ? 'p-12' : ''}`}>
                    <div className="text-center mb-10 relative w-full">
                        <div className="inline-block animate-bounce-slow mb-6">
                            <span className="text-6xl sm:text-8xl">👥</span>
                        </div>
                        {!isSharing && (
                            <div className="absolute top-0 right-0 md:right-5 flex items-center gap-2 bg-emerald-500/10 text-emerald-600 px-3 py-1 rounded-full text-[10px] font-black animate-pulse border border-emerald-500/20">
                                <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                                بث مباشر للنتائج
                            </div>
                        )}
                        {!isSharing && totalPages > 1 && (
                            <div className="absolute top-0 left-0 md:left-5 flex items-center gap-2 bg-indigo-500/10 text-indigo-600 px-4 py-2 rounded-full text-xs font-black border border-indigo-500/20">
                                الصفحة {currentPage + 1} من {totalPages}
                            </div>
                        )}
                        <h1 className="text-5xl md:text-7xl font-black text-slate-800 dark:text-white mb-6 tracking-tight">
                            ترتيب <span className="text-indigo-500">الأسر</span>
                        </h1>
                    </div>

                    {families.length === 0 ? (
                        <div className="text-center py-20 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl rounded-[3rem] border border-slate-200 dark:border-slate-800">
                            <div className="text-6xl mb-4">📭</div>
                            <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">لا يوجد أسر حالياً</h3>
                            <p className="text-slate-500 dark:text-slate-400">لم يتم إضافة أسر أو رصد نقاط لها بعد.</p>
                        </div>
                    ) : (
                        <div className={`relative w-full min-h-[500px] ${revealMode === 'gathering' || revealMode === 'shuffling' ? 'grid place-items-center' : 'flex flex-wrap justify-center gap-6'}`}>
                            {families.map((family, index) => {
                                const isStacked = revealMode === 'gathering' || revealMode === 'shuffling';
                                const isSecret = revealMode !== 'idle' && !revealedIds.includes(family.id);
                                const ds = deckState[family.id] || { x: 0, r: 0, z: 1 };
                                const isVisualShuffling = revealMode === 'gathering' || revealMode === 'shuffling' || revealMode === 'distributing';

                                return (
                                    <motion.div
                                        layout
                                        initial={{ opacity: 0, y: 50 }}
                                        animate={{
                                            opacity: 1,
                                            y: 0,
                                            x: isStacked ? ds.x : 0,
                                            rotate: isStacked ? ds.r : 0,
                                            scale: isStacked ? 1 : (index === 0 && !isSecret ? 1.05 : index === 1 && !isSecret ? 1.02 : 1)
                                        }}
                                        transition={{
                                            type: "spring",
                                            stiffness: 250,
                                            damping: 25,
                                            mass: 1.2
                                        }}
                                        key={family.id}
                                        onClick={() => handleRevealCard(family.id)}
                                        style={{ zIndex: isStacked ? ds.z : (families.length - index) }}
                                        className={`${isStacked ? 'col-start-1 row-start-1 w-[320px] shadow-2xl' : 'w-full md:w-[calc(50%-12px)] lg:w-[calc(25%-18px)] min-w-[280px]'} max-w-sm bg-white dark:bg-slate-900 rounded-[2rem] overflow-hidden ${isSecret && revealMode === 'ready' ? 'cursor-pointer hover:ring-4 ring-amber-400' : ''} ${index === 0 && !isSecret && !isStacked ? 'border-amber-400 dark:border-amber-500 border-2 shadow-[0_10px_35px_rgba(251,191,36,0.4)] z-30' : index === 1 && !isSecret && !isStacked ? 'border-slate-400 dark:border-slate-500 border-2 shadow-[0_10px_20px_rgba(148,163,184,0.25)] z-20' : index === 2 && !isSecret && !isStacked ? 'border-amber-700/50 dark:border-amber-700 border-2 shadow-[0_5px_15px_rgba(180,83,9,0.15)] z-10' : 'border-slate-200 dark:border-slate-800 border-2'} ${!isSharing && index > 2 && !isSecret && !isStacked ? 'premium-glass shadow-xl hover:shadow-2xl hover:-translate-y-1' : ''}`}
                                    >
                                        <div className={`p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between relative overflow-hidden ${isSecret ? 'bg-slate-100 dark:bg-slate-800/80' : index === 0 ? 'bg-gradient-to-bl from-amber-100 to-amber-50 dark:from-amber-900/40 dark:to-slate-900' : index === 1 ? 'bg-gradient-to-bl from-slate-200 to-slate-50 dark:from-slate-700/40 dark:to-slate-900' : index === 2 ? 'bg-gradient-to-bl from-amber-100/50 to-orange-50 dark:from-amber-900/20 dark:to-slate-900' : 'bg-slate-50 dark:bg-slate-900/50'}`}>
                                            {/* Subtle animated glowing orb behind the title */}
                                            {index === 0 && !isSecret && <div className="absolute top-0 right-0 w-32 h-32 bg-amber-400 opacity-30 blur-3xl animate-pulse rounded-full pointer-events-none"></div>}
                                            {index === 1 && !isSecret && <div className="absolute top-0 right-0 w-32 h-32 bg-slate-400 opacity-15 blur-3xl animate-pulse rounded-full pointer-events-none" style={{ animationDelay: '0.5s' }}></div>}
                                            {index === 2 && !isSecret && <div className="absolute top-0 right-0 w-32 h-32 bg-amber-700 opacity-10 blur-3xl animate-pulse rounded-full pointer-events-none" style={{ animationDelay: '1s' }}></div>}
                                            <div className="relative z-10 flex-1 h-8 flex items-center">
                                                <AnimatePresence>
                                                    {isSecret ? (
                                                        <motion.h2
                                                            key="secret-title"
                                                            initial={{ opacity: 0 }}
                                                            animate={{ opacity: 1, transition: { duration: 0.6 } }}
                                                            exit={{ opacity: 0, transition: { duration: 0.6, ease: 'easeOut' } }}
                                                            className="absolute inset-y-0 right-0 flex items-center gap-2 text-2xl font-black text-slate-500 dark:text-slate-400 w-full"
                                                        >
                                                            <span className="animate-pulse inline-block">❓</span>
                                                            مجموعة غامضة
                                                        </motion.h2>
                                                    ) : (
                                                        <motion.h2
                                                            key="real-title"
                                                            initial={{ opacity: 0, y: index === 0 ? -30 : -20, scale: index === 0 ? 0.8 : 1 }}
                                                            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: index === 0 ? 0.8 : 0.5, ease: 'easeOut', delay: 0.2 } }}
                                                            exit={{ opacity: 0, transition: { duration: 0.4, ease: 'easeOut' } }}
                                                            className={`absolute inset-y-0 right-0 flex items-center text-2xl font-black truncate w-full ${index === 0 ? 'text-transparent bg-clip-text bg-gradient-to-r from-amber-500 to-yellow-500 dark:from-amber-400 dark:to-yellow-400 drop-shadow-md tracking-wide' : 'text-slate-800 dark:text-white'}`}
                                                            title={family.name}
                                                        >
                                                            {family.name}
                                                        </motion.h2>
                                                    )}
                                                </AnimatePresence>
                                            </div>
                                            {index === 0 && !isSecret && <span className="text-3xl relative z-10" title="المركز الأول">🥇</span>}
                                            {index === 1 && !isSecret && <span className="text-3xl relative z-10" title="المركز الثاني">🥈</span>}
                                            {index === 2 && !isSecret && <span className="text-3xl relative z-10" title="المركز الثالث">🥉</span>}
                                        </div>
                                        <div className="p-6 bg-slate-50 dark:bg-slate-950/50 text-center relative z-20">
                                            <div className="text-sm font-bold text-slate-500 mb-1">مجموع النقاط</div>
                                            <div className={`text-5xl font-black ${isSecret || isVisualShuffling ? 'text-slate-400' : index === 0 ? 'text-amber-500 dark:text-amber-400 drop-shadow-[0_0_15px_rgba(251,191,36,0.6)]' : index === 1 ? 'text-slate-500 dark:text-slate-300 drop-shadow-[0_0_10px_rgba(148,163,184,0.5)]' : index === 2 ? 'text-amber-700 dark:text-amber-600 drop-shadow-[0_0_10px_rgba(180,83,9,0.4)]' : 'text-indigo-600 dark:text-indigo-400'}`}>
                                                {isVisualShuffling ? "???" : <CountUp end={family.totalPoints} duration={2500} delay={revealMode === 'ready' ? 0 : (families.length - 1 - index) * 300} />}
                                            </div>
                                        </div>
                                        <div className="p-4 bg-white dark:bg-slate-900 relative">
                                            <h3 className="text-sm font-bold text-slate-400 mb-3 px-2">أعضاء الأسرة:</h3>
                                            <div className="space-y-2 min-h-[300px] relative">
                                                <AnimatePresence>
                                                    {isSecret ? (
                                                        <motion.div
                                                            key="secret"
                                                            initial={{ opacity: 0, y: -8 }}
                                                            animate={{ opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut', delay: 0.2 } }}
                                                            exit={{ opacity: 0, y: -8, transition: { duration: 0.6, ease: 'easeOut' } }}
                                                            className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 space-y-6 opacity-80 bg-white dark:bg-slate-900 z-10"
                                                        >
                                                            {isVisualShuffling ? (
                                                                <div className="w-16 h-16 border-4 border-slate-300 border-t-amber-500 rounded-full animate-spin"></div>
                                                            ) : (
                                                                <>
                                                                    <div className="w-20 h-20 bg-amber-100 dark:bg-amber-900/50 rounded-full flex items-center justify-center animate-pulse">
                                                                        <svg className="w-10 h-10 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                                                                        </svg>
                                                                    </div>
                                                                    <p className="text-xl font-black text-slate-600 dark:text-slate-300">
                                                                        انقر للكشف عن المجموعة!
                                                                    </p>
                                                                </>
                                                            )}
                                                        </motion.div>
                                                    ) : (
                                                        <motion.div
                                                            key="revealed"
                                                            initial={{ opacity: 0, y: 8 }}
                                                            animate={{ opacity: 1, y: 0, transition: { duration: 0.9, ease: 'easeOut', delay: 0.2 } }}
                                                            exit={{ opacity: 0, y: 8, transition: { duration: 0.6, ease: 'easeOut' } }}
                                                            className="min-h-[300px] relative overflow-hidden rounded-xl"
                                                        >
                                                            {/* Light Sweep Effect */}
                                                            <motion.div
                                                                initial={{ left: '-150%' }}
                                                                animate={{ left: '150%' }}
                                                                transition={{ duration: index === 0 ? 3 : 2.2, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
                                                                style={{ transform: 'skewX(-20deg)' }}
                                                                className={`absolute top-0 bottom-0 w-[150%] pointer-events-none z-50 ${index === 0 ? 'bg-gradient-to-r from-transparent via-amber-300/60 dark:via-amber-200/30 to-transparent' : 'bg-gradient-to-r from-transparent via-white/50 dark:via-white/20 to-transparent'}`}
                                                            />
                                                            
                                                            {/* Edge Glow Effect */}
                                                            <motion.div
                                                                initial={{ opacity: 0 }}
                                                                animate={{ opacity: [0, 1, 0] }}
                                                                transition={{ duration: index === 0 ? 3 : 2, times: [0, 0.4, 1], delay: 0.2 }}
                                                                className={`absolute inset-0 rounded-xl pointer-events-none z-40 ${index === 0 ? 'shadow-[inset_0_0_80px_rgba(251,191,36,0.6)] border border-amber-400/50' : index === 1 ? 'shadow-[inset_0_0_40px_rgba(148,163,184,0.3)]' : index === 2 ? 'shadow-[inset_0_0_40px_rgba(180,83,9,0.2)]' : 'shadow-[inset_0_0_40px_rgba(16,185,129,0.15)]'}`}
                                                            />

                                                            <div className="space-y-2 relative z-10">
                                                                {(() => {
                                                                    const familyTotalPages = Math.ceil(family.students.length / STUDENTS_PER_PAGE) || 1;
                                                                    const familyCurrentPage = currentPage % familyTotalPages;
                                                                    return family.students
                                                                        .sort((a, b) => b.totalPoints - a.totalPoints)
                                                                        .slice(familyCurrentPage * STUDENTS_PER_PAGE, (familyCurrentPage + 1) * STUDENTS_PER_PAGE)
                                                                        .map((student) => (
                                                                            <div key={student.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                                                                                <span className="font-bold text-slate-700 dark:text-slate-200 truncate pr-2 flex-1 min-w-0 text-right" title={student.name}>
                                                                                    {(() => {
                                                                                        if (!student.name) return '';
                                                                                        const exceptions = ['عبدالله صالح بن غانم', 'عبدالله فهد بن غانم'];
                                                                                        if (exceptions.some(e => student.name.includes(e))) return student.name;

                                                                                        const parts = student.name.trim().split(/\s+/);
                                                                                        if (parts.length <= 3) return student.name;

                                                                                        if (parts[parts.length - 2] === 'بن' || parts[parts.length - 2] === 'ابن') {
                                                                                            return `${parts[0]} ${parts[1]} ${parts[parts.length - 2]} ${parts[parts.length - 1]}`;
                                                                                        }

                                                                                        return `${parts[0]} ${parts[1]} ${parts[parts.length - 1]}`;
                                                                                    })()}
                                                                                </span>
                                                                                <span className="font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-1 rounded-lg text-sm shrink-0">
                                                                                    {student.totalPoints}
                                                                                </span>
                                                                            </div>
                                                                        ));
                                                                })()}
                                                            </div>
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>
                                            </div>
                                            {totalPages > 1 && !isSharing && (
                                                <div className="flex justify-center gap-1.5 mt-4 pb-2">
                                                    {Array.from({ length: totalPages }).map((_, i) => (
                                                        <div
                                                            key={i}
                                                            className={`h-1.5 rounded-full transition-all duration-500 ${i === currentPage ? 'w-6 bg-indigo-500' : 'w-2 bg-slate-200 dark:bg-slate-700'}`}
                                                        ></div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
