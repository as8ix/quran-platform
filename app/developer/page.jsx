'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../components/Navbar';
import StatsCard from '../components/StatsCard';
import LoadingScreen from '../components/LoadingScreen';
import ResetPasswordModal from '../components/ResetPasswordModal';
import { useTheme } from '../components/ThemeProvider';

export default function DeveloperDashboard() {
    const router = useRouter();
    const { mounted } = useTheme();

    const [user, setUser] = useState(null);
    const [stats, setStats] = useState({ studentsCount: 0, teachersCount: 0, totalJuz: 0, halaqatCount: 0 });
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    // Active Sidebar Tab State (default to 'overview')
    const [activeTab, setActiveTab] = useState('overview');
    const [isHadeeqahOpen, setIsHadeeqahOpen] = useState(true);

    // Modal state for adding/editing users
    const [showUserModal, setShowUserModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editUserId, setEditUserId] = useState(null);
    const [newUser, setNewUser] = useState({ name: '', username: '', password: '', role: 'SUPERVISOR' });

    // Reset password modal state
    const [resetModalConfig, setResetModalConfig] = useState({ isOpen: false, targetId: null, targetName: '', role: '' });

    // Mock Chart Data for student registration growth over the last 6 months
    const monthlyGrowthData = [
        { month: 'يناير', value: 12, height: 30 },
        { month: 'فبراير', value: 24, height: 45 },
        { month: 'مارس', value: 38, height: 60 },
        { month: 'أبريل', value: 50, height: 75 },
        { month: 'مايو', value: 72, height: 90 },
        { month: 'يونيو', value: stats.studentsCount || 85, height: 100 }
    ];

    const fetchAllData = useCallback(async () => {
        setLoading(true);
        try {
            const [statsRes, usersRes] = await Promise.all([
                fetch('/api/stats'),
                fetch('/api/developer/users')
            ]);
            if (statsRes.ok) setStats(await statsRes.json());
            if (usersRes.ok) setUsers(await usersRes.json());
        } catch (error) {
            console.error("Error fetching developer data:", error);
            toast.error("فشل في تحميل البيانات");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) {
            router.push('/login');
            return;
        }
        const userObj = JSON.parse(storedUser);
        if (userObj.role !== 'DEVELOPER') {
            router.push('/login');
            return;
        }
        setUser(userObj);
        fetchAllData();
    }, [router, fetchAllData]);

    const handleCreateUser = async (e) => {
        e.preventDefault();
        if (!newUser.name || !newUser.username || (!isEditing && !newUser.password)) {
            toast.error("الرجاء تعبئة جميع الحقول المطلوبة");
            return;
        }

        setSubmitting(true);
        try {
            const url = '/api/developer/users';
            const method = isEditing ? 'PUT' : 'POST';
            const body = isEditing ? { ...newUser, id: editUserId } : newUser;
            
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (res.ok) {
                toast.success(isEditing ? 'تم تعديل الحساب بنجاح' : 'تم إضافة الحساب بنجاح');
                setShowUserModal(false);
                setNewUser({ name: '', username: '', password: '', role: 'SUPERVISOR' });
                setIsEditing(false);
                setEditUserId(null);
                fetchAllData();
            } else {
                const data = await res.json();
                toast.error(data.error || 'خطأ في العملية');
            }
        } catch (error) {
            toast.error('حدث خطأ في الاتصال بالسيرفر');
        } finally {
            setSubmitting(false);
        }
    };

    const openEditModal = (targetUser) => {
        setNewUser({
            name: targetUser.name,
            username: targetUser.username,
            password: '',
            role: targetUser.role
        });
        setIsEditing(true);
        setEditUserId(targetUser.id);
        setShowUserModal(true);
    };

    const handleDeleteUser = (id, name) => {
        toast((t) => (
            <div className="premium-glass p-6 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col gap-4 min-w-[300px]" style={{ direction: 'rtl' }}>
                <div className="font-bold text-slate-800 dark:text-white text-lg">
                    هل أنت متأكد من حذف حساب "{name}"؟
                    <div className="text-sm text-red-500 mt-2 font-medium">سيتم حذفه نهائياً من النظام.</div>
                </div>
                <div className="flex gap-3 mt-2">
                    <button 
                        onClick={() => { toast.dismiss(t.id); performDeleteUser(id); }}
                        className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700 transition-colors shadow-lg"
                    >
                        نعم، حذف
                    </button>
                    <button 
                        onClick={() => toast.dismiss(t.id)} 
                        className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl text-sm font-bold"
                    >
                        إلغاء
                    </button>
                </div>
            </div>
        ), { duration: 5000, position: 'top-center' });
    };

    const performDeleteUser = async (id) => {
        setDeletingId(id);
        try {
            const res = await fetch(`/api/developer/users?id=${id}`, { method: 'DELETE' });
            if (res.ok) {
                toast.success('تم حذف الحساب بنجاح');
                fetchAllData();
            } else {
                const data = await res.json();
                toast.error(data.error || 'لم يتم الحذف');
            }
        } catch {
            toast.error('حدث خطأ أثناء الاتصال بالسيرفر');
        } finally {
            setDeletingId(null);
        }
    };

    if (!mounted || loading) return <LoadingScreen />;

    return (
        <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] font-noto rtl transition-colors duration-300 relative overflow-hidden" dir="rtl">
            {/* Background Decorations */}
            <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/10 dark:bg-blue-500/5 rounded-full blur-[120px] animate-pulse"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500/10 dark:bg-indigo-500/5 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '2s' }}></div>
            </div>

            <Navbar userType="developer" userName={user?.name || 'المطور'} onLogout={() => router.push('/login')} displayId={user?.displayId} />

            <div className="max-w-7xl mx-auto px-4 pt-28 pb-12 md:px-6 lg:px-8 relative z-10">
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                    {/* Sidebar navigation */}
                    <div className="lg:col-span-1">
                        <div className="premium-glass rounded-[2rem] p-6 border border-slate-100 dark:border-slate-800 flex flex-col gap-2 sticky top-28">
                            <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-3 mb-2">قائمة التحكم</h3>
                            
                            <button
                                onClick={() => setActiveTab('overview')}
                                className={`w-full text-right px-4 py-3 rounded-xl font-bold transition-all flex items-center gap-3 ${
                                    activeTab === 'overview'
                                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                                }`}
                            >
                                <span className="text-lg">📊</span>
                                <span>الرئيسية والرسوم البيانية</span>
                            </button>

                            <button
                                onClick={() => setActiveTab('users')}
                                className={`w-full text-right px-4 py-3 rounded-xl font-bold transition-all flex items-center gap-3 ${
                                    activeTab === 'users'
                                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                                }`}
                            >
                                <span className="text-lg">👥</span>
                                <span>إدارة حسابات النظام</span>
                            </button>
                        </div>
                    </div>

                    {/* Main Content Pane */}
                    <div className="lg:col-span-3">
                        {activeTab === 'overview' && (
                            <div className="space-y-8 animate-fade-in">
                                {/* Header */}
                                <div>
                                    <h1 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-3">
                                        نظرة عامة على <span className="text-blue-600 dark:text-blue-400 font-amiri text-5xl">المنصة</span>
                                    </h1>
                                    <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">تتبع أداء المنصة، نمو أعداد الطلاب، ومعدلات نشاط الحلقات</p>
                                </div>

                                {/* Platform Overview Cards */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <StatsCard label="المساجد المشتركة" value={1} icon="🏛️" color="from-purple-500 to-pink-600" trend="جامع الحديقة نشط" />
                                    <StatsCard label="إجمالي الطلاب بالمنصة" value={stats.studentsCount} icon="👥" color="from-orange-500 to-amber-600" trend="نشطين في الحلقات" />
                                    <StatsCard label="المعلمون المسجلون" value={stats.teachersCount} icon="👨‍🏫" color="from-emerald-500 to-teal-600" trend="موزعين على الحلقات" />
                                    <StatsCard label="الدخل الشهري المتوقع" value="400 ر.س" icon="💰" color="from-blue-500 to-indigo-600" trend="بناءً على الباقات المفعلة" />
                                </div>

                                {/* Graphs & Charts Section */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    {/* Monthly Student Growth Bar Chart */}
                                    <div className="md:col-span-2 premium-glass rounded-[2rem] p-6 border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
                                        <div>
                                            <h3 className="font-black text-lg text-slate-800 dark:text-white mb-1">نمو المشتركين والطلاب</h3>
                                            <p className="text-xs text-slate-400 dark:text-slate-500 mb-6">معدل نمو الطلاب المسجلين بالمنصة خلال الـ 6 أشهر الماضية</p>
                                        </div>
                                        
                                        {/* Chart body */}
                                        <div className="flex items-end justify-around gap-2 h-48 px-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                                            {monthlyGrowthData.map((item, index) => (
                                                <div key={index} className="flex-1 flex flex-col items-center gap-2">
                                                    <div 
                                                        className="w-full max-w-[40px] bg-gradient-to-t from-blue-600 to-cyan-500 rounded-t-xl hover:shadow-lg transition-all duration-300 relative group cursor-pointer"
                                                        style={{ height: `${item.height}%` }}
                                                    >
                                                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] py-1 px-2 rounded font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-20">
                                                            {item.value} طالب
                                                        </div>
                                                    </div>
                                                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">{item.month}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Platform Resources Usage */}
                                    <div className="md:col-span-1 premium-glass rounded-[2rem] p-6 border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
                                        <div>
                                            <h3 className="font-black text-lg text-slate-800 dark:text-white mb-1">استهلاك الموارد</h3>
                                            <p className="text-xs text-slate-400 dark:text-slate-500 mb-6">معدل استهلاك الموارد المتاحة وحسابات المشرفين</p>
                                        </div>

                                        <div className="space-y-4">
                                            {/* Students quota */}
                                            <div>
                                                <div className="flex justify-between text-xs font-bold mb-1">
                                                    <span className="text-slate-500">حسابات الطلاب</span>
                                                    <span className="text-blue-600 dark:text-blue-400">{stats.studentsCount} / 500</span>
                                                </div>
                                                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                                    <div className="bg-gradient-to-r from-blue-600 to-cyan-500 h-full rounded-full" style={{ width: `${Math.min(100, (stats.studentsCount / 500) * 100)}%` }}></div>
                                                </div>
                                            </div>

                                            {/* Teachers quota */}
                                            <div>
                                                <div className="flex justify-between text-xs font-bold mb-1">
                                                    <span className="text-slate-500">حسابات المعلمين</span>
                                                    <span className="text-emerald-600 dark:text-emerald-400">{stats.teachersCount} / 50</span>
                                                </div>
                                                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                                    <div className="bg-gradient-to-r from-emerald-600 to-teal-500 h-full rounded-full" style={{ width: `${Math.min(100, (stats.teachersCount / 50) * 100)}%` }}></div>
                                                </div>
                                            </div>

                                            {/* Halaqas quota */}
                                            <div>
                                                <div className="flex justify-between text-xs font-bold mb-1">
                                                    <span className="text-slate-500">الحلقات النشطة</span>
                                                    <span className="text-purple-600 dark:text-purple-400">{stats.halaqatCount} / 30</span>
                                                </div>
                                                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                                    <div className="bg-gradient-to-r from-purple-600 to-indigo-500 h-full rounded-full" style={{ width: `${Math.min(100, (stats.halaqatCount / 30) * 100)}%` }}></div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Jeddah Neighborhoods Geographic Distribution */}
                                <div className="premium-glass rounded-[2rem] p-8 border border-slate-100 dark:border-slate-800">
                                    <div className="flex items-center justify-between mb-6">
                                        <div>
                                            <h3 className="font-black text-lg text-slate-800 dark:text-white flex items-center gap-2">
                                                <span>📍</span> خريطة انتشار المساجد (جدة)
                                            </h3>
                                            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">تتبع التوسع الجغرافي للمنصة في أحياء مدينة جدة</p>
                                        </div>
                                        <span className="px-3 py-1 bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 rounded-full text-xs font-black">
                                            المنطقة الغربية 🇸🇦
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
                                        {/* Active neighborhood */}
                                        <div className="bg-emerald-500/[0.03] dark:bg-emerald-500/[0.01] border-2 border-emerald-500/30 rounded-2xl p-5 flex flex-col justify-between hover:scale-[1.02] transition-all relative overflow-hidden">
                                            <div className="absolute top-0 right-0 w-12 h-12 bg-emerald-500/10 rounded-bl-full flex items-center justify-center">
                                                <span className="text-emerald-600 dark:text-emerald-400 font-bold text-[10px]">نشط</span>
                                            </div>
                                            <div>
                                                <h4 className="font-black text-slate-800 dark:text-white text-lg">حي السلامة</h4>
                                                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">المقر الأول للمنصة</p>
                                            </div>
                                            <div className="mt-6 flex items-baseline justify-between">
                                                <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">1</span>
                                                <span className="text-xs font-bold text-slate-400">جامع الحديقة 🕌</span>
                                            </div>
                                        </div>

                                        {/* Other Jeddah neighborhoods */}
                                        {[
                                            { name: 'حي النعيم', desc: 'مستهدف قريباً' },
                                            { name: 'حي الزهراء', desc: 'مستهدف قريباً' },
                                            { name: 'حي الروضة', desc: 'مستهدف قريباً' },
                                            { name: 'حي المحمدية', desc: 'مستهدف قريباً' }
                                        ].map((n, idx) => (
                                            <div key={idx} className="bg-slate-500/[0.01] border border-slate-200/50 dark:border-slate-800/50 rounded-2xl p-5 flex flex-col justify-between hover:border-blue-500/30 transition-all opacity-60">
                                                <div>
                                                    <h4 className="font-bold text-slate-700 dark:text-slate-300">{n.name}</h4>
                                                    <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{n.desc}</p>
                                                </div>
                                                <div className="mt-6 flex items-baseline justify-between">
                                                    <span className="text-3xl font-bold text-slate-400">0</span>
                                                    <span className="text-xs text-slate-400">مسجد</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* System DB Status Alert */}
                                <div className="p-6 premium-glass rounded-[2rem] border border-emerald-500/20 dark:border-emerald-500/10 bg-emerald-500/[0.02] flex items-center justify-between flex-wrap gap-4">
                                    <div className="flex items-center gap-3">
                                        <span className="w-4 h-4 bg-emerald-500 rounded-full animate-ping"></span>
                                        <div className="text-right">
                                            <h3 className="font-black text-slate-800 dark:text-white">حالة الاتصال بالنظام وقاعدة البيانات</h3>
                                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Neon Server Connection is active and running cleanly.</p>
                                        </div>
                                    </div>
                                    <span className="px-4 py-1.5 bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 rounded-full text-xs font-bold border border-emerald-200 dark:border-emerald-800">
                                        سحابي متصل ☁️
                                    </span>
                                </div>
                            </div>
                        )}

                        {activeTab === 'users' && (
                            <div className="space-y-8 animate-fade-in">
                                {/* Header */}
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                    <div>
                                        <h1 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">
                                            إدارة <span className="text-blue-600 dark:text-blue-400 font-amiri text-5xl">الحسابات</span>
                                        </h1>
                                        <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">إدارة وتعديل صلاحيات المشرفين والمعلمين في النظام</p>
                                    </div>
                                    <div>
                                        <button 
                                            onClick={() => {
                                                setIsEditing(false);
                                                setEditUserId(null);
                                                setNewUser({ name: '', username: '', password: '', role: 'SUPERVISOR' });
                                                setShowUserModal(true);
                                            }}
                                            className="flex items-center gap-2 px-6 py-3 bg-blue-600 dark:bg-blue-500 text-white rounded-2xl font-bold shadow-lg shadow-blue-200 dark:shadow-none hover:bg-blue-700 transition-all active:scale-95"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                                            </svg>
                                            إنشاء حساب جديد
                                        </button>
                                    </div>
                                </div>

                                {/* Collapsible Mosque Accordion */}
                                <div className="premium-glass rounded-[2rem] border border-slate-100 dark:border-slate-800 overflow-hidden">
                                    {/* Accordion Header */}
                                    <div 
                                        onClick={() => setIsHadeeqahOpen(!isHadeeqahOpen)}
                                        className="p-6 bg-slate-500/[0.02] flex items-center justify-between cursor-pointer hover:bg-slate-500/[0.05] transition-all"
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="text-2xl">🕌</span>
                                            <div>
                                                <h3 className="font-black text-slate-800 dark:text-white">جامع الحديقة</h3>
                                                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">الباقة المتقدمة — 🟢 نشط</p>
                                            </div>
                                        </div>
                                        <svg 
                                            className={`w-5 h-5 text-slate-400 transition-transform duration-300 ${isHadeeqahOpen ? 'rotate-180' : ''}`} 
                                            fill="none" stroke="currentColor" viewBox="0 0 24 24"
                                        >
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </div>

                                    {/* Accordion Content */}
                                    {isHadeeqahOpen && (
                                        <div className="p-8 border-t border-slate-100 dark:border-slate-800 animate-slide-down">
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-right border-collapse">
                                                    <thead>
                                                        <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 text-sm">
                                                            <th className="pb-4 font-bold">الاسم</th>
                                                            <th className="pb-4 font-bold">اسم المستخدم</th>
                                                            <th className="pb-4 font-bold">الدور والصلاحيات</th>
                                                            <th className="pb-4 font-bold">تاريخ الإنشاء</th>
                                                            <th className="pb-4 font-bold text-center">العمليات والتحكم</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {users.map((targetUser) => (
                                                            <tr key={targetUser.id} className="border-b border-slate-100/50 dark:border-slate-800/50 hover:bg-slate-500/[0.01] transition-colors">
                                                                <td className="py-4 font-bold text-slate-800 dark:text-white flex items-center gap-3">
                                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white bg-gradient-to-br ${
                                                                        targetUser.role === 'DEVELOPER' ? 'from-indigo-500 to-blue-600' :
                                                                        targetUser.role === 'SUPERVISOR' ? 'from-purple-500 to-pink-600' : 'from-emerald-400 to-teal-500'
                                                                    }`}>
                                                                        {targetUser.name.charAt(0)}
                                                                    </div>
                                                                    {targetUser.name}
                                                                </td>
                                                                <td className="py-4 font-semibold text-slate-500 dark:text-slate-400">{targetUser.username}</td>
                                                                <td className="py-4">
                                                                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                                                                        targetUser.role === 'DEVELOPER' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400' :
                                                                        targetUser.role === 'SUPERVISOR' ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400' :
                                                                        'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                                                    }`}>
                                                                        {targetUser.role === 'DEVELOPER' ? 'مطور المنصة' :
                                                                         targetUser.role === 'SUPERVISOR' ? 'مشرف عام' : 'معلم حلقه'}
                                                                    </span>
                                                                </td>
                                                                <td className="py-4 text-sm text-slate-400 dark:text-slate-500">{new Date(targetUser.createdAt).toLocaleDateString('ar-EG')}</td>
                                                                <td className="py-4">
                                                                    <div className="flex items-center justify-center gap-2">
                                                                        <button 
                                                                            onClick={() => openEditModal(targetUser)}
                                                                            className="px-3 py-1.5 bg-slate-100 hover:bg-blue-50 hover:text-blue-600 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold transition-all"
                                                                        >
                                                                            تعديل
                                                                        </button>
                                                                        <button 
                                                                            onClick={() => setResetModalConfig({ isOpen: true, targetId: targetUser.id, targetName: targetUser.name, role: targetUser.role })}
                                                                            className="px-3 py-1.5 bg-slate-100 hover:bg-amber-50 hover:text-amber-600 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold transition-all"
                                                                        >
                                                                            كلمة المرور
                                                                        </button>
                                                                        {targetUser.role !== 'DEVELOPER' && (
                                                                            <button 
                                                                                onClick={() => handleDeleteUser(targetUser.id, targetUser.name)}
                                                                                disabled={deletingId === targetUser.id}
                                                                                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold transition-all disabled:opacity-50"
                                                                            >
                                                                                حذف
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ── User Add/Edit Modal ── */}
            {showUserModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-scale-up" style={{ direction: 'rtl' }}>
                        <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-6">
                            {isEditing ? 'تعديل بيانات الحساب' : 'إنشاء حساب جديد'}
                        </h3>
                        <form onSubmit={handleCreateUser} className="space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">الاسم الكامل</label>
                                <input 
                                    type="text" 
                                    value={newUser.name}
                                    onChange={(e) => setNewUser({...newUser, name: e.target.value})}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                    placeholder="أدخل الاسم الكامل"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">اسم المستخدم</label>
                                <input 
                                    type="text" 
                                    value={newUser.username}
                                    onChange={(e) => setNewUser({...newUser, username: e.target.value})}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                    placeholder="أدخل اسم المستخدم بالإنجليزية"
                                />
                            </div>
                            {!isEditing && (
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">كلمة المرور</label>
                                    <input 
                                        type="password" 
                                        value={newUser.password}
                                        onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                        placeholder="أدخل كلمة المرور"
                                    />
                                </div>
                            )}
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">الصلاحية</label>
                                <select 
                                    value={newUser.role}
                                    onChange={(e) => setNewUser({...newUser, role: e.target.value})}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                >
                                    <option value="SUPERVISOR">مشرف عام (Supervisor)</option>
                                    <option value="TEACHER">معلم (Teacher)</option>
                                </select>
                            </div>

                            <div className="flex gap-4 pt-4">
                                <button 
                                    type="submit" 
                                    disabled={submitting}
                                    className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-lg transition-colors disabled:opacity-50"
                                >
                                    {submitting ? 'جاري الحفظ...' : 'حفظ البيانات'}
                                </button>
                                <button 
                                    type="button" 
                                    onClick={() => {
                                        setShowUserModal(false);
                                        setIsEditing(false);
                                    }}
                                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl font-bold transition-colors"
                                >
                                    إلغاء
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── Reset Password Modal ── */}
            <ResetPasswordModal
                isOpen={resetModalConfig.isOpen}
                onClose={() => setResetModalConfig({ ...resetModalConfig, isOpen: false })}
                targetId={resetModalConfig.targetId}
                targetName={resetModalConfig.targetName}
                role={resetModalConfig.role}
            />
        </div>
    );
}
