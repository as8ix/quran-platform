'use client';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useTheme } from './ThemeProvider';
import { db } from '../lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';

export default function Navbar({ userType, userName, onLogout, displayId }) {
    const router = useRouter();
    const pathname = usePathname();
    const { isDarkMode, toggleDarkMode, mounted } = useTheme();
    const titles = {
        student: 'لوحة الطالب',
        teacher: 'لوحة المعلم',
        supervisor: 'لوحة المشرف',
        developer: 'لوحة المطور'
    };

    const displayGreeting = useMemo(() => {
        if (!userName) return '';
        
        // Clean the string to get just the first name
        let cleanName = userName
            .replace(/أهلًا|أهلاً|أستاذ|👋/g, '')
            .trim();
        
        const firstName = cleanName.split(' ')[0] || userName;
        
        if (userType === 'teacher' || userType === 'supervisor') {
            return `أهلًا أستاذ ${firstName} 👋`;
        }
        if (userType === 'developer') {
            return `أهلًا بك أيها المطور 👋`;
        }
        return `أهلًا ${firstName} 👋`;
    }, [userName, userType]);

    const [notifications, setNotifications] = useState([]);
    const [showNotifications, setShowNotifications] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);

    const lastNotificationsRef = useRef([]);
    const notificationRef = useRef(null);

    const [pointsEnabled, setPointsEnabled] = useState(true);
    const [currentUser, setCurrentUser] = useState(null);


    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const user = JSON.parse(storedUser);
            setCurrentUser(user);

            // Initial fetch
            fetchNotifications(user);
            if (userType === 'teacher') {
                checkPointsStatus(user);
            }

            // --- Real-time Listeners (The "Lightweight" way) ---
            const triggerId = (userType === 'student' || user.role === 'STUDENT') 
                ? `student_${user.id}` 
                : `user_${user.id}`;
            
            // 1. Listen to personal notifications
            const unsubPersonal = onSnapshot(doc(db, "notification_triggers", triggerId), () => {
                fetchNotifications(user);
            });

            // 2. Listen to global notifications
            const unsubGlobal = onSnapshot(doc(db, "notification_triggers", "global"), () => {
                fetchNotifications(user);
            });

            return () => {
                unsubPersonal();
                unsubGlobal();
            };
        }
    }, [userType]);

    const checkPointsStatus = async (user) => {
        try {
            const res = await fetch('/api/halaqas');
            if (res.ok) {
                const halaqas = await res.json();
                const myHalaqas = halaqas.filter(h =>
                    h.teacherId === user.id ||
                    (h.assistants && h.assistants.some(a => a.id === user.id))
                );
                const enabled = myHalaqas.some(h => h.pointsEnabled);
                setPointsEnabled(enabled);
            }
        } catch (e) {
            console.error(e);
        }
    };

    const fetchNotifications = async (user) => {
        try {
            const param = (userType === 'student' || user.role === 'STUDENT')
                ? `studentId=${user.id}`
                : `userId=${user.id}`;

            const res = await fetch(`/api/notifications?${param}`);
            if (res.ok) {
                const data = await res.json();

                // Check if there are NEW notifications to show a toast
                if (lastNotificationsRef.current.length > 0) {
                    const newNotifications = data.filter(
                        newN => !lastNotificationsRef.current.some(oldN => oldN.id === newN.id)
                    );

                    if (newNotifications.length > 0) {
                        const latest = newNotifications[0];
                        toast.success(`إشعار جديد: ${latest.title || 'رسالة جديدة'}`, {
                            duration: 5000,
                            position: 'top-left',
                            icon: '🔔',
                        });
                    }
                }

                setNotifications(data);
                lastNotificationsRef.current = data;
                const unread = data.filter(n => !n.isRead).length;
                setUnreadCount(unread);
            }
        } catch (error) {
            console.error("Failed to fetch notifications", error);
        }
    };

    const handleMarkAsRead = async (id) => {
        try {
            const res = await fetch(`/api/notifications/${id}`, { method: 'PATCH' });
            if (res.ok) {
                setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
                setUnreadCount(prev => Math.max(0, prev - 1));
            }
        } catch (error) {
            console.error("Error marking as read", error);
        }
    };

    const handleMarkAllAsRead = async (e) => {
        e.stopPropagation();
        try {
            const storedUser = localStorage.getItem('user');
            if (!storedUser) return;
            const user = JSON.parse(storedUser);
            const param = (userType === 'student' || user.role === 'STUDENT')
                ? `studentId=${user.id}`
                : `userId=${user.id}`;
                
            const res = await fetch(`/api/notifications/read-all?${param}`, { method: 'PATCH' });
            if (res.ok) {
                setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
                setUnreadCount(0);
                toast.success('تم تحديد الكل كمقروء');
            }
        } catch (error) {
            console.error("Error marking all as read", error);
        }
    };

    const handleClose = useCallback(() => {
        setIsClosing(true);
        setTimeout(() => {
            setShowNotifications(false);
            setIsClosing(false);
        }, 250); 
    }, []);

    const toggleNotifications = useCallback(() => {
        if (showNotifications) {
            handleClose();
        } else {
            setShowNotifications(true);
        }
    }, [showNotifications, handleClose]);

    useEffect(() => {
        function handleClickOutside(event) {
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                if (showNotifications) handleClose();
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("touchstart", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
        };
    }, [showNotifications, handleClose]);


    return (
        <nav className="sticky top-1 sm:top-2 mx-2 sm:mx-4 z-50 transition-all duration-500">
            <div className="max-w-7xl mx-auto premium-glass !overflow-visible rounded-2xl sm:rounded-3xl px-2.5 sm:px-6 py-2 sm:py-2.5 border-white/30 dark:border-slate-800/50 shadow-2xl shadow-slate-200/50 dark:shadow-none">
                <div className="flex justify-between items-center gap-1 sm:gap-2">
                    <div
                        className="flex items-center gap-1.5 sm:gap-3 shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                        onClick={() => {
                            if (userType === 'teacher') router.push('/teacher');
                            else if (userType === 'supervisor') router.push('/supervisor');
                            else if (userType === 'developer') router.push('/developer');
                            else router.push('/');
                        }}
                    >
                        <div className="relative group">
                            <div className="absolute inset-0 bg-green-500/20 rounded-full blur-lg group-hover:bg-green-500/40 transition-all duration-500 opacity-0 group-hover:opacity-100"></div>
                            <img src="/logo.svg" alt="Logo" decoding="async" className="w-7 h-7 sm:w-10 sm:h-10 object-contain dark:hidden relative z-10 shrink-0" />
                            <img src="/logo-dark.png" alt="Logo" decoding="async" className="w-7 h-7 sm:w-10 sm:h-10 object-contain hidden dark:block relative z-10 shrink-0" />
                        </div>
                        <span className="font-amiri text-base sm:text-2xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 dark:from-emerald-500 dark:to-teal-500 bg-clip-text text-transparent whitespace-nowrap leading-tight shrink-0">
                            {titles[userType] || 'المنصة'}
                        </span>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">                        {/* Notifications Bell */}
                        <div className="relative shrink-0" ref={notificationRef}>
                            <button
                                onClick={toggleNotifications}
                                className={`relative p-1.5 sm:p-2 text-xl sm:text-2xl hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl sm:rounded-full transition-all duration-300 ${unreadCount > 0 ? 'animate-pulse' : ''}`}
                            >
                                <span className="relative z-10">🔔</span>
                                {unreadCount > 0 && (
                                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] sm:text-xs font-black w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded-full border-2 border-white dark:border-slate-900 z-20">
                                        {unreadCount}
                                    </span>
                                )}
                            </button>

                            {/* Dropdown */}
                            {(showNotifications || isClosing) && (
                                <div className={`fixed md:absolute inset-x-2 md:inset-x-auto md:left-0 top-[75px] md:top-full mt-2 md:mt-4 md:w-80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.2)] dark:shadow-none border border-slate-100 dark:border-slate-800 overflow-hidden z-[100] ${isClosing ? 'animate-slideDown' : 'animate-slideUp'}`}>
                                    <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex justify-between items-center">
                                        <h3 className="font-black text-slate-800 dark:text-white uppercase tracking-tight">الإشعارات</h3>
                                        <div className="flex items-center gap-2">
                                            {unreadCount > 0 && (
                                                <button 
                                                    onClick={handleMarkAllAsRead}
                                                    className="text-[10px] text-slate-500 hover:text-emerald-600 transition-colors bg-white dark:bg-slate-800 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 font-bold"
                                                    title="تحديد الكل كمقروء"
                                                >
                                                    ✔ مقروء
                                                </button>
                                            )}
                                            <span className="text-[10px] font-black bg-emerald-500 text-white px-2 py-0.5 rounded-full">{unreadCount} غير مقروء</span>
                                        </div>
                                    </div>
                                    <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
                                        {notifications.length > 0 ? (
                                            notifications.map(n => (
                                                <div
                                                    key={n.id}
                                                    onClick={() => {
                                                        if (!n.isRead) handleMarkAsRead(n.id);
                                                        window.location.href = `/notifications/${n.id}`;
                                                    }}
                                                    className={`p-4 border-b border-slate-50 dark:border-slate-800 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer ${!n.isRead ? 'bg-emerald-500/[0.03] dark:bg-emerald-500/[0.05]' : ''}`}
                                                >
                                                    <div className="flex justify-between items-start mb-1">
                                                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${n.type === 'WARNING' ? 'bg-orange-100 text-orange-600' : n.type === 'PROPOSAL' ? 'bg-green-100 text-green-600' : 'bg-blue-100 text-blue-600'}`}>
                                                            {n.type === 'WARNING' ? 'تنبيه' : n.type === 'PROPOSAL' ? 'مقترح' : 'إشعار'}
                                                        </span>
                                                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold">
                                                            {new Date(n.createdAt).toLocaleDateString()}
                                                        </span>
                                                    </div>
                                                    <p className={`text-sm ${!n.isRead ? 'font-black text-slate-800 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}>
                                                        {n.message}
                                                    </p>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="p-8 text-center text-slate-400 text-sm italic">
                                                لا توجد إشعارات حالياً
                                            </div>
                                        )}
                                    </div>
                                    {notifications.length > 0 && (
                                        <div
                                            onClick={() => {
                                                setShowNotifications(false);
                                                window.location.href = '/notifications';
                                            }}
                                            className="p-3 text-center bg-slate-50/50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 cursor-pointer hover:text-emerald-600 transition-colors"
                                        >
                                            <span className="text-xs font-black">عرض كافة الإشعارات 🔗</span>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Theme Toggle */}
                        <button
                            onClick={toggleDarkMode}
                            className="p-1.5 sm:p-2.5 rounded-xl sm:rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-amber-400 hover:scale-110 transition-all duration-300 min-w-[32px] sm:min-w-[40px] flex items-center justify-center border border-black/5 dark:border-white/5 shadow-sm shrink-0"
                            title={isDarkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
                        >
                            {!mounted ? (
                                <div className="w-4 h-4 sm:w-5 sm:h-5 border-2 border-slate-300 dark:border-slate-600 border-t-transparent rounded-full animate-spin"></div>
                            ) : isDarkMode ? (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4 sm:w-5 sm:h-5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
                                </svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4 sm:w-5 sm:h-5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
                                </svg>
                            )}
                        </button>

                        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                            {userType === 'supervisor' && (
                                <button
                                    onClick={() => router.push('/supervisor/billing')}
                                    className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl sm:rounded-2xl bg-gradient-to-r from-amber-500/15 to-orange-500/15 hover:from-amber-500/25 hover:to-orange-500/25 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 text-xs sm:text-sm font-black transition-all flex items-center gap-1.5 shrink-0 shadow-sm"
                                    title="إدارة الاشتراك والترقية"
                                >
                                    <span>💳</span>
                                    <span className="hidden sm:inline">الاشتراك</span>
                                </button>
                            )}

                            {(userType === 'teacher' || userType === 'supervisor') && (
                                <button
                                    onClick={() => router.push(`/${userType}/profile`)}
                                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl sm:rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-emerald-500 transition-all shadow-sm border-2 border-transparent shrink-0 overflow-hidden flex items-center justify-center p-0 relative"
                                    title="إعدادات الحساب"
                                >
                                    {currentUser?.avatar ? (
                                        <img src={currentUser.avatar} alt="Profile" className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-xl">👤</span>
                                    )}
                                    <div className="absolute inset-0 bg-black/10 opacity-0 hover:opacity-100 transition-opacity"></div>
                                </button>
                            )}


                            <div className="flex flex-col items-start">
                                <span suppressHydrationWarning className="font-black text-slate-700 dark:text-slate-200 hidden md:block text-sm">{displayGreeting}</span>
                                <span suppressHydrationWarning className="text-[10px] font-bold text-slate-400 dark:text-slate-500 hidden md:block">{displayId ? `#${displayId}` : ''}</span>
                            </div>
                            <button
                                onClick={() => {
                                    localStorage.removeItem('user');
                                    if (onLogout) onLogout();
                                    router.push('/login');
                                }}
                                className="px-2.5 py-2 sm:px-4 sm:py-2 bg-gradient-to-br from-rose-500 to-red-600 text-white rounded-xl sm:rounded-2xl hover:shadow-xl hover:shadow-red-500/20 transition-all duration-300 transform active:scale-95 group/logout shrink-0"
                                aria-label="خروج"
                            >
                                <span className="hidden md:inline font-black">تسجيل الخروج</span>
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5 md:hidden group-hover:-translate-x-1 transition-transform">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15M12 9l-3 3m0 0 3 3m-3-3h12.75" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

        </nav>
    );
}
