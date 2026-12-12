'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { formatHijri } from '../../../../utils/dateUtils';
import { quranData } from '../../../../data/quranData';
import { pageAyahMap } from '../../../../data/pageAyahMap';
import Navbar from '../../../../components/Navbar';
import BackButton from '../../../../components/BackButton';
import { ApiClient } from '@/app/services/apiClient';
import { getSessionPagesBreakdown } from '@/app/utils/quranUtils';
import InteractiveMushafSelectorModal from '../../../../components/InteractiveMushafSelectorModal';
import CustomSurahSelect from '../../../../components/CustomSurahSelect';
import CustomDatePicker from '../../../../components/CustomDatePicker';

// Helper to get first name
const getFirstName = (name) => {
    if (!name) return '';
    return name.split(' ')[0];
};

// Helper to get surahs the student has actually COMPLETED for Review (strictly what they've finished)
const getStudentCompletedReviewSurahs = (student) => {
    if (!student) return quranData;
    if (student.juzCount >= 30 || (student.hifzProgress || '').includes('خاتم') || (student.currentHifzSurahId && student.currentHifzSurahId <= 1)) {
        return quranData;
    }

    // Authoritative current surah the student is memorizing
    let currentSurahId = student.currentHifzSurahId || 114;

    // Check hifzProgress text if currentHifzSurahId is default 114 or not set
    const prog = (student.hifzProgress || '').trim();
    if (prog && currentSurahId === 114) {
        if (prog.includes('خاتم')) return quranData;
        const matched = quranData.find(s => prog.includes(s.name) || s.name.includes(prog));
        if (matched) currentSurahId = matched.id;
        else if (prog.includes('قد سمع') || prog.includes('المجادلة')) currentSurahId = 58;
        else if (prog.includes('الحشر')) currentSurahId = 59;
        else if (prog.includes('الممتحنة')) currentSurahId = 60;
        else if (prog.includes('الصف')) currentSurahId = 61;
        else if (prog.includes('الجمعة')) currentSurahId = 62;
        else if (prog.includes('المنافقون')) currentSurahId = 63;
        else if (prog.includes('التغابن')) currentSurahId = 64;
        else if (prog.includes('الطلاق')) currentSurahId = 65;
        else if (prog.includes('التحريم')) currentSurahId = 66;
        else if (prog.includes('تبارك') || prog.includes('الملك')) currentSurahId = 67;
        else if (prog.includes('عم') || prog.includes('النبأ')) currentSurahId = 78;
        else if (prog.includes('الذاريات')) currentSurahId = 51;
    }

    // The student is currently memorizing currentSurahId (e.g. 59 Al-Hashr).
    // They have NOT completed currentSurahId yet.
    // Therefore, completed surahs for review begin from (currentSurahId + 1) down to 114 (An-Nas)!
    const startReviewSurahId = Math.min(114, currentSurahId + 1);

    const filtered = quranData.filter(s => s.id >= startReviewSurahId && s.id <= 114);
    return filtered.length > 0 ? filtered : [quranData[113]];
};

