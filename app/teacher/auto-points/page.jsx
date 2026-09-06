'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import { useTheme } from '../../components/ThemeProvider';
import LoadingScreen from '../../components/LoadingScreen';
import BackButton from '../../components/BackButton';
import { toast } from 'react-hot-toast';

export default function AutoPointsPage() {
    const router = useRouter();
    const { isDarkMode, mounted } = useTheme();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('leaderboard'); // leaderboard, history, settings

    // Data states
    const [halaqas, setHalaqas] = useState([]);
    const [selectedHalaqa, setSelectedHalaqa] = useState('');
    const [settings, setSettings] = useState({
        presentPoints: 1, latePoints: 0, absentPoints: -1, hifzPoints: 2, murajaahPoints: 1, isActive: false
    });
    const [leaderboard, setLeaderboard] = useState([]);
    const [history, setHistory] = useState([]);
    const [isSaving, setIsSaving] = useState(false);
    const [isResetting, setIsResetting] = useState(false);
    const [showResetConfirm, setShowResetConfirm] = useState(false);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const parsedUser = JSON.parse(storedUser);
            setUser(parsedUser);
            fetchTeacherHalaqas(parsedUser.id);
        } else {
            router.push('/login');
        }
    }, []);

    const fetchTeacherHalaqas = async (teacherId) => {
        try {
            const res = await fetch(`/api/halaqas?teacherId=${teacherId}`);
            if (res.ok) {
                const data = await res.json();
                setHalaqas(data);
                if (data.length > 0) {
                    setSelectedHalaqa(data[0].id.toString());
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

    const fetchSettings = async () => {
        try {
            const res = await fetch(`/api/auto-points/settings?halaqaId=${selectedHalaqa}`);
            if (res.ok) {
                const data = await res.json();
                setSettings({
                    presentPoints: data.presentPoints ?? 1,
                    latePoints: data.latePoints ?? 0,
                    absentPoints: data.absentPoints ?? -1,
                    hifzPoints: data.hifzPoints ?? 2,
                    murajaahPoints: data.murajaahPoints ?? 1,
                    isActive: data.isActive ?? false,
                });
            }
        } catch (e) {}
    };

    const fetchLeaderboard = async () => {
        try {
            const res = await fetch(`/api/auto-points?halaqaId=${selectedHalaqa}&aggregate=true`);
            if (res.ok) {
                const data = await res.json();
                setLeaderboard(data);
            }
        } catch (e) {}
    };

    const fetchHistory = async () => {
        try {
            const res = await fetch(`/api/auto-points?halaqaId=${selectedHalaqa}`);
            if (res.ok) {
                const data = await res.json();
                setHistory(data);
            }
        } catch (e) {}
    };

    const handleSaveSettings = async () => {
        setIsSaving(true);
        try {
            const res = await fetch('/api/auto-points/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ halaqaId: selectedHalaqa, ...settings })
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
        setIsResetting(true);
        try {
            const res = await fetch(`/api/auto-points?halaqaId=${selectedHalaqa}`, {
                method: 'DELETE'
            });
            if (res.ok) {
                const data = await res.json();
                toast.success(`تم تصفير ${data.deleted} نقطة بنجاح!`);
                setLeaderboard([]);
                setHistory([]);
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

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 rtl font-noto pb-20">
            <Navbar userType={user?.role === 'SUPERVISOR' ? 'supervisor' : 'teacher'} userName={user?.name} />

            <main className="max-w-4xl mx-auto px-4 pt-24">
                <BackButton href="/teacher" text="العودة للرئيسية" className="mb-6" />

                <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-200/60 dark:border-slate-800 p-6 mb-8">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                        <div>
                            <h1 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                                🤖 نظام النقاط التلقائية (02)
                            </h1>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                                هذا النظام مستقل تماماً عن النقاط اليدوية، ويتم رصده آلياً عند تحضير الطلاب أو تسميعهم.
                            </p>
                        </div>
                        
                        {halaqas.length > 0 && (
                            <select
                                value={selectedHalaqa}
                                onChange={(e) => setSelectedHalaqa(e.target.value)}
                                className="bg-slate-100 dark:bg-slate-800 border-0 rounded-xl px-4 py-2.5 text-slate-700 dark:text-slate-200 font-bold outline-none ring-2 ring-transparent focus:ring-indigo-500/50 transition-all cursor-pointer"
                            >
                                {halaqas.map(h => (
                                    <option key={h.id} value={h.id}>{h.name}</option>
                                ))}
                            </select>
                        )}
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
                            <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                                <div>
                                    <h3 className="font-bold text-slate-800 dark:text-white text-lg flex items-center gap-2">
                                        تفعيل النظام
                                    </h3>
                                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                                        عند تفعيل هذا الخيار سيتم رصد النقاط للطلاب بناءً على القيم المحددة بالأسفل تلقائياً.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSettings({ ...settings, isActive: !settings.isActive })}
                                    className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors ${
                                        settings.isActive ? 'bg-indigo-500' : 'bg-slate-300 dark:bg-slate-600'
                                    }`}
                                >
                                    <span
                                        className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                                            settings.isActive ? '-translate-x-1' : '-translate-x-7'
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
                                                <input type="number" value={settings.presentPoints} onChange={e => setSettings({...settings, presentPoints: e.target.value})} className="w-20 bg-slate-100 dark:bg-slate-900 border-0 rounded-lg px-3 py-2 text-center font-bold text-slate-800 dark:text-white outline-none ring-2 ring-transparent focus:ring-indigo-500/50" />
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-amber-500 dark:text-amber-400">⏳ التأخر</td>
                                            <td className="py-3 px-4">
                                                <input type="number" value={settings.latePoints} onChange={e => setSettings({...settings, latePoints: e.target.value})} className="w-20 bg-slate-100 dark:bg-slate-900 border-0 rounded-lg px-3 py-2 text-center font-bold text-slate-800 dark:text-white outline-none ring-2 ring-transparent focus:ring-indigo-500/50" />
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-red-500 dark:text-red-400">❌ الغياب</td>
                                            <td className="py-3 px-4">
                                                <input type="number" value={settings.absentPoints} onChange={e => setSettings({...settings, absentPoints: e.target.value})} className="w-20 bg-slate-100 dark:bg-slate-900 border-0 rounded-lg px-3 py-2 text-center font-bold text-slate-800 dark:text-white outline-none ring-2 ring-transparent focus:ring-indigo-500/50" />
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-indigo-500 dark:text-indigo-400">📖 تسميع حفظ جديد</td>
                                            <td className="py-3 px-4">
                                                <input type="number" value={settings.hifzPoints} onChange={e => setSettings({...settings, hifzPoints: e.target.value})} className="w-20 bg-slate-100 dark:bg-slate-900 border-0 rounded-lg px-3 py-2 text-center font-bold text-slate-800 dark:text-white outline-none ring-2 ring-transparent focus:ring-indigo-500/50" />
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="py-4 px-4 font-bold text-blue-500 dark:text-blue-400">🔄 تسميع مراجعة</td>
                                            <td className="py-3 px-4">
                                                <input type="number" value={settings.murajaahPoints} onChange={e => setSettings({...settings, murajaahPoints: e.target.value})} className="w-20 bg-slate-100 dark:bg-slate-900 border-0 rounded-lg px-3 py-2 text-center font-bold text-slate-800 dark:text-white outline-none ring-2 ring-transparent focus:ring-indigo-500/50" />
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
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
                                    <div className="text-4xl mb-3">👻</div>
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
                                                <h3 className="font-bold text-slate-800 dark:text-white">{item.studentName}</h3>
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
                        <div className="animate-fade-in">
                            {history.length === 0 ? (
                                <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                                    <div className="text-4xl mb-3">📭</div>
                                    سجل العمليات فارغ.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {history.map((item) => (
                                        <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                                            <div className="flex items-center gap-3 mb-2 sm:mb-0">
                                                <div className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center font-bold text-lg ${item.amount > 0 ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'}`}>
                                                    {item.amount > 0 ? '+' : ''}{item.amount}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-slate-800 dark:text-white text-sm">{item.student.name}</div>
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
                            )}
                        </div>
                    )}

                </div>
            </main>

            {/* Reset Confirmation Modal */}
            {showResetConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 shadow-2xl max-w-sm w-full mx-4 text-center">
                        <div className="text-5xl mb-4">⚠️</div>
                        <h2 className="text-xl font-black text-slate-800 dark:text-white mb-2">تأكيد تصفير النقاط</h2>
                        <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">
                            سيتم حذف جميع النقاط التلقائية المسجلة لطلاب هذه الحلقة. هذا الإجراء لا يمكن التراجع عنه!
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowResetConfirm(false)}
                                disabled={isResetting}
                                className="flex-1 py-3 rounded-xl font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all disabled:opacity-50"
                            >
                                إلغاء
                            </button>
                            <button
                                onClick={handleReset}
                                disabled={isResetting}
                                className="flex-1 py-3 rounded-xl font-bold bg-red-600 hover:bg-red-700 text-white transition-all shadow-lg shadow-red-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {isResetting ? '⏳ جاري التصفير...' : '🗑️ تصفير'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
