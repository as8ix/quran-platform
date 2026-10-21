'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../components/Navbar';
import AddStudentModal from '../components/AddStudentModal';
import SendNotification from '../components/SendNotification';
import ReportModal from '../components/ReportModal';
import { useTheme } from '../components/ThemeProvider';
import LoadingScreen from '../components/LoadingScreen';
import ResetPasswordModal from '../components/ResetPasswordModal';
import { getPendingEligibleBranches, getAlmostEligibleBranch } from '../utils/khayrukumBranches';
import {
    cHasStudents, cReadStudents, cSaveStudents,
    cReadHalaqas, cSaveHalaqas,
    cReadMergedHalaqas, cSaveMergedHalaqas,
    cGetLastFetch, cIsFresh, CACHE_TTL,
    cGet, cSet, cHas
} from '../lib/teacherCache';

// --- Meeting Link Modal Component ---
const MeetingLinkModal = ({ isOpen, onClose, halaqa, onSuccess }) => {
    const [link, setLink] = useState('');
    const [isActive, setIsActive] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (isOpen && halaqa) {
            setLink(halaqa.meetingLink || '');
            setIsActive(halaqa.meetingIsActive || false);
        }
    }, [isOpen, halaqa]);

    if (!isOpen) return null;

    const handleSave = async () => {
        setSaving(true);
        try {
            const res = await fetch(`/api/halaqas/${halaqa.id}/meeting`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ meetingLink: link, meetingIsActive: isActive })
            });

            if (res.ok) {
                toast.success('تم حفظ رابط الحلقة الافتراضية بنجاح!');
                onSuccess();
            } else {
                const data = await res.json();
                toast.error(data.error || 'فشل في حفظ الرابط');
            }
        } catch (err) {
            toast.error('حدث خطأ أثناء الاتصال بالخادم');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-[12px] md:backdrop-blur-[20px]">
            <div className="absolute inset-0 bg-slate-900/40 dark:bg-slate-900/60 animate-fadeIn" onClick={onClose}></div>
            <div className="relative bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-md p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 animate-scale-in">
                <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 bg-sky-100 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 rounded-2xl flex items-center justify-center text-2xl">
                        📹
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-slate-800 dark:text-white">رابط الحلقة الافتراضية</h3>
                        <p className="text-xs font-bold text-slate-500">لـ {halaqa?.name}</p>
                    </div>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-black text-slate-700 dark:text-slate-300 mb-2">رابط الدخول (Zoom, Google Meet، إلخ)</label>
                        <input
                            type="url"
                            value={link}
                            onChange={(e) => setLink(e.target.value)}
                            placeholder="https://zoom.us/j/..."
                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all font-sans text-left"
                            dir="ltr"
                        />
                    </div>

                    <div className="bg-sky-50 dark:bg-sky-900/20 text-sky-700 dark:text-sky-300 p-3 rounded-xl text-[11px] font-bold border border-sky-100 dark:border-sky-900/30 flex items-start gap-2">
                        <span className="text-lg">💡</span>
                        <p>لن يظهر زر الدخول للطلاب إلا عندما تقوم بتفعيل الحلقة من الزر أدناه.</p>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
                        <div>
                            <span className="block text-sm font-black text-slate-800 dark:text-white">تفعيل الحلقة الآن</span>
                            <span className="block text-xs font-bold text-slate-500">إظهار الزر في حسابات الطلاب</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsActive(!isActive)}
                            className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors ${isActive ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'
                                }`}
                        >
                            <span
                                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${isActive ? '-translate-x-1' : '-translate-x-8'
                                    }`}
                            />
                        </button>
                    </div>

                    <div className="flex gap-3 pt-4">
                        <button
                            onClick={onClose}
                            className="flex-1 py-3 px-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                        >
                            إلغاء
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="flex-[2] py-3 px-4 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl transition-all shadow-sm shadow-sky-500/20 disabled:opacity-50 flex justify-center items-center gap-2"
                        >
                            {saving ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                            ) : (
                                'حفظ وتفعيل'
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
// ----------------------------------------

const formatStudentName = (studentName, allStudents) => {
    if (!studentName) return '';
    const words = studentName.trim().split(/\s+/);
    if (words.length < 2) return studentName;

    const first = words[0];
    const last = words[words.length - 1];

    // Check if there is another student in the list who has the same first and last name
    const hasConflict = allStudents.some(s => {
        if (s.name === studentName) return false;
        const sWords = (s.name || '').trim().split(/\s+/);
        if (sWords.length < 2) return false;
        const sFirst = sWords[0];
        const sLast = sWords[sWords.length - 1];
        return sFirst === first && sLast === last;
    });

    if (hasConflict && words.length >= 3) {
        return `${first} ${words[1]} ${last}`;
    }

    return `${first} ${last}`;
};

const StudentCard = ({ student, router, displayName, onResetPassword, isSelectionMode, isSelected, onToggleSelect }) => {
    const pendingBranches = getPendingEligibleBranches(student.juzCount, student.currentHifzSurahId, student.khayrukumCertificates || []);
    const highestPendingBranch = pendingBranches.length > 0 ? pendingBranches[0] : null;

    const almostEligibleBranch = getAlmostEligibleBranch(student.currentHifzSurahId, student.khayrukumCertificates || []);

    return (
        <div
            className={`group premium-glass rounded-[2rem] sm:rounded-[2.5rem] p-5 sm:p-7 transition-all duration-500 hover:scale-[1.02] hover:shadow-2xl cursor-pointer relative overflow-hidden border-2 ${isSelected
                ? 'border-emerald-400 dark:border-emerald-500 shadow-xl shadow-emerald-500/20 bg-emerald-50/30 dark:bg-emerald-900/10'
                : 'border-white/20 dark:border-slate-800/50 hover:shadow-emerald-500/20'
                }`}
            onClick={() => isSelectionMode ? onToggleSelect(student.id) : router.push(`/teacher/student/${student.id}`)}
        >
            {/* Selection Checkbox - Only visible in selection mode */}
            {isSelectionMode && (
                <div
                    className={`absolute top-4 left-4 z-30 w-7 h-7 rounded-xl border-2 flex items-center justify-center transition-all duration-300 ${isSelected
                        ? 'bg-emerald-500 border-emerald-500 scale-110 shadow-lg shadow-emerald-500/30'
                        : 'bg-white/80 dark:bg-slate-800/80 border-slate-300 dark:border-slate-600'
                        }`}>
                    {isSelected && (
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                        </svg>
                    )}
                </div>
            )}
            {/* Glow Effects */}
            <div className="absolute -top-10 -right-10 w-24 h-24 sm:w-32 sm:h-32 bg-emerald-500/10 rounded-full blur-3xl group-hover:bg-emerald-500/20 transition-all duration-700"></div>
            <div className="absolute -bottom-10 -left-10 w-24 h-24 sm:w-32 sm:h-32 bg-indigo-500/5 rounded-full blur-3xl group-hover:bg-indigo-500/10 transition-all duration-700"></div>

            <div className="flex items-start justify-between mb-4 sm:mb-6 relative z-10">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-900/40 dark:to-slate-900 text-emerald-600 dark:text-emerald-400 rounded-2xl sm:rounded-3xl flex items-center justify-center text-xl sm:text-3xl font-black shadow-inner group-hover:rotate-6 transition-transform">
                    {student.name?.charAt(0)}
                </div>
                <div className="flex flex-col items-end gap-1.5 sm:gap-2">
                    <div className="flex items-center gap-2 relative z-20">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onResetPassword(student.id, student.name);
                            }}
                            className="p-1.5 bg-rose-50 dark:bg-rose-900/20 text-rose-600 rounded-lg hover:bg-rose-600 hover:text-white transition-all shadow-sm"
                            title="إعادة تعيين كلمة المرور"
                        >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                            </svg>
                        </button>
                        <div className="bg-white/50 dark:bg-slate-900/50 px-2.5 py-1 rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-black text-slate-400 dark:text-slate-500 border border-white/20 dark:border-slate-800">
                            ID: #{student.displayId || student.id}
                        </div>
                    </div>
                    {student.isEventGuest && (
                        <div className={`px-2.5 py-1 rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-black border ${student.isSpecificallyAssigned
                            ? 'bg-amber-500/10 dark:bg-amber-900/30 text-amber-600 dark:text-amber-500 border-amber-500/20 dark:border-amber-800 animate-pulse'
                            : 'bg-indigo-500/10 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 border-indigo-500/20 dark:border-indigo-800'
                            }`}>
                            🏆 {student.isSpecificallyAssigned ? 'ضيف: مسند' : 'متاح (عام)'}
                        </div>
                    )}
                    {false && highestPendingBranch && (
                        <div className="px-2.5 py-1 rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-black border bg-gradient-to-r from-amber-400 to-orange-400 text-white border-amber-400/50 shadow-sm shadow-amber-500/20 animate-pulse">
                            🌟 مؤهل: {highestPendingBranch.label}
                        </div>
                    )}
                    {false && almostEligibleBranch && (
                        <div className="px-2.5 py-1 rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-black border bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-400/50 shadow-sm shadow-emerald-500/20 animate-pulse mt-1">
                            ⏳ مرشح قريب: {almostEligibleBranch.label}
                        </div>
                    )}
                </div>
            </div>

            <h3 className="text-lg sm:text-2xl font-black text-slate-800 dark:text-white mb-0.5 sm:mb-1 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors relative z-10">
                {displayName || student.name}
            </h3>
            {student.halaqa && (
                <p className="text-[10px] sm:text-xs font-bold text-slate-400 dark:text-slate-500 mb-1.5 sm:mb-2 flex items-center gap-1 relative z-10">
                    <span>📍</span> {student.halaqa.name}
                </p>
            )}
            <p className="text-slate-500 dark:text-slate-400 text-[11px] sm:text-sm mb-4 sm:mb-6 font-medium line-clamp-1 italic relative z-10">
                وصل إلى: <span className="text-emerald-600 dark:text-emerald-500 font-bold">
                    {student.hifzProgress || 'بداية الحفظ'}
                    {student.currentHifzPage ? ` - صفحة ${student.currentHifzPage}` : ''}
                    {student.currentHifzAyah ? ` - آية ${student.currentHifzAyah}` : ''}
                </span>
            </p>

            <div className="space-y-3 sm:space-y-4 mb-5 sm:mb-8 bg-white/30 dark:bg-slate-950/40 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-white/20 dark:border-slate-800/50 relative z-10">
                <div className="flex justify-between items-center text-[10px] sm:text-xs">
                    <span className="text-slate-400 dark:text-slate-500 font-bold uppercase">إجمالي الحفظ</span>
                    <span className="font-black text-slate-800 dark:text-white bg-white/50 dark:bg-slate-800/50 px-2 sm:py-1 rounded-lg border border-white/20 dark:border-slate-700 shadow-sm">{student.juzCount} أجزاء</span>
                </div>
                <div className="w-full h-2 sm:h-2.5 bg-slate-100/50 dark:bg-slate-800/50 rounded-full overflow-hidden p-0.5 border border-white/10 dark:border-slate-700">
                    <div
                        className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 rounded-full transition-all duration-1000 ease-out"
                        style={{ width: `${(student.juzCount / 30) * 100}%` }}
                    ></div>
                </div>
            </div>

            <div className="flex items-center justify-between text-xs sm:text-sm text-emerald-600 dark:text-emerald-400 font-black pt-2 border-t border-white/10 dark:border-slate-900/50 relative z-10">
                <span className="group-hover:translate-x-1 transition-transform inline-block">تسجيل التسميع</span>
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/50 dark:bg-emerald-900/40 flex items-center justify-center text-lg sm:text-xl transform group-hover:rotate-45 transition-transform duration-300 shadow-sm">
                    ←
                </div>
            </div>
        </div>
    );
};

