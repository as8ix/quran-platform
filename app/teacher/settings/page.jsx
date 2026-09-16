'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../../components/Navbar';
import LoadingScreen from '../../components/LoadingScreen';

export default function TeacherSettingsPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [halaqa, setHalaqa] = useState(null);
    const [loading, setLoading] = useState(true);

    const [name, setName] = useState('');
    const [logo, setLogo] = useState('');
    const [streakCriteria, setStreakCriteria] = useState('ATTENDANCE_AND_DAILY_TARGET');
    const [maxErrors, setMaxErrors] = useState('');
    const [maxAlerts, setMaxAlerts] = useState('');
    const [saving, setSaving] = useState(false);
    const [uploadingLogo, setUploadingLogo] = useState(false);

    useEffect(() => {
        const uStr = localStorage.getItem('user');
        if (uStr) {
            const u = JSON.parse(uStr);
            if (u.role !== 'TEACHER') {
                router.push('/login');
                return;
            }
            setUser(u);
            fetchHalaqa(u.id);
        } else {
            router.push('/login');
        }
    }, []);

    const fetchHalaqa = async (teacherId) => {
        try {
            const res = await fetch(`/api/halaqas?teacherId=${teacherId}`, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                if (data && data.length > 0) {
                    const h = data[0];
                    setHalaqa(h);
                    setName(h.name || '');
                    setLogo(h.logo || '');
                    setStreakCriteria(h.streakCriteria || 'ATTENDANCE_AND_DAILY_TARGET');
                    setMaxErrors(h.maxErrors != null ? h.maxErrors.toString() : '');
                    setMaxAlerts(h.maxAlerts != null ? h.maxAlerts.toString() : '');
                }
            }
        } catch (error) {
            console.error('Error fetching halaqa:', error);
            toast.error('حدث خطأ في جلب بيانات الحلقة');
        } finally {
            setLoading(false);
        }
    };

    const handleLogoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploadingLogo(true);
        toast.loading('جاري رفع الشعار...', { id: 'upload-logo' });
        try {
            const urlRes = await fetch('/api/upload-url', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filename: `halaqa-logo-${Date.now()}-${file.name}`, contentType: file.type })
            });

            if (!urlRes.ok) throw new Error('فشل في الحصول على رابط الرفع.');

            const { uploadUrl, publicUrl } = await urlRes.json();

            const uploadRes = await fetch(uploadUrl, {
                method: 'PUT',
                body: file,
                headers: { 'Content-Type': file.type }
            });

            if (!uploadRes.ok) throw new Error('فشل في رفع الصورة.');

            setLogo(publicUrl);
            toast.success('تم رفع الشعار بنجاح!', { id: 'upload-logo' });
        } catch (err) {
            console.error(err);
            toast.error(err.message || 'حدث خطأ أثناء الرفع', { id: 'upload-logo' });
        } finally {
            setUploadingLogo(false);
            e.target.value = null; // reset input
        }
    };

    const handleSave = async () => {
        if (!halaqa) return;
        setSaving(true);
        try {
            const headers = { 'Content-Type': 'application/json' };
            if (user && user.id) {
                headers['x-user-id'] = user.id.toString();
                headers['x-user-role'] = user.role || 'TEACHER';
            }

            const res = await fetch(`/api/halaqas/${halaqa.id}/settings`, {
                method: 'PUT',
                headers,
                body: JSON.stringify({ 
                    name, 
                    logo, 
                    streakCriteria,
                    maxErrors: maxErrors ? parseInt(maxErrors) : null,
                    maxAlerts: maxAlerts ? parseInt(maxAlerts) : null
                })
            });

            if (res.ok) {
                // Invalidate local teacher cache so the dashboard fetches fresh data
                if (user && user.id) {
                    localStorage.removeItem(`teacher_halaqas_${user.id}`);
                    localStorage.removeItem(`teacher_merged_halaqas_${user.id}`);
                }
                toast.success('تم حفظ إعدادات الحلقة بنجاح!');
                router.push('/teacher');
            } else {
                const data = await res.json();
                toast.error(data.error || 'فشل في حفظ الإعدادات');
            }
        } catch (err) {
            toast.error('حدث خطأ أثناء الاتصال بالخادم');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <LoadingScreen />;
    }

    const teacherName = user ? (user.name.split(' ')[0]) : '';

    return (
        <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] font-noto rtl transition-colors duration-300 relative overflow-hidden" dir="rtl">
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden opacity-60 dark:opacity-80">
                <div className="premium-glow-emerald"></div>
                <div className="premium-glow-purple"></div>
            </div>

            <Navbar userType="teacher" userName={teacherName} onLogout={() => router.push('/login')} displayId={user?.displayId} />

            <main className="max-w-4xl mx-auto px-4 pt-28 pb-12 md:px-6 lg:px-8 relative z-10">
                <div className="flex items-center gap-4 mb-8">
                    <button 
                        onClick={() => router.push('/teacher')}
                        className="w-10 h-10 bg-white/50 dark:bg-slate-800/50 rounded-xl flex items-center justify-center hover:bg-white dark:hover:bg-slate-800 transition-colors shadow-sm"
                    >
                        <svg className="w-6 h-6 text-slate-600 dark:text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                        </svg>
                    </button>
                    <div>
                        <h1 className="text-3xl sm:text-4xl font-black text-slate-800 dark:text-white tracking-tight">إعدادات الحلقة</h1>
                        <p className="text-slate-500 dark:text-slate-400 mt-1">تخصيص الخيارات للحلقة {halaqa?.name}</p>
                    </div>
                </div>

                {halaqa ? (
                    <div className="premium-glass p-6 sm:p-10 rounded-[3rem] shadow-xl border border-white/20 dark:border-slate-800/50 mb-10 transition-all">
                        <div className="space-y-8 max-w-2xl">
                            {/* Logo Section */}
                            <div className="flex flex-col sm:flex-row sm:items-center gap-6 bg-slate-50/50 dark:bg-slate-900/50 p-6 rounded-3xl border border-white/40 dark:border-slate-800/80">
                                {logo ? (
                                    <div className="relative w-28 h-28 rounded-2xl overflow-hidden border-4 border-white dark:border-slate-800 shadow-xl group flex-shrink-0">
                                        <img src={logo} alt="شعار الحلقة" className="w-full h-full object-cover" />
                                        <button onClick={() => setLogo('')} className="absolute inset-0 bg-black/60 hidden group-hover:flex items-center justify-center text-white transition-all backdrop-blur-sm">
                                            <svg className="w-8 h-8 text-rose-400 hover:text-rose-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                        </button>
                                    </div>
                                ) : (
                                    <label className={`relative w-28 h-28 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-600 flex flex-col items-center justify-center gap-3 hover:bg-white dark:hover:bg-slate-800 hover:border-emerald-400 dark:hover:border-emerald-500 transition-all cursor-pointer flex-shrink-0 bg-white/30 dark:bg-slate-800/30 ${uploadingLogo ? 'opacity-50 pointer-events-none' : ''}`}>
                                        {uploadingLogo ? (
                                            <div className="w-6 h-6 border-2 border-slate-300 border-t-emerald-500 rounded-full animate-spin"></div>
                                        ) : (
                                            <>
                                                <span className="text-3xl text-slate-400 group-hover:text-emerald-500 transition-colors">🖼️</span>
                                                <span className="text-xs font-black text-slate-500">رفع شعار</span>
                                            </>
                                        )}
                                        <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} disabled={uploadingLogo} />
                                    </label>
                                )}
                                <div>
                                    <h3 className="text-lg font-black text-slate-700 dark:text-slate-200 mb-1">شعار الحلقة المميز</h3>
                                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">سيظهر هذا الشعار على بطاقات الطلاب والتقارير عوضاً عن الشعار الافتراضي للمنصة.</p>
                                </div>
                            </div>

                            {/* Name Section */}
                            <div>
                                <label className="block text-sm font-black text-slate-700 dark:text-slate-300 mb-3 ml-1">اسم الحلقة</label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="w-full px-5 py-4 bg-white/50 dark:bg-slate-900/50 border-2 border-slate-200 dark:border-slate-700 rounded-2xl focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all font-black text-slate-800 dark:text-white outline-none"
                                    dir="rtl"
                                />
                            </div>

                            {/* Streak Criteria Section */}
                            <div>
                                <label className="block text-sm font-black text-slate-700 dark:text-slate-300 mb-3 ml-1">معيار شعلة الحماسة 🔥</label>
                                <div className="relative">
                                    <select
                                        value={streakCriteria}
                                        onChange={(e) => setStreakCriteria(e.target.value)}
                                        className="w-full px-5 py-4 bg-white/50 dark:bg-slate-900/50 border-2 border-slate-200 dark:border-slate-700 rounded-2xl focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 transition-all font-black text-slate-800 dark:text-white outline-none appearance-none"
                                        dir="rtl"
                                    >
                                        <option value="ATTENDANCE_ONLY">الحضور فقط</option>
                                        <option value="DAILY_TARGET_ONLY">تسميع الهدف اليومي فقط</option>
                                        <option value="ATTENDANCE_AND_DAILY_TARGET">الحضور وتسميع الهدف اليومي (الافتراضي)</option>
                                        <option value="ATTENDANCE_AND_ANY_RECITATION">الحضور والتسميع (ولو أقل شيء)</option>
                                    </select>
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                                    </div>
                                </div>
                                <div className="mt-3 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-100 dark:border-amber-800/50 flex items-start gap-3">
                                    <span className="text-amber-500 text-lg">💡</span>
                                    <p className="text-xs sm:text-sm font-bold text-amber-700 dark:text-amber-500 leading-relaxed">
                                        هذا الخيار يحدد متى يحصل الطالب على الشعلة اليومية وتستمر معه.
                                        تغيير هذا الخيار سيؤثر على جميع الحلقات المدمجة تلقائياً.
                                    </p>
                                </div>
                            </div>
                            
                            {/* Session Quality Section */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-slate-100 dark:border-slate-800">
                                {/* Max Errors */}
                                <div className="space-y-2">
                                    <label className="block text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.1em] mr-1">الحد الأقصى للأخطاء في الصفحة (اختياري)</label>
                                    <div className="relative group">
                                        <div className="absolute inset-y-0 right-0 pr-5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-emerald-500 transition-colors">
                                            <span className="text-xl">❌</span>
                                        </div>
                                        <input
                                            type="number"
                                            min="0"
                                            placeholder="مثال: 3"
                                            className="w-full pr-12 pl-6 py-4 bg-white/50 dark:bg-slate-900/50 border-2 border-slate-200 dark:border-slate-700 focus:border-emerald-500/50 focus:bg-white dark:focus:bg-slate-900 rounded-[1.5rem] outline-none transition-all font-bold dark:text-white"
                                            value={maxErrors}
                                            onChange={(e) => setMaxErrors(e.target.value)}
                                        />
                                    </div>
                                    <p className="text-[10px] font-bold text-slate-400">اتركه فارغاً إذا لم ترغب بتحديد معيار</p>
                                </div>

                                {/* Max Alerts */}
                                <div className="space-y-2">
                                    <label className="block text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.1em] mr-1">الحد الأقصى للتنبيهات في الصفحة (اختياري)</label>
                                    <div className="relative group">
                                        <div className="absolute inset-y-0 right-0 pr-5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-emerald-500 transition-colors">
                                            <span className="text-xl">⚠️</span>
                                        </div>
                                        <input
                                            type="number"
                                            min="0"
                                            placeholder="مثال: 2"
                                            className="w-full pr-12 pl-6 py-4 bg-white/50 dark:bg-slate-900/50 border-2 border-slate-200 dark:border-slate-700 focus:border-emerald-500/50 focus:bg-white dark:focus:bg-slate-900 rounded-[1.5rem] outline-none transition-all font-bold dark:text-white"
                                            value={maxAlerts}
                                            onChange={(e) => setMaxAlerts(e.target.value)}
                                        />
                                    </div>
                                    <p className="text-[10px] font-bold text-slate-400">اتركه فارغاً إذا لم ترغب بتحديد معيار</p>
                                </div>
                            </div>
                            
                            <div className="flex gap-4 pt-6 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    onClick={() => router.push('/teacher')}
                                    className="flex-1 py-4 px-6 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black rounded-2xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-all active:scale-95"
                                >
                                    إلغاء
                                </button>
                                <button
                                    onClick={handleSave}
                                    disabled={saving}
                                    className="flex-[2] py-4 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl transition-all shadow-xl shadow-emerald-500/20 disabled:opacity-50 flex justify-center items-center gap-3 active:scale-95"
                                >
                                    {saving ? (
                                        <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                    ) : (
                                        <>
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" /></svg>
                                            حفظ الإعدادات
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="premium-glass p-10 rounded-[3rem] text-center">
                        <p className="text-slate-500 dark:text-slate-400 font-bold">لم يتم العثور على حلقة مرتبطة بحسابك.</p>
                    </div>
                )}
            </main>
        </div>
    );
}
