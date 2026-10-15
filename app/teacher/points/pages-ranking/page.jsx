'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../../../components/Navbar';
import { useTheme } from '../../../components/ThemeProvider';
import LoadingScreen from '../../../components/LoadingScreen';
import BackButton from '../../../components/BackButton';

export default function PagesRankingPage() {
    const router = useRouter();
    const { isDarkMode, mounted } = useTheme();
    const [user, setUser] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const storedUser = localStorage.getItem('user');
                if (storedUser) return JSON.parse(storedUser);
            } catch (e) {}
        }
        return null;
    });
    const [families, setFamilies] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const storedUser = localStorage.getItem('user');
                if (storedUser) {
                    const u = JSON.parse(storedUser);
                    const cached = localStorage.getItem(`teacher_families_pages_ranking_total_${u.id}`);
                    if (cached) return JSON.parse(cached);
                }
            } catch (e) {}
        }
        return [];
    });
    const [loading, setLoading] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const storedUser = localStorage.getItem('user');
                if (storedUser) {
                    const u = JSON.parse(storedUser);
                    if (localStorage.getItem(`teacher_families_pages_ranking_total_${u.id}`)) return false;
                }
            } catch (e) {}
        }
        return true;
    });
    const [period, setPeriod] = useState('total'); // 'total' or 'daily'
    const [isSwitching, setIsSwitching] = useState(false);
    const initialLoadDone = useRef(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isSharing, setIsSharing] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const captureRef = useRef(null);

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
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
    }, []);

    const fetchFamiliesData = useCallback(async (isInitial = false, bypassCache = false) => {
        if (isInitial) setLoading(true);
        try {
            const params = new URLSearchParams();
            const uid = user?.id || (typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}').id : null);
            if (uid) {
                params.append('teacherId', uid);
            }
            if (period === 'daily') {
                params.append('period', 'daily');
                const now = new Date();
                const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
                params.append('startDate', startOfDay.toISOString());
                params.append('endDate', endOfDay.toISOString());
            }
            params.append('t', Date.now().toString()); // always bust HTTP cache
            
            const fetchOptions = { cache: 'no-store' };
            const res = await fetch(`/api/sessions/pages-ranking?${params.toString()}`, fetchOptions);
            if (res.ok) {
                const data = await res.json();
                setFamilies(data);
                if (uid) {
                    const cacheKey = `teacher_families_pages_ranking_${period}_${uid}`;
                    try { localStorage.setItem(cacheKey, JSON.stringify(data)); } catch(e) {}
                }
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    }, [user, period]);

    // Force refresh: clears ALL caches (localStorage + Service Worker) then re-fetches
    const forceRefresh = useCallback(async () => {
        setIsRefreshing(true);
        const toastId = toast.loading('جاري تحديث البيانات والصفحات المسمعة...');
        try {
            // 1. Clear localStorage cache for this page
            const uid = user?.id || (typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}').id : null);
            if (uid) {
                try { localStorage.removeItem(`teacher_families_pages_ranking_${uid}`); } catch(e) {}
            }

            // 2. Clear Service Worker caches (api-live-cache & api-cache)
            if ('caches' in window) {
                const cacheNames = await caches.keys();
                await Promise.all(
                    cacheNames
                        .filter(name => name.includes('api'))
                        .map(name => caches.delete(name))
                );
            }

            // 3. Re-fetch fresh data
            await fetchFamiliesData(false, true);
            toast.success('تم تحديث الصفحات بنجاح! ✅', { id: toastId });
        } catch (err) {
            console.error('Force refresh error:', err);
            toast.error('حدث خطأ أثناء التحديث', { id: toastId });
        } finally {
            setIsRefreshing(false);
        }
    }, [user, fetchFamiliesData]);

    useEffect(() => {
        if (!user) return;
        
        const cacheKey = `teacher_families_pages_ranking_${period}_${user.id}`;
        const hasCache = typeof window !== 'undefined' && localStorage.getItem(cacheKey);
        
        if (initialLoadDone.current) {
            // تبديل بين المجموع/اليومي: حمّل الكاش فوراً + جيب البيانات بالخلفية
            if (hasCache) {
                try { setFamilies(JSON.parse(localStorage.getItem(cacheKey))); } catch(e) {}
            }
            setIsSwitching(true);
            fetchFamiliesData(false).then(() => setIsSwitching(false));
        } else {
            // أول مرة تفتح الصفحة
            fetchFamiliesData(!hasCache).then(() => { initialLoadDone.current = true; });
        }
        
        // Refresh every 3 seconds for real-time updates
        const interval = setInterval(() => fetchFamiliesData(false), 3000);
        return () => clearInterval(interval);
    }, [fetchFamiliesData, user, period]);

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
            link.download = `ترتيب-الصفحات-${new Date().toLocaleDateString('ar-EG')}.png`;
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
                                    className="flex items-center gap-2 px-6 py-3 bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 rounded-2xl font-black shadow-lg transition-all active:scale-95 border border-slate-200 dark:border-slate-800"
                                >
                                    <span>📸</span>
                                    حفظ كصورة
                                </button>
                            )}
                            <button
                                onClick={forceRefresh}
                                disabled={isRefreshing}
                                title="تحديث البيانات من السيرفر مباشرة"
                                className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-black shadow-lg transition-all active:scale-95 border ${
                                    isRefreshing
                                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-400 border-slate-300 dark:border-slate-600 cursor-not-allowed'
                                        : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500 shadow-emerald-200 dark:shadow-none'
                                }`}
                            >
                                <span className={isRefreshing ? 'animate-spin inline-block' : ''}>
                                    {isRefreshing ? '⏳' : '🔄'}
                                </span>
                                {isRefreshing ? 'جاري التحديث...' : 'تحديث جبري'}
                            </button>
                            <button 
                                onClick={toggleFullscreen}
                                className="flex items-center gap-2 px-6 py-3 bg-slate-800 dark:bg-slate-800 text-white rounded-2xl font-black shadow-lg transition-all active:scale-95 border border-slate-700"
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
                
                <div ref={captureRef} className={`relative flex flex-col items-center w-full ${isSharing ? 'p-12' : ''}`}>
                    <div className="text-center mb-10 relative w-full">
                        <div className="inline-block animate-bounce-slow mb-6">
                            <span className="text-6xl sm:text-8xl">📖</span>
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
                            ترتيب الأسر <span className="text-indigo-500">(الصفحات)</span>
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 text-lg font-bold mb-6">{period === 'daily' ? 'صفحات اليوم فقط' : 'إجمالي الصفحات المسمعة لطلاب كل أسرة'}</p>
                        
                        {/* Toggle: المجموع / اليومي */}
                        <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-inner">
                            <button
                                onClick={() => setPeriod('total')}
                                className={`px-8 py-3 rounded-xl text-base font-black transition-all duration-300 ${
                                    period === 'total'
                                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-300 dark:shadow-indigo-900/50 scale-105'
                                        : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                                }`}
                            >
                                📊 المجموع
                            </button>
                            <button
                                onClick={() => setPeriod('daily')}
                                className={`px-8 py-3 rounded-xl text-base font-black transition-all duration-300 ${
                                    period === 'daily'
                                        ? 'bg-amber-500 text-white shadow-lg shadow-amber-300 dark:shadow-amber-900/50 scale-105'
                                        : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                                }`}
                            >
                                📅 اليومي
                            </button>
                        </div>
                        {isSwitching && (
                            <div className="mt-4 flex items-center justify-center gap-2 text-sm font-bold text-slate-400 animate-pulse">
                                <span className="inline-block w-4 h-4 border-2 border-slate-300 border-t-indigo-500 rounded-full animate-spin"></span>
                                جاري التحميل...
                            </div>
                        )}
                    </div>
                    {families.length === 0 ? (
                        <div className="text-center py-20 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl rounded-[3rem] border border-slate-200 dark:border-slate-800 w-full">
                            <div className="text-6xl mb-4">📭</div>
                            <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">لا يوجد أسر حالياً</h3>
                            <p className="text-slate-500 dark:text-slate-400">لم يتم تسجيل جلسات تسميع لأعضاء الأسر بعد.</p>
                        </div>
                    ) : (
                        <div className="flex flex-wrap justify-center gap-6 w-full">
                            {families.map((family, index) => (
                                <div key={family.id} className={`w-full md:w-[calc(50%-12px)] lg:w-[calc(25%-18px)] min-w-[280px] max-w-sm bg-white dark:bg-slate-900 rounded-[2rem] border-2 border-slate-200 dark:border-slate-800 overflow-hidden transition-all ${!isSharing ? 'premium-glass shadow-xl hover:shadow-2xl hover:-translate-y-1' : ''}`}>
                                    <div className={`p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between ${index === 0 ? 'bg-amber-50 dark:bg-amber-900/20' : index === 1 ? 'bg-slate-100 dark:bg-slate-800/50' : index === 2 ? 'bg-orange-50 dark:bg-orange-900/20' : 'bg-indigo-50 dark:bg-indigo-900/20'}`}>
                                        <h2 className="text-2xl font-black text-slate-800 dark:text-white truncate" title={family.name}>
                                            {family.name}
                                        </h2>
                                        {index === 0 && <span className="text-3xl" title="المركز الأول">🥇</span>}
                                        {index === 1 && <span className="text-3xl" title="المركز الثاني">🥈</span>}
                                        {index === 2 && <span className="text-3xl" title="المركز الثالث">🥉</span>}
                                    </div>
                                    <div className="p-6 bg-slate-50 dark:bg-slate-950/50 text-center">
                                        <div className="text-sm font-bold text-slate-500 mb-1">{period === 'daily' ? 'صفحات اليوم' : 'إجمالي الصفحات'}</div>
                                        <div className="text-4xl font-black text-indigo-600 dark:text-indigo-400">
                                            {family.totalPages} <span className="text-lg font-bold text-slate-400 dark:text-slate-500">صفحة</span>
                                        </div>
                                    </div>
                                    <div className="p-4 bg-white dark:bg-slate-900 relative">
                                        <h3 className="text-sm font-bold text-slate-400 mb-3 px-2">أعضاء الأسرة ({family.students.length}):</h3>
                                        <div className="space-y-2 min-h-[300px]">
                                            {(() => {
                                                const familyTotalPagesCount = Math.ceil(family.students.length / STUDENTS_PER_PAGE) || 1;
                                                const familyCurrentPage = currentPage % familyTotalPagesCount;
                                                return family.students
                                                    .sort((a, b) => b.totalPages - a.totalPages)
                                                    .slice(familyCurrentPage * STUDENTS_PER_PAGE, (familyCurrentPage + 1) * STUDENTS_PER_PAGE)
                                                    .map((student) => (
                                                    <div key={student.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 animate-fade-in">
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
                                                            {student.totalPages} ص
                                                        </span>
                                                    </div>
                                                ));
                                            })()}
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
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