export default function StudentQuranPlanPage() {
    const router = useRouter();
    const params = useParams();
    const { id } = params;

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [student, setStudent] = useState(null);
    const [planEntries, setPlanEntries] = useState([]);
    const [loadingStep, setLoadingStep] = useState('');

    // Generator parameters
    const [startSurahId, setStartSurahId] = useState(114); // Default to An-Nas for backward
    const [startAyah, setStartAyah] = useState(1);
    const [endSurahId, setEndSurahId] = useState(1); // Default to Al-Fatihah
    const [endAyah, setEndAyah] = useState(7);
    const [planDays, setPlanDays] = useState(30);
    const [khatimPlanDays, setKhatimPlanDays] = useState(30);
    const [dailyPages, setDailyPages] = useState('1.0');
    const [dailyReview, setDailyReview] = useState('0');

    // Smart Generator UI States
    const [selectedTemplate, setSelectedTemplate] = useState('custom');
    const [showMushafSelector, setShowMushafSelector] = useState(false);

    // To check if student has valid plan info
    const [hasValidPlanSettings, setHasValidPlanSettings] = useState(true);

    const [startDate, setStartDate] = useState(() => {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        return tomorrow.toISOString().split('T')[0];
    });

    const [resetReviewToNas, setResetReviewToNas] = useState(false);

    // Custom searchable dropdown states for Surah Selectors
    const [isStartSurahOpen, setIsStartSurahOpen] = useState(false);
    const [startSurahSearch, setStartSurahSearch] = useState('');
    const [isEndSurahOpen, setIsEndSurahOpen] = useState(false);
    const [endSurahSearch, setEndSurahSearch] = useState('');

    // Khatim Plan states
    const [isKhatimPlan, setIsKhatimPlan] = useState(false);

    // Direction states
    const [hifzDirection, setHifzDirection] = useState('backward');
    const [reviewDirection, setReviewDirection] = useState('forward');

    // Surahs the student completed for Review (strictly what they've finished)
    const reviewReachedSurahs = useMemo(() => {
        return getStudentCompletedReviewSurahs(student);
    }, [student]);

    // Ensure startSurahId stays valid within completed review surahs
    useEffect(() => {
        if (reviewReachedSurahs && reviewReachedSurahs.length > 0) {
            const exists = reviewReachedSurahs.some(s => s.id === startSurahId);
            if (!exists) {
                setStartSurahId(reviewReachedSurahs[0].id);
                setStartAyah(1);
            }
        }
    }, [reviewReachedSurahs, isKhatimPlan]);

    // Operations states
    const [generating, setGenerating] = useState(false);
    const [clearing, setClearing] = useState(false);
    const [shifting, setShifting] = useState(false);
    const [showShiftConfirmModal, setShowShiftConfirmModal] = useState(false);
    const [printLimit, setPrintLimit] = useState(null);
    const emptyMurRow = () => ({ date: '', fromSurahId: '2', fromAyah: '', toSurahId: '2', toAyah: '' });
    const [murRows, setMurRows] = useState([emptyMurRow()]);
    const [savingManual, setSavingManual] = useState(false);
    const [syncHifz, setSyncHifz] = useState(true);
    const [showManualBuilder, setShowManualBuilder] = useState(false);
    const [activeMushafRowIndex, setActiveMushafRowIndex] = useState(null);

    // Edit Modal States
    const [editingGroup, setEditingGroup] = useState(null);
    const [editingEntries, setEditingEntries] = useState([]);
    const [savingEdit, setSavingEdit] = useState(false);

    const [showPrintMenu, setShowPrintMenu] = useState(false);
    const [showTopPrintMenu, setShowTopPrintMenu] = useState(false);

    const topPrintMenuRef = useRef(null);
    const bottomPrintMenuRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (topPrintMenuRef.current && !topPrintMenuRef.current.contains(event.target)) {
                setShowTopPrintMenu(false);
            }
            if (bottomPrintMenuRef.current && !bottomPrintMenuRef.current.contains(event.target)) {
                setShowPrintMenu(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const [projectedEndDate, setProjectedEndDate] = useState('');

    // Calculate projected end date based on active days (Sun-Wed)
    useEffect(() => {
        if (!startDate || !planDays) return;

        let d = new Date(startDate);
        if (isNaN(d.getTime())) return;

        const allowedDays = [0, 1, 2, 3]; // Sun, Mon, Tue, Wed
        let daysAdded = 0;
        let pDays = parseInt(planDays);
        if (pDays <= 0) pDays = 1;

        // If the start date itself is an active day, it counts as day 1
        if (allowedDays.includes(d.getDay())) {
            daysAdded = 1;
        }

        let safetyCount = 0;
        while (daysAdded < pDays && safetyCount < 1000) {
            d.setDate(d.getDate() + 1);
            if (allowedDays.includes(d.getDay())) {
                daysAdded++;
            }
            safetyCount++;
        }

        setProjectedEndDate(d.toISOString().split('T')[0]);
    }, [startDate, planDays]);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        } else {
            router.push('/login');
        }
    }, [router]);

    useEffect(() => {
        if (user && id) {
            fetchData();
        }
    }, [user, id]);

    const fetchData = async () => {
        setLoading(true);
        try {
            let found = null;
            // Fetch student profile
            const res = await fetch(`/api/students?id=${id}`);
            if (res.ok) {
                const students = await res.json();
                found = Array.isArray(students) ? students[0] : students;
                setStudent(found);
                if (found) {
                    const completed = getStudentCompletedReviewSurahs(found);
                    if (completed && completed.length > 0) {
                        setStartSurahId(completed[0].id);
                        setStartAyah(1);
                    }
                    setDailyPages(found.dailyTargetPages?.toString() || '1.0');
                    setDailyReview(found.reviewPlan || '0');

                    if (!found.dailyTargetPages || !found.reviewPlan) {
                        setHasValidPlanSettings(false);
                    } else {
                        setHasValidPlanSettings(true);
                    }
                }
            } else {
                toast.error('حدث خطأ في جلب بيانات الطالب');
            }

            // Fetch current plan entries
            const data = await ApiClient.getStudentPlans(id);
            if (data && data.length > 0) {
                setPlanEntries(data);
                const sorted = [...data].sort((a, b) => new Date(b.date) - new Date(a.date));
                const latestDate = new Date(sorted[0].date);
                latestDate.setDate(latestDate.getDate() + 1);
                setStartDate(latestDate.toISOString().split('T')[0]);
            } else if (data) {
                setPlanEntries(data);
            }
        } catch (error) {
            console.error(error);
            toast.error('خطأ في الاتصال بالخادم');
        } finally {
            setLoading(false);
        }
    };

    const handleGeneratePlan = async (e = null) => {
        if (e) e.preventDefault();
        setGenerating(true);
        setLoadingStep('جاري البدء وتصفية خطة الطالب...');

        const steps = [
            'جاري مسح وحذف سجلات الخطة القرآنية القديمة من قاعدة البيانات...',
            'جاري تهيئة خادم التوليد وتدقيق المدخلات...',
            'جاري فحص رصيد الحفظ التراكمي وتعيين اتجاه الجدولة...',
            'جاري حساب وتوزيع مقرر الحفظ والآيات على الأيام النشطة...',
            'جاري ضبط مراجعة الصفحات الدورية المتوافقة مع الحفظ الفعلي...',
            'جاري إنشاء السجلات وحفظ المعاملات بقاعدة البيانات...',
            'جاري ترتيب وعرض تفاصيل الخطة القرآنية الجديدة الآن...'
        ];

        let currentStepIdx = 0;
        const intervalId = setInterval(() => {
            if (currentStepIdx < steps.length) {
                setLoadingStep(steps[currentStepIdx]);
                currentStepIdx++;
            }
        }, 1200);

        try {
            const reqBody = {
                action: isKhatimPlan ? 'generate_review_only' : 'generate',
                studentId: id,
                startDate: startDate,
                startSurahId: parseInt(startSurahId) || (isKhatimPlan ? 2 : 114),
                startAyah: parseInt(startAyah) || 1,
                direction: isKhatimPlan ? 'forward' : hifzDirection,
                reviewDirection: 'forward'
            };

            if (isKhatimPlan) {
                reqBody.days = khatimPlanDays;
            } else {
                reqBody.planDays = planDays;
                reqBody.resetReviewToNas = resetReviewToNas;
            }

            const res = await fetch('/api/students/plan', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(reqBody)
            });

            const data = await res.json();
            clearInterval(intervalId);

            if (res.ok) {
                setLoadingStep('تم التوليد بنجاح! جاري تحديث الجدول...');
                toast.success('تم توليد الخطة القرآنية بنجاح! 🎉');
                await fetchData();
            } else {
                toast.error(data.error || 'حدث خطأ أثناء توليد الخطة');
            }
        } catch (error) {
            clearInterval(intervalId);
            console.error('Fetch error:', error);
            const errMsg = error?.message || (typeof error === 'string' ? error : JSON.stringify(error));
            toast.error('خطأ: ' + errMsg);
        } finally {
            setGenerating(false);
            setLoadingStep('');
        }
    };

    const handleClearPlan = async () => {
        if (!window.confirm('هل أنت متأكد من رغبتك في حذف الخطة الحالية بالكامل؟ لا يمكن التراجع عن هذا الإجراء.')) {
            return;
        }

        setClearing(true);
        const toastId = toast.loading('جاري مسح وحذف الخطة القرآنية...');
        try {
            const res = await fetch(`/api/students/plan?studentId=${id}&clearAll=true`, {
                method: 'DELETE'
            });

            if (res.ok) {
                toast.success('تم مسح الخطة القرآنية بنجاح 🎉', { id: toastId });
                setPlanEntries([]);
            } else {
                toast.error('حدث خطأ أثناء مسح الخطة ❌', { id: toastId });
            }
        } catch (error) {
            console.error(error);
            toast.error('خطأ في الاتصال بالخادم ❌', { id: toastId });
        } finally {
            setClearing(false);
        }
    };

    // Shift logic removed as it's now handled automatically via Cron Job

    const handleDeleteEntry = async (entryId) => {
        try {
            const res = await fetch(`/api/students/plan?id=${entryId}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                toast.success('تم حذف البند بنجاح');
                setPlanEntries(planEntries.filter(entry => entry.id !== entryId));
            } else {
                toast.error('حدث خطأ أثناء حذف البند');
            }
        } catch (error) {
            console.error(error);
            toast.error('خطأ في الاتصال');
        }
    };

    const handlePrint = (days) => {
        setShowPrintMenu(false);
        setShowTopPrintMenu(false);

        const originalTitle = document.title;
        const studentName = student ? student.name : '';
        let durationText = 'الخطة كاملة';
        if (days === 7) durationText = 'أسبوع';
        else if (days === 14) durationText = 'أسبوعين';
        else if (days === 30) durationText = 'شهر';
        else if (days) {
            if (days === 1) durationText = 'يوم واحد';
            else if (days === 2) durationText = 'يومين';
            else if (days >= 3 && days <= 10) durationText = `${days} أيام`;
            else durationText = `${days} يوماً`;
        }

        document.title = `خطة ${studentName} - ${durationText} - منصة معين`;

        if (days === null) {
            setPrintLimit(null);
            setTimeout(() => {
                window.print();
                document.title = originalTitle;
            }, 100);
        } else {
            setPrintLimit(days);
            setTimeout(() => {
                window.print();
                document.title = originalTitle;
                // We keep the limit so the print stays trimmed, and reset it after printing dialog closes
                setTimeout(() => setPrintLimit(null), 1000);
            }, 300);
        }
    };

    const handleDeleteDay = async (entryIds) => {
        if (!window.confirm('هل أنت متأكد من رغبتك في حذف جدول هذا اليوم بالكامل؟')) {
            return;
        }
        try {
            const deletePromises = entryIds.map(entryId =>
                fetch(`/api/students/plan?id=${entryId}`, { method: 'DELETE' })
            );
            await Promise.all(deletePromises);
            toast.success('تم حذف جدول اليوم بنجاح');
            setPlanEntries(planEntries.filter(entry => !entryIds.includes(entry.id)));
        } catch (error) {
            console.error(error);
            toast.error('حدث خطأ في الاتصال بالخادم');
        }
    };

    const handleSetCompletionStatus = async (group, type) => {
        const isOnTime = type === 'on_time';
        const isCurrentlyOnTime = group.isCompleted && !group.isLateCompleted;
        const isCurrentlyLate = group.isCompleted && group.isLateCompleted;

        // If clicking the currently active status, unmark it (undo completion)
        const isCancelling = (isOnTime && isCurrentlyOnTime) || (!isOnTime && isCurrentlyLate);
        const newCompleted = !isCancelling;

        let newActualDate = null;
        if (newCompleted) {
            if (isOnTime) {
                // Completed on scheduled date -> actualDate matches the planned entry date
                newActualDate = new Date(group.date).toISOString();
            } else {
                // Completed late -> actualDate set to current time, or after the planned date
                const now = new Date();
                if (toLocalDateKey(now) <= toLocalDateKey(group.date)) {
                    const future = new Date(group.date);
                    future.setDate(future.getDate() + 1);
                    future.setHours(12, 0, 0, 0);
                    newActualDate = future.toISOString();
                } else {
                    newActualDate = now.toISOString();
                }
            }
        }

        const entriesToUpdate = [...group.hifzEntries, ...group.reviewEntries].map(e => ({
            id: e.id,
            date: e.date,
            surahId: e.surahId,
            toSurahId: e.toSurahId,
            fromAyah: e.fromAyah,
            toAyah: e.toAyah,
            isCompleted: newCompleted,
            actualDate: newActualDate
        }));

        try {
            const loadingMsg = isCancelling
                ? 'جاري إلغاء الإنجاز...'
                : isOnTime
                    ? 'جاري تسجيل إتمام الورد في اليوم المحدد...'
                    : 'جاري تسجيل الإنجاز المتأخر...';
            const toastId = toast.loading(loadingMsg);

            const res = await fetch('/api/students/plan', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': user.id,
                    'x-user-role': user.role
                },
                body: JSON.stringify({
                    action: 'update',
                    studentId: id,
                    entries: entriesToUpdate
                })
            });

            if (res.ok) {
                const successMsg = isCancelling
                    ? 'تم إلغاء إنجاز الورد بنجاح'
                    : isOnTime
                        ? 'تم تسجيل إتمام الورد في اليوم المحدد بنجاح 🎉'
                        : 'تم تسجيل إنجاز الورد كمتأخر بنجاح ⏳';
                toast.success(successMsg, { id: toastId });

                setPlanEntries(prev => prev.map(entry => {
                    if (group.ids.includes(entry.id)) {
                        return {
                            ...entry,
                            isCompleted: newCompleted,
                            actualDate: newActualDate
                        };
                    }
                    return entry;
                }));
            } else {
                toast.error('حدث خطأ أثناء التحديث', { id: toastId });
            }
        } catch (error) {
            console.error(error);
            toast.error('خطأ في الاتصال');
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-emerald-600 animate-pulse text-xl">
                جاري تحميل الخطة القرآنية...
            </div>
        );
    }

    if (!student) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-slate-400 text-xl">
                الطالب غير موجود
            </div>
        );
    }

    // Filter surahs list based on searches
    const filteredStartSurahs = quranData.filter(s => s.name.includes(startSurahSearch));
    const filteredEndSurahs = quranData.filter(s => s.name.includes(endSurahSearch));

    const selectedStartSurahName = quranData.find(s => s.id === startSurahId)?.name || 'غير محدد';
    const selectedEndSurahName = quranData.find(s => s.id === endSurahId)?.name || 'غير محدد';

    const memorizedSurahs = quranData.filter(s => 
        hifzDirection === 'backward' ? s.id >= startSurahId : s.id <= startSurahId
    );

    // Group plan entries by date to simplify UI display
    const groupedEntries = [];
    const dateGroups = {};
    // Local YYYY-MM-DD (avoids UTC off-by-one around midnight)
    const toLocalDateKey = (d) => {
        const x = new Date(d);
        return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    };
    const todayStr = toLocalDateKey(new Date());
    const formatCompletionDate = (d) => {
        try {
            return new Date(d).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'numeric' });
        } catch {
            return toLocalDateKey(d);
        }
    };

    planEntries.forEach(entry => {
        try {
            const dateKey = toLocalDateKey(entry.date);
            if (!dateGroups[dateKey]) {
                dateGroups[dateKey] = {
                    date: entry.date,
                    dateKey,
                    hifzEntries: [],
                    reviewEntries: [],
                    isCompleted: true,
                    ids: []
                };
                groupedEntries.push(dateGroups[dateKey]);
            }

            dateGroups[dateKey].ids.push(entry.id);
            if (entry.isCompleted === false) {
                dateGroups[dateKey].isCompleted = false;
            }
            // Track if any entry was completed late (actualDate > planned date)
            if (entry.isCompleted && entry.actualDate) {
                const actualDateStr = toLocalDateKey(entry.actualDate);
                if (actualDateStr > dateKey) {
                    dateGroups[dateKey].isLateCompleted = true;
                }
                // Keep the latest completion moment for display
                const prev = dateGroups[dateKey].completedAt;
                if (!prev || new Date(entry.actualDate) > new Date(prev)) {
                    dateGroups[dateKey].completedAt = entry.actualDate;
                }
            }

            if (entry.type === 'HIFZ') {
                dateGroups[dateKey].hifzEntries.push(entry);
            } else if (entry.type === 'MURAJAAH') {
                dateGroups[dateKey].reviewEntries.push(entry);
            }
        } catch (e) {
            console.error("Error grouping entry:", e);
        }
    });

    // Compute row status for each group
    groupedEntries.forEach(g => {
        if (g.isCompleted && g.isLateCompleted) {
            g.rowStatus = 'late'; // 🟡 completed but late
        } else if (g.isCompleted) {
            g.rowStatus = 'done'; // 🟢 completed on time
        } else if (g.dateKey < todayStr) {
            g.rowStatus = 'missed'; // 🔴 past + not done
        } else {
            g.rowStatus = 'pending'; // ⏳ future
        }
    });

    const missedDaysCount = groupedEntries.filter(g => g.rowStatus === 'missed').length;

    const displayEntries = printLimit ? groupedEntries.slice(0, printLimit) : groupedEntries;

    return (
        <>
            <style dangerouslySetInnerHTML={{
                __html: `
            @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap');
            @media print {
                @page {
                    margin-top: 10mm !important;
                    margin-bottom: 10mm !important;
                    margin-left: 10mm !important;
                    margin-right: 10mm !important;
                }
                /* Force font on ALL elements — overrides browser UA serif defaults on h1, h2, etc */
                * {
                    font-family: 'IBM Plex Arabic', 'Tajawal', sans-serif !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                }
                .print-row-late   { background-color: #fef9c3 !important; }
                .print-row-missed { background-color: #fff1f2 !important; }
                .print-row-done   { background-color: #f0fdf4 !important; }
            }
        `}} />
            {/* ===================== Screen UI ===================== */}
            <div className="print:hidden min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] font-noto rtl transition-colors duration-300" dir="rtl">
                <Navbar
                    userType="teacher"
                    userName={user ? `أهلًا أستاذ ${getFirstName(user.name)} 👋` : 'أهلًا أستاذ 👋'}
                    onLogout={() => router.push('/login')}
                />

                <main className="max-w-6xl mx-auto px-4 pt-28 pb-12">
                    {/* Back & Print Controls - Hidden on print */}
                    <div className="no-print flex justify-between items-center gap-4 mb-6">
                        <BackButton
                            href={`/teacher/student/${id}`}
                            text="عودة لملف الطالب"
                        />
                        {planEntries.length > 0 && (
                            <div className="relative" ref={topPrintMenuRef}>
                                <button
                                    onClick={() => setShowTopPrintMenu(!showTopPrintMenu)}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold shadow-lg hover:bg-slate-800 transition-all transform hover:-translate-y-0.5"
                                >
                                    <span>🖨️</span> طباعة الخطة القرآنية / PDF
                                </button>

                                {showTopPrintMenu && (
                                    <div className="absolute top-full mt-2 left-0 w-56 bg-white border border-slate-200 rounded-xl shadow-lg p-2 z-50">
                                        <button onClick={() => handlePrint(4)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">أسبوع (4 أيام خطة)</button>
                                        <button onClick={() => handlePrint(8)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">أسبوعين (8 أيام خطة)</button>
                                        <button onClick={() => handlePrint(16)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">شهر (16 يوم خطة)</button>
                                        <button onClick={() => handlePrint(32)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">شهرين (32 يوم خطة)</button>
                                        <button onClick={() => handlePrint(64)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">فصل دراسي (64 يوم خطة)</button>
                                        <hr className="my-1 border-slate-100" />
                                        <button onClick={() => handlePrint(null)} className="w-full text-right px-4 py-2 hover:bg-blue-50 rounded-lg text-sm font-bold text-blue-600">الخطة كاملة</button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Header Profile Card - Sleek Glassmorphism */}
                    <div className="premium-glass rounded-[2.5rem] p-8 mb-8 relative overflow-hidden">
                        <div className="absolute -top-24 -left-24 w-56 h-56 bg-emerald-500/10 dark:bg-emerald-500/15 rounded-full blur-3xl pointer-events-none"></div>
                        <div className="flex flex-col md:flex-row justify-between items-center gap-6 relative z-10">
                            <div className="flex items-center gap-6">
                                <div className="w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-2xl flex items-center justify-center text-3xl font-black shadow-lg shadow-emerald-200 dark:shadow-none">
                                    📅
                                </div>
                                <div>
                                    <h1 className="text-2xl font-black text-slate-800 dark:text-white">الخطة القرآنية للطالب</h1>
                                    <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mt-1">
                                        الطالب: {student.name} • {student.hifzProgress || 'بداية الحفظ'}
                                        {student.currentHifzPage ? ` • صفحة ${student.currentHifzPage}` : ''}
                                        {student.currentHifzAyah ? ` • آية ${student.currentHifzAyah}` : ''}
                                    </p>
                                </div>
                            </div>
                            <div className="flex gap-3">
                                <span className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-black border border-emerald-100/50 dark:border-emerald-900/30">
                                    🎯 الخطة المعتمدة: الأحد إلى الأربعاء
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Work In Progress Banner */}
                    <div className="mb-8 p-6 rounded-[2rem] bg-gradient-to-r from-amber-500/10 to-orange-500/10 border-2 border-amber-500/30 shadow-lg relative overflow-hidden group">
                        <div className="absolute -right-10 -top-10 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl group-hover:scale-150 transition-all duration-1000"></div>
                        <div className="flex items-center gap-4 relative z-10">
                            <span className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center text-2xl shadow-[0_0_15px_rgba(245,158,11,0.4)] animate-bounce-subtle shrink-0">
                                🛠️
                            </span>
                            <div className="text-right">
                                <h3 className="text-base font-black text-amber-800 dark:text-amber-400 leading-tight">هذه الصفحة قيد التطوير والتحسين المستمر</h3>
                                <p className="text-xs text-amber-600 dark:text-amber-500/80 font-bold mt-1">يجري العمل حالياً على ترقية خوارزميات التوليد التلقائي لجدولة الحفظ والمراجعة بشكل أكثر دقة وتفاعلية.</p>
                            </div>
                        </div>
                    </div>

                    {/* ===== Murajaah Smart Builder ===== */}
                    <div className="no-print mb-8">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center text-xl shadow-lg shadow-indigo-200 dark:shadow-none">🔄</div>
                                <div>
                                    <h2 className="text-xl font-black text-slate-800 dark:text-white">جدول المراجعة اليومية</h2>
                                    <p className="text-xs font-bold text-slate-400 dark:text-slate-500 mt-0.5">من سورة + آية ← إلى سورة + آية • الصفحة تحسب تلقائياً</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowManualBuilder(v => !v)}
                                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm transition-all hover:scale-[1.03] active:scale-95 shadow-md ${showManualBuilder ? 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300' : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200 dark:shadow-none'}`}
                            >
                                {showManualBuilder
                                    ? <><span className="font-black">✕</span> إغلاق</>
                                    : <><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg> إضافة جدول مراجعة</>
                                }
                            </button>
                        </div>

                        {showManualBuilder && (() => {
                            // Find page for surahId + ayahNumber
                            const getPage = (surahId, ayah) => {
                                const sid = parseInt(surahId), ay = parseInt(ayah);
                                if (!sid || !ay || isNaN(sid) || isNaN(ay)) return null;
                                for (const [pg, data] of Object.entries(pageAyahMap)) {
                                    const sd = data[String(sid)];
                                    if (!sd) continue;
                                    const lo = typeof sd === 'object' ? sd.start : sd;
                                    const hi = typeof sd === 'object' ? sd.end : sd;
                                    if (ay >= lo && ay <= hi) return parseInt(pg);
                                }
                                return null;
                            };

                            const upd = (idx, field, val) =>
                                setMurRows(prev => prev.map((r, i) => i === idx ? { ...r, [field]: val } : r));

                            const SurahSel = ({ val, onChange }) => {
                                const list = memorizedSurahs && memorizedSurahs.length > 0 ? memorizedSurahs : quranData;
                                const currentVal = val || (list.length > 0 ? String(list[0].id) : '2');
                                return (
                                    <CustomSurahSelect
                                        value={currentVal}
                                        onChange={onChange}
                                        surahs={list}
                                        compact={true}
                                    />
                                );
                            };

                            const AyahIn = ({ val, onChange, max }) => (
                                <input type="number" min="1" max={max} placeholder="آية" value={val || ''}
                                    onChange={e => {
                                        let num = parseInt(e.target.value);
                                        if (max && num > max) num = max;
                                        onChange(num ? String(num) : '');
                                    }}
                                    className="w-16 text-center text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500" />
                            );

                            const PageTag = ({ page }) => page
                                ? <span className="text-[9px] font-black px-2 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 whitespace-nowrap">ص {page}</span>
                                : <span className="text-[9px] text-slate-300 dark:text-slate-600 whitespace-nowrap">ص —</span>;

                            return (
                                <div className="bg-white dark:bg-slate-800 rounded-[2rem] border border-slate-100 dark:border-slate-700 shadow-xl relative">
                                    {/* Table rows */}
                                    <div className="divide-y divide-slate-100 dark:divide-slate-700/40">
                                        {murRows.map((row, idx) => {
                                            const fromSurah = quranData.find(s => s.id === parseInt(row.fromSurahId || '2'));
                                            const toSurah = quranData.find(s => s.id === parseInt(row.toSurahId || '2'));
                                            const fromPage = getPage(row.fromSurahId, row.fromAyah);
                                            const toPage = getPage(row.toSurahId, row.toAyah);
                                            const pgCount = fromPage && toPage ? Math.abs(toPage - fromPage) + 1 : null;

                                            return (
                                                <div key={idx} className="flex flex-wrap items-center gap-3 px-5 py-4 hover:bg-slate-50/60 dark:hover:bg-slate-900/30 transition-colors">
                                                    {/* Day number */}
                                                    <span className="w-7 h-7 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-xs font-black shrink-0">{idx + 1}</span>

                                                    {/* Date */}
                                                    <CustomDatePicker
                                                        value={row.date || ''}
                                                        onChange={d => upd(idx, 'date', d)}
                                                        compact={true}
                                                    />

                                                    {/* Separator */}
                                                    <span className="text-slate-200 dark:text-slate-700 font-black text-lg hidden sm:block">|</span>

                                                    {/* FROM */}
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] font-black text-indigo-400 shrink-0">من</span>
                                                        <SurahSel val={row.fromSurahId} onChange={v => {
                                                            upd(idx, 'fromSurahId', v);
                                                            upd(idx, 'fromAyah', '1');
                                                        }} />
                                                        <AyahIn val={row.fromAyah} onChange={v => upd(idx, 'fromAyah', v)} max={fromSurah?.ayahs} />
                                                        <PageTag page={fromPage} />
                                                    </div>

                                                    {/* Arrow */}
                                                    <span className="text-slate-300 dark:text-slate-600 font-black text-xl">←</span>

                                                    {/* TO */}
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] font-black text-indigo-400 shrink-0">إلى</span>
                                                        <SurahSel val={row.toSurahId} onChange={v => {
                                                            upd(idx, 'toSurahId', v);
                                                            const sObj = quranData.find(s => s.id === parseInt(v));
                                                            if (sObj) upd(idx, 'toAyah', String(sObj.ayahs));
                                                        }} />
                                                        <AyahIn val={row.toAyah} onChange={v => upd(idx, 'toAyah', v)} max={toSurah?.ayahs} />
                                                        <PageTag page={toPage} />
                                                    </div>

                                                    {/* Page count pill */}
                                                    {pgCount && (
                                                        <span className="text-[10px] font-black px-3 py-1 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-200 dark:shadow-none whitespace-nowrap">
                                                            {pgCount} صفحة
                                                        </span>
                                                    )}

                                                    {/* Open Mushaf Button */}
                                                    <button onClick={() => setActiveMushafRowIndex(idx)}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-900/40 dark:text-indigo-300 dark:hover:bg-indigo-900/60 font-bold text-[10px] transition-colors whitespace-nowrap border border-indigo-200 dark:border-indigo-800/50">
                                                        <span>📖</span> اختر من المصحف
                                                    </button>

                                                    {/* Delete */}
                                                    <button onClick={() => murRows.length > 1 && setMurRows(prev => prev.filter((_, i) => i !== idx))}
                                                        disabled={murRows.length === 1}
                                                        className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-300 dark:text-slate-600 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-all disabled:opacity-20 ml-auto shrink-0">
                                                        ✕
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Footer */}
                                    <div className="flex items-center justify-between px-5 py-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700 rounded-b-[2rem]">
                                        <button
                                            onClick={() => {
                                                const last = murRows[murRows.length - 1];
                                                let nextDate = '';
                                                let nextFromSId = last.toSurahId || '2';
                                                let nextFromA = '';
                                                let nextToSId = last.toSurahId || '2';
                                                let nextToA = '';

                                                // Determine the next active date
                                                let d = last.date ? new Date(last.date) : new Date();
                                                if (!last.date) d.setDate(d.getDate() - 1); // Start search from today if empty

                                                if (!isNaN(d.getTime())) {
                                                    const allowedDays = [0, 1, 2, 3];
                                                    let safetyCount = 0;
                                                    while (safetyCount < 10) {
                                                        d.setDate(d.getDate() + 1);
                                                        if (allowedDays.includes(d.getDay())) {
                                                            nextDate = d.toISOString().split('T')[0];
                                                            break;
                                                        }
                                                        safetyCount++;
                                                    }
                                                }

                                                // Determine the next Ayahs
                                                let sId = parseInt(last.toSurahId || '2');
                                                let tA = parseInt(last.toAyah || '0');

                                                // If they haven't filled in 'toAyah', start from Ayah 0 so nextFromA becomes 1
                                                if (isNaN(tA) || tA <= 0) tA = 0;
                                                if (isNaN(sId)) sId = 2;

                                                const surahObj = quranData.find(s => s.id === sId);

                                                // Calculate next 'from'
                                                let newFromSId = sId;
                                                let newFromA = tA + 1;
                                                if (surahObj && newFromA > surahObj.ayahs) {
                                                    newFromSId = sId + 1;
                                                    newFromA = 1;
                                                    if (newFromSId > 114) {
                                                        newFromSId = 114;
                                                        newFromA = 6;
                                                    }
                                                }
                                                nextFromSId = String(newFromSId);
                                                nextFromA = String(newFromA);

                                                // Calculate target 'to' based on student.reviewPlan or dailyTargetPages
                                                let pagesToAdd = 0;
                                                const rp = student?.reviewPlan?.trim();
                                                if (rp) {
                                                    if (rp.includes('وجهين') || rp.includes('2 وجه')) pagesToAdd = 2;
                                                    else if (rp.includes('وجه') || rp === '.') pagesToAdd = 1;
                                                    else if (rp.includes('نصف جزء')) pagesToAdd = 10;
                                                    else if (rp.includes('جزء')) pagesToAdd = 20;
                                                    else {
                                                        const match = rp.match(/\d+/);
                                                        if (match) pagesToAdd = parseInt(match[0]);
                                                    }
                                                }

                                                // Fallback to dailyTargetPages if reviewPlan is not parsed correctly
                                                if (pagesToAdd <= 0 && student?.dailyTargetPages) {
                                                    pagesToAdd = parseFloat(student.dailyTargetPages);
                                                }

                                                if (pagesToAdd > 0) {
                                                    let startPage = 1;
                                                    for (let pageStr of Object.keys(pageAyahMap)) {
                                                        const pageMapping = pageAyahMap[pageStr];
                                                        if (pageMapping && pageMapping[newFromSId.toString()]) {
                                                            if (newFromA >= (pageMapping[newFromSId.toString()].start || 1) && newFromA <= (pageMapping[newFromSId.toString()].end || 1)) {
                                                                startPage = parseInt(pageStr);
                                                                break;
                                                            }
                                                        }
                                                    }

                                                    // If pagesToAdd is fractional (e.g. 0.5), we ceil it for the target page
                                                    const targetPage = startPage + Math.ceil(pagesToAdd) - 1;
                                                    const targetMapping = pageAyahMap[targetPage.toString()];
                                                    if (targetMapping) {
                                                        const sIds = Object.keys(targetMapping).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(Number).sort((a, b) => a - b);
                                                        if (sIds.length > 0) {
                                                            nextToSId = String(sIds[sIds.length - 1]);
                                                            // If it's a half page, we could try to split it, but for now we just give the whole page end or let them edit
                                                            nextToA = String(targetMapping[nextToSId].end);
                                                        }
                                                    }
                                                }

                                                setMurRows(prev => [...prev, {
                                                    ...emptyMurRow(),
                                                    date: nextDate,
                                                    fromSurahId: nextFromSId,
                                                    fromAyah: nextFromA,
                                                    toSurahId: nextToSId,
                                                    toAyah: nextToA
                                                }]);
                                            }}
                                            className="flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:border-indigo-400 hover:text-indigo-600 font-bold text-sm transition-all">
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
                                            يوم جديد
                                        </button>
                                        <div className="flex items-center gap-3">
                                            <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/30 px-3 py-1.5 rounded-xl border border-emerald-100 dark:border-emerald-800/50 cursor-pointer transition-all hover:bg-emerald-100 dark:hover:bg-emerald-900/50" onClick={() => setSyncHifz(!syncHifz)}>
                                                <input
                                                    type="checkbox"
                                                    id="syncHifz"
                                                    checked={syncHifz}
                                                    onChange={(e) => setSyncHifz(e.target.checked)}
                                                    className="rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500 accent-emerald-600 w-4 h-4 cursor-pointer pointer-events-none"
                                                />
                                                <label htmlFor="syncHifz" className="text-xs font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer pointer-events-none">
                                                    شمل الحفظ
                                                </label>
                                            </div>
                                            <button onClick={() => setMurRows([emptyMurRow()])}
                                                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold text-sm hover:bg-slate-200 transition-all">
                                                مسح الكل
                                            </button>
                                            <button disabled={savingManual} onClick={async () => {
                                                for (const row of murRows) {
                                                    if (!row.date) { toast.error('يرجى تحديد التاريخ في كل يوم'); return; }
                                                    if (!row.fromSurahId || !row.toSurahId) { toast.error('يرجى اختيار السورة'); return; }
                                                    if (!row.fromAyah || !row.toAyah) { toast.error('يرجى إدخال الآيات كاملة'); return; }
                                                }
                                                setSavingManual(true);
                                                const tid = toast.loading(`جاري حفظ ${murRows.length} يوم مراجعة...`);
                                                try {
                                                    const calcPage = (sid, ay) => {
                                                        const s = parseInt(sid), a = parseInt(ay);
                                                        for (const [pg, data] of Object.entries(pageAyahMap)) {
                                                            const sd = data[String(s)];
                                                            if (!sd) continue;
                                                            const lo = typeof sd === 'object' ? sd.start : sd;
                                                            const hi = typeof sd === 'object' ? sd.end : sd;
                                                            if (a >= lo && a <= hi) return parseInt(pg);
                                                        } return a;
                                                    };
                                                    const results = await Promise.all(murRows.map(row =>
                                                        fetch('/api/students/plan', {
                                                            method: 'POST',
                                                            headers: { 'Content-Type': 'application/json' },
                                                            body: JSON.stringify({
                                                                action: 'create', studentId: id, date: row.date,
                                                                type: 'MURAJAAH',
                                                                surahId: parseInt(row.fromSurahId),
                                                                toSurahId: parseInt(row.toSurahId),
                                                                fromAyah: calcPage(row.fromSurahId, row.fromAyah),
                                                                toAyah: calcPage(row.toSurahId, row.toAyah),
                                                            })
                                                        })
                                                    ));
                                                    const failed = results.filter(r => !r.ok).length;
                                                    if (failed === 0) {
                                                        if (syncHifz) {
                                                            toast.loading(`جاري توليد ودمج مسار الحفظ التلقائي لـ ${murRows.length} أيام...`, { id: tid });
                                                            const hifzRes = await fetch('/api/students/plan', {
                                                                method: 'POST',
                                                                headers: { 'Content-Type': 'application/json' },
                                                                body: JSON.stringify({
                                                                    action: 'generate',
                                                                    studentId: id,
                                                                    customDates: murRows.map(r => r.date),
                                                                    hifzOnly: true
                                                                })
                                                            });
                                                            const hifzData = await hifzRes.json();
                                                            if (!hifzRes.ok) {
                                                                console.error("Hifz generation failed:", hifzData);
                                                                toast.error(`خطأ في توليد الحفظ: ${hifzData.error}`, { id: tid });
                                                                return;
                                                            } else {
                                                                console.log("Hifz generation success:", hifzData);
                                                            }
                                                        }
                                                        toast.success(`✅ تم حفظ الجداول بنجاح!`, { id: tid });
                                                        setMurRows([emptyMurRow()]);
                                                        setShowManualBuilder(false);
                                                        await fetchData();
                                                    } else {
                                                        toast.error(`حدث خطأ في ${failed} يوم`, { id: tid });
                                                    }
                                                } catch { toast.error('خطأ في الاتصال', { id: tid }); }
                                                finally { setSavingManual(false); }
                                            }}
                                                className="flex items-center gap-2 px-6 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm shadow-lg shadow-indigo-200 dark:shadow-none transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed">
                                                {savingManual ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : '💾'}
                                                حفظ جدول المراجعة
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>

                    {/* Auto Plan Generator Message - Hidden on print */}
                    <div className="no-print grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
                        <div className="lg:col-span-1 premium-glass rounded-[2rem] p-6 border border-white/20 dark:border-slate-800 relative">
                            <h2 className="text-lg font-black text-emerald-800 dark:text-emerald-400 mb-5 flex items-center gap-2">
                                <span>⚡</span> توليد الخطة التلقائية
                            </h2>

                            {planEntries.length === 0 && !generating && (
                                <div className="mt-4 p-5 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 border border-indigo-100 dark:border-indigo-800/50 rounded-2xl shadow-sm relative">
                                    <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                                        <span className="text-6xl">⚙️</span>
                                    </div>

                                    <h3 className="text-sm font-black text-indigo-800 dark:text-indigo-400 mb-4 flex items-center gap-2 relative z-10">
                                        <span>🎯</span> خيارات التوليد
                                    </h3>

                                    <div className="space-y-4 relative z-10">
                                        {/* Plan Type Selector */}
                                        <div className="flex gap-2 p-1 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsKhatimPlan(false);
                                                    if (!reviewReachedSurahs.some(s => s.id === startSurahId)) {
                                                        setStartSurahId(reviewReachedSurahs[0]?.id || 114);
                                                        setStartAyah(1);
                                                    }
                                                }}
                                                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${!isKhatimPlan ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                                            >
                                                حفظ ومراجعة
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsKhatimPlan(true);
                                                    if (!reviewReachedSurahs.some(s => s.id === startSurahId)) {
                                                        setStartSurahId(reviewReachedSurahs[0]?.id || 114);
                                                        setStartAyah(1);
                                                    }
                                                }}
                                                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${isKhatimPlan ? 'bg-purple-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                                            >
                                                مراجعة فقط
                                            </button>
                                        </div>

                                        {/* موضع الانطلاق وسورة البداية لخطة الحفظ والمراجعة */}
                                        {!isKhatimPlan && (
                                            <div className="space-y-2.5">
                                                {/* تنبيه انطلاق الحفظ التلقائي */}
                                                <div className="flex items-center justify-between p-2.5 bg-emerald-50/80 dark:bg-emerald-950/40 rounded-xl border border-emerald-200/60 dark:border-emerald-800/50">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-xs">🌱</span>
                                                        <span className="text-[10px] font-black text-emerald-800 dark:text-emerald-300">انطلاق الحفظ الجديد (تلقائي):</span>
                                                    </div>
                                                    <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-lg border border-emerald-200 dark:border-emerald-800 shadow-xs flex items-center gap-1">
                                                        <span>{quranData.find(s => s.id === (student?.currentHifzSurahId || 114))?.name || 'سورة الناس'}</span>
                                                        <span>(آية {student?.currentHifzAyah || 1})</span>
                                                        <span>⬆️</span>
                                                    </span>
                                                </div>

                                                {/* موضع انطلاق المراجعة */}
                                                <div className="p-3 bg-white/75 dark:bg-slate-800/75 rounded-xl border border-indigo-100 dark:border-indigo-900/40 shadow-sm space-y-2.5">
                                                    <div className="flex items-center justify-between">
                                                        <label className="text-[11px] font-black text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                                                            <span>🔄</span> موضع انطلاق المراجعة (سورة البداية والآية)
                                                        </label>
                                                        <span className="text-[9px] font-bold text-slate-400">نقطة انطلاق المراجعة</span>
                                                    </div>

                                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                        <div className="sm:col-span-2">
                                                            <CustomSurahSelect
                                                                value={String(startSurahId || reviewReachedSurahs[0]?.id || 114)}
                                                                onChange={(sId) => {
                                                                    setStartSurahId(parseInt(sId));
                                                                    setStartAyah(1);
                                                                }}
                                                                surahs={reviewReachedSurahs}
                                                                fullWidth={true}
                                                                compact={true}
                                                                placeholder="اختر سورة بداية المراجعة..."
                                                            />
                                                        </div>
                                                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900/60 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                                                            <span className="text-[10px] font-bold text-slate-400 shrink-0">من الآية</span>
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                max={quranData.find(s => s.id === (startSurahId || reviewReachedSurahs[0]?.id || 114))?.ayahs || 286}
                                                                value={startAyah || 1}
                                                                onChange={(e) => setStartAyah(parseInt(e.target.value) || 1)}
                                                                className="w-full text-xs font-bold border-0 bg-transparent text-slate-800 dark:text-white focus:outline-none text-center"
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* مسار المراجعة */}
                                                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-700/50">
                                                        <span className="text-[10px] font-bold text-slate-500">مسار المراجعة:</span>
                                                        <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/40 px-2 py-0.5 rounded-lg flex items-center gap-1">
                                                            <span>من أعلى محفوظ نزولاً إلى الناس (ترتيب المصحف)</span>
                                                            <span>⬇️</span>
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Options based on type (مراجعة فقط) */}
                                        {isKhatimPlan && (
                                            <div className="space-y-3">
                                                {/* موضع انطلاق المراجعة وسورة البداية */}
                                                <div className="p-3 bg-purple-50/60 dark:bg-purple-950/30 rounded-xl border border-purple-100 dark:border-purple-900/40 shadow-sm space-y-2.5">
                                                    <div className="flex items-center justify-between">
                                                        <label className="text-[11px] font-black text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                                                            <span>📖</span> موضع انطلاق المراجعة (سورة البداية والآية)
                                                        </label>
                                                        <span className="text-[9px] font-bold text-purple-400">نقطة انطلاق المراجعة</span>
                                                    </div>

                                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                        <div className="sm:col-span-2">
                                                            <CustomSurahSelect
                                                                value={String(startSurahId || reviewReachedSurahs[0]?.id || 114)}
                                                                onChange={(sId) => {
                                                                    setStartSurahId(parseInt(sId));
                                                                    setStartAyah(1);
                                                                }}
                                                                surahs={reviewReachedSurahs}
                                                                fullWidth={true}
                                                                compact={true}
                                                                placeholder="اختر سورة البداية..."
                                                            />
                                                        </div>
                                                        <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900/80 px-2 py-1.5 rounded-xl border border-purple-200 dark:border-purple-800">
                                                            <span className="text-[10px] font-bold text-slate-400 shrink-0">من الآية</span>
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                max={quranData.find(s => s.id === (startSurahId || reviewReachedSurahs[0]?.id || 114))?.ayahs || 286}
                                                                value={startAyah || 1}
                                                                onChange={(e) => setStartAyah(parseInt(e.target.value) || 1)}
                                                                className="w-full text-xs font-bold border-0 bg-transparent text-slate-800 dark:text-white focus:outline-none text-center"
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* مسار واتجاه المراجعة */}
                                                    <div className="flex items-center justify-between pt-1.5 border-t border-purple-100 dark:border-purple-900/30">
                                                        <span className="text-[10px] font-bold text-slate-500">مسار المراجعة:</span>
                                                        <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100/70 dark:bg-purple-900/50 px-2 py-0.5 rounded-lg flex items-center gap-1">
                                                            <span>نزولاً إلى الناس (ترتيب المصحف)</span>
                                                            <span>⬇️</span>
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="p-3 bg-white/50 dark:bg-slate-800/50 rounded-xl border border-purple-50 dark:border-purple-900/30">
                                                    <div className="flex flex-col gap-1">
                                                        <label className="text-[10px] font-bold text-purple-600">مدة خطة المراجعة (بالأيام)</label>
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            max="365"
                                                            placeholder="مثال: 30"
                                                            value={isNaN(khatimPlanDays) || khatimPlanDays === '' ? '' : khatimPlanDays}
                                                            onChange={(e) => {
                                                                const val = e.target.value === '' ? '' : parseInt(e.target.value);
                                                                setKhatimPlanDays(isNaN(val) ? '' : val);
                                                            }}
                                                            className="text-xs p-2 rounded-lg border border-purple-200 dark:border-purple-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] font-bold text-slate-500">تاريخ البدء</label>
                                            <CustomDatePicker
                                                value={startDate}
                                                onChange={(d) => setStartDate(d)}
                                                fullWidth={true}
                                                compact={true}
                                            />
                                        </div>

                                        {!isKhatimPlan && (
                                            <div className="grid grid-cols-2 gap-2">
                                                <div className="flex flex-col gap-1 min-w-0">
                                                    <label className="text-[10px] font-bold text-slate-500 truncate">عدد أيام الخطة</label>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        value={isNaN(planDays) || planDays === '' ? '' : planDays}
                                                        onChange={(e) => {
                                                            const val = e.target.value === '' ? '' : parseInt(e.target.value);
                                                            setPlanDays(isNaN(val) ? '' : val);
                                                        }}
                                                        className="w-full text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-center font-bold"
                                                    />
                                                </div>
                                                <div className="flex flex-col gap-1 min-w-0">
                                                    <label className="text-[10px] font-bold text-slate-500 truncate">تاريخ الانتهاء المتوقع</label>
                                                    <div 
                                                        title={projectedEndDate || ''}
                                                        className="w-full text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-bold text-center truncate flex items-center justify-center min-h-[34px] select-all cursor-default"
                                                    >
                                                        {projectedEndDate ? (
                                                            <span className="truncate">{projectedEndDate}</span>
                                                        ) : (
                                                            <span className="text-slate-400 font-normal">—</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {!isKhatimPlan && (
                                            <div className="flex items-center gap-2 mt-2">
                                                <input
                                                    type="checkbox"
                                                    id="resetReview"
                                                    checked={resetReviewToNas}
                                                    onChange={(e) => setResetReviewToNas(e.target.checked)}
                                                    className="w-4 h-4 text-indigo-600 bg-slate-100 border-slate-300 rounded focus:ring-indigo-500 dark:focus:ring-indigo-600 dark:ring-offset-slate-800 focus:ring-2 dark:bg-slate-700 dark:border-slate-600 cursor-pointer"
                                                />
                                                <label htmlFor="resetReview" className="text-[10px] font-bold text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                                                    إعادة تعيين دورة المراجعة للبدء من أول المحفوظ (أعلى سورة محفوظة)
                                                </label>
                                            </div>
                                        )}

                                        <button
                                            type="button"
                                            onClick={handleGeneratePlan}
                                            disabled={generating || (isKhatimPlan && !khatimPlanDays)}
                                            className={`w-full py-3 rounded-xl text-white text-sm font-bold shadow-lg transition-all ${!isKhatimPlan ? 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-indigo-500/30' : 'bg-purple-600 hover:bg-purple-700 hover:shadow-purple-500/30'} disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2`}
                                        >
                                            <span>✨</span> توليد الخطة الآن
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Daily Pages & Review Options (Read-Only) */}
                            <div className="grid grid-cols-2 gap-3 mt-4">
                                <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/50 rounded-xl">
                                    <label className="block text-[10px] font-bold text-emerald-600 dark:text-emerald-500 mb-1">الحفظ اليومي</label>
                                    <div className="font-black text-slate-700 dark:text-slate-200 text-sm">
                                        {student?.dailyTargetPages ? `${student.dailyTargetPages} صفحة` : 'غير محدد'}
                                    </div>
                                </div>
                                <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/50 rounded-xl">
                                    <label className="block text-[10px] font-bold text-indigo-600 dark:text-indigo-500 mb-1">المراجعة اليومية</label>
                                    <div className="font-black text-slate-700 dark:text-slate-200 text-sm truncate" title={student?.reviewPlan || 'غير محدد'}>
                                        {student?.reviewPlan || 'غير محدد'}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Quick Guidance / Instructions Card */}
                        <div className="lg:col-span-2 flex flex-col justify-between">
                            <div className="premium-glass rounded-[2rem] p-8 border border-white/20 dark:border-slate-800/50 flex-1 flex flex-col justify-center">
                                <h3 className="text-xl font-black text-slate-800 dark:text-white mb-4">💡 ذكاء الخطة القرآنية المخصصة:</h3>
                                <ul className="space-y-3.5 text-slate-600 dark:text-slate-400 font-medium text-sm leading-relaxed">
                                    <li className="flex items-start gap-2.5">
                                        <span className="text-emerald-500 mt-1">✓</span>
                                        <span>**جدول الحضور والعمل:** تمت هندسة المولد ليعتمد فقط الدوام الرسمي **(الأحد إلى الأربعاء)**، وسيتم تلقائياً ترحيل وتخطّي الخميس، الجمعة والسبت من التسميع!</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <span className="text-emerald-500 mt-1">✓</span>
                                        <span>**محاذاة نصف الوجه:** عند اختيار نصف وجه، سيقوم النظام تلقائياً بقسمة آيات الصفحة بشكل عادل ودقيق جداً على مدى يومين متتاليين!</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <span className="text-emerald-500 mt-1">✓</span>
                                        <span>**التناغم والتوافق:** الخطة مدمجة تماماً مع الاتجاه التنازلي للحفظ المعتمد للطالب في المنصة لمتابعة دقيقة.</span>
                                    </li>
                                </ul>
                            </div>

                            {planEntries.length > 0 && (
                                <div className="mt-6 flex justify-end gap-3 items-center no-print">
                                    {missedDaysCount > 0 && (
                                        <div className="px-4 py-3 bg-rose-50 text-rose-600 rounded-xl font-bold flex items-center gap-2 shadow-sm border border-rose-100">
                                            <span>⚠️</span> عدد الأيام المتأخرة: {missedDaysCount}
                                        </div>
                                    )}
                                    <div className="relative" ref={bottomPrintMenuRef}>
                                        <button
                                            onClick={() => setShowPrintMenu(!showPrintMenu)}
                                            className="px-6 py-3 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl font-bold transition-all flex items-center gap-2 shadow-sm disabled:opacity-50"
                                        >
                                            <span>🖨️</span> طباعة التقرير
                                        </button>

                                        {showPrintMenu && (
                                            <div className="absolute top-full mt-2 right-0 w-56 bg-white border border-slate-200 rounded-xl shadow-lg p-2 z-50">
                                                <button onClick={() => handlePrint(4)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">أسبوع (4 أيام خطة)</button>
                                                <button onClick={() => handlePrint(8)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">أسبوعين (8 أيام خطة)</button>
                                                <button onClick={() => handlePrint(16)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">شهر (16 يوم خطة)</button>
                                                <button onClick={() => handlePrint(32)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">شهرين (32 يوم خطة)</button>
                                                <button onClick={() => handlePrint(64)} className="w-full text-right px-4 py-2 hover:bg-slate-50 rounded-lg text-sm font-bold text-slate-700">فصل دراسي (64 يوم خطة)</button>
                                                <hr className="my-1 border-slate-100" />
                                                <button onClick={() => handlePrint(null)} className="w-full text-right px-4 py-2 hover:bg-blue-50 rounded-lg text-sm font-bold text-blue-600">الخطة كاملة</button>
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        onClick={handleClearPlan}
                                        disabled={clearing || generating}
                                        className="px-6 py-3 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl font-bold transition-all flex items-center gap-2 shadow-sm disabled:opacity-50"
                                    >
                                        <span>🗑️</span> مسح الخطة بالكامل
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Plan Overview Table */}
                    <div className="bg-white dark:bg-slate-900/60 rounded-[2.5rem] p-8 border border-slate-100 dark:border-slate-800/80 shadow-xl shadow-slate-200/50 dark:shadow-none">
                        <h2 className="text-xl font-black text-slate-800 dark:text-white mb-6 flex items-center gap-2">
                            <span>📅</span> جدول تفاصيل الخطة
                            <span className="text-xs font-bold text-slate-400">({displayEntries.length} يومًا مجدولًا)</span>
                        </h2>

                        {generating ? (
                            <div className="p-16 text-center bg-slate-50/50 dark:bg-slate-900/30 rounded-3xl border-2 border-emerald-500/30 border-dashed animate-pulse flex flex-col justify-center items-center">
                                <span className="text-5xl mb-6 animate-spin block">⚡</span>
                                <h3 className="text-lg font-black text-slate-800 dark:text-white mb-2">جاري التوليد التلقائي للخطة القرآنية...</h3>
                                <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-2 px-6 py-2.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl shadow-sm border border-emerald-100 dark:border-emerald-900/50 max-w-md">
                                    ⏳ {loadingStep || 'جاري معالجة البيانات وبناء الجدول...'}
                                </p>
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-4 font-semibold block">يتم الآن تهيئة الخوارزميات وتدوير المراجعة بشكل آمن. برجاء عدم إغلاق الصفحة.</span>
                            </div>
                        ) : planEntries.length > 0 ? (
                            <div className="overflow-x-auto rounded-2xl border border-slate-100 dark:border-slate-800 print:border-slate-300">
                                <table className="w-full border-collapse text-sm text-right">
                                    <thead>
                                        <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 print:bg-slate-100 print:border-slate-300">
                                            <th className="p-4 font-black text-slate-600 dark:text-slate-400">اليوم والتاريخ</th>
                                            <th className="p-4 font-black text-slate-600 dark:text-slate-400 text-center border-r border-slate-100/50 dark:border-slate-800">الحفظ اليومي</th>
                                            <th className="p-4 font-black text-slate-600 dark:text-slate-400 text-center border-r border-slate-100/50 dark:border-slate-800">المراجعة اليومية</th>
                                            <th className="p-4 font-black text-slate-600 dark:text-slate-400 text-center border-r border-slate-100/50 dark:border-slate-800">حالة اليوم</th>
                                            <th className="p-4 font-black text-slate-600 dark:text-slate-400 text-center border-r border-slate-100/50 dark:border-slate-800">إجراءات</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 print:divide-slate-200">
                                        {displayEntries.map((group, idx) => {
                                            const entryDate = new Date(group.date);
                                            const isBackward = startSurahId > endSurahId;

                                            // Helper to get range text for Hifz surahs
                                            let hifzDisplayText = '';
                                            if (group.hifzEntries.length > 0) {
                                                const sortedH = [...group.hifzEntries].sort((a, b) => isBackward ? b.surahId - a.surahId : a.surahId - b.surahId);
                                                hifzDisplayText = sortedH.map(h => {
                                                    const surah = quranData.find(s => s.id === h.surahId);
                                                    const toSurah = h.toSurahId ? quranData.find(s => s.id === h.toSurahId) : null;

                                                    if (toSurah && toSurah.id !== surah.id) {
                                                        const toAyahStr = h.toAyah === 999 ? 'نهاية السورة' : `آية ${h.toAyah}`;
                                                        return `من سورة ${surah.name} (آية ${h.fromAyah}) إلى سورة ${toSurah.name} (${toAyahStr})`;
                                                    }
                                                    const toAyahStr2 = h.toAyah === 999 ? 'نهاية السورة' : h.toAyah;
                                                    return `سورة ${surah ? surah.name : h.surahId} (الآيات:\u00A0${h.fromAyah}\u00A0\u2011\u00A0${toAyahStr2})`;
                                                }).join(' و ');
                                            }

                                            // Helper to get range text for Review surahs using pageAyahMap
                                            const getReviewRangeText = (r) => {
                                                const fromAyah = r.fromAyah;
                                                const toAyah = r.toAyah;
                                                const firstSurah = quranData.find(s => s.id === r.surahId);
                                                const lastSurah = quranData.find(s => s.id === (r.toSurahId || r.surahId));

                                                if (!firstSurah || !lastSurah) {
                                                    return `مراجعة عامة`;
                                                }

                                                if (firstSurah.id === lastSurah.id) {
                                                    if (fromAyah === 1 && toAyah === firstSurah.ayahs) {
                                                        return `سورة ${firstSurah.name}`;
                                                    }
                                                    return `سورة ${firstSurah.name} (الآيات: ${Math.min(fromAyah, toAyah)} - ${Math.max(fromAyah, toAyah)})`;
                                                }

                                                const toAyahStr = toAyah === 999 ? 'نهاية السورة' : `آية ${toAyah}`;
                                                return `من سورة ${firstSurah.name} (آية ${fromAyah}) إلى سورة ${lastSurah.name} (${toAyahStr})`;
                                            };

                                            const getCombinedReviewText = (entries) => {
                                                if (!entries || entries.length === 0) return null;
                                                if (entries.length === 1) return getReviewRangeText(entries[0]);

                                                const firstE = entries[0];
                                                const lastE = entries[entries.length - 1];

                                                const formatPoint = (ayah, surahId, isEnd) => {
                                                    const surah = quranData.find(s => s.id === surahId);
                                                    if (!surah) return `آية ${ayah}`;

                                                    if (isEnd && ayah === surah.ayahs) return `سورة ${surah.name}`;
                                                    if (!isEnd && ayah === 1) return `سورة ${surah.name}`;

                                                    return `سورة ${surah.name} (آية ${ayah})`;
                                                };

                                                const startText = formatPoint(firstE.fromAyah, firstE.surahId, false);
                                                const endText = formatPoint(lastE.toAyah, lastE.toSurahId || lastE.surahId, true);

                                                return `من ${startText} إلى ${endText}`;
                                            };

                                            return (
                                                <tr key={group.date} className={`group transition-colors print:break-inside-avoid print:bg-white
                                                ${group.rowStatus === 'missed' ? 'bg-rose-50/60 dark:bg-rose-900/10 hover:bg-rose-50 dark:hover:bg-rose-900/20'
                                                        : group.rowStatus === 'late' ? 'bg-amber-50/60 dark:bg-amber-900/10 hover:bg-amber-50 dark:hover:bg-amber-900/20'
                                                            : group.rowStatus === 'done' ? 'bg-emerald-50/30 dark:bg-emerald-900/5 hover:bg-emerald-50 dark:hover:bg-emerald-900/10'
                                                                : idx % 2 === 0 ? 'bg-white dark:bg-slate-900/10 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                                                    : 'bg-slate-50/30 dark:bg-slate-800/20 hover:bg-slate-50 dark:hover:bg-slate-800/50'}
                                            `}>
                                                    {/* Date & Day */}
                                                    <td className="p-4 font-bold text-slate-800 dark:text-slate-200">
                                                        {formatHijri(group.date, 'long')}
                                                        <span className="text-xs text-slate-400 dark:text-slate-500 font-normal mr-2">
                                                            ({entryDate.toLocaleDateString('ar-SA', { weekday: 'long' })})
                                                        </span>
                                                    </td>

                                                    {/* Hifz Column */}
                                                    <td className="p-4 text-center border-r border-slate-100/50 dark:border-slate-800">
                                                        {group.hifzEntries.length > 0 ? (
                                                            <div className="flex flex-col gap-1.5 justify-center items-center">
                                                                <span className="inline-flex items-center px-3 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-black shadow-sm">
                                                                    📖 {hifzDisplayText}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-slate-400 dark:text-slate-500 font-bold italic">بدون حفظ جديد</span>
                                                        )}
                                                    </td>

                                                    {/* Review Column */}
                                                    <td className="p-4 text-center border-r border-slate-100/50 dark:border-slate-800">
                                                        {group.reviewEntries.length > 0 ? (
                                                            <div className="flex flex-col gap-1.5 justify-center items-center">
                                                                {group.reviewEntries.map(r => (
                                                                    <span key={r.id} className="inline-flex items-center px-3 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-black shadow-sm">
                                                                        🔄 {getReviewRangeText(r)}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-slate-400 dark:text-slate-500 font-bold italic">بدون مراجعة</span>
                                                        )}
                                                    </td>

                                                    {/* Status Column */}
                                                    <td className="p-4 text-center border-r border-slate-100/50 dark:border-slate-800">
                                                        <div className="flex flex-col items-center gap-1.5">
                                                            {/* Status Badge */}
                                                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black
                                                            ${group.rowStatus === 'done' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                                                    : group.rowStatus === 'late' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                                                                        : group.rowStatus === 'missed' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                                                                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}
                                                        `}>
                                                                {group.rowStatus === 'done' ? '✅ مكتمل'
                                                                    : group.rowStatus === 'late' ? '🟡 متأخر'
                                                                        : group.rowStatus === 'missed' ? '🔴 لم يُسمّع'
                                                                            : '⏳ قيد الانتظار'}
                                                            </span>
                                                            {group.rowStatus === 'late' && group.completedAt && (
                                                                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                                                                    أُنجز: {formatCompletionDate(group.completedAt)}
                                                                </span>
                                                            )}
                                                            {/* Session errors for completed rows */}
                                                            {(group.rowStatus === 'done' || group.rowStatus === 'late') && (() => {
                                                                const sessionData = [...group.hifzEntries, ...group.reviewEntries].find(e => e.sessionData)?.sessionData;
                                                                if (sessionData) {
                                                                    return (
                                                                        <div className="text-[10px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 rounded-lg text-slate-500 dark:text-slate-400 font-bold flex gap-2">
                                                                            <span>أخطاء: {getSessionPagesBreakdown(sessionData).totalErrors}</span>
                                                                            <span>تنبيهات: {getSessionPagesBreakdown(sessionData).totalAlerts}</span>
                                                                        </div>
                                                                    );
                                                                }
                                                                return null;
                                                            })()}
                                                        </div>
                                                    </td>

                                                    {/* Actions Column */}
                                                    <td className="p-4 text-center border-r border-slate-100/50 dark:border-slate-800">
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            {/* أتم الورد (في اليوم المحدد له) */}
                                                            <button
                                                                onClick={() => handleSetCompletionStatus(group, 'on_time')}
                                                                className={`w-8 h-8 flex items-center justify-center rounded-xl transition-all shadow-sm opacity-100 md:opacity-0 md:group-hover:opacity-100 ${
                                                                    group.isCompleted && !group.isLateCompleted
                                                                        ? 'bg-emerald-600 text-white shadow-emerald-500/20 ring-2 ring-emerald-400 dark:ring-emerald-500 scale-105'
                                                                        : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 hover:scale-105 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50 border border-emerald-200/60 dark:border-emerald-800/50'
                                                                }`}
                                                                title={group.isCompleted && !group.isLateCompleted ? 'أتم الورد في اليوم المحدد (مكتمل - انقر للإلغاء)' : 'أتم الورد (في اليوم المحدد له)'}
                                                            >
                                                                <span className="text-sm">✅</span>
                                                            </button>

                                                            {/* إنجاز متأخر */}
                                                            <button
                                                                onClick={() => handleSetCompletionStatus(group, 'late')}
                                                                className={`w-8 h-8 flex items-center justify-center rounded-xl transition-all shadow-sm opacity-100 md:opacity-0 md:group-hover:opacity-100 ${
                                                                    group.isCompleted && group.isLateCompleted
                                                                        ? 'bg-amber-500 text-white shadow-amber-500/20 ring-2 ring-amber-400 dark:ring-amber-500 scale-105'
                                                                        : 'bg-amber-50 text-amber-600 hover:bg-amber-100 hover:scale-105 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/50 border border-amber-200/60 dark:border-amber-800/50'
                                                                }`}
                                                                title={group.isCompleted && group.isLateCompleted ? 'إنجاز متأخر (مفعّل - انقر للإلغاء)' : 'إنجاز متأخر (بتاريخ اليوم)'}
                                                            >
                                                                <span className="text-sm">⏳</span>
                                                            </button>

                                                            <button
                                                                onClick={() => {
                                                                    setEditingGroup(group);
                                                                    setEditingEntries([...group.hifzEntries, ...group.reviewEntries].map(e => ({ ...e })));
                                                                }}
                                                                className="w-8 h-8 flex items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:bg-slate-800/80 dark:hover:bg-blue-900/30 transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:scale-105"
                                                                title="تعديل اليوم"
                                                            >
                                                                ✏️
                                                            </button>
                                                            <button
                                                                onClick={async () => {
                                                                    if (window.confirm('هل أنت متأكد من حذف هذا اليوم كاملاً من الخطة؟')) {
                                                                        const ids = group.hifzEntries.concat(group.reviewEntries).map(e => e.id);
                                                                        for (const id of ids) {
                                                                            await fetch(`/api/students/plan?id=${id}`, { method: 'DELETE', headers: { 'x-user-id': user.id, 'x-user-role': user.role } });
                                                                        }
                                                                        fetchData();
                                                                        toast.success('تم حذف اليوم بنجاح');
                                                                    }
                                                                }}
                                                                className="w-8 h-8 flex items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:bg-slate-800/80 dark:hover:bg-rose-900/30 transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:scale-105"
                                                                title="حذف اليوم"
                                                            >
                                                                🗑️
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="p-12 text-center text-slate-400 dark:text-slate-500 font-bold bg-slate-50 dark:bg-slate-900/30 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800">
                                <span className="text-4xl mb-4 block">📅</span>
                                لا توجد خطة قرآنية معينة لهذا الطالب حالياً.
                                <span className="block text-xs text-slate-400 dark:text-slate-500 mt-2">استخدم نموذج التوليد التلقائي لإنشاء خطة مخصصة في ثوانٍ!</span>
                            </div>
                        )}
                    </div>
                </main>

                {/* Shift Confirmation Modal */}
                {showShiftConfirmModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 dark:border-slate-800 transform transition-all">
                            <div className="flex items-center justify-center w-16 h-16 mx-auto bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full mb-4">
                                <span className="text-2xl">⏩</span>
                            </div>
                            <h3 className="text-xl font-bold text-center text-slate-800 dark:text-white mb-2">
                                تأكيد ترحيل الخطة
                            </h3>
                            <p className="text-slate-600 dark:text-slate-400 text-center text-sm mb-6 leading-relaxed">
                                هل أنت متأكد من ترحيل الخطة؟ سيتم نقل جميع الواجبات المعلقة ابتداءً من اليوم إلى الأيام النشطة التالية وتخطي أيام العطل.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={executeShiftPlan}
                                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl transition-colors"
                                >
                                    نعم، ترحيل
                                </button>
                                <button
                                    onClick={() => setShowShiftConfirmModal(false)}
                                    className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold py-3 px-4 rounded-xl transition-colors"
                                >
                                    إلغاء
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Edit Day Modal */}
                {editingGroup && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 w-full max-w-4xl my-8 shadow-2xl border border-slate-100 dark:border-slate-800">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-xl font-black text-slate-800 dark:text-white">
                                    تعديل خطة يوم {new Date(editingGroup.date).toLocaleDateString('ar-SA')}
                                </h2>
                                <button onClick={() => setEditingGroup(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors">✕</button>
                            </div>

                            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                                {editingEntries.map((entry, idx) => (
                                    <div key={idx} className="p-4 border rounded-2xl bg-slate-50 dark:bg-slate-800/50 dark:border-slate-700/50">
                                        <div className="font-bold mb-3 text-sm flex items-center justify-between gap-2">
                                            <span className={`px-2 py-1 rounded-md text-xs ${entry.type === 'HIFZ' ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                                {entry.type === 'HIFZ' ? 'حفظ' : 'مراجعة'}
                                            </span>
                                            <button
                                                onClick={async () => {
                                                    if (confirm('هل أنت متأكد من حذف هذا الواجب؟')) {
                                                        try {
                                                            const res = await fetch(`/api/students/plan?id=${entry.id}&studentId=${id}`, {
                                                                method: 'DELETE',
                                                                headers: {
                                                                    'x-user-id': user.id,
                                                                    'x-user-role': user.role
                                                                }
                                                            });
                                                            if (res.ok) {
                                                                const newEntries = [...editingEntries];
                                                                newEntries.splice(idx, 1);
                                                                setEditingEntries(newEntries);
                                                                toast.success('تم حذف الواجب بنجاح');
                                                                fetchData();
                                                            } else {
                                                                toast.error('فشل حذف الواجب');
                                                            }
                                                        } catch (error) {
                                                            toast.error('حدث خطأ أثناء الحذف');
                                                        }
                                                    }
                                                }}
                                                className="text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 p-1.5 rounded-lg transition-colors"
                                                title="حذف الواجب"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                                    <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                                </svg>
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 mb-1">من سورة</label>
                                                <CustomSurahSelect
                                                    value={entry.surahId || ''}
                                                    onChange={(val) => {
                                                        const newEntries = [...editingEntries];
                                                        const newSurahId = val ? parseInt(val) : null;
                                                        newEntries[idx].surahId = newSurahId;
                                                        if (newSurahId) {
                                                            if (entry.type === 'HIFZ') {
                                                                newEntries[idx].fromAyah = 1;
                                                            } else {
                                                                newEntries[idx].fromAyah = quranData.find(s => s.id === newSurahId)?.startPage || 1;
                                                            }
                                                        }
                                                        setEditingEntries(newEntries);
                                                    }}
                                                    surahs={entry.type === 'HIFZ' ? quranData : (memorizedSurahs.length > 0 ? memorizedSurahs : quranData)}
                                                    fullWidth={true}
                                                    compact={false}
                                                    placeholder="اختر السورة..."
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 mb-1">من {entry.type === 'HIFZ' ? 'آية' : 'صفحة'}</label>
                                                <input
                                                    type="number"
                                                    min={entry.type === 'HIFZ' ? 1 : (entry.surahId ? (quranData.find(s => s.id === parseInt(entry.surahId))?.startPage || 1) : 1)}
                                                    value={entry.fromAyah || ''}
                                                    onChange={(e) => {
                                                        let num = e.target.value ? parseInt(e.target.value) : null;
                                                        if (num !== null) {
                                                            if (entry.type === 'HIFZ') {
                                                                const maxLimit = quranData.find(s => s.id === parseInt(entry.surahId))?.ayahs || 286;
                                                                if (num > maxLimit) num = maxLimit;
                                                                if (num < 1) num = 1;
                                                            } else {
                                                                const sId = parseInt(entry.surahId);
                                                                const minPage = sId ? (quranData.find(s => s.id === sId)?.startPage || 1) : 1;
                                                                const maxPage = sId ? (quranData.find(s => s.id === sId + 1)?.startPage || 604) : 604;
                                                                if (num > maxPage) num = maxPage;
                                                            }
                                                        }
                                                        const newEntries = [...editingEntries];
                                                        newEntries[idx].fromAyah = num;
                                                        setEditingEntries(newEntries);
                                                    }}
                                                    onBlur={(e) => {
                                                        if (entry.type !== 'HIFZ' && entry.surahId && entry.fromAyah) {
                                                            const sId = parseInt(entry.surahId);
                                                            const minPage = quranData.find(s => s.id === sId)?.startPage || 1;
                                                            if (entry.fromAyah < minPage) {
                                                                const newEntries = [...editingEntries];
                                                                newEntries[idx].fromAyah = minPage;
                                                                setEditingEntries(newEntries);
                                                            }
                                                        }
                                                    }}
                                                    className="w-full text-sm font-bold text-slate-800 dark:text-white rounded-xl border-2 border-slate-200 dark:border-slate-700 p-2.5 dark:bg-slate-800 focus:border-indigo-500 focus:ring-0"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 mb-1">إلى سورة</label>
                                                <CustomSurahSelect
                                                    value={entry.toSurahId || ''}
                                                    onChange={(val) => {
                                                        const newEntries = [...editingEntries];
                                                        const newSurahId = val ? parseInt(val) : null;
                                                        newEntries[idx].toSurahId = newSurahId;
                                                        if (newSurahId) {
                                                            if (entry.type === 'HIFZ') {
                                                                const sObj = quranData.find(s => s.id === newSurahId);
                                                                if (sObj) newEntries[idx].toAyah = sObj.ayahs;
                                                            } else {
                                                                newEntries[idx].toAyah = quranData.find(s => s.id === newSurahId)?.startPage || 1;
                                                            }
                                                        }
                                                        setEditingEntries(newEntries);
                                                    }}
                                                    surahs={entry.type === 'HIFZ' ? quranData : (memorizedSurahs.length > 0 ? memorizedSurahs : quranData)}
                                                    fullWidth={true}
                                                    compact={false}
                                                    placeholder="اختر السورة..."
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 mb-1">إلى {entry.type === 'HIFZ' ? 'آية' : 'صفحة'}</label>
                                                <input
                                                    type="number"
                                                    min={entry.type === 'HIFZ' ? 1 : (entry.toSurahId ? (quranData.find(s => s.id === parseInt(entry.toSurahId))?.startPage || 1) : 1)}
                                                    value={entry.toAyah || ''}
                                                    onChange={(e) => {
                                                        let num = e.target.value ? parseInt(e.target.value) : null;
                                                        if (num !== null) {
                                                            if (entry.type === 'HIFZ') {
                                                                const maxLimit = quranData.find(s => s.id === parseInt(entry.toSurahId))?.ayahs || 286;
                                                                if (num > maxLimit) num = maxLimit;
                                                                if (num < 1) num = 1;
                                                            } else {
                                                                const sId = parseInt(entry.toSurahId);
                                                                const minPage = sId ? (quranData.find(s => s.id === sId)?.startPage || 1) : 1;
                                                                const maxPage = sId ? (quranData.find(s => s.id === sId + 1)?.startPage || 604) : 604;
                                                                if (num > maxPage) num = maxPage;
                                                            }
                                                        }
                                                        const newEntries = [...editingEntries];
                                                        newEntries[idx].toAyah = num;
                                                        setEditingEntries(newEntries);
                                                    }}
                                                    onBlur={(e) => {
                                                        if (entry.type !== 'HIFZ' && entry.toSurahId && entry.toAyah) {
                                                            const sId = parseInt(entry.toSurahId);
                                                            const minPage = quranData.find(s => s.id === sId)?.startPage || 1;
                                                            if (entry.toAyah < minPage) {
                                                                const newEntries = [...editingEntries];
                                                                newEntries[idx].toAyah = minPage;
                                                                setEditingEntries(newEntries);
                                                            }
                                                        }
                                                    }}
                                                    className="w-full text-sm font-bold text-slate-800 dark:text-white rounded-xl border-2 border-slate-200 dark:border-slate-700 p-2.5 dark:bg-slate-800 focus:border-indigo-500 focus:ring-0"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 mb-1">تاريخ الواجب</label>
                                                <CustomDatePicker
                                                    value={entry.date ? new Date(entry.date).toISOString().split('T')[0] : ''}
                                                    onChange={(d) => {
                                                        const newEntries = [...editingEntries];
                                                        newEntries[idx].date = d;
                                                        setEditingEntries(newEntries);
                                                    }}
                                                    fullWidth={true}
                                                    compact={false}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-4 flex justify-end">
                                <button
                                    onClick={() => {
                                        setEditingEntries([
                                            ...editingEntries,
                                            {
                                                type: 'MURAJAAH',
                                                date: editingGroup.date,
                                                surahId: 1,
                                                fromAyah: 1,
                                                toSurahId: 1,
                                                toAyah: 1
                                            }
                                        ]);
                                    }}
                                    className="px-4 py-2 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 font-bold rounded-xl hover:bg-emerald-200 dark:hover:bg-emerald-800/50 transition-colors flex items-center gap-2 text-sm"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" />
                                    </svg>
                                    إضافة مراجعة
                                </button>
                            </div>

                            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-3">
                                <button
                                    onClick={async () => {
                                        setSavingEdit(true);
                                        try {
                                            const res = await fetch('/api/students/plan', {
                                                method: 'POST',
                                                headers: { 'Content-Type': 'application/json', 'x-user-id': user.id, 'x-user-role': user.role },
                                                body: JSON.stringify({ action: 'update', studentId: id, entries: editingEntries })
                                            });
                                            if (res.ok) {
                                                setEditingGroup(null);
                                                fetchData();
                                                toast.success("تم تحديث الواجب بنجاح");
                                            } else {
                                                toast.error("فشل تحديث الواجب");
                                            }
                                        } catch (e) {
                                            toast.error("خطأ في الاتصال");
                                        }
                                        setSavingEdit(false);
                                    }}
                                    disabled={savingEdit}
                                    className="flex-1 bg-indigo-600 text-white font-bold py-3 rounded-xl hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                    {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                                </button>
                                <button
                                    onClick={() => setEditingGroup(null)}
                                    className="flex-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold py-3 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                >
                                    إلغاء
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* ===================== Dedicated Print UI ===================== */}
            <div className="hidden print:block w-full min-h-screen bg-white text-black rtl relative z-0" dir="rtl" style={{ fontFamily: "'IBM Plex Arabic', 'Tajawal', sans-serif" }}>
                {/* Elegant Islamic Watermark Background */}

                {/* Brand Header Accent Bar */}
                <div className="h-3.5 bg-gradient-to-r from-[#015054] to-emerald-600 w-full mb-8"></div>

                <div className="px-10 pb-10">
                    {/* Print Header Profile */}
                    <div className="flex justify-between items-center mb-8 border-b-2 border-emerald-600/20 pb-6">
                        <div className="flex items-center gap-5">
                            {student?.halaqa?.logo ? (
                                <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-emerald-100 shadow-sm flex-shrink-0">
                                    <img src={student.halaqa.logo} alt="شعار الحلقة" className="w-full h-full object-cover" />
                                </div>
                            ) : null}
                            <div>
                                <div className="text-xs font-black text-emerald-700 tracking-wide mb-0.5">خطة الحفظ والمراجعة المعتمدة</div>
                                <h1 className="text-2xl font-black text-[#015054] mb-1">{student?.halaqa?.name || 'حلقة القرآن الكريم'}</h1>
                                <p className="text-base font-bold text-slate-800">الاسم: {student?.name}</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-6">
                            <div className="text-left bg-emerald-50/80 p-3 rounded-2xl border border-emerald-200/70 shadow-sm">
                                <div className="text-[11px] font-bold text-emerald-800 mb-0.5">المسار اليومي المعتمد</div>
                                <div className="text-sm font-black text-[#015054]">
                                    {student?.dailyTargetPages || '1'} حفظ / {student?.reviewPlan || '0'} مراجعة
                                </div>
                                <div className="text-[10px] font-medium text-emerald-700 mt-1">تاريخ الإصدار: {new Date().toLocaleDateString('ar-SA-u-nu-latn')}</div>
                            </div>
                            <img src="/logo-text.png" alt="شعار منصة مُعِين" className="h-12 object-contain" />
                        </div>
                    </div>

                    {/* Print Table */}
                    {planEntries.length > 0 ? (
                        <div className="rounded-2xl overflow-hidden border-2 border-[#015054] shadow-sm">
                            <table className="w-full border-collapse text-xs text-right">
                                <thead>
                                    <tr className="bg-[#015054] text-white">
                                        <th className="px-3 py-2 font-bold border-l border-emerald-600/30 w-24">التاريخ</th>
                                        <th className="px-3 py-2 font-bold border-l border-emerald-600/30 w-20">اليوم</th>
                                        <th className="px-3 py-2 font-bold border-l border-emerald-600/30">الحفظ المقرر</th>
                                        <th className="px-3 py-2 font-bold border-l border-emerald-600/30">المراجعة</th>
                                        <th className="px-3 py-2 font-bold w-20 text-center">الإنجاز</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-emerald-100">
                                    {displayEntries.map((group, idx) => {
                                        const entryDate = new Date(group.date);
                                        const isBackward = startSurahId > endSurahId;

                                        const formatHijri = (dateStr) => {
                                            const d = new Date(dateStr);
                                            return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', {
                                                day: 'numeric',
                                                month: 'short'
                                            }).format(d);
                                        };

                                        const dayName = new Intl.DateTimeFormat('ar-SA', { weekday: 'long' }).format(entryDate);

                                        // Helper to get range text for Hifz surahs
                                        let hifzDisplayText = '';
                                        if (group.hifzEntries.length > 0) {
                                            const sortedH = [...group.hifzEntries].sort((a, b) => isBackward ? b.surahId - a.surahId : a.surahId - b.surahId);
                                            hifzDisplayText = sortedH.map(h => {
                                                const surah = quranData.find(s => s.id === h.surahId);
                                                return `سورة ${surah ? surah.name : h.surahId} (الآيات:\u00A0${h.fromAyah}\u00A0\u2011\u00A0${h.toAyah})`;
                                            }).join(' و ');
                                        }

                                        // Helper to get range text for Review surahs using pageAyahMap
                                        const getReviewRangeText = (r) => {
                                            const fromPage = r.fromAyah;
                                            const toPage = r.toAyah;
                                            if (!fromPage || !toPage || fromPage <= 0 || toPage <= 0) {
                                                return `مراجعة عامة (${r.toAyah}) صفحات`;
                                            }

                                            const minP = Math.min(fromPage, toPage);
                                            const maxP = Math.max(fromPage, toPage);

                                            const minMapping = pageAyahMap[minP.toString()];
                                            const maxMapping = pageAyahMap[maxP.toString()];

                                            if (!minMapping || !maxMapping) return `مراجعة صفحات (${minP} - ${maxP})`;

                                            if (r.surahId) {
                                                if (minMapping[r.surahId.toString()] && maxMapping[r.surahId.toString()]) {
                                                    const surah = quranData.find(s => s.id === r.surahId);
                                                    if (surah) {
                                                        const startAyah = minMapping[r.surahId.toString()].start;
                                                        const endAyah = maxMapping[r.surahId.toString()].end;
                                                        if (startAyah === 1 && endAyah === surah.ayahs) {
                                                            return `سورة ${surah.name}`;
                                                        }
                                                        return `سورة ${surah.name} (الآيات: ${startAyah} - ${endAyah})`;
                                                    }
                                                }
                                            }

                                            // Smart Format: Priority to manually saved surahs, fallback to guessing from pages
                                            const sIdsMin = Object.keys(minMapping).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(Number).sort((a, b) => a - b);
                                            const sIdsMax = Object.keys(maxMapping).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(Number).sort((a, b) => a - b);

                                            if (sIdsMin.length === 0 || sIdsMax.length === 0) return `مراجعة صفحات (${minP} - ${maxP})`;

                                            let firstSId = r.surahId && sIdsMin.includes(r.surahId) ? r.surahId : sIdsMin[0];
                                            let lastSId = r.toSurahId && sIdsMax.includes(r.toSurahId) ? r.toSurahId : sIdsMax[sIdsMax.length - 1];

                                            // If the user explicitly provided both but they aren't on the pages, still respect them
                                            if (r.surahId) firstSId = r.surahId;
                                            if (r.toSurahId) lastSId = r.toSurahId;

                                            const firstSurah = quranData.find(s => s.id === firstSId);
                                            const lastSurah = quranData.find(s => s.id === lastSId);
                                            if (!firstSurah || !lastSurah) return `مراجعة صفحات (${minP} - ${maxP})`;

                                            // Fallback ayahs if the mapped ayahs aren't found for the explicit surahs
                                            const firstAyah = minMapping[firstSId.toString()]?.start || 1;
                                            const lastAyah = maxMapping[lastSId.toString()]?.end || lastSurah.ayahs;

                                            if (firstSId === lastSId) {
                                                if (firstAyah === 1 && lastAyah === lastSurah.ayahs) {
                                                    return `سورة ${firstSurah.name}`;
                                                }
                                                return `سورة ${firstSurah.name} (من صفحة ${minP} - ${maxP})`;
                                            }

                                            // Highest Surah (Top text) - Meaning larger Surah ID (e.g. Nas = 114)
                                            let topSurah = firstSId > lastSId ? firstSurah : lastSurah;
                                            let bottomSurah = firstSId < lastSId ? firstSurah : lastSurah;
                                            let topPage = firstSId > lastSId ? minP : maxP;
                                            let bottomPage = firstSId < lastSId ? minP : maxP;

                                            let topText = `سورة ${topSurah.name}`;
                                            let bottomText = `سورة ${bottomSurah.name}`;

                                            // Determine order based on input direction
                                            const isReverseDirection = fromPage > toPage;

                                            if (isReverseDirection) {
                                                return `من ${topText} (صفحة ${topPage}) إلى ${bottomText} (صفحة ${bottomPage})`;
                                            } else {
                                                return `من ${bottomText} (صفحة ${bottomPage}) إلى ${topText} (صفحة ${topPage})`;
                                            }
                                        };

                                        return (
                                            <tr key={group.date} className={`break-inside-avoid text-slate-800
                                            ${group.rowStatus === 'missed' ? 'print-row-missed'
                                                    : group.rowStatus === 'late' ? 'print-row-late'
                                                        : group.rowStatus === 'done' ? 'print-row-done'
                                                            : idx % 2 === 0 ? 'bg-white' : 'bg-emerald-50/25'}
                                        `}>
                                                <td className="px-3 py-2 font-medium border-l border-emerald-100/80">{formatHijri(group.date)}</td>
                                                <td className="px-3 py-2 font-medium border-l border-emerald-100/80">{dayName}</td>
                                                <td className="px-3 py-2 border-l border-emerald-100/80">
                                                    {group.hifzEntries.length > 0 ? (
                                                        <div className="font-medium text-xs leading-relaxed">{hifzDisplayText}</div>
                                                    ) : (
                                                        <span className="text-[10px] text-slate-400 font-medium italic">-</span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-2 border-l border-emerald-100/80">
                                                    {group.reviewEntries.length > 0 ? (
                                                        <div className="space-y-1">
                                                            {group.reviewEntries.map((entry, i) => (
                                                                <div key={i} className="font-medium text-xs">{getReviewRangeText(entry)}</div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-[10px] text-slate-400 font-medium italic">-</span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-2 text-center">
                                                    {group.rowStatus === 'done' ? (() => {
                                                        const sessionData = [...group.hifzEntries, ...group.reviewEntries].find(e => e.sessionData)?.sessionData;
                                                        return (
                                                            <div className="flex flex-col items-center justify-center gap-1">
                                                                <div className="w-5 h-5 rounded border border-emerald-600 bg-emerald-50 text-emerald-700 flex items-center justify-center font-black text-sm">✓</div>
                                                                {sessionData && (
                                                                    <div className="text-[8px] text-slate-500 font-bold whitespace-nowrap">
                                                                        {`أخطاء: ${getSessionPagesBreakdown(sessionData).totalErrors} | تنبيهات: ${getSessionPagesBreakdown(sessionData).totalAlerts}`}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })()
                                                        : group.rowStatus === 'late' ? (() => {
                                                            const sessionData = [...group.hifzEntries, ...group.reviewEntries].find(e => e.sessionData)?.sessionData;
                                                            return (
                                                                <div className="flex flex-col items-center justify-center gap-1">
                                                                    <div className="text-[9px] font-black text-amber-700 bg-amber-100 border border-amber-300 rounded px-1 py-0.5 whitespace-nowrap">متأخر ✓</div>
                                                                    {group.completedAt && (
                                                                        <div className="text-[8px] text-amber-700 font-bold whitespace-nowrap">
                                                                            {`أُنجز: ${formatCompletionDate(group.completedAt)}`}
                                                                        </div>
                                                                    )}
                                                                    {sessionData && (
                                                                        <div className="text-[8px] text-slate-500 font-bold whitespace-nowrap">
                                                                            {`أخطاء: ${getSessionPagesBreakdown(sessionData).totalErrors}`}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        })()
                                                            : group.rowStatus === 'missed' ? (
                                                                <div className="text-[9px] font-black text-rose-600 bg-rose-50 border border-rose-200 rounded px-1 py-0.5 mx-auto w-fit whitespace-nowrap">لم يُسمّع</div>
                                                            ) : (
                                                                <div className="w-5 h-5 rounded border border-slate-300 mx-auto"></div>
                                                            )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="text-center p-10 text-slate-500 font-bold text-xl">لا توجد خطة مطبوعة حالياً</div>
                    )}

                    {/* Footer */}
                    <div className="mt-12 text-center text-slate-400 text-xs font-bold border-t border-slate-200 pt-6">
                        تم إنشاء هذه الخطة تلقائياً بواسطة منصة مُعِين لخدمة القرآن الكريم - جميع الحقوق محفوظة
                    </div>
                </div>
            </div>

            {(() => {
                const getPageNum = (sid, ay, defaultAyah = 1) => {
                    const s = parseInt(sid);
                    let a = parseInt(ay);
                    if (isNaN(a) || a <= 0) a = defaultAyah;

                    if (!s || isNaN(s)) return null;
                    for (const [pg, data] of Object.entries(pageAyahMap)) {
                        const sd = data[String(s)];
                        if (!sd) continue;
                        const lo = typeof sd === 'object' ? sd.start : sd;
                        const hi = typeof sd === 'object' ? sd.end : sd;
                        if (a >= lo && a <= hi) return parseInt(pg);
                    }
                    return null;
                };

                const autoFromPage = getPageNum(startSurahId, startAyah);
                const autoToPage = getPageNum(endSurahId, endAyah);

                const activeRow = activeMushafRowIndex !== null ? murRows[activeMushafRowIndex] : null;
                const manualFromPage = activeRow ? getPageNum(activeRow.fromSurahId, activeRow.fromAyah) : null;
                const manualToPage = activeRow ? getPageNum(activeRow.toSurahId, activeRow.toAyah) : null;

                return (
                    <>
                        {/* Mushaf Page Selector Modal */}
                        {activeMushafRowIndex !== null && (
                            <InteractiveMushafSelectorModal
                                isOpen={activeMushafRowIndex !== null}
                                onClose={() => setActiveMushafRowIndex(null)}
                                initialFromPage={manualFromPage}
                                initialToPage={manualToPage}
                                onSelectPages={(fromSurahId, fromAyah, toSurahId, toAyah, fromPage, toPage) => {
                                    setMurRows(prev => prev.map((r, i) => i === activeMushafRowIndex ? {
                                        ...r,
                                        fromSurahId: String(fromSurahId),
                                        fromAyah: String(fromAyah),
                                        toSurahId: String(toSurahId),
                                        toAyah: String(toAyah)
                                    } : r));
                                    setActiveMushafRowIndex(null);
                                }}
                            />
                        )}

                        {/* Mushaf Page Selector Modal (Auto Generator) */}
                        {showMushafSelector && (
                            <InteractiveMushafSelectorModal
                                isOpen={showMushafSelector}
                                onClose={() => setShowMushafSelector(false)}
                                onSelectPages={(fsId, fAyah, tsId, tAyah) => {
                                    setStartSurahId(fsId);
                                    setStartAyah(fAyah);
                                    setEndSurahId(tsId);
                                    setEndAyah(tAyah);
                                    setShowMushafSelector(false);
                                    toast.success('تم تحديد النطاق بنجاح');
                                }}
                                initialFromPage={autoFromPage}
                                initialToPage={autoToPage}
                            />
                        )}
                    </>
                );
            })()}
        </>
    );
}
