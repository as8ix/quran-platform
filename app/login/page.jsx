'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from '../components/ThemeProvider';
import LoadingScreen from '../components/LoadingScreen';

export default function LoginPage() {
    return (
        <Suspense fallback={<LoadingScreen />}>
            <LoginForm />
        </Suspense>
    );
}

function LoginForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const nfcStudentId = searchParams.get('studentId');
    const isFromNFC = searchParams.get('nfc') === '1';

    const [selectedRole, setSelectedRole] = useState('student');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [notification, setNotification] = useState(null);
    const [checkingAuth, setCheckingAuth] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [nfcAutoLoggingIn, setNfcAutoLoggingIn] = useState(false);
    const passwordInputRef = useRef(null);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const storedUser = localStorage.getItem('user');
            if (storedUser) {
                const user = JSON.parse(storedUser);
                router.push(`/${user.role.toLowerCase()}`);
                return;
            } else {
                setCheckingAuth(false);
            }
        }

        // اذا جاء من NFC وعنده studentId → سجّله دخول تلقائياً
        if (isFromNFC && nfcStudentId) {
            handleNFCAutoLogin(nfcStudentId);
        }

        // Scroll reveal observer
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('active');
                }
            });
        }, { threshold: 0.1 });

        const timeoutId = setTimeout(() => {
            document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
        }, 100);

        return () => {
            observer.disconnect();
            clearTimeout(timeoutId);
        };
    }, [router, checkingAuth]);

    const roles = [
        { id: 'student', name: 'طالب', icon: '👨‍🎓', color: 'from-blue-500 to-blue-600' },
        { id: 'teacher', name: 'معلم', icon: '👨‍🏫', color: 'from-green-500 to-green-600' },
        { id: 'supervisor', name: 'مشرف عام', icon: '👔', color: 'from-purple-500 to-purple-600' },
    ];

    const showNotification = (message, type = 'info') => {
        setNotification({ message, type });
        setTimeout(() => setNotification(null), 3000);
    };

    // تسجيل دخول تلقائي عن طريق NFC (للطلاب فقط)
    const handleNFCAutoLogin = async (studentId) => {
        setNfcAutoLoggingIn(true);
        try {
            const res = await fetch(`/api/auth/nfc-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ studentId: parseInt(studentId) }),
            });
            const data = await res.json();
            if (res.ok) {
                localStorage.setItem('user', JSON.stringify(data));
                showNotification(`✓ أهلاً ${data.name}!`, 'success');
                setTimeout(() => router.push('/student'), 800);
            } else {
                // فشل التسجيل التلقائي → أبقِه على صفحة الدخول العادية
                setNfcAutoLoggingIn(false);
            }
        } catch (e) {
            setNfcAutoLoggingIn(false);
        }
    };

    const handleLogin = async (e) => {
        if (e) e.preventDefault();

        if (isSubmitting) return;

        if (!username || !password) {
            showNotification('⚠️ الرجاء إدخال اسم المستخدم وكلمة المرور', 'warning');
            return;
        }

        setIsSubmitting(true);

        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    username,
                    password,
                    role: selectedRole,
                }),
            });

            const data = await res.json();

            if (res.ok) {
                showNotification('✓ تم تسجيل الدخول بنجاح', 'success');
                localStorage.setItem('user', JSON.stringify(data));
                
                // إذا جاء من NFC → أعد التوجيه للطالب
                if (isFromNFC && nfcStudentId && data.role?.toUpperCase() === 'STUDENT') {
                    router.push('/student');
                } else {
                    router.push(`/${data.role.toLowerCase()}`);
                }
            } else {
                showNotification(`✕ ${data.error}`, 'error');
                setIsSubmitting(false);
            }
        } catch (error) {
            showNotification('✕ حدث خطأ أثناء الاتصال بالخادم', 'error');
            setIsSubmitting(false);
        }
    };

    const { isDarkMode, toggleDarkMode, mounted } = useTheme();

    if (!mounted || checkingAuth) {
        return <LoadingScreen />;
    }

    // شاشة تسجيل الدخول التلقائي عبر NFC
    if (nfcAutoLoggingIn) {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6" dir="rtl">
                <div className="flex flex-col items-center gap-6 text-center">
                    <div className="w-28 h-28 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-2xl animate-pulse">
                        <span className="text-5xl">📶</span>
                    </div>
                    <div className="text-white">
                        <p className="text-2xl font-black mb-2">جاري تسجيل الدخول...</p>
                        <p className="text-slate-400">تم التعرف على البطاقة</p>
                    </div>
                    <div className="w-48 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-violet-500 rounded-full" style={{ animation: 'progress 1s ease-in-out forwards' }} />
                    </div>
                    <style jsx>{`
                        @keyframes progress { from { width: 0% } to { width: 100% } }
                    `}</style>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-white relative overflow-hidden transition-colors duration-300">
            {/* Animated Background */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute w-96 h-96 bg-gradient-to-br from-green-400 to-blue-500 rounded-full opacity-20 blur-3xl -top-48 -right-48 animate-float"></div>
                <div className="absolute w-80 h-80 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full opacity-20 blur-3xl -bottom-40 -left-40 animate-float" style={{ animationDelay: '-3s' }}></div>
                <div className="absolute w-72 h-72 bg-gradient-to-br from-purple-400 to-pink-500 rounded-full opacity-20 blur-3xl top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-float" style={{ animationDelay: '-6s' }}></div>
            </div>



            {/* Notification */}
            {notification && (
                <div className={`fixed top-6 right-6 px-6 py-4 rounded-xl text-white font-semibold shadow-2xl z-50 animate-slide-in-right ${notification.type === 'success' ? 'bg-gradient-to-r from-green-500 to-green-600' :
                    notification.type === 'error' ? 'bg-gradient-to-r from-red-500 to-red-600' :
                        notification.type === 'warning' ? 'bg-gradient-to-r from-yellow-500 to-orange-500' :
                            'bg-gradient-to-r from-blue-500 to-blue-600'
                    }`}>
                    {notification.message}
                </div>
            )}

            {/* Login Card */}
            <div className="relative z-10 flex items-center justify-center min-h-screen p-6">
                <div className="w-full max-w-md">
                    <div className="premium-glass rounded-[2.5rem] p-8 shadow-2xl border border-slate-100 dark:border-slate-700 reveal transition-all relative">
                        {/* Theme Toggle Button */}
                        <button
                            onClick={toggleDarkMode}
                            className="absolute top-6 left-6 z-50 p-2.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-amber-400 hover:scale-110 transition-all duration-300 shadow-sm border border-black/5 dark:border-white/5"
                            title={isDarkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
                        >
                            {isDarkMode ? (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
                                </svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
                                </svg>
                            )}
                        </button>
                        {/* Logo Section */}
                        <div className="text-center mb-8">
                            <img src="/logo.svg" alt="شعار منصة مُعِين" className="w-24 h-24 mx-auto mb-4 object-contain dark:hidden" />
                            <img src="/logo-dark.png" alt="شعار منصة مُعِين" className="w-24 h-24 mx-auto mb-4 object-contain hidden dark:block" />
                            <img src="/logo-text.png" alt="منصة مُعِين - المنصة الرقمية لإدارة حلقات التحفيظ" className="h-14 md:h-16 mx-auto mb-2 object-contain dark:hidden" />
                            <img src="/logo-text-dark.png" alt="منصة مُعِين - المنصة الرقمية لإدارة حلقات التحفيظ" className="h-14 md:h-16 mx-auto mb-2 object-contain hidden dark:block" />
                            <p className="text-slate-400 dark:text-slate-500 text-xs mt-1">نحو حفظ متقن وإنجاز مستمر</p>
                        </div>

                        {/* بنر NFC */}
                        {isFromNFC && (
                            <div className="mb-6 p-4 bg-violet-50 dark:bg-violet-900/20 border border-violet-300 dark:border-violet-600 rounded-2xl flex items-center gap-3">
                                <span className="text-2xl">📶</span>
                                <div>
                                    <p className="font-black text-violet-700 dark:text-violet-300 text-sm">مسح بطاقة NFC</p>
                                    <p className="text-violet-600 dark:text-violet-400 text-xs mt-0.5">سجّل دخولك لعرض بياناتك</p>
                                </div>
                            </div>
                        )}

                        {/* Role Selector */}
                        <div className="grid grid-cols-3 gap-3 mb-6">
                            {roles.map((role) => (
                                <button
                                    key={role.id}
                                    onClick={() => setSelectedRole(role.id)}
                                    className={`p-4 rounded-2xl border-2 transition-all duration-300 ${selectedRole === role.id
                                        ? `bg-gradient-to-br ${role.color} border-transparent text-white shadow-lg transform scale-105`
                                        : 'border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 text-slate-400 dark:text-slate-500 hover:border-emerald-500 dark:hover:border-emerald-500'
                                        }`}
                                >
                                    <div className="text-3xl mb-2">{role.icon}</div>
                                    <div className="text-sm font-semibold">{role.name}</div>
                                </button>
                            ))}
                        </div>

                        {/* Login Form */}
                        <form onSubmit={handleLogin} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">
                                    اسم المستخدم
                                </label>
                                <input
                                    type="text"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            passwordInputRef.current?.focus();
                                        }
                                    }}
                                    className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-700 rounded-2xl focus:border-emerald-500 outline-none transition-all dark:text-white font-bold"
                                    placeholder="أدخل اسم المستخدم"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">
                                    كلمة المرور
                                </label>
                                <input
                                    ref={passwordInputRef}
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleLogin(e);
                                        }
                                    }}
                                    className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-700 rounded-2xl focus:border-emerald-500 outline-none transition-all dark:text-white font-bold"
                                    placeholder="أدخل كلمة المرور"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                <span>{isSubmitting ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}</span>
                                {!isSubmitting && (
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                    </svg>
                                )}
                                {isSubmitting && (
                                    <svg className="w-5 h-5 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                )}
                            </button>
                        </form>


                    </div>
                </div>
            </div>
        </div>
    );
}
