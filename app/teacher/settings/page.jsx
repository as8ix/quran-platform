'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../../components/Navbar';
import LoadingScreen from '../../components/LoadingScreen';
import { db } from '../../lib/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

export default function TeacherSettingsPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [halaqa, setHalaqa] = useState(null);
    const [teacherHalaqas, setTeacherHalaqas] = useState([]);
    const [students, setStudents] = useState([]);
    const [selfRecordingConfigs, setSelfRecordingConfigs] = useState([]);
    const [selfRecSearch, setSelfRecSearch] = useState('');
    const [selfRecUpdatingId, setSelfRecUpdatingId] = useState(null);
    const [showIndividualSelfRec, setShowIndividualSelfRec] = useState(false);
    const [queueConfig, setQueueConfig] = useState({ isEnabled: false, mode: 'UNIFIED' });
    const [queueScopeTriggerKey, setQueueScopeTriggerKey] = useState(null);
    const [queueUpdating, setQueueUpdating] = useState(false);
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
            const [res, studentsRes, selfRecRes, queueRes] = await Promise.all([
                fetch(`/api/halaqas?teacherId=${teacherId}`, { cache: 'no-store' }),
                fetch(`/api/students?teacherId=${teacherId}`, { cache: 'no-store' }),
                fetch(`/api/self-recording?teacherId=${teacherId}`, { cache: 'no-store' }),
                fetch(`/api/recitation-queue?teacherId=${teacherId}`, { cache: 'no-store' })
            ]);
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data) && data.length > 0) {
                    setTeacherHalaqas(data);
                    const h = data[0];
                    setHalaqa(h);
                    setName(h.name || '');
                    setLogo(h.logo || '');
                    setStreakCriteria(h.streakCriteria || 'ATTENDANCE_AND_DAILY_TARGET');
                    setMaxErrors(h.maxErrors != null ? h.maxErrors.toString() : '');
                    setMaxAlerts(h.maxAlerts != null ? h.maxAlerts.toString() : '');
                }
            }
            if (studentsRes.ok) {
                const sData = await studentsRes.json();
                setStudents(Array.isArray(sData) ? sData : []);
            }
            if (selfRecRes.ok) {
                const srData = await selfRecRes.json();
                setSelfRecordingConfigs(Array.isArray(srData.configs) ? srData.configs : []);
            }
            if (queueRes.ok) {
                const qData = await queueRes.json();
                if (qData.config) setQueueConfig(qData.config);
                if (qData.triggerKey) setQueueScopeTriggerKey(qData.triggerKey);
            }
        } catch (error) {
            console.error('Error fetching halaqa:', error);
            toast.error('حدث خطأ في جلب بيانات الحلقة');
        } finally {
            setLoading(false);
        }
    };

    const normalizeSearchText = (text) => {
        if (!text) return '';
        return text
            .toString()
            .trim()
            .toLowerCase()
            .replace(/[أإآ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي');
    };

    const getHalaqaSelfConfig = (halaqaId) => {
        return selfRecordingConfigs.find(c => Number(c.halaqaId) === Number(halaqaId)) || {
            halaqaId,
            isEnabled: false,
            enabledStudentIds: [],
            disabledStudentIds: []
        };
    };

    const isStudentSelfRecordAllowed = (student) => {
        const cfg = getHalaqaSelfConfig(student.halaqaId);
        const sId = Number(student.id);
        if (cfg.isEnabled) {
            return !(cfg.disabledStudentIds || []).map(Number).includes(sId);
        }
        return (cfg.enabledStudentIds || []).map(Number).includes(sId);
    };

    const upsertConfigInState = (newCfg) => {
        if (!newCfg) return;
        setSelfRecordingConfigs(prev => {
            const exists = prev.some(c => Number(c.halaqaId) === Number(newCfg.halaqaId));
            if (exists) return prev.map(c => Number(c.halaqaId) === Number(newCfg.halaqaId) ? newCfg : c);
            return [...prev, newCfg];
        });
    };

    const handleToggleHalaqaSelfRecord = async (halaqaId, nextVal) => {
        setSelfRecUpdatingId(`halaqa_${halaqaId}`);
        try {
            const res = await fetch('/api/self-recording', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'UPDATE_CONFIG', halaqaId, isEnabled: nextVal })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                upsertConfigInState(data.config);
                const tKey = data.triggerKey || (halaqaId ? `halaqa_${halaqaId}` : null);
                if (tKey) {
                    setDoc(doc(db, 'self_recording_triggers', tKey), {
                        updatedAt: serverTimestamp(),
                        event: 'CONFIG'
                    }).catch(() => {});
                }
                toast.success(nextVal ? 'تم فتح التسجيل الذاتي لجميع طلاب الحلقة' : 'تم إغلاق التسجيل الذاتي للحلقة');
            } else {
                toast.error(data.error || 'تعذر تحديث الإعداد');
            }
        } catch (err) {
            toast.error('حدث خطأ في الاتصال');
        } finally {
            setSelfRecUpdatingId(null);
        }
    };

    const handleToggleStudentSelfRecord = async (student, allow) => {
        setSelfRecUpdatingId(`student_${student.id}`);
        try {
            const res = await fetch('/api/self-recording', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'UPDATE_CONFIG',
                    halaqaId: student.halaqaId,
                    toggleStudentId: student.id,
                    allow
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                upsertConfigInState(data.config);
                const tKey = data.triggerKey || (student.halaqaId ? `halaqa_${student.halaqaId}` : null);
                if (tKey) {
                    setDoc(doc(db, 'self_recording_triggers', tKey), {
                        updatedAt: serverTimestamp(),
                        event: 'CONFIG',
                        studentId: Number(student.id)
                    }).catch(() => {});
                }
                const firstName = (student.name || '').trim().split(/\s+/)[0] || student.name;
                toast.success(allow ? `تم السماح للطالب ${firstName} بتسجيل تسميعه` : `تم منع الطالب ${firstName} من التسجيل الذاتي`);
            } else {
                toast.error(data.error || 'تعذر تحديث الإعداد');
            }
        } catch (err) {
            toast.error('حدث خطأ في الاتصال');
        } finally {
            setSelfRecUpdatingId(null);
        }
    };

    const handleUpdateQueueConfig = async (updates) => {
        if (!user?.id) return;
        setQueueUpdating(true);
        try {
            const res = await fetch('/api/recitation-queue', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'UPDATE_CONFIG',
                    teacherId: user.id,
                    ...updates
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                if (data.config) setQueueConfig(data.config);
                const tKey = data.triggerKey || queueScopeTriggerKey;
                if (tKey) {
                    setQueueScopeTriggerKey(tKey);
                    try {
                        await setDoc(doc(db, 'recitation_queue_triggers', tKey), { updatedAt: serverTimestamp() });
                    } catch (e) { /* non-blocking realtime ping */ }
                }
                if (updates.isEnabled !== undefined) {
                    toast.success(updates.isEnabled ? 'تم تفعيل قائمة انتظار التسميع للحلقة' : 'تم إيقاف قائمة انتظار التسميع');
                } else if (updates.mode) {
                    toast.success(updates.mode === 'UNIFIED' ? 'تم ضبط القائمة لتكون موحدة للحلقة' : 'تم ضبط القائمة لتكون خاصة بكل معلم');
                }
            } else {
                toast.error(data.error || 'تعذر تحديث إعدادات قائمة الانتظار');
            }
        } catch (err) {
            toast.error('حدث خطأ في الاتصال');
        } finally {
            setQueueUpdating(false);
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

                            {/* Student Self-Recording Section */}
                            <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-2xl bg-teal-500/10 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">التسجيل الذاتي للطلاب</h3>
                                        <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">تحكم في إتاحة تسجيل التسميع من حساب الطالب قبل اعتمادك (يُحفظ التغيير تلقائياً)</p>
                                    </div>
                                </div>

                                <div className="space-y-2.5">
                                    {(teacherHalaqas.length > 0 ? teacherHalaqas : [halaqa]).map(h => {
                                        const cfg = getHalaqaSelfConfig(h.id);
                                        const isUpdating = selfRecUpdatingId === `halaqa_${h.id}`;
                                        return (
                                            <div key={h.id} className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-4">
                                                <div>
                                                    <div className="font-black text-slate-800 dark:text-slate-100 text-sm">
                                                        فتح التسجيل لجميع طلاب {teacherHalaqas.length > 1 ? h.name : 'الحلقة'}
                                                    </div>
                                                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                                                        {cfg.isEnabled ? 'مفعّل حالياً للجميع (مع إمكانية استثناء طلاب محددين أدناه)' : 'مغلق حالياً (يمكنك تفعيل طلاب محددين أدناه)'}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={isUpdating}
                                                    onClick={() => handleToggleHalaqaSelfRecord(h.id, !cfg.isEnabled)}
                                                    className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors shrink-0 disabled:opacity-50 ${cfg.isEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`}
                                                >
                                                    <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${cfg.isEnabled ? '-translate-x-1' : '-translate-x-8'}`} />
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>

                                {students.length > 0 && (
                                    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white/50 dark:bg-slate-900/40 overflow-hidden">
                                        <button
                                            type="button"
                                            onClick={() => setShowIndividualSelfRec(prev => !prev)}
                                            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                                        >
                                            <div className="flex items-center gap-2.5 text-sm font-black text-slate-700 dark:text-slate-200">
                                                <svg className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                                </svg>
                                                <span>التحكم الفردي بالطلاب ({students.length})</span>
                                            </div>
                                            <svg className={`w-4 h-4 text-slate-400 transition-transform ${showIndividualSelfRec ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>

                                        {showIndividualSelfRec && (
                                            <div className="p-4 pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-3">
                                                <input
                                                    type="text"
                                                    placeholder="ابحث باسم الطالب للتحكم الفردي..."
                                                    value={selfRecSearch}
                                                    onChange={(e) => setSelfRecSearch(e.target.value)}
                                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none focus:border-teal-500 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                                                />
                                                <div className="max-h-72 overflow-y-auto space-y-2 custom-scrollbar pr-1">
                                                    {students
                                                        .filter(s => !selfRecSearch.trim() || normalizeSearchText(s.name).includes(normalizeSearchText(selfRecSearch)))
                                                        .map(st => {
                                                            const allowed = isStudentSelfRecordAllowed(st);
                                                            const isUpdating = selfRecUpdatingId === `student_${st.id}`;
                                                            return (
                                                                <div key={st.id} className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/80 flex items-center justify-between gap-3">
                                                                    <div className="min-w-0">
                                                                        <div className="font-black text-sm text-slate-800 dark:text-slate-100 truncate">{st.name}</div>
                                                                        <div className={`text-[11px] font-bold ${allowed ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                                                                            {allowed ? 'يستطيع تسجيل تسميعه' : 'غير متاح له'}
                                                                        </div>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        disabled={isUpdating}
                                                                        onClick={() => handleToggleStudentSelfRecord(st, !allowed)}
                                                                        className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all shrink-0 disabled:opacity-50 ${allowed
                                                                                ? 'bg-rose-50 dark:bg-rose-500/15 border border-rose-200/70 dark:border-rose-500/30 text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25'
                                                                                : 'bg-emerald-600 text-white hover:bg-emerald-500'
                                                                            }`}
                                                                    >
                                                                        {isUpdating ? 'جاري...' : (allowed ? 'منع الطالب' : 'تفعيل للطالب')}
                                                                    </button>
                                                                </div>
                                                            );
                                                        })}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Recitation Queue Settings Section */}
                            <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 6h16M4 10h16M4 14h10m-10 4h6" />
                                        </svg>
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">قائمة انتظار التسميع</h3>
                                        <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">ترقيم وتنظيم أدوار الطلاب للتسميع مباشرة من لوحة المعلم (يُحفظ تلقائياً)</p>
                                    </div>
                                </div>

                                <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-4">
                                    <div>
                                        <div className="font-black text-slate-800 dark:text-slate-100 text-sm">
                                            تفعيل قائمة انتظار التسميع للحلقة
                                        </div>
                                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                                            {queueConfig.isEnabled ? 'مفعّلة حالياً — يظهر خيار الترقيم في لوحة المعلم الرئيسية' : 'مغلقة حالياً'}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={queueUpdating}
                                        onClick={() => handleUpdateQueueConfig({ isEnabled: !queueConfig.isEnabled })}
                                        className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors shrink-0 disabled:opacity-50 ${queueConfig.isEnabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'}`}
                                    >
                                        <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${queueConfig.isEnabled ? '-translate-x-1' : '-translate-x-8'}`} />
                                    </button>
                                </div>

                                {queueConfig.isEnabled && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <button
                                            type="button"
                                            disabled={queueUpdating}
                                            onClick={() => handleUpdateQueueConfig({ mode: 'UNIFIED' })}
                                            className={`p-4 rounded-2xl border-2 text-right transition-all ${queueConfig.mode === 'UNIFIED'
                                                    ? 'bg-indigo-50/70 dark:bg-indigo-500/15 border-indigo-500 shadow-sm'
                                                    : 'bg-white/60 dark:bg-slate-900/40 border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-300'
                                                }`}
                                        >
                                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                                <span className="font-black text-sm text-slate-800 dark:text-slate-100">قائمة انتظار موحدة للحلقة</span>
                                                <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${queueConfig.mode === 'UNIFIED' ? 'border-indigo-600' : 'border-slate-300 dark:border-slate-600'}`}>
                                                    {queueConfig.mode === 'UNIFIED' && <span className="w-2 h-2 rounded-full bg-indigo-600" />}
                                                </span>
                                            </div>
                                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                                                يشترك فيها معلم الحلقة والمعلمون المساعدون (والحلقات المدمجة) مع إمكانية تحديد المعلم الذي يسمّع للطالب حالياً.
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            disabled={queueUpdating}
                                            onClick={() => handleUpdateQueueConfig({ mode: 'PER_TEACHER' })}
                                            className={`p-4 rounded-2xl border-2 text-right transition-all ${queueConfig.mode === 'PER_TEACHER'
                                                    ? 'bg-indigo-50/70 dark:bg-indigo-500/15 border-indigo-500 shadow-sm'
                                                    : 'bg-white/60 dark:bg-slate-900/40 border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-300'
                                                }`}
                                        >
                                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                                <span className="font-black text-sm text-slate-800 dark:text-slate-100">قائمة خاصة لكل معلم</span>
                                                <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${queueConfig.mode === 'PER_TEACHER' ? 'border-indigo-600' : 'border-slate-300 dark:border-slate-600'}`}>
                                                    {queueConfig.mode === 'PER_TEACHER' && <span className="w-2 h-2 rounded-full bg-indigo-600" />}
                                                </span>
                                            </div>
                                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                                                لكل معلم قائمته المستقلة وأرقامه الخاصة دون تداخل مع بقية المعلمين.
                                            </p>
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Subscription & Billing Section */}
                            <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => router.push('/teacher/billing')}
                                    className="w-full p-4 sm:p-5 rounded-2xl bg-gradient-to-l from-amber-500/10 to-orange-500/10 hover:from-amber-500/15 hover:to-orange-500/15 border border-amber-300/70 dark:border-amber-700/60 flex items-center justify-between gap-4 transition-all group text-right"
                                >
                                    <div className="flex items-center gap-3.5">
                                        <div className="w-11 h-11 rounded-2xl bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                                            </svg>
                                        </div>
                                        <div>
                                            <div className="text-base font-black text-slate-800 dark:text-slate-100">إدارة الاشتراك والترقية</div>
                                            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">عرض تفاصيل باقة الحلقة الحالية وخيارات الترقية والفوترة</div>
                                        </div>
                                    </div>
                                    <svg className="w-5 h-5 text-amber-600 dark:text-amber-400 group-hover:-translate-x-1 transition-transform shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
                                    </svg>
                                </button>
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