const StudentSkeleton = () => (
    <div className="premium-glass rounded-[2rem] sm:rounded-[2.5rem] p-5 sm:p-7 relative overflow-hidden border border-white/20 dark:border-slate-800/50 animate-pulse">
        <div className="flex items-start justify-between mb-4 sm:mb-6">
            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-slate-200 dark:bg-slate-800 rounded-2xl sm:rounded-3xl"></div>
            <div className="w-16 h-6 bg-slate-100 dark:bg-slate-900 rounded-xl"></div>
        </div>
        <div className="h-7 w-3/4 bg-slate-200 dark:bg-slate-800 rounded-lg mb-3"></div>
        <div className="h-4 w-1/2 bg-slate-100 dark:bg-slate-900 rounded-lg mb-4"></div>
        <div className="space-y-3 mb-8 bg-white/30 dark:bg-slate-950/40 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-white/20 dark:border-slate-800/50">
            <div className="h-3 w-full bg-slate-200 dark:bg-slate-800 rounded-full"></div>
            <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-900 rounded-full"></div>
        </div>
        <div className="h-8 w-full bg-slate-200 dark:bg-slate-800 rounded-xl"></div>
    </div>
);

export default function TeacherDashboard() {
    const router = useRouter();
    const [navigatingTo, setNavigatingTo] = useState(null);

    // Navigate with loading state inside the button
    const navPush = (path, key) => {
        setNavigatingTo(key);
        router.push(path);
    };

    const [showAddModal, setShowAddModal] = useState(false);
    const [showReportModal, setShowReportModal] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [juzFilter, setJuzFilter] = useState('all');
    const [loading, setLoading] = useState(() => {
        if (typeof window === 'undefined') return true;
        try {
            const uStr = localStorage.getItem('user');
            if (uStr) {
                const u = JSON.parse(uStr);
                if (cHasStudents(u.id)) return false; // memory or localStorage cache exists
            }
        } catch (e) { }
        return true;
    });

    const [students, setStudents] = useState(() => {
        if (typeof window === 'undefined') return [];
        try {
            const uStr = localStorage.getItem('user');
            if (uStr) {
                const u = JSON.parse(uStr);
                const cached = cReadStudents(u.id); // memory first, then localStorage
                if (cached) return cached;
            }
        } catch (e) { }
        return [];
    });

    const [teacherHalaqas, setTeacherHalaqas] = useState(() => {
        if (typeof window === 'undefined') return [];
        try {
            const uStr = localStorage.getItem('user');
            if (uStr) {
                const u = JSON.parse(uStr);
                const cached = cReadHalaqas(u.id); // memory first, then localStorage
                if (cached) return cached;
            }
        } catch (e) { }
        return [];
    });

    const [pointsEnabled, setPointsEnabled] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const uStr = localStorage.getItem('user');
                if (uStr) {
                    const u = JSON.parse(uStr);
                    const cache = localStorage.getItem(`teacher_halaqas_${u.id}`);
                    if (cache) return JSON.parse(cache).some(hq => hq.pointsEnabled);
                }
            } catch (e) { }
        }
        return false;
    });

    const [wheelEnabled, setWheelEnabled] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const uStr = localStorage.getItem('user');
                if (uStr) {
                    const u = JSON.parse(uStr);
                    const cache = localStorage.getItem(`teacher_halaqas_${u.id}`);
                    if (cache) return JSON.parse(cache).some(hq => hq.wheelEnabled !== false);
                }
            } catch (e) { }
        }
        return true; // default enabled
    });

    const [user, setUser] = useState(null);
    const [resetModalConfig, setResetModalConfig] = useState({ isOpen: false, targetId: null, targetName: '', role: 'STUDENT' });
    const [showMeetingModal, setShowMeetingModal] = useState(false);
    const [recentSessions, setRecentSessions] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const uStr = localStorage.getItem('user');
                if (uStr) {
                    const u = JSON.parse(uStr);
                    const cache = localStorage.getItem(`teacher_sessions_${u.id}`);
                    if (cache) return JSON.parse(cache);
                }
            } catch (e) { }
        }
        return [];
    });

    const [loadingSessions, setLoadingSessions] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const uStr = localStorage.getItem('user');
                if (uStr) {
                    const u = JSON.parse(uStr);
                    if (localStorage.getItem(`teacher_sessions_${u.id}`)) return false;
                }
            } catch (e) { }
        }
        return true;
    });
    const [isSessionsExpanded, setIsSessionsExpanded] = useState(false);
    // Merged halaqas
    const [mergedHalaqas, setMergedHalaqas] = useState(() => {
        if (typeof window === 'undefined') return [];
        try {
            const uStr = localStorage.getItem('user');
            if (uStr) {
                const u = JSON.parse(uStr);
                const cached = cReadMergedHalaqas(u.id);
                if (cached) return cached;
            }
        } catch (e) { }
        return [];
    }); // [{ id, name, students }]
    const [visibleMergedHalaqas, setVisibleMergedHalaqas] = useState({}); // { [id]: boolean }
    const [showRegularStudents, setShowRegularStudents] = useState(true);
    const [loadingMerged, setLoadingMerged] = useState(false);

    // Selection mode state
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedStudents, setSelectedStudents] = useState(new Set());
    const [showBulkReviewModal, setShowBulkReviewModal] = useState(false);
    const [bulkReviewPlan, setBulkReviewPlan] = useState('20');
    const [bulkActionLoading, setBulkActionLoading] = useState(false);
    const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const toggleSelectStudent = (id) => {
        setSelectedStudents(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const selectAllVisible = () => {
        let allIds = [];

        if (showRegularStudents) {
            allIds = [...allIds, ...filteredStudents.filter(s => !s.isInActiveEvent).map(s => s.id)];
        }

        mergedHalaqas.forEach(h => {
            if (visibleMergedHalaqas[h.id]) {
                const hStudents = h.students || [];
                const filteredHStudents = hStudents.filter(student => {
                    if (searchTerm && !normalizeText(student.name).includes(normalizeText(searchTerm))) return false;
                    if (juzFilter === 'less5') return (student.juzCount || 0) < 5;
                    if (juzFilter === '5-15') return (student.juzCount || 0) >= 5 && (student.juzCount || 0) <= 15;
                    if (juzFilter === '15-30') return (student.juzCount || 0) > 15;
                    return true;
                });
                allIds = [...allIds, ...filteredHStudents.map(s => s.id)];
            }
        });

        setSelectedStudents(new Set(allIds));
    };

    const deselectAll = () => {
        setSelectedStudents(new Set());
    };

    const exitSelectionMode = () => {
        setIsSelectionMode(false);
        setSelectedStudents(new Set());
    };



    const handleBulkUpdateReview = async () => {
        if (selectedStudents.size === 0) return;
        setBulkActionLoading(true);
        try {
            const res = await fetch('/api/students/bulk', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'updateReviewPlan', studentIds: Array.from(selectedStudents), reviewPlan: bulkReviewPlan })
            });
            if (res.ok) {
                toast.success(`تم تحديث خطة المراجعة لـ ${selectedStudents.size} طالب`);
                exitSelectionMode();
                fetchStudents();
            } else {
                const data = await res.json();
                toast.error(data.error || 'فشل في التحديث');
            }
        } catch (e) {
            toast.error('حدث خطأ أثناء التحديث');
        } finally {
            setBulkActionLoading(false);
            setShowBulkReviewModal(false);
        }
    };

    const handleBulkDeleteStudents = async () => {
        if (selectedStudents.size === 0) return;
        setDeleteLoading(true);
        let successCount = 0;
        let failCount = 0;
        const ids = Array.from(selectedStudents);
        for (const id of ids) {
            try {
                const res = await fetch(`/api/students?id=${id}`, { method: 'DELETE' });
                if (res.ok) {
                    successCount++;
                } else {
                    failCount++;
                }
            } catch (e) {
                failCount++;
            }
        }
        if (successCount > 0) {
            toast.success(`تم حذف ${successCount} طالب بنجاح`);
        }
        if (failCount > 0) {
            toast.error(`فشل حذف ${failCount} طالب`);
        }
        setDeleteLoading(false);
        setShowDeleteConfirmModal(false);
        exitSelectionMode();
        fetchStudents();
    };

    const getFirstName = (fullName) => {
        if (!fullName) return '';
        return fullName.trim().split(/\s+/)[0];
    };

    const getRelativeTimeArabic = (dateStr) => {
        try {
            const date = new Date(dateStr);
            const now = new Date();
            const diffMs = now - date;
            const diffMins = Math.floor(diffMs / 60000);
            if (diffMins < 1) return 'الآن';
            if (diffMins === 1) return 'منذ دقيقة';
            if (diffMins === 2) return 'منذ دقيقتين';
            if (diffMins < 60) return `منذ ${diffMins} دقيقة`;
            const diffHours = Math.floor(diffMins / 60);
            if (diffHours === 1) return 'منذ ساعة';
            if (diffHours === 2) return 'منذ ساعتين';
            if (diffHours < 24) return `منذ ${diffHours} ساعة`;
            const diffDays = Math.floor(diffHours / 24);
            if (diffDays === 1) return 'أمس';
            if (diffDays === 2) return 'منذ يومين';
            return date.toLocaleDateString('ar-SA', { day: 'numeric', month: 'long' });
        } catch (e) {
            return '';
        }
    };

    const fetchRecentSessions = async (userIdToUse) => {
        const uId = userIdToUse || user?.id;
        if (!uId) return;
        try {
            const res = await fetch(`/api/sessions?teacherId=${uId}&limit=9&today=true`, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                setRecentSessions(data);
                try { localStorage.setItem(`teacher_sessions_${uId}`, JSON.stringify(data)); } catch (e) { }
            }
        } catch (err) {
            console.error("Error fetching recent sessions:", err);
        } finally {
            setLoadingSessions(false);
        }
    };

    const teacherName = user ? `أهلًا أستاذ ${getFirstName(user.name)} 👋` : 'أهلًا أستاذ 👋';

    // ── Merged halaqa fetch (defined early so useEffect can reference it) ──
    const fetchMergedStudents = async (halaqaId, userId) => {
        const uid = userId ?? user?.id;
        setLoadingMerged(true);
        try {
            const res = await fetch(`/api/halaqas/${halaqaId}/merged-students`, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                let listToStore = [];
                if (data.mergedHalaqas && data.mergedHalaqas.length > 0) {
                    listToStore = data.mergedHalaqas;
                    setMergedHalaqas(data.mergedHalaqas);
                    const initialVisible = {};
                    data.mergedHalaqas.forEach(h => { initialVisible[h.id] = false; });
                    setVisibleMergedHalaqas(initialVisible);
                } else if (data.mergedHalaqaName) {
                    listToStore = [{
                        id: data.mergedHalaqaId,
                        name: data.mergedHalaqaName,
                        students: data.students
                    }];
                    setMergedHalaqas(listToStore);
                    setVisibleMergedHalaqas({ [data.mergedHalaqaId]: false });
                } else {
                    setMergedHalaqas([]);
                    setVisibleMergedHalaqas({});
                }
                if (uid) {
                    cSaveMergedHalaqas(uid, listToStore);
                }
            }
        } catch (err) {
            console.error('Error fetching merged students:', err);
        } finally {
            setLoadingMerged(false);
        }
    };

    useEffect(() => {
        const init = async () => {
            const storedUserStr = localStorage.getItem('user');
            if (!storedUserStr) { setLoading(false); return; }
            const storedUser = JSON.parse(storedUserStr);
            setUser(storedUser);

            // ── Check cache (memory first, then localStorage) ────────────────
            const hasCache = cHasStudents(storedUser.id);

            if (hasCache) {
                // ⚡ Data already in cache — instant render, revalidate silently after 1s
                setLoading(false);
                fetchRecentSessions(storedUser.id);
                setTimeout(async () => {
                    try {
                        const params = new URLSearchParams();
                        if (juzFilter !== 'all') params.append('juzFilter', juzFilter);
                        params.append('teacherId', storedUser.id);
                        const [halaqasRes, studentsRes] = await Promise.all([
                            fetch(`/api/halaqas?teacherId=${storedUser.id}`, { cache: 'no-store' }),
                            fetch(`/api/students?${params.toString()}`, { cache: 'no-store' })
                        ]);
                        if (halaqasRes.ok) {
                            const myHalaqas = await halaqasRes.json();
                            setTeacherHalaqas(myHalaqas);
                            setPointsEnabled(myHalaqas.some(h => h.pointsEnabled));
                            setWheelEnabled(myHalaqas.some(h => h.wheelEnabled !== false));
                            cSaveHalaqas(storedUser.id, myHalaqas);
                            if (myHalaqas.length > 0) {
                                const primaryHalaqa = myHalaqas[0];
                                if (primaryHalaqa.mergedWith || primaryHalaqa.mergedPartners?.[0]) {
                                    fetchMergedStudents(primaryHalaqa.id, storedUser.id);
                                } else {
                                    setMergedHalaqas([]);
                                    setVisibleMergedHalaqas({});
                                    cSaveMergedHalaqas(storedUser.id, []);
                                }
                            } else {
                                setMergedHalaqas([]);
                                setVisibleMergedHalaqas({});
                                cSaveMergedHalaqas(storedUser.id, []);
                            }
                        }
                        const data = await studentsRes.json();
                        if (studentsRes.ok && Array.isArray(data)) {
                            setStudents(data);
                            cSaveStudents(storedUser.id, data);
                        }
                    } catch (_) { /* silent background revalidation */ }
                }, 1000);
                return;
            }

            // ── No cache or stale — fetch now ──────────────────────────
            try {
                const params = new URLSearchParams();
                if (juzFilter !== 'all') params.append('juzFilter', juzFilter);
                params.append('teacherId', storedUser.id);

                fetchRecentSessions(storedUser.id);

                const [halaqasRes, studentsRes] = await Promise.all([
                    fetch(`/api/halaqas?teacherId=${storedUser.id}`, { cache: 'no-store' }),
                    fetch(`/api/students?${params.toString()}`, { cache: 'no-store' })
                ]);

                if (halaqasRes.ok) {
                    const myHalaqas = await halaqasRes.json();
                    setTeacherHalaqas(myHalaqas);
                    setPointsEnabled(myHalaqas.some(h => h.pointsEnabled));
                    setWheelEnabled(myHalaqas.some(h => h.wheelEnabled !== false));
                    cSaveHalaqas(storedUser.id, myHalaqas);
                    if (myHalaqas.length > 0) {
                        const primaryHalaqa = myHalaqas[0];
                        if (primaryHalaqa.mergedWith || primaryHalaqa.mergedPartners?.[0]) {
                            fetchMergedStudents(primaryHalaqa.id, storedUser.id);
                        } else {
                            setMergedHalaqas([]);
                            setVisibleMergedHalaqas({});
                            cSaveMergedHalaqas(storedUser.id, []);
                        }
                    } else {
                        setMergedHalaqas([]);
                        setVisibleMergedHalaqas({});
                        cSaveMergedHalaqas(storedUser.id, []);
                    }
                }

                const data = await studentsRes.json();
                if (studentsRes.ok && Array.isArray(data)) {
                    setStudents(data);
                    cSaveStudents(storedUser.id, data); // save to memory + localStorage
                } else {
                    if (students.length === 0) setStudents([]);
                    toast.error(data?.error || 'حدث خطأ أثناء تحميل الطلاب');
                }
            } catch (error) {
                console.error('Error fetching data:', error);
                if (students.length === 0) {
                    setStudents([]);
                    toast.error('حدث خطأ في الاتصال بالخادم');
                }
            } finally {
                setLoading(false);
            }
        };

        init();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const fetchHalaqas = async () => {
        if (!user) return;
        try {
            const res = await fetch(`/api/halaqas?teacherId=${user.id}`);
            if (res.ok) {
                const myHalaqas = await res.json();
                setTeacherHalaqas(myHalaqas);
                setPointsEnabled(myHalaqas.some(h => h.pointsEnabled));
                setWheelEnabled(myHalaqas.some(h => h.wheelEnabled !== false));
                if (myHalaqas.length > 0) {
                    const primaryHalaqa = myHalaqas[0];
                    if (primaryHalaqa.mergedWith || primaryHalaqa.mergedPartners?.[0]) {
                        fetchMergedStudents(primaryHalaqa.id);
                    } else {
                        setMergedHalaqa(null);
                    }
                }
            }
        } catch (error) {
            console.error(error);
        }
    };

    const fetchStudents = async () => {
        if (!user) return;
        try {
            let url = '/api/students';
            const params = new URLSearchParams();
            if (juzFilter !== 'all') params.append('juzFilter', juzFilter);
            params.append('teacherId', user.id);
            if (params.toString()) url += `?${params.toString()}`;

            const response = await fetch(url, { cache: 'no-store' });
            const data = await response.json();
            if (response.ok && Array.isArray(data)) {
                setStudents(data);
                if (juzFilter === 'all') {
                    cSaveStudents(user.id, data); // memory + localStorage
                }
            } else {
                if (students.length === 0) setStudents([]);
                toast.error(data?.error || 'حدث خطأ أثناء تحميل الطلاب');
            }
        } catch (error) {
            console.error('Error fetching students:', error);
            if (students.length === 0) setStudents([]);
            toast.error('حدث خطأ في الاتصال بالخادم');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!user) return;
        // Skip refetch on default filter if we already have cache (handled by init revalidation)
        if (juzFilter === 'all' && cHasStudents(user.id)) {
            const cached = cReadStudents(user.id);
            if (cached) {
                setStudents(cached);
                return;
            }
        }
        fetchStudents();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [juzFilter]);

    useEffect(() => {
        if (!user) return;
        fetchRecentSessions(user.id);
        const interval = setInterval(() => {
            fetchRecentSessions(user.id);
        }, 30000); // Reduced from 10s to 30s — less strain on weak mosque network
        return () => clearInterval(interval);
    }, [user]);

    const normalizeText = (text) => {
        if (!text) return '';
        let normalized = text.toLowerCase();
        // Replace Alef variants with plain Alef
        normalized = normalized.replace(/[أإآ]/g, 'ا');
        // Remove Tashkeel (diacritics)
        normalized = normalized.normalize("NFD").replace(/[\u064B-\u065F]/g, "");
        return normalized;
    };

    const myOwnHalaqaIds = teacherHalaqas.map(h => h.id);
    const allMergedStudentsFromState = mergedHalaqas.flatMap(h => h.students || []);

    const filteredStudents = Array.isArray(students) ? students.filter(student =>
        myOwnHalaqaIds.includes(student.halaqaId) &&
        normalizeText(student.name).includes(normalizeText(searchTerm))
    ) : [];

    const anyMergedStudentMatches = mergedHalaqas.some(h => {
        const hStudents = h.students || [];
        return hStudents.some(student => {
            if (searchTerm && !normalizeText(student.name).includes(normalizeText(searchTerm))) return false;
            if (juzFilter !== 'all') {
                if (juzFilter === 'less5') return (student.juzCount || 0) < 5;
                if (juzFilter === '5-15') return (student.juzCount || 0) >= 5 && (student.juzCount || 0) <= 15;
                if (juzFilter === '15-30') return (student.juzCount || 0) > 15;
            }
            return true;
        });
    });

    // ThemeProvider no longer blocks on mounted — guard removed


    return (
        <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] font-noto rtl transition-colors duration-300 relative overflow-hidden" dir="rtl">
            {/* Islamic Background Pattern Overlay */}
            <div 
                className="fixed inset-0 pointer-events-none z-0 islamic-bg-pattern" 
                aria-hidden="true"
            />

            {/* Premium Edge Glows */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden opacity-60 dark:opacity-80">
                <div className="premium-glow-emerald"></div>
                <div className="premium-glow-purple"></div>
            </div>

            <Navbar userType="teacher" userName={teacherName} onLogout={() => router.push('/login')} displayId={user?.displayId} />

            <main className="max-w-7xl mx-auto px-4 pt-28 pb-12 md:px-6 lg:px-8 relative z-10">
                {/* Hero / Header Section */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
                    <div className="flex items-center gap-4">
                        <div>
                            <h1 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">
                                مرحباً بك، <span className="text-emerald-600 dark:text-emerald-500">يا {user ? getFirstName(user.name) : 'أستاذ'}!</span>
                            </h1>
                            <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">
                                لديك {Array.isArray(students) ? students.filter(s => myOwnHalaqaIds.includes(s.halaqaId) && !s.isInActiveEvent).length : 0} طالب في حلقتك
                                {Array.isArray(students) && students.some(s => s.isInActiveEvent) && (
                                    <span className="text-amber-600 dark:text-amber-500 font-black"> + {students.filter(s => s.isInActiveEvent).length} مشارك (اليوم القرآني)</span>
                                )}
                            </p>
                        </div>
                        {teacherHalaqas.length > 0 && (
                            <button
                                onClick={() => router.push('/teacher/settings')}
                                className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-all text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shadow-sm active:scale-95 flex-shrink-0"
                                title="إعدادات الحلقة"
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                            </button>
                        )}
                    </div>
                    <div className="flex flex-nowrap overflow-x-auto pb-2 gap-3 custom-scrollbar">
                        <button
                            onClick={() => navPush('/teacher/attendance', 'attendance')}
                            disabled={navigatingTo !== null}
                            className="flex-shrink-0 flex items-center gap-2 px-6 py-3 bg-emerald-50 dark:bg-emerald-900/30 border-2 border-emerald-100 dark:border-emerald-800 rounded-2xl font-bold text-emerald-600 dark:text-emerald-400 hover:border-emerald-400 hover:text-emerald-700 transition-all shadow-sm active:scale-95 disabled:opacity-70"
                        >
                            {navigatingTo === 'attendance' ? (
                                <svg className="animate-spin h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                            ) : (
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>
                            )}
                            تحضير الطلاب
                        </button>
                        <button
                            onClick={() => {
                                if (teacherHalaqas.length === 0) {
                                    toast.error('لم يتم العثور على حلقة مرتبطة بحسابك.');
                                    return;
                                }
                                setShowMeetingModal(true);
                            }}
                            className="flex-shrink-0 flex items-center gap-2 px-6 py-3 bg-sky-50 dark:bg-sky-900/30 border-2 border-sky-100 dark:border-sky-800 rounded-2xl font-bold text-sky-600 dark:text-sky-400 hover:border-sky-400 hover:text-sky-700 transition-all shadow-sm active:scale-95"
                        >
                            <span className="text-xl">📹</span>
                            الحلقة الافتراضية
                        </button>
                        <button
                            onClick={() => navPush('/teacher/certificates', 'certificates')}
                            disabled={navigatingTo !== null}
                            className="flex-shrink-0 flex items-center gap-2 px-6 py-3 bg-sky-50 dark:bg-sky-900/30 border-2 border-sky-100 dark:border-sky-800 rounded-2xl font-bold text-sky-600 dark:text-sky-400 hover:border-sky-400 hover:text-sky-700 transition-all shadow-sm active:scale-95 disabled:opacity-70"
                        >
                            {navigatingTo === 'certificates' ? (
                                <svg className="animate-spin h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                            ) : <span className="text-xl">📜</span>}
                            شهادات خيركم
                        </button>
                        <button
                            onClick={() => navPush('/teacher/exams', 'exams')}
                            disabled={navigatingTo !== null}
                            className="flex-shrink-0 flex items-center gap-2 px-6 py-3 bg-amber-50 dark:bg-amber-900/30 border-2 border-amber-100 dark:border-amber-800 rounded-2xl font-bold text-amber-600 dark:text-amber-400 hover:border-amber-400 hover:text-amber-700 transition-all shadow-sm active:scale-95 disabled:opacity-70"
                        >
                            {navigatingTo === 'exams' ? (
                                <svg className="animate-spin h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                            ) : <span className="text-xl">🎯</span>}
                            الاختبارات
                        </button>
                        <button
                            onClick={() => navPush('/teacher/plans-print', 'plans-print')}
                            disabled={navigatingTo !== null}
                            className="flex-shrink-0 flex items-center gap-2 px-6 py-3 bg-teal-50 dark:bg-teal-900/30 border-2 border-teal-100 dark:border-teal-800 rounded-2xl font-bold text-teal-600 dark:text-teal-400 hover:border-teal-400 hover:text-teal-700 transition-all shadow-sm active:scale-95 disabled:opacity-70"
                        >
                            {navigatingTo === 'plans-print' ? (
                                <svg className="animate-spin h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                            ) : (
                                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                </svg>
                            )}
                            طباعة الخطط
                        </button>
                        <button
                            onClick={() => setShowReportModal(true)}
                            className="flex-shrink-0 flex items-center gap-2 px-6 py-3 bg-indigo-50 dark:bg-indigo-900/30 border-2 border-indigo-100 dark:border-indigo-800 rounded-2xl font-bold text-indigo-600 dark:text-indigo-400 hover:border-indigo-400 hover:text-indigo-700 transition-all shadow-sm active:scale-95"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                            </svg>
                            التقارير
                        </button>
                        {pointsEnabled && (
                            <button
                                onClick={() => navPush('/teacher/points', 'points')}
                                disabled={navigatingTo !== null}
                                className="flex-shrink-0 flex items-center gap-2 px-6 py-3 bg-amber-50 dark:bg-amber-900/30 border-2 border-amber-100 dark:border-amber-800 rounded-2xl font-bold text-amber-600 dark:text-amber-500 hover:border-amber-400 hover:text-amber-700 transition-all shadow-sm active:scale-95 disabled:opacity-70"
                            >
                                {navigatingTo === 'points' ? (
                                    <svg className="animate-spin h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                                ) : <span>🪙</span>}
                                نظام النقاط
                            </button>
                        )}
                        {pointsEnabled && (
                            <button
                                onClick={() => navPush('/teacher/auto-points', 'auto-points')}
                                disabled={navigatingTo !== null}
                                className="flex-shrink-0 flex items-center gap-2 px-6 py-3 bg-amber-50 dark:bg-amber-900/30 border-2 border-amber-100 dark:border-amber-800 rounded-2xl font-bold text-amber-600 dark:text-amber-500 hover:border-amber-400 hover:text-amber-700 transition-all shadow-sm active:scale-95 disabled:opacity-70"
                            >
                                {navigatingTo === 'auto-points' ? (
                                    <svg className="animate-spin h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                                ) : <span></span>}
                                النقاط التلقائية
                            </button>
                        )}
                        {wheelEnabled && (
                            <button
                                onClick={() => navPush(`/teacher/wheel?halaqaId=${teacherHalaqas[0]?.id}`, 'wheel')}
                                disabled={navigatingTo !== null}
                                className="flex-shrink-0 flex items-center gap-2 px-6 py-3 bg-emerald-50 dark:bg-emerald-900/30 border-2 border-emerald-100 dark:border-emerald-800 rounded-2xl font-bold text-emerald-600 dark:text-emerald-400 hover:border-emerald-400 hover:text-emerald-700 transition-all shadow-sm active:scale-95 disabled:opacity-70"
                            >
                                {navigatingTo === 'wheel' ? (
                                    <svg className="animate-spin h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                                ) : <span>🎡</span>}
                                عجلة الأسماء
                            </button>
                        )}


                        {user && (
                            <SendNotification
                                senderRole="TEACHER"
                                senderId={user.id}
                                students={Array.isArray(students) ? students : []}
                            />
                        )}
                    </div>
                </div>

                {/* Filters Section */}
                <div className="premium-glass p-6 sm:p-8 rounded-[3rem] shadow-xl border border-white/20 dark:border-slate-800/50 mb-10 transition-all relative overflow-hidden group">
                    <div className="absolute top-0 left-0 w-full h-full bg-emerald-500/5 dark:bg-emerald-500/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>
                    <div className="flex flex-col lg:flex-row gap-8 relative z-10">
                        <div className="flex-1">
                            <label className="block text-sm font-black text-slate-500 dark:text-slate-400 mb-3 mr-1 uppercase tracking-[0.2em]">البحث عن اسم الطالب</label>
                            <div className="relative group/search">
                                <span className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-xl group-focus-within/search:text-emerald-500 transition-colors">🔍</span>
                                <input
                                    type="text"
                                    placeholder="ابحث باسم الطالب هنا..."
                                    className="w-full pr-14 pl-6 py-5 bg-white/50 dark:bg-slate-900/80 border-2 border-transparent focus:border-emerald-500/50 focus:bg-white dark:focus:bg-slate-950 rounded-3xl shadow-inner transition-all outline-none font-bold dark:text-white"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="flex-1 lg:flex-[0.7]">
                            <label className="block text-sm font-black text-slate-500 dark:text-slate-400 mb-3 mr-1 uppercase tracking-[0.2em]">تصفية حسب الحفظ</label>
                            <div className="flex p-2 bg-slate-100/50 dark:bg-slate-900/80 rounded-3xl gap-2 border border-white/10 dark:border-slate-800">
                                {[
                                    { id: 'all', label: 'الكل' },
                                    { id: 'less5', label: 'أقل من 5' },
                                    { id: '5-15', label: '5 - 15' },
                                    { id: '15-30', label: '15 - 30' }
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setJuzFilter(tab.id)}
                                        className={`flex-1 py-3 px-4 rounded-2xl text-xs sm:text-sm font-black transition-all duration-300 ${juzFilter === tab.id
                                            ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-primary shadow-xl shadow-emerald-500/10 transform scale-[1.05] z-10'
                                            : 'text-slate-500 dark:text-slate-500 hover:bg-white/50 dark:hover:bg-slate-800/50'
                                            }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>


                {/* Recent recordings section */}
                <div 
                    onClick={() => {
                        if (!isSessionsExpanded) {
                            setIsSessionsExpanded(true);
                        }
                    }}
                    className={`premium-glass p-6 sm:p-8 rounded-[3rem] shadow-xl border border-white/20 dark:border-slate-800/50 mb-10 transition-all relative overflow-hidden group ${!isSessionsExpanded ? 'cursor-pointer hover:border-emerald-500/30' : ''}`}
                >
                    <div
                        onClick={(e) => {
                            e.stopPropagation();
                            setIsSessionsExpanded(!isSessionsExpanded);
                        }}
                        className="flex items-center justify-between cursor-pointer select-none -m-3 p-3 sm:-m-4 sm:p-4 rounded-3xl hover:bg-white/5 dark:hover:bg-slate-900/30 transition-colors"
                    >
                        <div className="flex items-center gap-3 pointer-events-none">
                            <span className="flex h-3.5 w-3.5 relative">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500"></span>
                            </span>
                            <h2 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white">آخر عمليات الرصد لطلابك</h2>
                        </div>

                        {/* المساحة الفاضية بالنص لتسهيل النقر */}
                        <div className="flex-1 self-stretch min-h-[36px] cursor-pointer" />

                        <div className="flex items-center gap-3 pointer-events-none">
                            <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 bg-slate-100/50 dark:bg-slate-900/50 px-3 py-1 rounded-full border border-white/10 dark:border-slate-800 animate-pulse-slow">
                                تحديث مباشر
                            </span>
                            <svg
                                className={`w-6 h-6 text-slate-400 dark:text-slate-500 transform transition-transform duration-500 ${isSessionsExpanded ? 'rotate-180' : 'rotate-0'}`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                            </svg>
                        </div>
                    </div>

                    <div className={`grid transition-all duration-500 ease-in-out ${isSessionsExpanded ? 'grid-rows-[1fr] opacity-100 mt-6' : 'grid-rows-[0fr] opacity-0 mt-0'}`}>
                        <div className="overflow-hidden">
                            {loadingSessions ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {[1, 2, 3].map(i => (
                                        <div key={i} className="animate-pulse bg-slate-100/50 dark:bg-slate-900/50 h-24 rounded-2xl border border-white/10 dark:border-slate-800"></div>
                                    ))}
                                </div>
                            ) : recentSessions.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {recentSessions.map(session => {
                                        const isHifz = session.hifzSurah;
                                        const isMajor = session.murajaahFromSurah;
                                        const isMinor = session.minorMurajaahFromSurah;

                                        return (
                                            <div
                                                key={session.id}
                                                onClick={() => router.push(`/teacher/student/${session.studentId}`)}
                                                className="p-4 sm:p-5 rounded-2xl bg-white/40 dark:bg-slate-950/40 border border-white/20 dark:border-slate-800/50 shadow-sm hover:scale-[1.01] hover:bg-white/60 dark:hover:bg-slate-950/60 transition-all cursor-pointer flex flex-col justify-between"
                                            >
                                                <div>
                                                    <div className="flex justify-between items-start gap-2 mb-2">
                                                        <div className="flex flex-col">
                                                            <span className="font-black text-slate-800 dark:text-white text-sm sm:text-base line-clamp-1">
                                                                {formatStudentName(session.student?.name, students)}
                                                            </span>
                                                            {session.teacher?.name && (
                                                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal mt-0.5">
                                                                    ✍️ المعلم: {session.teacher.name}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 whitespace-nowrap">
                                                            {getRelativeTimeArabic(session.date)}
                                                        </span>
                                                    </div>

                                                    <div className="space-y-1.5 mb-3 text-xs text-slate-600 dark:text-slate-400 font-bold">
                                                        {isHifz && (
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                                <span className="text-emerald-700 dark:text-emerald-400">حفظ جديد:</span>
                                                                <span className="text-slate-700 dark:text-slate-300 font-medium">
                                                                    سورة {session.hifzSurah} (صفحة {session.hifzFromPage} - {session.hifzToPage})
                                                                </span>
                                                            </div>
                                                        )}
                                                        {isMajor && (
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                                                                <span className="text-indigo-700 dark:text-indigo-400">مراجعة كبرى:</span>
                                                                <span className="text-slate-700 dark:text-slate-300 font-medium">
                                                                    من سورة {session.murajaahToSurah} (آية {session.murajaahToAyah}) إلى سورة {session.murajaahFromSurah} (آية {session.murajaahFromAyah})
                                                                </span>
                                                            </div>
                                                        )}
                                                        {isMinor && (
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
                                                                <span className="text-sky-700 dark:text-sky-400">مراجعة صغرى:</span>
                                                                <span className="text-slate-700 dark:text-slate-300 font-medium">
                                                                    من سورة {session.minorMurajaahToSurah} (آية {session.minorMurajaahToAyah}) إلى سورة {session.minorMurajaahFromSurah} (آية {session.minorMurajaahFromAyah})
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-900">
                                                    <span className="text-[10px] font-black text-slate-400 dark:text-slate-500">
                                                        {session.resultString || `${session.pagesCount} صفحة`}
                                                    </span>
                                                    <div className="flex items-center gap-1.5">
                                                        {session.isGoalAchieved && (
                                                            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-500 text-[9px] font-black flex items-center gap-1">
                                                                <span>🏆</span> حقق هدف اليوم
                                                            </span>
                                                        )}
                                                        {session.isExtraToday && (
                                                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-500 text-[9px] font-black flex items-center gap-1">
                                                                <span>🚀</span> زيادة
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="text-center py-6 text-slate-400 dark:text-slate-500 font-bold text-sm">
                                    لا توجد عمليات رصد مسجلة لطلابك اليوم.
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                        {[1, 2, 3, 4, 5, 6].map((i) => (
                            <StudentSkeleton key={i} />
                        ))}
                    </div>
                ) : (filteredStudents.length > 0 || anyMergedStudentMatches) ? (
                    <div className="space-y-6 sm:space-y-12">
                        {/* Quranic Active Students Section */}
                        {filteredStudents.some(s => s.isInActiveEvent) && (
                            <div className="space-y-4 sm:space-y-6">
                                <div className="flex items-center gap-4">
                                    <h2 className="text-xl font-black text-amber-600 dark:text-amber-500 whitespace-nowrap">🌟 مشاركو اليوم القرآني</h2>
                                    <div className="h-0.5 flex-1 bg-gradient-to-r from-amber-200 to-transparent dark:from-amber-900/50"></div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                                    {filteredStudents.filter(s => s.isInActiveEvent).map((student) => (
                                        <StudentCard
                                            key={student.id}
                                            student={student}
                                            router={router}
                                            displayName={formatStudentName(student.name, filteredStudents)}
                                            onResetPassword={(id, name) => setResetModalConfig({ isOpen: true, targetId: id, targetName: name, role: 'STUDENT' })}
                                            isSelectionMode={isSelectionMode}
                                            isSelected={selectedStudents.has(student.id)}
                                            onToggleSelect={toggleSelectStudent}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Toggle Controls Bar */}
                        <div className="flex flex-wrap items-center gap-4 mb-6 border-b border-slate-200/60 dark:border-slate-800/50 pb-6">
                            {/* Regular Students Toggle Button */}
                            {filteredStudents.some(s => !s.isInActiveEvent) && (
                                <button
                                    onClick={() => setShowRegularStudents(v => !v)}
                                    className={`flex items-center gap-2.5 px-6 py-3.5 rounded-2xl text-sm md:text-base font-black transition-all border cursor-pointer ${showRegularStudents
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-500/20'
                                        : 'bg-emerald-50/50 dark:bg-emerald-900/10 text-emerald-600 dark:text-emerald-400 border-emerald-200/50 dark:border-emerald-800/40 hover:bg-emerald-100/50 dark:hover:bg-emerald-900/20'
                                        }`}
                                >
                                    <span>👥</span>
                                    <span>طلاب حلقة {teacherHalaqas[0]?.name || 'الحلقة'} ({filteredStudents.filter(s => !s.isInActiveEvent).length})</span>
                                    <svg className={`w-4 h-4 transition-transform duration-300 ${showRegularStudents ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                            )}

                            {/* Merged Students Toggle Buttons */}
                            {mergedHalaqas.map(h => {
                                const hStudents = h.students || [];
                                const filteredHStudents = hStudents.filter(student => {
                                    if (searchTerm && !normalizeText(student.name).includes(normalizeText(searchTerm))) return false;
                                    if (juzFilter === 'less5') return (student.juzCount || 0) < 5;
                                    if (juzFilter === '5-15') return (student.juzCount || 0) >= 5 && (student.juzCount || 0) <= 15;
                                    if (juzFilter === '15-30') return (student.juzCount || 0) > 15;
                                    return true;
                                });

                                if (filteredHStudents.length === 0) return null;

                                const isVisible = visibleMergedHalaqas[h.id] || false;
                                return (
                                    <button
                                        key={h.id}
                                        onClick={() => setVisibleMergedHalaqas(prev => ({ ...prev, [h.id]: !prev[h.id] }))}
                                        className={`flex items-center gap-2.5 px-6 py-3.5 rounded-2xl text-sm md:text-base font-black transition-all border cursor-pointer ${isVisible
                                            ? 'bg-violet-600 text-white border-violet-600 shadow-lg shadow-violet-500/20'
                                            : 'bg-violet-50/50 dark:bg-violet-900/10 text-violet-600 dark:text-violet-400 border-violet-200/50 dark:border-violet-800/40 hover:bg-violet-100/50 dark:hover:bg-violet-900/20'
                                            }`}
                                    >
                                        <span>👥</span>
                                        <span>طلاب حلقة {h.name} ({filteredHStudents.length})</span>
                                        <svg className={`w-4 h-4 transition-transform duration-300 ${isVisible ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Regular Halaqa Students Section */}
                        {filteredStudents.some(s => !s.isInActiveEvent) && (
                            <div className={`grid transition-all duration-500 ease-in-out ${showRegularStudents ? 'grid-rows-[1fr] opacity-100 mb-8' : 'grid-rows-[0fr] opacity-0 mb-0'}`}>
                                <div className="overflow-hidden">
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 pt-2">
                                        {filteredStudents.filter(s => !s.isInActiveEvent).map((student) => (
                                            <StudentCard
                                                key={student.id}
                                                student={student}
                                                router={router}
                                                displayName={formatStudentName(student.name, filteredStudents)}
                                                onResetPassword={(id, name) => setResetModalConfig({ isOpen: true, targetId: id, targetName: name, role: 'STUDENT' })}
                                                isSelectionMode={isSelectionMode}
                                                isSelected={selectedStudents.has(student.id)}
                                                onToggleSelect={toggleSelectStudent}
                                            />
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Merged Halaqas Students Sections */}
                        {mergedHalaqas.map(h => {
                            const hStudents = h.students || [];
                            const filteredHStudents = hStudents.filter(student => {
                                if (searchTerm && !normalizeText(student.name).includes(normalizeText(searchTerm))) return false;
                                if (juzFilter === 'less5') return (student.juzCount || 0) < 5;
                                if (juzFilter === '5-15') return (student.juzCount || 0) >= 5 && (student.juzCount || 0) <= 15;
                                if (juzFilter === '15-30') return (student.juzCount || 0) > 15;
                                return true;
                            });

                            const isVisible = visibleMergedHalaqas[h.id] || !!searchTerm;

                            return filteredHStudents.length > 0 ? (
                                <div key={h.id} className={`grid transition-all duration-500 ease-in-out ${isVisible ? 'grid-rows-[1fr] opacity-100 mb-8' : 'grid-rows-[0fr] opacity-0 mb-0'}`}>
                                    <div className="overflow-hidden">
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 pt-2">
                                            {filteredHStudents.map((student) => (
                                                <StudentCard
                                                    key={`merged-${student.id}`}
                                                    student={student}
                                                    router={router}
                                                    displayName={formatStudentName(student.name, allMergedStudentsFromState)}
                                                    onResetPassword={(id, name) => setResetModalConfig({ isOpen: true, targetId: id, targetName: name, role: 'STUDENT' })}
                                                    isSelectionMode={isSelectionMode}
                                                    isSelected={selectedStudents.has(student.id)}
                                                    onToggleSelect={toggleSelectStudent}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ) : null;
                        })}
                    </div>
                ) : (
                    <div className="text-center py-24 bg-white dark:bg-slate-800 rounded-[3rem] border-2 border-dashed border-slate-200 dark:border-slate-700 shadow-sm">
                        <div className="text-7xl mb-6 grayscale opacity-20">📭</div>
                        <h3 className="text-2xl font-black text-slate-800 dark:text-white">لا يوجد طلاب متطابقين حالياً</h3>
                        <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium">جرب تغيير الفلتر أو البحث عن اسم آخر</p>
                    </div>
                )}
                {/* Floating Actions Bar kk */}
                {!isSelectionMode ? (
                    <div className="fixed bottom-6 right-6 flex items-center gap-2 z-[100]">
                        {/* إضافة طالب */}
                        <button
                            onClick={() => {
                                if (!teacherHalaqas.length && !user?.halaqaId) {
                                    toast.error('لم يتم العثور على حلقة مرتبطة بحسابك. يرجى التواصل مع المشرف.');
                                    return;
                                }
                                setShowAddModal(true);
                            }}
                            className="px-5 py-3.5 bg-emerald-600 dark:bg-emerald-500 text-white rounded-2xl font-black shadow-xl shadow-emerald-300/30 dark:shadow-none hover:scale-105 hover:bg-emerald-700 dark:hover:bg-emerald-600 active:scale-95 transition-all flex items-center gap-2"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                            </svg>
                            <span>إضافة طالب</span>
                        </button>
                        {/* تحديد الطلاب */}
                        <button
                            onClick={() => setIsSelectionMode(true)}
                            className="px-5 py-3.5 premium-glass bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-2 border-white/40 dark:border-slate-700/50 rounded-2xl font-black shadow-xl shadow-slate-200/50 dark:shadow-none hover:scale-105 hover:bg-white/95 dark:hover:bg-slate-800/95 hover:border-slate-300 dark:hover:border-slate-600 active:scale-95 transition-all flex items-center gap-2 text-slate-800 dark:text-white"
                        >
                            <span className="text-lg">☑️</span>
                            <span>تحديد الطلاب</span>
                        </button>
                    </div>
                ) : (

                    <div className="fixed bottom-6 right-6 p-3 md:p-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-2 border-emerald-200 dark:border-emerald-700 shadow-2xl shadow-emerald-500/20 rounded-2xl md:rounded-3xl flex flex-wrap justify-center items-center gap-2 md:gap-3 z-[100] w-[calc(100%-3rem)] sm:w-fit transition-all duration-300">
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl border border-emerald-100 dark:border-emerald-800">
                            <span className="text-lg">☑️</span>
                            <span className="font-black text-emerald-600 dark:text-emerald-400 text-sm">{selectedStudents.size} محدد</span>
                        </div>
                        <button
                            onClick={selectAllVisible}
                            className="px-3 py-2.5 text-xs font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 transition-all active:scale-95"
                        >
                            تحديد الكل
                        </button>
                        {selectedStudents.size > 0 && (
                            <>
                                <button
                                    onClick={deselectAll}
                                    className="px-3 py-2.5 text-xs font-black text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all active:scale-95"
                                >
                                    إلغاء الكل
                                </button>
                                <button
                                    onClick={() => setShowBulkReviewModal(true)}
                                    className="flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 text-white rounded-xl font-black text-xs hover:bg-indigo-700 transition-all active:scale-95 shadow-lg shadow-indigo-200 dark:shadow-none"
                                >
                                    <span>🔄</span> تعديل المراجعة
                                </button>
                                <button
                                    onClick={() => setShowDeleteConfirmModal(true)}
                                    className="flex items-center gap-1.5 px-4 py-2.5 bg-rose-600 text-white rounded-xl font-black text-xs hover:bg-rose-700 transition-all active:scale-95 shadow-lg shadow-rose-200 dark:shadow-none"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                    حذف الطلاب
                                </button>
                            </>
                        )}
                        <div className="w-[1px] h-8 bg-slate-200 dark:bg-slate-800 hidden sm:block"></div>
                        <button
                            onClick={exitSelectionMode}
                            className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 rounded-xl font-black text-xs hover:bg-slate-200 dark:hover:bg-slate-700 transition-all active:scale-95"
                        >
                            ✖️ إغلاق
                        </button>
                    </div>
                )}
            </main>

            <AddStudentModal
                isOpen={showAddModal}
                onClose={() => setShowAddModal(false)}
                onAdd={() => {
                    setShowAddModal(false);
                    fetchStudents();
                }}
                halaqaId={teacherHalaqas.length > 0 ? teacherHalaqas[0].id : (user?.halaqaId || null)}
            />

            <ResetPasswordModal
                isOpen={resetModalConfig.isOpen}
                onClose={() => setResetModalConfig({ ...resetModalConfig, isOpen: false })}
                targetId={resetModalConfig.targetId}
                targetName={resetModalConfig.targetName}
                role={resetModalConfig.role}
            />

            <ReportModal
                isOpen={showReportModal}
                onClose={() => setShowReportModal(false)}
                teacher={user}
                teacherNames={user?.name}
            />

            <MeetingLinkModal
                isOpen={showMeetingModal}
                onClose={() => setShowMeetingModal(false)}
                halaqa={teacherHalaqas[0]}
                onSuccess={() => {
                    setShowMeetingModal(false);
                    fetchHalaqas(); // Refresh to get the latest link
                }}
            />


            {/* Bulk Review Plan Modal */}
            {showBulkReviewModal && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 backdrop-blur-[12px] md:backdrop-blur-[20px]">
                    <div className="absolute inset-0 bg-slate-900/40 dark:bg-slate-900/60 animate-fadeIn" onClick={() => setShowBulkReviewModal(false)}></div>
                    <div className="relative bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-md p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 animate-scale-in">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="w-14 h-14 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center text-2xl shadow-inner">
                                🔄
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-slate-800 dark:text-white">تعديل خطة المراجعة</h3>
                                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">لـ {selectedStudents.size} طالب محدد</p>
                            </div>
                        </div>

                        <div className="space-y-4 mb-6">
                            <label className="block text-sm font-black text-slate-700 dark:text-slate-300 mb-2">عدد صفحات المراجعة اليومية</label>
                            <div className="grid grid-cols-4 gap-2">
                                {['5', '10', '20', '40'].map(val => (
                                    <button
                                        key={val}
                                        onClick={() => setBulkReviewPlan(val)}
                                        className={`py-3 rounded-xl font-black text-sm transition-all border-2 ${bulkReviewPlan === val
                                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-200 dark:shadow-none scale-105'
                                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                                            }`}
                                    >
                                        {val} صفحة
                                    </button>
                                ))}
                            </div>
                            <div className="flex items-center gap-2 mt-3">
                                <span className="text-sm font-bold text-slate-500 dark:text-slate-400">أو أدخل قيمة مخصصة:</span>
                                <input
                                    type="number"
                                    min="1"
                                    max="604"
                                    value={bulkReviewPlan}
                                    onChange={(e) => setBulkReviewPlan(e.target.value)}
                                    className="w-24 px-3 py-2 bg-slate-50 dark:bg-slate-950 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-indigo-500 outline-none transition-all font-black text-center dark:text-white"
                                />
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={handleBulkUpdateReview}
                                disabled={bulkActionLoading}
                                className="flex-[2] py-4 bg-indigo-600 text-white rounded-2xl font-black hover:bg-indigo-700 transition-all active:scale-95 shadow-lg shadow-indigo-200 dark:shadow-none disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {bulkActionLoading ? (
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                ) : (
                                    'تطبيق على الجميع'
                                )}
                            </button>
                            <button
                                onClick={() => setShowBulkReviewModal(false)}
                                className="flex-1 py-4 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 rounded-2xl font-black hover:bg-slate-200 dark:hover:bg-slate-600 transition-all active:scale-95"
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Students Confirmation Modal */}
            {showDeleteConfirmModal && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 backdrop-blur-[12px] md:backdrop-blur-[20px]">
                    <div className="absolute inset-0 bg-slate-900/40 dark:bg-slate-900/60 animate-fadeIn" onClick={() => !deleteLoading && setShowDeleteConfirmModal(false)}></div>
                    <div className="relative bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-md p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 animate-scale-in">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="w-14 h-14 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center text-2xl shadow-inner">
                                🗑️
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-slate-800 dark:text-white">تأكيد حذف الطلاب</h3>
                                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">{selectedStudents.size} طالب محدد للحذف</p>
                            </div>
                        </div>

                        <div className="bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 p-4 rounded-xl text-sm font-bold border border-rose-100 dark:border-rose-900/30 flex items-start gap-3 mb-6">
                            <span className="text-xl mt-0.5">⚠️</span>
                            <div>
                                <p className="mb-1">هل أنت متأكد من حذف <span className="text-rose-800 dark:text-rose-200 font-black">{selectedStudents.size}</span> طالب؟</p>
                                <p className="text-xs text-rose-500 dark:text-rose-400">سيتم حذف جميع بيانات الطلاب المحددين بما في ذلك الجلسات والحضور والنقاط والخطط. هذا الإجراء لا يمكن التراجع عنه!</p>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={handleBulkDeleteStudents}
                                disabled={deleteLoading}
                                className="flex-[2] py-4 bg-rose-600 text-white rounded-2xl font-black hover:bg-rose-700 transition-all active:scale-95 shadow-lg shadow-rose-200 dark:shadow-none disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {deleteLoading ? (
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                ) : (
                                    'نعم، احذف الطلاب'
                                )}
                            </button>
                            <button
                                onClick={() => setShowDeleteConfirmModal(false)}
                                disabled={deleteLoading}
                                className="flex-1 py-4 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 rounded-2xl font-black hover:bg-slate-200 dark:hover:bg-slate-600 transition-all active:scale-95 disabled:opacity-50"
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
