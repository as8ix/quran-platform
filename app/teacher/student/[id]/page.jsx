'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, useParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../../../components/Navbar';
import LoadingScreen from '../../../components/LoadingScreen';
import { quranData } from '../../../data/quranData';
import { pageAyahMap } from '../../../data/pageAyahMap';
import { formatHijri } from '../../../utils/dateUtils';
import { ApiClient } from '@/app/services/apiClient';

import AddStudentModal from '../../../components/AddStudentModal';
import InteractiveMushafModal from '../../../components/InteractiveMushafModal';
import BackButton from '../../../components/BackButton';
import CustomDatePicker from '../../../components/CustomDatePicker';
import CustomTimePicker from '../../../components/CustomTimePicker';
import { getExactPosition, getAyahAtPosition, normalizeSurahName, getSurahPages, getPageForAyah, getSessionPagesBreakdown, parseSessionStations, normalizeStationsForSave, calculateRangePages } from '../../../utils/quranUtils';
import { db } from '../../../lib/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

export default function StudentDetailsPage() {
    const params = useParams();
    const router = useRouter();
    const studentId = params.id;

    const [student, setStudent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [history, setHistory] = useState([]);
    const [todayPlan, setTodayPlan] = useState(null);
    const [missedPlans, setMissedPlans] = useState([]);
    const [showMissedModal, setShowMissedModal] = useState(false);
    const [manualHifzSurahId, setManualHifzSurahId] = useState(null);
    const [isSurahDropdownOpen, setIsSurahDropdownOpen] = useState(false);
    const [surahSearchQuery, setSurahSearchQuery] = useState('');
    const [isHifzFromPageDropdownOpen, setIsHifzFromPageDropdownOpen] = useState(false);
    const [isHifzToPageDropdownOpen, setIsHifzToPageDropdownOpen] = useState(false);

    const [hifzFromPage, setHifzFromPage] = useState('');
    const [hifzToPage, setHifzToPage] = useState('');
    const [hifzFromAyah, setHifzFromAyah] = useState(1);
    const [hifzToAyah, setHifzToAyah] = useState(1);

    // Form State - Murajaah
    const [murajaahType, setMurajaahType] = useState('MAJOR'); // 'MAJOR', 'MINOR', 'BOTH'
    const [mFromSurah, setMFromSurah] = useState(1);
    const [mFromAyah, setMFromAyah] = useState(1);
    const [mToSurah, setMToSurah] = useState(1);
    const [mToAyah, setMToAyah] = useState(1);

    // Minor Murajaah
    const [minorMFromSurah, setMinorMFromSurah] = useState(1);
    const [minorMFromAyah, setMinorMFromAyah] = useState(1);
    const [minorMToSurah, setMinorMToSurah] = useState(1);
    const [minorMToAyah, setMinorMToAyah] = useState(1);

    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);
    const [calculatedJuz, setCalculatedJuz] = useState(0);

    const [errorsCount, setErrorsCount] = useState(0); // For Major Murajaah
    const [alertsCount, setAlertsCount] = useState(0); // For Major Murajaah
    const [hifzErrors, setHifzErrors] = useState(0);    // For Hifz
    const [hifzAlerts, setHifzAlerts] = useState(0);    // For Hifz

    // Extra Stations State
    const [extraStations, setExtraStations] = useState([]);
    const [hifzCleanPages, setHifzCleanPages] = useState(0); // For Hifz
    const [cleanPagesCount, setCleanPagesCount] = useState(0); // For Major Murajaah
    const [minorErrors, setMinorErrors] = useState(0); // For Minor Murajaah
    const [minorAlerts, setMinorAlerts] = useState(0); // For Minor Murajaah
    const [minorCleanPages, setMinorCleanPages] = useState(0); // For Minor Murajaah

    const [showEditModal, setShowEditModal] = useState(false);
    const [showMushafModal, setShowMushafModal] = useState(false);
    const [mushafMode, setMushafMode] = useState('HIFZ');
    const skipAutoCalcRef = useRef({ HIFZ: false, MAJOR: false, MINOR: false, SYNC: false });
    const pendingMushafMistakesRef = useRef({});

    const handleMushafConfirm = (data, options = {}) => {
        if (data.mistakesPayload) {
            pendingMushafMistakesRef.current[data.mode] = data.mistakesPayload;
        }
        if (data.mode === 'HIFZ') {
            skipAutoCalcRef.current.HIFZ = true;
            skipAutoCalcRef.current.SYNC = true;
            setTimeout(() => { skipAutoCalcRef.current.SYNC = false; }, 500);
            setHifzErrors(data.errorsCount);
            setHifzAlerts(data.alertsCount);
            setHifzCleanPages(data.cleanPagesCount);
            if (data.newFromPage) {
                setHifzFromPage(data.newFromPage);
            } else if (data.newFromSurah && data.newFromAyah) {
                const newPos = getPageForAyah(data.newFromSurah, data.newFromAyah);
                if (newPos) setHifzFromPage(newPos);
            }
            if (data.newFromAyah) {
                setHifzFromAyah(data.newFromAyah);
            }
            if (data.newToPage) {
                setHifzToPage(data.newToPage);
            } else if (data.newToSurah && data.newToAyah) {
                const newPos = getPageForAyah(data.newToSurah, data.newToAyah);
                if (newPos) setHifzToPage(newPos);
            }
            if (data.newToAyah) {
                setHifzToAyah(data.newToAyah);
                if (currentHifzSurah || data.newToSurah) {
                    const toP = getPageForAyah(data.newToSurah || currentHifzSurah?.id, data.newToAyah);
                    if (toP) setHifzToPage(toP);
                }
            }
        } else if (data.mode === 'MURAJAAH') {
            skipAutoCalcRef.current.MAJOR = true;
            skipAutoCalcRef.current.SYNC = true;
            userEditedMurajaahRef.current = true;
            setTimeout(() => { skipAutoCalcRef.current.SYNC = false; }, 500);
            setErrorsCount(data.errorsCount);
            setAlertsCount(data.alertsCount);
            setCleanPagesCount(data.cleanPagesCount);
            if (data.newFromSurah && data.newFromAyah) {
                setMFromSurah(Number(data.newFromSurah));
                setMFromAyah(Number(data.newFromAyah));
            }
            if (data.newToSurah && data.newToAyah) {
                setMToSurah(Number(data.newToSurah));
                setMToAyah(Number(data.newToAyah));
            }
        } else if (data.mode === 'MINOR_MURAJAAH') {
            skipAutoCalcRef.current.MINOR = true;
            skipAutoCalcRef.current.SYNC = true;
            setTimeout(() => { skipAutoCalcRef.current.SYNC = false; }, 500);
            setMinorErrors(data.errorsCount);
            setMinorAlerts(data.alertsCount);
            setMinorCleanPages(data.cleanPagesCount);
            if (data.newFromSurah && data.newFromAyah) {
                setMinorMFromSurah(Number(data.newFromSurah));
                setMinorMFromAyah(Number(data.newFromAyah));
            }
            if (data.newToSurah && data.newToAyah) {
                setMinorMToSurah(Number(data.newToSurah));
                setMinorMToAyah(Number(data.newToAyah));
            }
        } else if (data.mode?.startsWith('STATION_')) {
            const stId = Number(data.mode.replace('STATION_', ''));
            setExtraStations(prev => prev.map(st => {
                if (st.id === stId) {
                    return {
                        ...st,
                        errors: data.errorsCount,
                        alerts: data.alertsCount,
                        cleanPages: data.cleanPagesCount,
                        ...(data.newFromSurah && data.newFromAyah ? { fromSurah: data.newFromSurah, fromAyah: data.newFromAyah } : {}),
                        ...(data.newToSurah && data.newToAyah ? { toSurah: data.newToSurah, toAyah: data.newToAyah } : {})
                    };
                }
                return st;
            }));
        }
        if (!options?.keepOpen) {
            setShowMushafModal(false);
        }
    };
    const [deleting, setDeleting] = useState(false);
    const [activeEvent, setActiveEvent] = useState(null);
    const [isQuranicDaySession, setIsQuranicDaySession] = useState(false);
    const [sessionType, setSessionType] = useState(null); // 'HIFZ', 'MURAJAAH', 'BOTH'
    const [showTypeModal, setShowTypeModal] = useState(false);
    const [isSessionActive, setIsSessionActive] = useState(false);
    const isLoadedFromPlanRef = useRef(false);
    const userEditedAyahRef = useRef(false);
    const userEditedMurajaahRef = useRef(false);
    const [showCancelModal, setShowCancelModal] = useState(false);
    const getLocalDatetime = (dateStr = null) => {
        const now = dateStr ? new Date(dateStr) : new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        return now.toISOString().slice(0, 16);
    };

    const [editingSessionId, setEditingSessionId] = useState(null);
    const [editingSessionData, setEditingSessionData] = useState(null);
    const [canSelfRecord, setCanSelfRecord] = useState(false);
    const [isOwnSelfRecordStudent, setIsOwnSelfRecordStudent] = useState(true);
    const [togglingSelfRecord, setTogglingSelfRecord] = useState(false);
    const [studentPendingSessions, setStudentPendingSessions] = useState([]);
    const [activePendingSessionId, setActivePendingSessionId] = useState(null);
    const [approvingPendingId, setApprovingPendingId] = useState(null);
    const [pendingToRejectId, setPendingToRejectId] = useState(null);
    const loadedPendingFromUrlRef = useRef(false);
    const loadedQueueTypeFromUrlRef = useRef(false);
    const [sessionDate, setSessionDate] = useState(getLocalDatetime());
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showDeleteStudentModal, setShowDeleteStudentModal] = useState(false);
    const [sessionToDelete, setSessionToDelete] = useState(null);
    const [showAllHistory, setShowAllHistory] = useState(false);
    const [selectedDay, setSelectedDay] = useState(null); // null = show all days
    const [showDayCalendar, setShowDayCalendar] = useState(false);
    const [calendarPos, setCalendarPos] = useState({ top: 0, left: 0 });
    const calendarBtnRef = useRef(null);
    const historyPanelRef = useRef(null);
    const [calYear, setCalYear] = useState(() => new Date().getFullYear());
    const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
    const G_MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
    const generateCalendarDays = (year, month) => {
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const startDayOfWeek = new Date(year, month, 1).getDay();
        const daysInPrevMonth = new Date(year, month, 0).getDate();
        const grid = [];
        for (let i = startDayOfWeek - 1; i >= 0; i--) grid.push({ day: daysInPrevMonth - i, month: month === 0 ? 11 : month - 1, year: month === 0 ? year - 1 : year, isCurrentMonth: false });
        for (let i = 1; i <= daysInMonth; i++) grid.push({ day: i, month, year, isCurrentMonth: true });
        const remaining = 42 - grid.length;
        for (let i = 1; i <= remaining; i++) grid.push({ day: i, month: month === 11 ? 0 : month + 1, year: month === 11 ? year + 1 : year, isCurrentMonth: false });
        return grid;
    };
    const calPrevMonth = () => { if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); } else setCalMonth(m => m - 1); };
    const calNextMonth = () => { if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); } else setCalMonth(m => m + 1); };
    const lastSmartUpdateRef = useRef(null);
    const prevSurahIdRef = useRef(null);

    // Close day calendar on outside click or scroll
    useEffect(() => {
        if (!showDayCalendar) return;

        const clickHandler = (e) => {
            if (!e.target.closest('.custom-calendar-dropdown')) setShowDayCalendar(false);
        };

        const scrollHandler = (e) => {
            // Don't close if they are scrolling inside the calendar popup itself
            if (!e.target.closest('.custom-calendar-dropdown')) {
                setShowDayCalendar(false);
            }
        };

        document.addEventListener('click', clickHandler);
        // Capture phase to catch scroll events from any scrollable child container
        window.addEventListener('scroll', scrollHandler, true);

        return () => {
            document.removeEventListener('click', clickHandler);
            window.removeEventListener('scroll', scrollHandler, true);
        };
    }, [showDayCalendar]);

    const latestHifzSurah = useMemo(() => {
        return student?.hifzProgress || 'الفاتحة';
    }, [student]);

    const currentHifzSurah = useMemo(() => {
        if (editingSessionData?.hifzSurah) {
            return quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(editingSessionData.hifzSurah));
        }
        if (manualHifzSurahId) {
            return quranData.find(s => s.id === Number(manualHifzSurahId));
        }
        if (student?.hifzProgress) {
            const byName = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(student.hifzProgress));
            if (byName && (!student?.currentHifzSurahId || student.currentHifzSurahId === 114 || student.currentHifzSurahId === 1 || byName.id === student.currentHifzSurahId)) {
                return byName;
            }
        }
        return quranData.find(s => s.id === (student?.currentHifzSurahId || 114));
    }, [student?.currentHifzSurahId, student?.hifzProgress, editingSessionData, manualHifzSurahId]);

    const allowedPages = getSurahPages(currentHifzSurah?.id || 114);
    const latestHifzSurahId = useMemo(() => {
        return student?.currentHifzSurahId || 114;
    }, [student]);

    const isKhatim = useMemo(() => {
        // Dynamic Khatim: Check if already marked with 30 juz, or if the latest surah is Al-Baqarah and it's marked as finished
        if (student?.juzCount === 30 || student?.juzCount === 31) return true;
        if (!history || history.length === 0) return false;
        const sorted = [...history].sort((a, b) => new Date(b.date) - new Date(a.date) || (b.id - a.id));
        const last = sorted.find(s => s.hifzSurah);
        return last?.hifzSurah === 'البقرة' && last?.isFinishedSurah;
    }, [history, student]);

    // Shared Hifz Calculation Logic
    const parseTarget = (targetStr) => {
        if (!targetStr) return 1;
        const target = targetStr.toString().trim();
        const arabicToEn = (s) => s.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
        const match = target.match(/([\d\u0660-\u0669]+(\.[\d\u0660-\u0669]+)?)/);
        if (match) return parseFloat(arabicToEn(match[0]));
        if (target.includes('نصف')) return 0.5;
        if (target.includes('ربع')) return 0.25;
        if (target.includes('وجهين') || target.includes('صفحتين')) return 2;
        return 1;
    };

    // Shared Murajaah Calculation Logic
    const getMurajaahTargetPages = (planStr) => {
        if (!planStr) return 10;
        const plan = planStr.trim();
        const arabicToEn = (s) => s.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
        const match = plan.match(/([\d\u0660-\u0669]+(\.[\d\u0660-\u0669]+)?)/);

        if (match) return parseFloat(arabicToEn(match[0]));

        if (plan === 'جزء' || plan === 'الجزء') return 20;
        if (plan === 'جزئين' || plan === 'الجزئين') return 40;
        if (plan.includes('ثلاث')) return 60;
        if (plan.includes('نصف جزء')) return 10;
        if (plan.includes('ربع جزء')) return 5;
        if (plan.includes('نصف صفحة') || plan.includes('نصف وجه')) return 0.5;
        if (plan.includes('صفحتين') || plan.includes('وجهين')) return 2;
        if (plan.includes('صفحة') || plan.includes('وجه')) return 1;
        if (plan.includes('نصف')) return 10;
        if (plan.includes('ربع')) return 5;
        return 10;
    };

    const getPastReviewToday = () => {
        if (!history || history.length === 0) return 0;
        const todayStr = new Date().toISOString().split('T')[0];
        const todaysSessions = history.filter(s => {
            if (!s.date) return false;
            try {
                return new Date(s.date).toISOString().split('T')[0] === todayStr &&
                    s.id !== editingSessionId;
            } catch (e) {
                return false;
            }
        });
        let pastReviewToday = 0;
        todaysSessions.forEach(s => {
            pastReviewToday += getSessionPagesBreakdown(s).totalReviewPages;
        });
        return Number(pastReviewToday.toFixed(1));
    };

    const loadPendingSessionIntoForm = (ps) => {
        const p = ps?.payload || {};
        setEditingSessionId(null);
        setEditingSessionData(null);
        setActivePendingSessionId(ps.id);

        if (ps.createdAt || p.sessionDate) {
            setSessionDate(getLocalDatetime(p.sessionDate || ps.createdAt));
        }

        const hasHifz = Boolean(p.hifzSurah);
        const hasMajor = Boolean(p.murajaahFromSurah);
        const hasMinor = Boolean(p.minorMurajaahFromSurah);
        const hasStations = Array.isArray(p.stations) && p.stations.length > 0;
        const hasReview = hasMajor || hasMinor || hasStations;

        if (hasHifz && hasReview) setSessionType('BOTH');
        else if (hasHifz) setSessionType('HIFZ');
        else setSessionType('MURAJAAH');

        if (hasMajor && hasMinor) setMurajaahType('BOTH');
        else if (hasMinor) setMurajaahType('MINOR');
        else setMurajaahType('MAJOR');

        skipAutoCalcRef.current = { HIFZ: true, MAJOR: true, MINOR: true, SYNC: true };
        userEditedAyahRef.current = true;
        userEditedMurajaahRef.current = true;
        setTimeout(() => { skipAutoCalcRef.current.SYNC = false; }, 600);

        if (hasHifz) {
            const hS = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(p.hifzSurah));
            if (hS) setManualHifzSurahId(hS.id);
            setHifzFromPage(p.hifzFromPage || '');
            setHifzToPage(p.hifzToPage || '');
            setHifzFromAyah(p.hifzFromAyah || 1);
            setHifzToAyah(p.hifzToAyah || 1);
            setHifzErrors(p.hifzErrors || 0);
            setHifzAlerts(p.hifzAlerts || 0);
            setHifzCleanPages(p.hifzCleanPages || 0);
        }

        if (hasMajor) {
            const fS = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(p.murajaahFromSurah));
            const tS = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(p.murajaahToSurah));
            if (fS) setMFromSurah(fS.id);
            if (tS) setMToSurah(tS.id);
            setMFromAyah(p.murajaahFromAyah || 1);
            setMToAyah(p.murajaahToAyah || 1);
            setErrorsCount(p.errorsCount || 0);
            setAlertsCount(p.alertsCount || 0);
            setCleanPagesCount(p.cleanPagesCount || 0);
        } else {
            setMFromSurah('');
            setMToSurah('');
            setMFromAyah('');
            setMToAyah('');
            setErrorsCount(0);
            setAlertsCount(0);
            setCleanPagesCount(0);
        }

        if (hasMinor) {
            const fS = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(p.minorMurajaahFromSurah));
            const tS = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(p.minorMurajaahToSurah));
            if (fS) setMinorMFromSurah(fS.id);
            if (tS) setMinorMToSurah(tS.id);
            setMinorMFromAyah(p.minorMurajaahFromAyah || 1);
            setMinorMToAyah(p.minorMurajaahToAyah || 1);
            setMinorErrors(p.minorErrorsCount || 0);
            setMinorAlerts(p.minorAlertsCount || 0);
            setMinorCleanPages(p.minorCleanPagesCount || 0);
        }

        setExtraStations(parseSessionStations(p.stations));
        setNotes(p.notes || '');
        pendingMushafMistakesRef.current = ps.mistakesPayload || {};
        setIsSessionActive(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const fetchSelfRecordingStatus = async () => {
        try {
            const res = await fetch(`/api/self-recording?studentId=${studentId}`, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                setCanSelfRecord(Boolean(data.canSelfRecord));
                setIsOwnSelfRecordStudent(data.isOwnStudent !== false);
                const list = Array.isArray(data.pendingSessions) ? data.pendingSessions : [];
                setStudentPendingSessions(list);

                if (typeof window !== 'undefined' && !loadedPendingFromUrlRef.current) {
                    const pendingParam = new URLSearchParams(window.location.search).get('pendingSessionId');
                    if (pendingParam) {
                        const matched = list.find(p => Number(p.id) === Number(pendingParam));
                        if (matched) {
                            loadedPendingFromUrlRef.current = true;
                            loadPendingSessionIntoForm(matched);
                        }
                    }
                }
            }
        } catch (err) {
            console.error('Error fetching self recording status:', err);
        }
    };

    const [user, setUser] = useState(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        }
        if (!studentId) return;
        fetchStudent();
        fetchHistory();
        fetchActiveEvent();
        fetchTodayPlan();
        fetchSelfRecordingStatus();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [studentId]);

    const fetchTodayPlan = async () => {
        try {
            const planEntries = await ApiClient.getStudentPlans(studentId);
            if (planEntries) {
                const getLocalYYYYMMDD = (d) => {
                    const y = d.getFullYear();
                    const m = String(d.getMonth() + 1).padStart(2, '0');
                    const day = String(d.getDate()).padStart(2, '0');
                    return `${y}-${m}-${day}`;
                };
                const today = getLocalYYYYMMDD(new Date());
                const todaysEntries = [];
                const missedEntries = [];
                planEntries.forEach(entry => {
                    if (!entry.date || entry.isCompleted) return;
                    const entryDate = getLocalYYYYMMDD(new Date(entry.date));
                    if (entryDate === today) {
                        todaysEntries.push(entry);
                    } else if (entryDate < today) {
                        missedEntries.push(entry);
                    }
                });

                // Group missed entries by date
                const groupedMissed = missedEntries.reduce((acc, curr) => {
                    const dateStr = getLocalYYYYMMDD(new Date(curr.date));
                    if (!acc[dateStr]) acc[dateStr] = [];
                    acc[dateStr].push(curr);
                    return acc;
                }, {});

                const missedArray = Object.keys(groupedMissed).map(date => ({
                    date,
                    entries: groupedMissed[date]
                })).sort((a, b) => new Date(a.date) - new Date(b.date));

                setTodayPlan(todaysEntries.length > 0 ? todaysEntries : null);
                setMissedPlans(missedArray);
            }
        } catch (e) { console.error("Error fetching today's plan:", e); }
    };

    const handleLoadTodayPlan = () => {
        if (!todayPlan || todayPlan.length === 0) return;

        let hasHifz = false;
        let hasReview = false;

        let activePlan = todayPlan.filter(e => !e.isCompleted);
        if (activePlan.length === 0) {
            activePlan = todayPlan;
        }

        // Sort by id ascending so review #1 (lowest id) is always loaded first
        const sortedPlan = [...activePlan].sort((a, b) => (a.id || 0) - (b.id || 0));

        sortedPlan.forEach(entry => {
            if (entry.type === 'HIFZ') {
                hasHifz = true;
                setManualHifzSurahId(entry.surahId);
                setHifzFromAyah(entry.fromAyah);
                setHifzToAyah(entry.toAyah);

                // Try to find the page for fromAyah to set hifzFromPage
                let foundPage = 1;
                for (const [pageStr, surahsMap] of Object.entries(pageAyahMap)) {
                    const pageData = surahsMap[entry.surahId];
                    if (!pageData) continue;
                    if (typeof pageData === 'number') {
                        if (entry.fromAyah <= pageData) { foundPage = parseInt(pageStr); break; }
                    } else if (typeof pageData === 'object') {
                        if (entry.fromAyah >= pageData.start && entry.fromAyah <= pageData.end) { foundPage = parseInt(pageStr); break; }
                    }
                }
                setHifzFromPage(foundPage);

                // Similar for toAyah
                let foundToPage = foundPage;
                for (const [pageStr, surahsMap] of Object.entries(pageAyahMap)) {
                    const pageData = surahsMap[entry.surahId];
                    if (!pageData) continue;
                    if (typeof pageData === 'number') {
                        if (entry.toAyah <= pageData) { foundToPage = parseInt(pageStr); break; }
                    } else if (typeof pageData === 'object') {
                        if (entry.toAyah >= pageData.start && entry.toAyah <= pageData.end) { foundToPage = parseInt(pageStr); break; }
                    }
                }
                setHifzToPage(foundToPage);

            } else if (entry.type === 'MURAJAAH') {
                let sId = entry.surahId;
                let sAyah = entry.fromAyah || 1;
                if (!entry.surahId) {
                    const startPos = getAyahAtPosition(entry.fromAyah + 0.001);
                    if (startPos) {
                        sId = startPos.surahId;
                        sAyah = startPos.ayah;
                    }
                }

                let tId = entry.toSurahId || entry.surahId;
                let tAyah = entry.toAyah || 1;
                if (!tId && entry.toAyah) {
                    const endPos = getAyahAtPosition(entry.toAyah + 0.999);
                    if (endPos) {
                        tId = endPos.surahId;
                        tAyah = endPos.ayah;
                    }
                } else if (!entry.toAyah) {
                    tAyah = 10;
                }

                if (!hasReview) {
                    hasReview = true;
                    setMFromSurah(sId);
                    setMFromAyah(sAyah);
                    setMToSurah(tId);
                    setMToAyah(tAyah);
                    setMurajaahType('MAJOR');
                } else {
                    setExtraStations(prev => [...prev, {
                        id: Date.now() + Math.random(),
                        fromSurah: sId,
                        fromAyah: sAyah,
                        toSurah: tId,
                        toAyah: tAyah,
                        errors: 0,
                        alerts: 0,
                        cleanPages: 0
                    }]);
                }
            }
        });

        if (hasHifz && hasReview) setSessionType('BOTH');
        else if (hasHifz) setSessionType('HIFZ');
        else if (hasReview) setSessionType('MURAJAAH');

        isLoadedFromPlanRef.current = true;
        setIsSessionActive(true);
    };

    const handleLoadMissedPlan = (entries) => {
        if (!entries || entries.length === 0) return;

        let hasHifz = false;
        let hasReview = false;
        let newExtraStations = [];

        // Sort by id ascending so review #1 (lowest id) is always loaded first
        const sortedEntries = [...entries].sort((a, b) => (a.id || 0) - (b.id || 0));

        sortedEntries.forEach(entry => {
            if (entry.type === 'HIFZ') {
                hasHifz = true;
                setManualHifzSurahId(entry.surahId);
                setHifzFromAyah(entry.fromAyah);
                setHifzToAyah(entry.toAyah);

                let foundPage = 1;
                for (const [pageStr, surahsMap] of Object.entries(pageAyahMap)) {
                    const pageData = surahsMap[entry.surahId];
                    if (!pageData) continue;
                    if (typeof pageData === 'number') {
                        if (entry.fromAyah <= pageData) { foundPage = parseInt(pageStr); break; }
                    } else if (typeof pageData === 'object') {
                        if (entry.fromAyah >= pageData.start && entry.fromAyah <= pageData.end) { foundPage = parseInt(pageStr); break; }
                    }
                }
                setHifzFromPage(foundPage);

                let foundToPage = foundPage;
                for (const [pageStr, surahsMap] of Object.entries(pageAyahMap)) {
                    const pageData = surahsMap[entry.surahId];
                    if (!pageData) continue;
                    if (typeof pageData === 'number') {
                        if (entry.toAyah <= pageData) { foundToPage = parseInt(pageStr); break; }
                    } else if (typeof pageData === 'object') {
                        if (entry.toAyah >= pageData.start && entry.toAyah <= pageData.end) { foundToPage = parseInt(pageStr); break; }
                    }
                }
                setHifzToPage(foundToPage);

            } else if (entry.type === 'MURAJAAH') {
                let sId = entry.surahId;
                let sAyah = entry.fromAyah || 1;
                if (!entry.surahId) {
                    const startPos = getAyahAtPosition(entry.fromAyah + 0.001);
                    if (startPos) {
                        sId = startPos.surahId;
                        sAyah = startPos.ayah;
                    }
                }

                let tId = entry.toSurahId || entry.surahId;
                let tAyah = entry.toAyah || 1;
                if (!tId && entry.toAyah) {
                    const endPos = getAyahAtPosition(entry.toAyah + 0.999);
                    if (endPos) {
                        tId = endPos.surahId;
                        tAyah = endPos.ayah;
                    }
                } else if (!entry.toAyah) {
                    tAyah = 10;
                }

                if (!hasReview) {
                    hasReview = true;
                    setMFromSurah(sId);
                    setMFromAyah(sAyah);
                    setMToSurah(tId);
                    setMToAyah(tAyah);
                    setMurajaahType('MAJOR');
                } else {
                    newExtraStations.push({
                        id: Date.now() + Math.random(),
                        fromSurah: sId,
                        fromAyah: sAyah,
                        toSurah: tId,
                        toAyah: tAyah,
                        errors: 0,
                        alerts: 0,
                        cleanPages: 0
                    });
                }
            }
        });

        setExtraStations(newExtraStations);

        if (hasHifz && hasReview) setSessionType('BOTH');
        else if (hasHifz) setSessionType('HIFZ');
        else if (hasReview) setSessionType('MURAJAAH');

        isLoadedFromPlanRef.current = true;
        setIsSessionActive(true);
        setShowMissedModal(false);
    };

    // Exam State
    const [exams, setExams] = useState([]);
    const [showExamModal, setShowExamModal] = useState(false);
    const [selectedExam, setSelectedExam] = useState(null);
    const [examDate, setExamDate] = useState('');
    const [examTime, setExamTime] = useState('');

    const handleScheduleExam = async () => {
        if (!selectedExam) return;
        try {
            const res = await fetch('/api/exams', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: selectedExam.id,
                    status: 'SCHEDULED',
                    examDate,
                    examTime
                })
            });
            if (res.ok) {
                toast.success('تم اعتماد المرشح وتحديد الموعد');
                setShowExamModal(false);
                // fetchExams();
            }
        } catch (e) { toast.error('خطأ في الحفظ'); }
    };

    const handleCompleteExam = async (examId) => {
        if (!confirm('هل أنت متأكد من اكتمال هذا الاختبار (اجتياز)؟')) return;
        try {
            const res = await fetch('/api/exams', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: examId,
                    status: 'COMPLETED'
                })
            });
            if (res.ok) {
                toast.success('تم تسجيل اجتياز الاختبار');
                fetchExams();
            }
        } catch (e) { toast.error('خطأ في الحفظ'); }
    }

    const fetchActiveEvent = async () => {
        try {
            const res = await fetch('/api/quranic-events?activeOnly=true');
            if (res.ok) {
                const data = await res.json();
                if (data.length > 0) {
                    const event = data[0];
                    setActiveEvent(event);

                    // Check if this student is assigned to this teacher for this event
                    const storedUser = localStorage.getItem('user');
                    if (storedUser) {
                        const currentUser = JSON.parse(storedUser);
                        const assignedRes = await fetch(`/api/quranic-events/assignments?eventId=${event.id}`);
                        if (assignedRes.ok) {
                            const assignments = await assignedRes.json();

                            // Check if this student is assigned to THIS teacher OR if the event is OPEN
                            const isAssignedToMe = assignments.some(a =>
                                a.studentId === parseInt(studentId) &&
                                a.teacherId === currentUser.id
                            );

                            // The student is part of the event if they appear in ANY assignment for this event
                            const isStudentInEvent = assignments.some(a => a.studentId === parseInt(studentId));

                            // Logic: 
                            // 1. If specifically assigned to me -> Valid.
                            // 2. If it's OPEN testing and student is in the event -> Valid.
                            const isValidQuranicSession = isAssignedToMe || (event.allowOpenTesting && isStudentInEvent);

                            setIsQuranicDaySession(isValidQuranicSession);
                        }
                    }
                }
            }
        } catch (e) { console.error(e); }
    };

    const getFirstName = (fullName) => {
        if (!fullName) return '';
        return fullName.trim().split(/\s+/)[0];
    };

    useEffect(() => {
        if (student && !loading) {
            calculateTotalProgress();
            applySmartDefaults();

            if (typeof window !== 'undefined' && !loadedQueueTypeFromUrlRef.current) {
                const sp = new URLSearchParams(window.location.search);
                const qType = sp.get('queueType');
                const pSid = sp.get('pendingSessionId');
                if (!pSid && (qType === 'HIFZ' || qType === 'MURAJAAH' || qType === 'BOTH')) {
                    loadedQueueTypeFromUrlRef.current = true;
                    setSessionType(qType);
                    setIsSessionActive(true);
                }
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [student, history, loading]);

    const computeHifzSmartPosition = (overrideSurahId = null) => {
        if (!student) return null;

        const sortedHistory = [...(history || [])].sort((a, b) => {
            const dateDiff = new Date(b.date) - new Date(a.date);
            if (dateDiff !== 0) return dateDiff;
            return (b.id || 0) - (a.id || 0);
        });

        const hifzHistory = sortedHistory.filter(s => s.hifzSurah && (s.hifzToAyah || s.hifzToPage));
        const latestH = hifzHistory[0];
        const target = parseTarget(student.dailyTargetPages);

        // 1. Resolve which Surah the student is currently memorizing
        let hStartSId = overrideSurahId || student.currentHifzSurahId || 114;
        if (!overrideSurahId && student.hifzProgress) {
            const byName = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(student.hifzProgress));
            if (byName && (!student.currentHifzSurahId || student.currentHifzSurahId === 114 || student.currentHifzSurahId === 1 || byName.id === student.currentHifzSurahId)) {
                hStartSId = byName.id;
            }
        }

        let hStartPage = student.currentHifzPage ? Number(student.currentHifzPage) : null;
        let hStartAyah = student.currentHifzAyah ? Number(student.currentHifzAyah) : null;
        let resolvedFromHistory = false;

        // 2. Check latest Hifz session in history to see exact ayah/page reached
        if (latestH) {
            const lastSurah = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(latestH.hifzSurah));
            if (lastSurah) {
                const isFinished = latestH.isFinishedSurah || (Number(latestH.hifzToAyah) >= Number(lastSurah.ayahs));
                const historyNextSurahId = isFinished ? Math.max(1, lastSurah.id - 1) : lastSurah.id;

                // Check if student profile was manually edited AFTER latestH was recorded
                const profileManuallyEditedAfterSession = (
                    student.updatedAt &&
                    latestH.date &&
                    (new Date(student.updatedAt).getTime() > new Date(latestH.date).getTime() + 10000) &&
                    (hStartPage || (hStartAyah && hStartAyah > 1))
                );

                if (hStartSId === historyNextSurahId && !profileManuallyEditedAfterSession) {
                    resolvedFromHistory = true;
                    if (isFinished) {
                        const nextSurah = quranData.find(s => s.id === hStartSId);
                        hStartPage = nextSurah?.startPage || 1;
                        hStartAyah = 1;
                    } else {
                        const lastToAyah = Number(latestH.hifzToAyah) || 1;
                        const nextAyah = Math.min(lastSurah.ayahs, lastToAyah + 1);
                        hStartAyah = nextAyah;
                        hStartPage = getPageForAyah(hStartSId, nextAyah) || Number(latestH.hifzToPage) || lastSurah.startPage || 1;
                    }
                }
            }
        }

        // 3. If not resolved from history, resolve from student.currentHifzPage / student.currentHifzAyah
        const surahObj = quranData.find(s => s.id === hStartSId);
        const surahPages = getSurahPages(hStartSId);

        if (!resolvedFromHistory) {
            if (hStartAyah && hStartAyah > 1) {
                hStartPage = getPageForAyah(hStartSId, hStartAyah) || hStartPage || surahObj?.startPage || 1;
            } else if (hStartPage && surahPages.includes(hStartPage)) {
                const pData = pageAyahMap[hStartPage]?.[hStartSId];
                const pStart = (typeof pData === 'object') ? pData.start : 1;
                const pEnd = (typeof pData === 'object') ? pData.end : (pData || 1);
                if (!hStartAyah || hStartAyah < pStart || hStartAyah > pEnd) {
                    hStartAyah = pStart;
                }
            } else {
                hStartPage = surahObj?.startPage || surahPages[0] || 1;
                hStartAyah = 1;
            }
        }

        if (!surahPages.includes(hStartPage)) {
            hStartPage = getPageForAyah(hStartSId, hStartAyah || 1) || surahPages[0] || 1;
        }
        if (!hStartAyah) hStartAyah = 1;

        // 4. Calculate target ToPage and ToAyah based on student's dailyTargetPages
        const nextPageData = pageAyahMap[hStartPage]?.[hStartSId];
        const nextStartAyahOfPage = (typeof nextPageData === 'object') ? nextPageData.start : 1;
        const nextEndAyahOfPage = (typeof nextPageData === 'object') ? nextPageData.end : (nextPageData || surahObj?.ayahs || 1);
        const nextMidAyahOfPage = Math.floor(nextStartAyahOfPage + (nextEndAyahOfPage - nextStartAyahOfPage) / 2);

        let hToPage = hStartPage;
        let hToAyah = nextEndAyahOfPage;

        if (target <= 0.5) {
            hToPage = hStartPage;
            if (hStartAyah <= nextStartAyahOfPage + 1) {
                hToAyah = Math.max(hStartAyah, nextMidAyahOfPage);
            } else {
                hToAyah = nextEndAyahOfPage;
            }
        } else {
            let potentialToPage = hStartPage + (Math.ceil(target) - 1);
            const lastPageOfSurah = surahPages[surahPages.length - 1] || hStartPage;
            if (potentialToPage > lastPageOfSurah) potentialToPage = lastPageOfSurah;
            hToPage = potentialToPage;
            const endPageData = pageAyahMap[potentialToPage]?.[hStartSId];
            hToAyah = (typeof endPageData === 'object' ? endPageData.end : endPageData) || surahObj?.ayahs || 1;
        }

        return {
            hStartSId,
            hStartPage,
            hStartAyah,
            hToPage,
            hToAyah
        };
    };

    const applySmartDefaults = () => {
        if (loading || !student || !history) return;

        // Sort history by date desc, then by ID desc for stability
        const sortedHistory = [...history].sort((a, b) => {
            const dateDiff = new Date(b.date) - new Date(a.date);
            if (dateDiff !== 0) return dateDiff;
            return (b.id || 0) - (a.id || 0);
        });

        // 1. HIFZ SMART DEFAULTS (Reverse Surah Direction 114 -> 1, Forward within Surah)
        const smartHifz = computeHifzSmartPosition();
        if (smartHifz) {
            setHifzFromPage(smartHifz.hStartPage);
            setHifzFromAyah(smartHifz.hStartAyah);
            setHifzToPage(smartHifz.hToPage);
            setHifzToAyah(smartHifz.hToAyah);
        }

        // 2. MURAJAAH SMART DEFAULTS (Forward only)
        const murajaahHistory = sortedHistory.filter(s => s.murajaahToSurah);
        const plan = (student.reviewPlan || '').trim();
        let targetPages = getMurajaahTargetPages(plan);

        // Quranic Day override logic
        if (isQuranicDaySession && student.juzCount > 0) {
            const juzStartPages = [
                0, 1, 22, 42, 62, 82, 102, 122, 142, 162, 182,
                202, 222, 242, 262, 282, 302, 322, 342, 362, 382,
                402, 422, 442, 462, 482, 502, 522, 542, 562, 582
            ];
            const startJuzIndex = Math.min(30, Math.max(1, 31 - Math.floor(student.juzCount)));
            const startPage = juzStartPages[startJuzIndex];
            targetPages = (604 - startPage + 1);
        }

        // Adjust for pages already reviewed today
        const pastReview = getPastReviewToday();
        const remainingPages = Number((targetPages - pastReview).toFixed(1));
        if (remainingPages > 0) {
            targetPages = remainingPages;
        }

        const firstFinishedSurahId = isKhatim
            ? 1
            : (quranData.find(s => s.id > student.currentHifzSurahId)?.id || student.currentHifzSurahId || 1);
        let startSId = firstFinishedSurahId;
        let startA = 1;

        if (murajaahHistory.length > 0) {
            const latestM = murajaahHistory[0];
            const lastSurah = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(latestM.murajaahToSurah));
            if (lastSurah) {
                // Calculate review-only pages from total pagesCount
                const isFinished = Number(latestM.murajaahToAyah) >= Number(lastSurah.ayahs);

                if (isFinished) {
                    startSId = lastSurah.id + 1;
                    startA = 1;
                } else {
                    // Check if they did enough to advance at least within the surah
                    const hifzDoneInLast = (latestM.hifzToPage && latestM.hifzFromPage) ? (latestM.hifzToPage - latestM.hifzFromPage + 1) : 0;
                    const pagesDone = (latestM.pagesCount || 0) - hifzDoneInLast;

                    if (pagesDone >= (targetPages * 0.3)) { // Reduced threshold for better flow
                        startSId = lastSurah.id;
                        startA = Number(latestM.murajaahToAyah) + 1;
                    } else {
                        const lastFromSurah = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(latestM.murajaahFromSurah));
                        startSId = lastFromSurah ? lastFromSurah.id : lastSurah.id;
                        startA = Number(latestM.murajaahFromAyah) || 1;
                    }
                }
            }
        }

        // Loop back to the start of reviewable portion if we exceed An-Nas (114)
        if (startSId > 114) {
            startSId = firstFinishedSurahId;
            startA = 1;
            console.log('Cycle completed! Looping back to:', startSId);
        }

        const startPos = getExactPosition(startSId, startA, false);
        if (startPos === null) return;
        const endPos = Math.min(604.99, startPos + targetPages);
        const predicted = getAyahAtPosition(endPos);

        if (predicted) {
            setMFromSurah(startSId);
            setMFromAyah(startA);
            setMToSurah(predicted.surahId);
            setMToAyah(predicted.ayah);
            lastSmartUpdateRef.current = `${startSId}-${startA}`;
        }
    };



    // Removed Smart Progress Detection Effect as the backend now correctly updates the student table directly

    const pingSelfRecTrigger = (triggerKey, event, studentIdVal) => {
        const tKey = triggerKey || (student?.halaqaId ? `halaqa_${student.halaqaId}` : null);
        if (!tKey) return;
        setDoc(doc(db, 'self_recording_triggers', tKey), {
            updatedAt: serverTimestamp(),
            event,
            studentId: studentIdVal || Number(studentId) || null
        }).catch(() => {});
    };

    const handleToggleStudentSelfRecord = async () => {
        if (!student?.halaqaId) {
            toast.error('الطالب غير مرتبط بحلقة');
            return;
        }
        setTogglingSelfRecord(true);
        const nextAllow = !canSelfRecord;
        try {
            const res = await fetch('/api/self-recording', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'UPDATE_CONFIG',
                    halaqaId: student.halaqaId,
                    toggleStudentId: student.id,
                    allow: nextAllow
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setCanSelfRecord(nextAllow);
                pingSelfRecTrigger(data.triggerKey, 'CONFIG', student.id);
                toast.success(nextAllow ? 'تم تفعيل التسجيل الذاتي لهذا الطالب' : 'تم إيقاف التسجيل الذاتي لهذا الطالب');
            } else {
                toast.error(data.error || 'تعذر تحديث الإعداد');
            }
        } catch (err) {
            toast.error('حدث خطأ في الاتصال');
        } finally {
            setTogglingSelfRecord(false);
        }
    };

    const handleApprovePendingDirect = async (pendingId) => {
        setApprovingPendingId(pendingId);
        try {
            const res = await fetch('/api/self-recording', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'APPROVE_SESSION', pendingId })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setStudentPendingSessions(prev => prev.filter(p => p.id !== pendingId));
                if (activePendingSessionId === pendingId) {
                    setActivePendingSessionId(null);
                    setIsSessionActive(false);
                    setSessionType(null);
                }
                pingSelfRecTrigger(data.triggerKey, 'APPROVE', data.studentId);
                toast.success('تم اعتماد جلسة التسميع بنجاح');
                fetchStudent();
                fetchHistory();
            } else {
                toast.error(data.error || 'تعذر اعتماد الجلسة');
            }
        } catch (err) {
            toast.error('حدث خطأ في الاتصال');
        } finally {
            setApprovingPendingId(null);
        }
    };

    const handleRejectPending = (pendingId) => {
        if (!pendingId) return;
        setPendingToRejectId(pendingId);
    };

    const executeRejectPending = async () => {
        const pendingId = pendingToRejectId;
        if (!pendingId) {
            setPendingToRejectId(null);
            return;
        }
        setApprovingPendingId(pendingId);
        try {
            const res = await fetch(`/api/self-recording?id=${pendingId}`, { method: 'DELETE' });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                setStudentPendingSessions(prev => prev.filter(p => p.id !== pendingId));
                if (activePendingSessionId === pendingId) {
                    setActivePendingSessionId(null);
                    setIsSessionActive(false);
                    setSessionType(null);
                }
                pingSelfRecTrigger(data.triggerKey, 'REJECT', data.studentId);
                toast.success('تم رفض وحذف الطلب');
            } else {
                toast.error(data.error || 'تعذر حذف الطلب');
            }
        } catch (err) {
            toast.error('حدث خطأ في الاتصال');
        } finally {
            setApprovingPendingId(null);
            setPendingToRejectId(null);
        }
    };

    const fetchStudent = async () => {
        try {
            const response = await fetch(`/api/students?id=${studentId}&full=true`);
            const data = await response.json();
            // Since we use ?id=, the API returns the object or an array with one element
            const found = Array.isArray(data) ? data.find(s => s.id === parseInt(studentId)) : data;
            setStudent(found);

            // Student data loaded, applySmartDefaults will run via useEffect
        } catch (e) { console.error(e); }
    };

    const fetchHistory = async () => {
        try {
            const data = await ApiClient.getStudentSessions(studentId);
            if (data && !data.error) {
                setHistory(data.sort((a, b) => new Date(b.date) - new Date(a.date)));
            }
        } catch (e) { console.error(e); }
        setLoading(false);
    };


    const majorMurajaahData = useMemo(() => {
        if (!mFromSurah || !mToSurah || mFromAyah === '' || mToAyah === '') return { pages: 0, str: '0 صفحة' };
        const startPos = getExactPosition(Number(mFromSurah), Number(mFromAyah), false);
        const endPos = getExactPosition(Number(mToSurah), Number(mToAyah), true);
        if (startPos === null || endPos === null) return { pages: 0, str: '0 صفحة' };
        let val = (endPos || 0) - (startPos || 0);
        if (isNaN(val)) val = 0;
        if (val < 0) val = Math.abs(val);
        if (val === 0 && (Number(mFromSurah) !== Number(mToSurah) || Number(mFromAyah) !== Number(mToAyah))) val = 0.5;
        val = Math.ceil(val * 2) / 2;
        return { pages: val, str: `${val} صفحة` };
    }, [mFromSurah, mFromAyah, mToSurah, mToAyah]);

    const minorMurajaahData = useMemo(() => {
        if (!minorMFromSurah || !minorMToSurah || minorMFromAyah === '' || minorMToAyah === '') return { pages: 0, str: '0 صفحة' };
        const startPos = getExactPosition(Number(minorMFromSurah), Number(minorMFromAyah), false);
        const endPos = getExactPosition(Number(minorMToSurah), Number(minorMToAyah), true);
        if (startPos === null || endPos === null) return { pages: 0, str: '0 صفحة' };
        let val = (endPos || 0) - (startPos || 0);
        if (isNaN(val)) val = 0;
        if (val < 0) val = Math.abs(val);
        if (val === 0 && (Number(minorMFromSurah) !== Number(minorMToSurah) || Number(minorMFromAyah) !== Number(minorMToAyah))) val = 0.5;
        val = Math.ceil(val * 2) / 2;
        return { pages: val, str: `${val} صفحة` };
    }, [minorMFromSurah, minorMFromAyah, minorMToSurah, minorMToAyah]);

    const pagesCount = majorMurajaahData.pages;
    const resultString = majorMurajaahData.str;
    const minorPagesCount = minorMurajaahData.pages;
    const minorResultString = minorMurajaahData.str;

    const calculateTotalProgress = () => {
        if (!student) return;

        // If explicitly marked as 30 in DB (Khatim), use that.
        if (student.juzCount === 30) {
            setCalculatedJuz(30);
            return;
        }

        let currentId = latestHifzSurahId;
        let hifzStatus = latestHifzSurah;

        // Fallback: If ID is missing or 114 (default) using trusted Name logic
        if (hifzStatus) {
            let surahByName = null;
            if (hifzStatus) {
                surahByName = quranData.find(s => s.name === hifzStatus || s.name === hifzStatus.replace('سورة ', ''));
            }

            // Handle common Juz names
            if (!surahByName) {
                if (student.hifzProgress.includes('تبارك')) surahByName = quranData.find(s => s.id === 67);
                else if (student.hifzProgress.includes('عم')) surahByName = quranData.find(s => s.id === 78);
                else if (student.hifzProgress.includes('قد سمع')) surahByName = quranData.find(s => s.id === 58);
                else if (student.hifzProgress.includes('الذاريات')) surahByName = quranData.find(s => s.id === 51);
            }

            if (surahByName && (surahByName.id !== 114 || !currentId)) {
                currentId = surahByName.id;
            }
        }

        currentId = currentId || 114;

        // --- NEW LANDMARK-BASED LOGIC ---
        const juzStartPages = [1, 22, 42, 62, 82, 102, 122, 142, 162, 182, 202, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
        let finalJuz = 0;

        // Current Page the student is at (from history or surah start)
        let currentPage = 604;
        const currentSurahObj = quranData.find(s => s.id === currentId);

        if (currentSurahObj) {
            currentPage = currentSurahObj.startPage;

            // Prioritize student's exact page if it matches the current surah
            if (student?.currentHifzPage && student?.currentHifzSurahId === currentId) {
                currentPage = student.currentHifzPage;
            } else {
                // Find the VERY LATEST session in history for this surah
                const sessionsForThisSurah = history.filter(s => s.hifzSurah === currentSurahObj.name);
                const lastSession = sessionsForThisSurah.sort((a, b) => new Date(b.date) - new Date(a.date) || (b.id - a.id))[0];

                if (lastSession && lastSession.hifzToPage) {
                    currentPage = parseInt(lastSession.hifzToPage);
                }
            }
        }

        // 1. How many FULL Juz are BELOW this page (in reverse path)?
        let fullJuzFinished = 0;
        for (let i = juzStartPages.length - 1; i >= 0; i--) {
            // If the current page is EARLIER than the start of this Juz, then this Juz is finished
            if (currentPage < juzStartPages[i]) {
                fullJuzFinished++;
            } else {
                // We found the Juz the student is currently in
                const nextJuzStartPage = (i === juzStartPages.length - 1) ? 605 : juzStartPages[i + 1];

                // Progress in CURRENT Juz (reverse: from nextJuzStartPage down to currentPage)
                const pagesInCurrentJuz = nextJuzStartPage - juzStartPages[i];
                const pagesFinishedInThisJuz = nextJuzStartPage - currentPage;
                const juzFraction = Math.min(1, Math.max(0, pagesFinishedInThisJuz / pagesInCurrentJuz));

                finalJuz = fullJuzFinished + juzFraction;
                break;
            }
        }

        // Set the calculated Juz (clamped to 30)
        const finalDisplayJuz = Math.min(30, finalJuz);
        setCalculatedJuz(finalDisplayJuz === 0 ? 0 : finalDisplayJuz.toFixed(1));

        // --- NEW LOGIC END ---
    };


    // Live Smart Calculation for Murajaah
    useEffect(() => {
        if (!isSessionActive) {
            userEditedMurajaahRef.current = false;
            userEditedAyahRef.current = false;
            return;
        }
        if (!student || editingSessionId || isLoadedFromPlanRef.current || userEditedMurajaahRef.current || skipAutoCalcRef.current.SYNC) return;

        const sId = Number(mFromSurah);
        const aNum = Number(mFromAyah) || 1;

        let targetPages = getMurajaahTargetPages(student.reviewPlan);

        // If it's a Quranic Day, the target is the student's entire memorized portion,
        // UNLESS they have an explicit custom review plan (e.g. any number other than the defaults 10, 20, 40, 60)
        const isCustomPlan = student.reviewPlan && !['10', '20', '40', '60'].includes(student.reviewPlan);
        if (isQuranicDaySession && student.juzCount > 0 && !isCustomPlan) {
            const juzStartPages = [
                0, 1, 22, 42, 62, 82, 102, 122, 142, 162, 182,
                202, 222, 242, 262, 282, 302, 322, 342, 362, 382,
                402, 422, 442, 462, 482, 502, 522, 542, 562, 582
            ];
            const startJuzIndex = Math.min(30, Math.max(1, 31 - Math.floor(student.juzCount)));
            const startPage = juzStartPages[startJuzIndex];
            targetPages = (604 - startPage + 1);
        }

        // Adjust for pages already reviewed today
        const pastReview = getPastReviewToday();
        const remainingPages = Number((targetPages - pastReview).toFixed(1));
        if (remainingPages > 0) {
            targetPages = remainingPages;
        }

        if (sId && quranData.find(s => s.id === sId)) {
            const startPos = getExactPosition(sId, aNum, false);
            let endPos = startPos + targetPages;
            if (endPos > 604.99) endPos = 604.99;

            const predicted = getAyahAtPosition(endPos);
            if (predicted) {
                if (mToSurah !== predicted.surahId || mToAyah !== predicted.ayah) {
                    setMToSurah(predicted.surahId);
                    setMToAyah(predicted.ayah);
                }
            }
        }
    }, [mFromSurah, mFromAyah, student?.reviewPlan, isSessionActive, student, isQuranicDaySession, history, editingSessionId]);

    // Live Smart Calculation for Hifz
    useEffect(() => {
        if (!isSessionActive) {
            prevSurahIdRef.current = null;
            return;
        }
        if (!student || editingSessionId || isLoadedFromPlanRef.current || userEditedAyahRef.current || skipAutoCalcRef.current.SYNC || (sessionType !== 'HIFZ' && sessionType !== 'BOTH')) return;

        let fPage = parseInt(hifzFromPage);
        let fAyah = parseInt(hifzFromAyah) || 1;
        const target = parseTarget(student.dailyTargetPages);
        const currentSId = currentHifzSurah?.id || 114;
        const allowedPages = getSurahPages(currentSId);

        // Handle Surah Change
        if (prevSurahIdRef.current !== null && prevSurahIdRef.current !== currentSId) {
            prevSurahIdRef.current = currentSId;
            if (allowedPages.length > 0) {
                const newStartPage = currentHifzSurah?.startPage || allowedPages[0];
                fPage = newStartPage;
                fAyah = 1;
                setHifzFromPage(fPage);
                setHifzFromAyah(fAyah);
                return; // Let next cycle compute To Page/Ayah
            }
        } else {
            prevSurahIdRef.current = currentSId;
        }

        if (isNaN(fPage)) return;

        // Ensure fromPage is within allowedPages for the current surah
        if (allowedPages.length > 0 && !allowedPages.includes(fPage)) {
            setHifzFromPage(allowedPages[0]);
            return; // Exit and let the next effect cycle handle it with correct fPage
        }

        // Predict To Page
        let tPage = fPage + (Math.ceil(target) - 1);
        if (allowedPages.length > 0) {
            const lastPageOfSurah = allowedPages[allowedPages.length - 1];
            if (tPage > lastPageOfSurah) tPage = lastPageOfSurah;
        }

        // Predict To Ayah
        const pageData = pageAyahMap[tPage]?.[currentSId];
        let tAyah = 1;
        if (target <= 0.5) {
            const startA = (typeof pageData === 'object') ? pageData.start : 1;
            const endA = (typeof pageData === 'object') ? pageData.end : (pageData || 1);
            const midA = Math.floor(startA + (endA - startA) / 2);
            tAyah = (fAyah <= startA + 1) ? midA : endA;
        } else {
            tAyah = (typeof pageData === 'object' ? pageData.end : pageData) || 1;
        }

        if (tPage !== parseInt(hifzToPage) || tAyah !== parseInt(hifzToAyah)) {
            setHifzToPage(tPage);
            setHifzToAyah(tAyah);
        }
    }, [hifzFromPage, hifzFromAyah, student, isSessionActive, sessionType, editingSessionId, currentHifzSurah]);

    // Auto-calculate Clean Pages
    useEffect(() => {
        if (!isSessionActive || editingSessionId) return;

        // 1. Major Murajaah
        if (skipAutoCalcRef.current.MAJOR) {
            skipAutoCalcRef.current.MAJOR = false;
            const maxMajor = parseFloat(pagesCount) || 0;
            setCleanPagesCount(prev => Math.min(parseFloat(prev) || 0, maxMajor));
        } else {
            const majorClean = Math.max(0, (parseFloat(pagesCount) || 0) - (parseInt(errorsCount) || 0) - (parseInt(alertsCount) || 0));
            setCleanPagesCount(majorClean);
        }

        // 2. Minor Murajaah
        if (skipAutoCalcRef.current.MINOR) {
            skipAutoCalcRef.current.MINOR = false;
            const maxMinor = parseFloat(minorPagesCount) || 0;
            setMinorCleanPages(prev => Math.min(parseFloat(prev) || 0, maxMinor));
        } else {
            const minorClean = Math.max(0, (parseFloat(minorPagesCount) || 0) - (parseInt(minorErrors) || 0) - (parseInt(minorAlerts) || 0));
            setMinorCleanPages(minorClean);
        }

        // 3. Hifz
        let hifzDoneVal = 0;
        if (hifzToPage && hifzFromPage && currentHifzSurah) {
            const startSId = currentHifzSurah.id;
            const startA = Math.min(parseInt(hifzFromAyah), parseInt(hifzToAyah));
            const endA = Math.max(parseInt(hifzFromAyah), parseInt(hifzToAyah));
            const startP = Math.min(parseInt(hifzFromPage), parseInt(hifzToPage));
            const endP = Math.max(parseInt(hifzFromPage), parseInt(hifzToPage));

            for (let p = startP; p <= endP; p++) {
                const pageDataObj = pageAyahMap[p];
                if (!pageDataObj || !pageDataObj[String(startSId)]) continue;

                const sData = pageDataObj[String(startSId)];
                const sStart = Number((typeof sData === 'object') ? sData.start : sData);
                const sEnd = Number((typeof sData === 'object') ? sData.end : sData);
                const sWeight = (typeof sData === 'object' && sData.weight) ? sData.weight : (sEnd - sStart + 1);

                const totalWeightOnPage = pageDataObj.totalWeight || Object.values(pageDataObj).reduce((sum, d) => {
                    if (typeof d === 'object' && d !== null && 'start' in d && 'end' in d) {
                        return sum + (Number(d.end) - Number(d.start) + 1);
                    }
                    return sum;
                }, 0) || (sEnd - sStart + 1);

                const actualFrom = Math.max(startA, sStart);
                const actualTo = Math.min(endA, sEnd);

                if (actualFrom <= actualTo) {
                    const recitedCount = (actualTo - actualFrom + 1);
                    const totalInS = (sEnd - sStart + 1);
                    const surahShareOfPage = (sWeight / totalWeightOnPage);
                    hifzDoneVal += (recitedCount / totalInS) * surahShareOfPage;
                }
            }
            hifzDoneVal = Number(hifzDoneVal.toFixed(1));
        }

        if (skipAutoCalcRef.current.HIFZ) {
            skipAutoCalcRef.current.HIFZ = false;
            if (hifzDoneVal > 0) {
                setHifzCleanPages(prev => Math.min(parseFloat(prev) || 0, hifzDoneVal));
            }
        } else if (hifzToPage && hifzFromPage && currentHifzSurah) {
            const hifzClean = Math.max(0, hifzDoneVal - (parseInt(hifzErrors) || 0) - (parseInt(hifzAlerts) || 0));
            setHifzCleanPages(hifzClean);
        }

    }, [pagesCount, errorsCount, alertsCount, minorPagesCount, minorErrors, minorAlerts, hifzToPage, hifzFromPage, hifzFromAyah, hifzToAyah, hifzErrors, hifzAlerts, isSessionActive, editingSessionId, currentHifzSurah]);

    const findSurahId = (name) => {
        if (!name) return 1;
        const normalized = name.replace('سورة ', '').trim();
        return quranData.find(s => s.name === normalized || s.name === name)?.id || 1;
    };



    useEffect(() => {
        if (isSessionActive && !editingSessionId && !activePendingSessionId) {
            const d = new Date();
            const tzOffset = d.getTimezoneOffset() * 60000;
            const localISOTime = (new Date(d - tzOffset)).toISOString().slice(0, 16);
            setSessionDate(localISOTime);
        }
    }, [isSessionActive, editingSessionId, activePendingSessionId]);


    const handleSaveSession = async (e) => {
        e.preventDefault();
        setSaving(true);
        const isQuranicDay = isQuranicDaySession;
        const includesHifz = sessionType === 'HIFZ' || sessionType === 'BOTH';
        const includesReview = sessionType === 'MURAJAAH' || sessionType === 'BOTH';

        const currentSurah = currentHifzSurah;
        const nextSurahPages = getSurahPages(currentSurah?.id);

        // Improved Finish Logic: Check if it's the last page AND the last ayah of the surah
        const isLastPage = parseInt(hifzToPage) === nextSurahPages[nextSurahPages.length - 1];
        const isLastAyah = parseInt(hifzToAyah) === currentSurah?.ayahs;
        const isFinishedSurah = !isKhatim && isLastPage && isLastAyah;

        try {
            const fromSurahName = quranData.find(s => s.id === parseInt(mFromSurah))?.name;
            const toSurahName = quranData.find(s => s.id === parseInt(mToSurah))?.name;
            const minorFromSurahName = quranData.find(s => s.id === parseInt(minorMFromSurah))?.name;
            const minorToSurahName = quranData.find(s => s.id === parseInt(minorMToSurah))?.name;

            // Goal Calculation
            // 1. Get Hifz Target (student.dailyTargetPages)
            const hifzTarget = student?.dailyTargetPages || 0;

            // 1.5 Quranic Day Precise Target Logic
            const juzStartPages = [
                0, 1, 22, 42, 62, 82, 102, 122, 142, 162, 182,
                202, 222, 242, 262, 282, 302, 322, 342, 362, 382,
                402, 422, 442, 462, 482, 502, 522, 542, 562, 582
            ];

            // 2. Get Review Target (from student.reviewPlan string)
            // Parse "part", "2 parts", etc into pages.
            // Assumption: 1 Juz = 20 pages.
            let reviewTarget = 10; // Default to 10 pages (half a juz) if no plan is set
            const plan = student?.reviewPlan || '';
            if (!plan) {
                reviewTarget = 10;
            } else if (plan.includes('نصف جزء')) reviewTarget = 10;
            else if (plan === 'جزء') reviewTarget = 20;
            else if (plan === 'جزئين') reviewTarget = 40;
            else if (plan.includes('ثلاث')) reviewTarget = 60;
            else if (plan === 'نصف صفحة') reviewTarget = 0.5;
            else if (plan === 'صفحة') reviewTarget = 1;
            else if (plan === 'صفحتين') reviewTarget = 2;
            else {
                // Try to parse custom number if existing (e.g. "5")
                // If it's pure number
                if (!isNaN(parseFloat(plan))) reviewTarget = parseFloat(plan);
                else reviewTarget = 10;
            }

            // OVERRIDE: If it's a Quranic Day, the target is their entire portion
            // UNLESS they have an explicit custom review plan (e.g. any number other than the defaults 10, 20, 40, 60)
            const isCustomPlan = plan && !['10', '20', '40', '60'].includes(plan);
            if (isQuranicDay && !isCustomPlan) {
                const count = Math.min(30, Math.max(0, student?.juzCount || 0));
                if (count > 0) {
                    const startJuzIndex = 31 - count;
                    const startPage = juzStartPages[startJuzIndex];
                    reviewTarget = (604 - startPage + 1);
                } else {
                    // Default if juzCount is 0 but they are in the event
                    reviewTarget = 20;
                }
            }

            // 3. Calculate Actuals
            // Calculate Hifz Done by summing portions on each page
            let hifzDone = 0;
            if (includesHifz && !isKhatim && hifzToPage && hifzFromPage && currentHifzSurah) {
                const startSId = currentHifzSurah.id;
                const startA = parseInt(hifzFromAyah);
                const endA = parseInt(hifzToAyah);
                const startP = parseInt(hifzFromPage);
                const endP = parseInt(hifzToPage);

                for (let p = startP; p <= endP; p++) {
                    const pageDataObj = pageAyahMap[p];
                    if (!pageDataObj || !pageDataObj[String(startSId)]) continue;

                    const sData = pageDataObj[String(startSId)];
                    const sStart = Number((typeof sData === 'object') ? sData.start : sData);
                    const sEnd = Number((typeof sData === 'object') ? sData.end : sData);
                    const sWeight = (typeof sData === 'object' && sData.weight) ? sData.weight : (sEnd - sStart + 1);
                    const totalWeightOnPage = pageDataObj.totalWeight || (Object.values(pageDataObj).reduce((sum, d) => sum + (typeof d === 'object' ? (d.end - d.start + 1) : 0), 0) || (sEnd - sStart + 1));

                    const actualFrom = Math.max(startA, sStart);
                    const actualTo = Math.min(endA, sEnd);

                    if (actualFrom <= actualTo) {
                        const recitedCount = (actualTo - actualFrom + 1);
                        const totalInS = (sEnd - sStart + 1);

                        // Use 15 as base for Juz Amma, otherwise use totalWeight or sum
                        const baseWeight = (p >= 582) ? 15 : (pageDataObj.totalWeight || Object.values(pageDataObj).reduce((sum, d) => {
                            if (typeof d === 'object' && d !== null && 'start' in d && 'end' in d) {
                                return sum + (Number(d.end) - Number(d.start) + 1);
                            }
                            return sum;
                        }, 0) || (sEnd - sStart + 1));

                        const surahShareOfPage = (sWeight / baseWeight);
                        hifzDone += (recitedCount / totalInS) * surahShareOfPage;
                    }
                }
                // Force precision to 1 decimal place to avoid 1.4000001 issues
                hifzDone = Number(hifzDone.toFixed(1));
            }

            // Review Done (pagesCount is strict, but sometimes it's calculated from Ayahs. 
            // In Murajaah, pagesCount is usually (toPage - fromPage + 1). 
            // We use the `pagesCount` variable which comes from state (auto calculated or manual override needed?)
            // Actually, `pagesCount` in state effectively stores the calculated result. 
            // Is it Hifz + Review? 
            // Looking at `handleSaveSession`, we pass `pagesCount`.
            // Usually `pagesCount` is the Total Recitation. 
            // We need separate Review Pages count to compare against Review Target.

            const hasValidPrimaryMajor = includesReview && (murajaahType === 'MAJOR' || murajaahType === 'BOTH') && Boolean(mFromSurah) && Boolean(mToSurah) && mFromAyah !== '' && mToAyah !== '';
            const hasValidMinor = includesReview && (murajaahType === 'MINOR' || murajaahType === 'BOTH') && Boolean(minorMFromSurah) && Boolean(minorMToSurah) && minorMFromAyah !== '' && minorMToAyah !== '';
            const normalizedStations = includesReview ? normalizeStationsForSave(extraStations) : null;

            // Re-calculate Review Pages explicitly:
            let reviewDone = 0;
            if (includesReview && murajaahType) {
                const majorPages = hasValidPrimaryMajor ? (parseFloat(pagesCount) || 0) : 0;
                const minorPages = hasValidMinor ? (parseFloat(minorPagesCount) || 0) : 0;
                const stationsPages = normalizedStations
                    ? normalizedStations.reduce((sum, st) => sum + (Number(st.pagesCount) || 0), 0)
                    : 0;
                reviewDone = Number((majorPages + minorPages + stationsPages).toFixed(1));
                if (reviewDone < 0) reviewDone = 0;
            }

            // 3.5 Calculate Today's Past Sessions
            const todayStr = new Date().toISOString().split('T')[0];
            const todaysSessions = history.filter(s =>
                new Date(s.date).toISOString().split('T')[0] === todayStr &&
                s.id !== editingSessionId
            );

            let pastHifz = 0;
            let pastReview = 0;
            todaysSessions.forEach(s => {
                const b = getSessionPagesBreakdown(s);
                pastHifz += b.hifzPages;
                pastReview += b.totalReviewPages;
            });

            const totalHifzToday = hifzDone + pastHifz;
            const totalReviewToday = reviewDone + pastReview;

            // 4. Compare Daily Goal
            // Evaluate against the student's daily target across all sessions done today.

            const hifzMet = (isKhatim || isQuranicDay || hifzTarget <= 0 || student?.isHifzLocked) ? true : (totalHifzToday >= hifzTarget);
            const reviewMet = (reviewTarget <= 0) ? true : (totalReviewToday >= reviewTarget);

            const isGoalAchieved = hifzMet && reviewMet;

            const sessionPayload = {
                id: editingSessionId,
                studentId,
                // Only send hifz data if (includesHifz) AND (not Khatim) AND (not a Quranic Day session)
                hifzSurah: (includesHifz && !isKhatim && !isQuranicDay) ? (editingSessionId && editingSessionData?.hifzSurah ? editingSessionData.hifzSurah : currentSurah?.name) : null,
                hifzFromPage: (includesHifz && !isKhatim && !isQuranicDay) ? parseInt(hifzFromPage) : null,
                hifzToPage: (includesHifz && !isKhatim && !isQuranicDay) ? parseInt(hifzToPage) : null,
                hifzFromAyah: (includesHifz && !isKhatim && !isQuranicDay) ? parseInt(hifzFromAyah) : null,
                hifzToAyah: (includesHifz && !isKhatim && !isQuranicDay) ? parseInt(hifzToAyah) : null,

                murajaahFromSurah: hasValidPrimaryMajor ? fromSurahName : null,
                murajaahFromAyah: hasValidPrimaryMajor ? parseInt(mFromAyah) : null,
                murajaahToSurah: hasValidPrimaryMajor ? toSurahName : null,
                murajaahToAyah: hasValidPrimaryMajor ? parseInt(mToAyah) : null,

                minorMurajaahFromSurah: hasValidMinor ? minorFromSurahName : null,
                minorMurajaahFromAyah: hasValidMinor ? parseInt(minorMFromAyah) : null,
                minorMurajaahToSurah: hasValidMinor ? minorToSurahName : null,
                minorMurajaahToAyah: hasValidMinor ? parseInt(minorMToAyah) : null,

                minorErrorsCount: hasValidMinor ? (parseInt(minorErrors) || 0) : 0,
                minorAlertsCount: hasValidMinor ? (parseInt(minorAlerts) || 0) : 0,
                minorCleanPagesCount: hasValidMinor ? (parseFloat(minorCleanPages) || 0) : 0,

                // Summary Stats (Total of Hifz + Murajaah)
                pagesCount: Number((reviewDone + (includesHifz ? hifzDone : 0)).toFixed(1)),
                resultString: `${(reviewDone + (includesHifz ? hifzDone : 0)).toFixed(1)} صفحة`,
                notes,
                errorsCount: hasValidPrimaryMajor ? (parseInt(errorsCount) || 0) : 0,
                alertsCount: hasValidPrimaryMajor ? (parseInt(alertsCount) || 0) : 0,
                cleanPagesCount: hasValidPrimaryMajor ? (parseFloat(cleanPagesCount) || 0) : 0,

                // Specific Breakdowns (kept for record)
                hifzErrors: (includesHifz && !isKhatim && !isQuranicDay) ? (parseInt(hifzErrors) || 0) : 0,
                hifzAlerts: (includesHifz && !isKhatim && !isQuranicDay) ? (parseInt(hifzAlerts) || 0) : 0,
                hifzCleanPages: (includesHifz && !isKhatim && !isQuranicDay) ? (parseFloat(hifzCleanPages) || 0) : 0,
                isFinishedSurah: includesHifz ? isFinishedSurah : false,
                isGoalAchieved,
                quranicEventId: isQuranicDaySession ? activeEvent?.id : null,
                sessionDate: sessionDate ? new Date(sessionDate).toISOString() : null,
                stations: normalizedStations
            };

            const isApprovingPending = Boolean(activePendingSessionId);
            const method = isApprovingPending ? 'POST' : (editingSessionId ? 'PUT' : 'POST');
            const endpoint = isApprovingPending
                ? '/api/self-recording'
                : (editingSessionId ? `/api/sessions/${editingSessionId}` : '/api/sessions');

            const requestBody = isApprovingPending
                ? {
                    action: 'APPROVE_SESSION',
                    pendingId: activePendingSessionId,
                    overridePayload: sessionPayload,
                    overrideMistakesPayload: pendingMushafMistakesRef.current
                }
                : sessionPayload;

            const response = await fetch(endpoint, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody)
            });

            if (response.ok) {
                const savedData = await response.json().catch(() => null);
                if (Array.isArray(savedData?.queueAffectedScopes) && savedData.queueAffectedScopes.length > 0) {
                    savedData.queueAffectedScopes.forEach(scopeId => {
                        setDoc(doc(db, 'recitation_queue_triggers', `halaqa_${scopeId}`), { updatedAt: serverTimestamp() }).catch(() => {});
                    });
                }

                // Persist any pending Interactive Mushaf mistakes now that the session is actually saved
                const pendingMistakePayloads = Object.entries(pendingMushafMistakesRef.current).filter(([modeKey]) => {
                    if (modeKey === 'HIFZ') return includesHifz && !isKhatim && !isQuranicDay;
                    if (modeKey === 'MURAJAAH') return includesReview && (murajaahType === 'MAJOR' || murajaahType === 'BOTH');
                    if (modeKey === 'MINOR_MURAJAAH') return includesReview && (murajaahType === 'MINOR' || murajaahType === 'BOTH');
                    if (modeKey.startsWith('STATION_')) return includesReview && extraStations.some(st => `STATION_${st.id}` === modeKey);
                    return true;
                });

                // Auto points & Mushaf mistakes are handled server-side inside /api/self-recording when approving a pending session
                if (!isApprovingPending && pendingMistakePayloads.length > 0) {
                    try {
                        const incrementedRanges = new Set();
                        for (const [, payload] of pendingMistakePayloads) {
                            const rangeKey = `${payload.studentId}:${payload.fromPage}-${payload.toPage}`;
                            if (!incrementedRanges.has(rangeKey) && payload.fromPage && payload.toPage) {
                                incrementedRanges.add(rangeKey);
                                await fetch('/api/mistakes', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                        action: 'INCREMENT_PASSES',
                                        studentId: payload.studentId,
                                        fromPage: payload.fromPage,
                                        toPage: payload.toPage
                                    })
                                });
                            }

                            const promises = [];
                            Object.values(payload.activeWordMarks || {}).forEach(mark => {
                                if (mark.status === 'CLEARED') {
                                    promises.push(
                                        fetch('/api/mistakes', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({
                                                action: 'DELETE',
                                                studentId: payload.studentId,
                                                teacherId: payload.teacherId,
                                                pageNumber: mark.pageNum,
                                                surahNumber: mark.word.surah,
                                                ayahNumber: mark.word.ayah,
                                                wordIndex: mark.word.word
                                            })
                                        })
                                    );
                                } else if (mark.status === 'ERROR' || mark.status === 'ALERT') {
                                    promises.push(
                                        fetch('/api/mistakes', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({
                                                action: 'UPSERT',
                                                studentId: payload.studentId,
                                                teacherId: payload.teacherId,
                                                pageNumber: mark.pageNum,
                                                surahNumber: mark.word.surah,
                                                ayahNumber: mark.word.ayah,
                                                wordIndex: mark.word.word,
                                                type: mark.status === 'ERROR' ? 'MISTAKE' : 'ALERT'
                                            })
                                        })
                                    );
                                }
                            });
                            await Promise.all(promises);
                        }
                    } catch (err) {
                        console.error('Failed to save mushaf mistakes:', err);
                    }
                    pendingMushafMistakesRef.current = {};
                }

                // Auto points logic
                if (!isApprovingPending && !editingSessionId && student?.halaqaId) {
                    try {
                        const settingsRes = await fetch(`/api/auto-points/settings?halaqaId=${student.halaqaId}`);
                        if (settingsRes.ok) {
                            const settings = await settingsRes.json();

                            if (settings.isActive) {
                                const autoPointsToCreate = [];

                                if (includesHifz && settings.hifzPoints !== 0 && hifzDone > 0) {
                                    autoPointsToCreate.push({
                                        studentId: parseInt(studentId),
                                        amount: settings.hifzPoints,
                                        reason: 'رصد آلي (حفظ جديد)',
                                        teacherId: user.id
                                    });
                                }
                                let finalMurajaahPoints = settings.murajaahPoints;
                                if (settings.doubleMurajaahIfHifzLocked && student?.isHifzLocked) {
                                    finalMurajaahPoints = finalMurajaahPoints * 2;
                                }

                                if (includesReview && finalMurajaahPoints !== 0 && reviewDone > 0) {
                                    autoPointsToCreate.push({
                                        studentId: parseInt(studentId),
                                        amount: finalMurajaahPoints,
                                        reason: 'رصد آلي (مراجعة)',
                                        teacherId: user.id
                                    });
                                }

                                if (autoPointsToCreate.length > 0) {
                                    await fetch('/api/auto-points', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ points: autoPointsToCreate })
                                    });
                                }
                            }
                        }
                    } catch (e) { console.error('Auto points error:', e); }
                }

                if (isApprovingPending) {
                    setStudentPendingSessions(prev => prev.filter(p => p.id !== activePendingSessionId));
                    setActivePendingSessionId(null);
                    pendingMushafMistakesRef.current = {};
                    pingSelfRecTrigger(savedData?.triggerKey, 'APPROVE', savedData?.studentId);
                    toast.success('تم تعديل واعتماد جلسة الطالب بنجاح');
                } else {
                    toast.success(editingSessionId ? 'تم تحديث التسميع بنجاح' : 'تم تسجيل التسميع بنجاح');
                }
                setNotes('');
                setHifzErrors(0);
                setHifzAlerts(0);
                setHifzCleanPages(0);
                setErrorsCount(0);
                setAlertsCount(0);
                setCleanPagesCount(0);
                setMinorErrors(0);
                setMinorAlerts(0);
                setMinorCleanPages(0);
                setExtraStations([]);
                setIsSessionActive(false);
                isLoadedFromPlanRef.current = false;
                setSessionType(null);
                setEditingSessionId(null);
                setManualHifzSurahId(null);

                fetchStudent();
                fetchHistory();
            } else {
                const errData = await response.json().catch(() => ({}));
                toast.error(errData?.error || 'حدث خطأ أثناء حفظ الجلسة');
            }
        } catch (error) {
            toast.error('خطأ في الحفظ');
        } finally {
            setSaving(false);
        }
    };

    const handleEditSession = (session) => {
        setEditingSessionId(session.id);
        setEditingSessionData(session);

        if (session.date) {
            const d = new Date(session.date);
            const tzOffset = d.getTimezoneOffset() * 60000;
            const localISOTime = (new Date(d - tzOffset)).toISOString().slice(0, 16);
            setSessionDate(localISOTime);
        }

        const loadedStations = parseSessionStations(session.stations);
        const hasMajorOrStations = Boolean(session.murajaahFromSurah) || loadedStations.length > 0;

        let sType = null;
        if (session.hifzSurah && (hasMajorOrStations || session.minorMurajaahFromSurah)) {
            sType = 'BOTH';
        } else if (session.hifzSurah) {
            sType = 'HIFZ';
        } else {
            sType = 'MURAJAAH';
        }
        setSessionType(sType);

        if (hasMajorOrStations && session.minorMurajaahFromSurah) {
            setMurajaahType('BOTH');
        } else if (session.minorMurajaahFromSurah) {
            setMurajaahType('MINOR');
        } else {
            setMurajaahType('MAJOR');
        }

        if (session.hifzSurah) {
            setHifzFromPage(session.hifzFromPage || '');
            setHifzToPage(session.hifzToPage || '');
            setHifzFromAyah(session.hifzFromAyah || 1);
            setHifzToAyah(session.hifzToAyah || 1);
            setHifzErrors(session.hifzErrors || 0);
            setHifzAlerts(session.hifzAlerts || 0);
            setHifzCleanPages(session.hifzCleanPages || 0);
        }

        if (session.murajaahFromSurah) {
            const fSurah = quranData.find(s => s.name === session.murajaahFromSurah);
            const tSurah = quranData.find(s => s.name === session.murajaahToSurah);
            setMFromSurah(fSurah?.id || 1);
            setMToSurah(tSurah?.id || 1);
            setMFromAyah(session.murajaahFromAyah || 1);
            setMToAyah(session.murajaahToAyah || 1);
            setErrorsCount(session.errorsCount || 0);
            setAlertsCount(session.alertsCount || 0);
            setCleanPagesCount(session.cleanPagesCount || 0);
        } else {
            setMFromSurah('');
            setMToSurah('');
            setMFromAyah('');
            setMToAyah('');
            setErrorsCount(0);
            setAlertsCount(0);
            setCleanPagesCount(0);
        }

        if (session.minorMurajaahFromSurah) {
            const fSurah = quranData.find(s => s.name === session.minorMurajaahFromSurah);
            const tSurah = quranData.find(s => s.name === session.minorMurajaahToSurah);
            setMinorMFromSurah(fSurah?.id || 1);
            setMinorMToSurah(tSurah?.id || 1);
            setMinorMFromAyah(session.minorMurajaahFromAyah || 1);
            setMinorMToAyah(session.minorMurajaahToAyah || 1);
            setMinorErrors(session.minorErrorsCount || 0);
            setMinorAlerts(session.minorAlertsCount || 0);
            setMinorCleanPages(session.minorCleanPagesCount || 0);
        } else {
            setMinorMFromSurah('');
            setMinorMToSurah('');
            setMinorMFromAyah('');
            setMinorMToAyah('');
            setMinorErrors(0);
            setMinorAlerts(0);
            setMinorCleanPages(0);
        }

        setExtraStations(loadedStations);

        setNotes(session.notes || '');
        setIsSessionActive(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const promptDeleteSession = (sessionId) => {
        setSessionToDelete(sessionId);
        setShowDeleteModal(true);
    };

    const handleDeleteSession = async () => {
        if (!sessionToDelete) return;

        try {
            const res = await fetch(`/api/sessions/${sessionToDelete}`, { method: 'DELETE' });
            if (res.ok) {
                toast.success('تم حذف الجلسة بنجاح');
                fetchHistory();
                fetchStudent();
            } else {
                toast.error('حدث خطأ أثناء الحذف');
            }
        } catch (error) {
            toast.error('حدث خطأ أثناء الحذف');
        } finally {
            setShowDeleteModal(false);
            setSessionToDelete(null);
        }
    };


    // Active Exam Logic
    const activeExam = null; // exams.find(e => e.status === 'PENDING' || e.status === 'SCHEDULED');

    // Filtered surahs for review
    const reviewableSurahs = quranData.filter(s => {
        if (!student) return false;

        // If Khatim, all surahs are available for review
        if (isKhatim) return true;

        // For non-Khatim students:
        // Include finished surahs, current Hifz surah, and any surah explicitly selected via the Mushaf
        return (
            s.id >= student.currentHifzSurahId ||
            s.id === Number(mFromSurah) ||
            s.id === Number(mToSurah) ||
            s.id === Number(minorMFromSurah) ||
            s.id === Number(minorMToSurah) ||
            extraStations.some(st => s.id === Number(st.fromSurah) || s.id === Number(st.toSurah))
        );
    });

    // Validating Murajaah Selection State
    useEffect(() => {
        if (reviewableSurahs.length > 0) {
            // If current selection is not in list, default to first item
            const isFromValid = reviewableSurahs.some(s => s.id === Number(mFromSurah));
            const isToValid = reviewableSurahs.some(s => s.id === Number(mToSurah));
            const isMinorFromValid = reviewableSurahs.some(s => s.id === Number(minorMFromSurah));
            const isMinorToValid = reviewableSurahs.some(s => s.id === Number(minorMToSurah));

            if (!isFromValid) {
                setMFromSurah(reviewableSurahs[0].id);
                // Also reset Ayah to 1 to avoid out of bounds
                setMFromAyah(1);
            }
            if (!isToValid) {
                setMToSurah(reviewableSurahs[0].id);
            }
            if (!isMinorFromValid) {
                setMinorMFromSurah(reviewableSurahs[0].id);
                setMinorMFromAyah(1);
            }
            if (!isMinorToValid) {
                setMinorMToSurah(reviewableSurahs[0].id);
            }
        }
    }, [reviewableSurahs, mFromSurah, mToSurah, minorMFromSurah, minorMToSurah]);



    const handleDelete = () => {
        setShowDeleteStudentModal(true);
    };

    const performDelete = async () => {
        setDeleting(true);
        try {
            const res = await fetch(`/api/students?id=${studentId}`, { method: 'DELETE' });
            if (res.ok) {
                toast.success('تم حذف الطالب بنجاح');
                setShowDeleteStudentModal(false);
                router.push('/teacher');
            } else {
                const data = await res.json().catch(() => ({}));
                toast.error(data.error || 'حدث خطأ أثناء الحذف');
            }
        } catch (error) {
            console.error(error);
            toast.error('حدث خطأ أثناء الحذف');
        } finally {
            setDeleting(false);
        }
    };

    if (loading && !student) return <LoadingScreen />;

    return (
        <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] font-noto rtl transition-colors duration-300" dir="rtl">
            <div>
                <Navbar
                    userType="teacher"
                    userName={user ? `أهلًا أستاذ ${getFirstName(user.name)} 👋` : 'أهلًا أستاذ 👋'}
                    onLogout={() => router.push('/login')}
                />
            </div>

            <main className="max-w-6xl mx-auto px-4 pt-28 pb-12">
                {/* Back Button */}
                <BackButton
                    href="/teacher"
                    text="عودة للقائمة الرئيسية"
                    className="mb-6"
                />

                {/* Actions */}
                <div className="flex flex-wrap justify-center md:justify-end gap-3 mb-4">
                    {isOwnSelfRecordStudent && (
                        <button
                            onClick={handleToggleStudentSelfRecord}
                            disabled={togglingSelfRecord}
                            className={`flex-1 min-w-[140px] justify-center px-4 py-2 rounded-xl font-bold transition-colors flex items-center gap-2 border ${
                                canSelfRecord
                                    ? 'bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 border-teal-300 dark:border-teal-700 hover:bg-teal-100'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                            }`}
                            title="السماح أو المنع للطالب من تسجيل تسميعه ذاتياً"
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            <span>{togglingSelfRecord ? 'جاري التحديث...' : (canSelfRecord ? 'التسجيل الذاتي: مفعّل' : 'تفعيل التسجيل الذاتي')}</span>
                        </button>
                    )}
                    <button
                        onClick={() => setShowEditModal(true)}
                        className="flex-1 min-w-[120px] justify-center px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl font-bold hover:bg-indigo-100 transition-colors flex items-center gap-2"
                    >
                        <span>✏️</span> تعديل
                    </button>
                    <button
                        onClick={handleDelete}
                        disabled={deleting}
                        className="flex-1 min-w-[120px] justify-center px-4 py-2 bg-red-50 text-red-600 rounded-xl font-bold hover:bg-red-100 transition-colors flex items-center gap-2 disabled:opacity-50"
                    >
                        <span>🗑️</span> {deleting ? 'جاري الحذف...' : 'حذف'}
                    </button>
                    <button
                        onClick={() => router.push(`/teacher/student/${student.id}/plan`)}
                        className="flex-1 min-w-[120px] justify-center px-4 py-2 bg-emerald-500 text-white rounded-xl font-bold hover:bg-emerald-600 transition-colors flex items-center gap-2 shadow-lg shadow-emerald-200 dark:shadow-none"
                    >
                        <span>📅</span> الخطة القرآنية
                    </button>
                    <button
                        onClick={() => router.push(`/teacher/student/${student.id}/report`)}
                        className="flex-1 min-w-[120px] justify-center px-4 py-2 bg-slate-800 dark:bg-slate-700 text-white rounded-xl font-bold hover:bg-slate-900 dark:hover:bg-slate-600 transition-colors flex items-center gap-2 shadow-lg shadow-slate-200 dark:shadow-none"
                    >
                        <span>🖨️</span> طباعة التقرير
                    </button>
                </div>

                {/* Header Card */}
                <div className="premium-glass rounded-[3rem] p-10 mb-10 relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-32 h-32 bg-emerald-50 rounded-full -translate-x-10 -translate-y-10 opacity-50"></div>

                    <div className="flex flex-col md:flex-row justify-between items-center gap-8 relative z-10">
                        <div className="flex items-center gap-8">
                            <div className="w-24 h-24 bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-[2rem] flex items-center justify-center text-4xl font-black shadow-lg shadow-emerald-200">
                                {student?.name?.charAt(0)}
                            </div>
                            <div>
                                <h1 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">{student?.name}</h1>
                                <div className="flex flex-wrap items-center gap-2 mt-2">
                                    {isKhatim ? (
                                        <span className="px-4 py-2 bg-gradient-to-r from-amber-400 to-yellow-400 text-amber-900 rounded-full text-sm font-black shadow-lg shadow-amber-200 flex items-center gap-2">
                                            <span>🏆</span>
                                            خاتم القرآن الكريم
                                        </span>
                                    ) : (
                                        <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-bold">
                                            المحفوظ: {latestHifzSurah}
                                        </span>
                                    )}
                                    <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">
                                        الخطة: {student?.reviewPlan}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex gap-6">
                            <div className="text-center bg-slate-50/80 dark:bg-slate-800/80 backdrop-blur-sm px-8 py-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
                                <span className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">إجمالي الأجزاء</span>
                                <span className="text-3xl font-black text-slate-700 dark:text-white">{isKhatim ? '30' : calculatedJuz}</span>
                                {!isKhatim && <span className="text-sm font-bold text-slate-400 dark:text-slate-500 mr-1">جزء</span>}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                    {/* Recording Form */}
                    <div className="lg:col-span-2 space-y-10">
                        {/* Pending Self-Recorded Sessions for this Student */}
                        {studentPendingSessions.length > 0 && (
                            <div className="premium-glass rounded-[2.5rem] p-6 sm:p-7 border border-amber-200/80 dark:border-slate-700/80 bg-amber-50/40 dark:bg-slate-900/60 space-y-4">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">
                                                جلسات مسجلة من الطالب بانتظار اعتمادك ({studentPendingSessions.length})
                                            </h3>
                                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                                يمكنك اعتمادها مباشرة أو تحميلها في النموذج لتعديلها قبل الاعتماد
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    {studentPendingSessions.map((ps) => {
                                        const p = ps.payload || {};
                                        const stList = parseSessionStations(p.stations);
                                        const primaryMajorP = p.murajaahFromSurah
                                            ? calculateRangePages(p.murajaahFromSurah, p.murajaahFromAyah || 1, p.murajaahToSurah || p.murajaahFromSurah, p.murajaahToAyah || 999)
                                            : 0;
                                        const stationsP = Number(stList.reduce((sum, st) => sum + (Number(st.pagesCount) || 0), 0).toFixed(1));
                                        const combinedMajorP = Number((primaryMajorP + stationsP).toFixed(1));
                                        const isBusy = approvingPendingId === ps.id;
                                        const todayRiyadh = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date());
                                        const targetDateOnly = p.sessionDateOnly || (p.sessionDate ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date(p.sessionDate)) : null);
                                        const isPastDay = Boolean(targetDateOnly && targetDateOnly < todayRiyadh);
                                        const sessionDayLabel = targetDateOnly
                                            ? formatHijri(`${targetDateOnly}T12:00:00`, 'noYear')
                                            : null;
                                        const formatListeners = (list) => (Array.isArray(list) ? list.map(l => l.type === 'TEACHER' ? `أ. ${l.name}` : `الطالب: ${l.name}`).join('، ') : '');
                                        return (
                                            <div key={ps.id} className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-sm space-y-3">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-black">
                                                            بانتظار الاعتماد • {p.pagesCount || 0} صفحة
                                                        </span>
                                                        {sessionDayLabel && (
                                                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-black inline-flex items-center gap-1 ${
                                                                isPastDay
                                                                    ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300'
                                                                    : 'bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-300'
                                                            }`}>
                                                                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                                </svg>
                                                                <span>يوم التسميع: {sessionDayLabel}</span>
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="text-xs font-medium text-slate-400">
                                                        {new Date(ps.createdAt).toLocaleString('ar-SA')}
                                                    </span>
                                                </div>

                                                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 space-y-1 bg-slate-50 dark:bg-slate-900/70 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700">
                                                    {p.recitedToTeacherName && (
                                                        <div className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5 pb-0.5">
                                                            <svg className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                            </svg>
                                                            <span>سمّع الحفظ عند: أ. {p.recitedToTeacherName}</span>
                                                        </div>
                                                    )}
                                                    {p.hifzSurah && (
                                                        <div className="text-emerald-700 dark:text-emerald-400">
                                                            حفظ جديد: سورة {p.hifzSurah} (ص {p.hifzFromPage}-{p.hifzToPage} / آية {p.hifzFromAyah}-{p.hifzToAyah}) • أخطاء: {p.hifzErrors || 0} • تنبيهات: {p.hifzAlerts || 0}
                                                        </div>
                                                    )}
                                                    {p.murajaahFromSurah && (
                                                        <div>
                                                            <div className="text-indigo-700 dark:text-indigo-400">
                                                                مراجعة كبرى: {p.murajaahFromSurah} ({p.murajaahFromAyah}) ← {p.murajaahToSurah} ({p.murajaahToAyah}) ({primaryMajorP} ص) • أخطاء: {p.errorsCount || 0} • تنبيهات: {p.alertsCount || 0}
                                                            </div>
                                                            {Array.isArray(p.majorReviewListeners) && p.majorReviewListeners.length > 0 && (
                                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 pr-2">
                                                                    سمّع عند: {formatListeners(p.majorReviewListeners)}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                    {p.minorMurajaahFromSurah && (
                                                        <div>
                                                            <div className="text-sky-700 dark:text-sky-400">
                                                                مراجعة صغرى: {p.minorMurajaahFromSurah} ({p.minorMurajaahFromAyah}) ← {p.minorMurajaahToSurah} ({p.minorMurajaahToAyah}) • أخطاء: {p.minorErrorsCount || 0} • تنبيهات: {p.minorAlertsCount || 0}
                                                            </div>
                                                            {Array.isArray(p.minorReviewListeners) && p.minorReviewListeners.length > 0 && (
                                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 pr-2">
                                                                    سمّع عند: {formatListeners(p.minorReviewListeners)}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                    {stList.map((st, idx) => (
                                                        <div key={idx}>
                                                            <div className="text-teal-700 dark:text-teal-400">
                                                                + محطة إضافية {stList.length > 1 ? idx + 1 : ''}: {st.fromSurahName} ({st.fromAyah}) ← {st.toSurahName} ({st.toAyah}) ({st.pagesCount} ص) • أخطاء: {st.errors || 0} • تنبيهات: {st.alerts || 0}
                                                            </div>
                                                            {Array.isArray(st.reviewListeners) && st.reviewListeners.length > 0 && (
                                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 pr-2">
                                                                    سمّع عند: {formatListeners(st.reviewListeners)}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}
                                                    {(!p.majorReviewListeners?.length && !p.minorReviewListeners?.length && !stList.some(s => s.reviewListeners?.length) && Array.isArray(p.reviewListeners) && p.reviewListeners.length > 0) && (
                                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                                            سمّع المراجعة عند: {formatListeners(p.reviewListeners)}
                                                        </div>
                                                    )}
                                                    {((p.murajaahFromSurah && stList.length > 0) || stList.length > 1) && (
                                                        <div className="text-[11px] font-black text-indigo-600 dark:text-indigo-300 pt-0.5">
                                                            إجمالي المراجعة الكبرى: {combinedMajorP} ص
                                                        </div>
                                                    )}
                                                    {p.notes && (
                                                        <div className="text-slate-400 italic pt-1">ملاحظة الطالب: &quot;{p.notes}&quot;</div>
                                                    )}
                                                </div>

                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => handleApprovePendingDirect(ps.id)}
                                                        className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                                                        </svg>
                                                        <span>{isBusy ? 'جاري الاعتماد...' : 'اعتماد مباشر'}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => loadPendingSessionIntoForm(ps)}
                                                        className="py-2.5 px-4 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 border border-indigo-200/70 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                        </svg>
                                                        <span>تعديل في النموذج</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => handleRejectPending(ps.id)}
                                                        className="py-2.5 px-4 bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 border border-rose-200/70 dark:border-rose-500/30 text-rose-600 dark:text-rose-300 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                                                        </svg>
                                                        <span>رفض</span>
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                        {!isSessionActive ? (
                            <div className="premium-glass rounded-[3rem] p-12 text-center relative overflow-hidden group">
                                <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-teal-500/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                <div className="relative z-10">
                                    <div className="text-6xl mb-6 transform group-hover:scale-110 transition-transform duration-500">📖</div>
                                    <h2 className="text-3xl font-black text-slate-800 dark:text-white mb-4">بدء جلسة جديدة</h2>
                                    <p className="text-slate-500 dark:text-slate-400 mb-8 max-w-md mx-auto leading-relaxed font-medium">
                                        &quot;خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ&quot;
                                        <br />
                                        <span className="text-xs text-slate-400">جاهز لتسجيل إنجاز الطالب لليوم؟</span>
                                    </p>
                                    <div className="flex flex-col gap-4">
                                        <button
                                            onClick={() => {
                                                if (isKhatim || isQuranicDaySession || student?.isHifzLocked) {
                                                    setSessionType('MURAJAAH');
                                                    setIsSessionActive(true);
                                                } else {
                                                    setShowTypeModal(true);
                                                }
                                            }}
                                            className="px-10 py-5 bg-slate-900 dark:bg-emerald-600 text-white rounded-2xl font-black text-xl shadow-2xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-3 mx-auto w-full max-w-sm"
                                        >
                                            <span>تسجيل تسميع اليوم</span>
                                            <span className="text-2xl">✨</span>
                                        </button>

                                        {((todayPlan && todayPlan.length > 0) || (missedPlans && missedPlans.length > 0)) && (
                                            <button
                                                onClick={() => {
                                                    if (missedPlans && missedPlans.length > 0) {
                                                        setShowMissedModal(true);
                                                    } else {
                                                        handleLoadTodayPlan();
                                                    }
                                                }}
                                                className="px-10 py-4 bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400 border-2 border-teal-500 rounded-2xl font-black text-lg shadow-lg hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-3 mx-auto w-full max-w-sm"
                                            >
                                                <span>تسميع الخطة المقررة لليوم</span>
                                                <span className="text-2xl">🚀</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <form onSubmit={handleSaveSession} className="premium-glass rounded-[2rem] sm:rounded-[3rem] p-4 sm:p-6 md:p-10 relative animate-in fade-in slide-in-from-bottom-4 duration-500">
                                {activePendingSessionId && (
                                    <div className="mb-6 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-center gap-3 text-amber-800 dark:text-amber-300 text-xs sm:text-sm font-black">
                                        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                        </svg>
                                        <span>أنت تراجع الآن جلسة مسجلة من الطالب — عند الحفظ سيتم اعتمادها وإدراجها في السجل</span>
                                    </div>
                                )}
                                <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-6 sm:mb-10">
                                    <h2 className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-white flex items-center gap-3 sm:gap-4">
                                        <span className="p-2 sm:p-3 bg-emerald-100 dark:bg-emerald-900/30 rounded-2xl">✍️</span>
                                        {sessionType === 'HIFZ' ? 'تسجيل حفظ جديد' : sessionType === 'MURAJAAH' ? 'تسجيل مراجعة' : 'تسجيل حفظ ومراجعة'}
                                    </h2>
                                    <div className="flex flex-col sm:flex-row w-full md:w-auto flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">

                                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 sm:p-2.5 bg-white dark:bg-slate-800 rounded-2xl border-2 border-emerald-100 dark:border-emerald-500/30 w-full sm:w-auto shadow-sm box-border">
                                            {/* Label Badge */}
                                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-100/80 dark:border-emerald-500/20 shrink-0 justify-center sm:justify-start">
                                                <span className="text-sm">📅</span>
                                                <label className="text-xs font-black text-emerald-800 dark:text-emerald-300 whitespace-nowrap">وقت التسميع</label>
                                            </div>

                                            {/* Date & Time Controls */}
                                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 sm:flex-none min-w-0">
                                                {/* Custom Platform Date Picker */}
                                                <div className="flex-1 sm:flex-none min-w-0">
                                                    <CustomDatePicker
                                                        value={sessionDate ? sessionDate.split('T')[0] : ''}
                                                        onChange={(newDate) => {
                                                            if (!newDate) return;
                                                            const currentTime = sessionDate && sessionDate.includes('T')
                                                                ? sessionDate.split('T')[1].slice(0, 5)
                                                                : new Date().toTimeString().slice(0, 5);
                                                            setSessionDate(`${newDate}T${currentTime}`);
                                                        }}
                                                        compact={true}
                                                        fullWidth={true}
                                                        className="w-full sm:w-auto bg-slate-50 dark:bg-slate-900/60 !border-slate-200/80 dark:!border-slate-700/80 hover:!border-emerald-400 dark:hover:!border-emerald-500 text-xs justify-between sm:justify-start"
                                                    />
                                                </div>

                                                {/* Custom Platform Time Picker */}
                                                <div className="flex-1 sm:flex-none min-w-0">
                                                    <CustomTimePicker
                                                        value={sessionDate && sessionDate.includes('T') ? sessionDate.split('T')[1].slice(0, 5) : ''}
                                                        onChange={(newTime) => {
                                                            if (!newTime) return;
                                                            const currentDate = sessionDate ? sessionDate.split('T')[0] : new Date().toISOString().split('T')[0];
                                                            setSessionDate(`${currentDate}T${newTime}`);
                                                        }}
                                                        compact={true}
                                                        fullWidth={true}
                                                        className="w-full sm:w-auto bg-slate-50 dark:bg-slate-900/60 !border-slate-200/80 dark:!border-slate-700/80 hover:!border-emerald-400 dark:hover:!border-emerald-500 text-xs justify-between sm:justify-start"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowCancelModal(true)}
                                            className="w-full sm:w-auto px-4 py-3 sm:py-3.5 bg-red-50 dark:bg-red-900/20 text-red-500 dark:text-red-400 rounded-xl text-xs font-black hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors border border-transparent hover:border-red-100 dark:hover:border-red-800 text-center"
                                        >
                                            إلغاء التسجيل ✕
                                        </button>
                                    </div>
                                </div>




                                {/* Quranic Day Active Banner/Toggle */}
                                {activeEvent && isQuranicDaySession && (
                                    <div className="mb-8 p-6 rounded-[2rem] border-2 bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-800 shadow-lg shadow-amber-100 dark:shadow-none flex justify-between items-center animate-pulse-slow">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl bg-amber-100 dark:bg-amber-900/30">🏆</div>
                                            <div>
                                                <div className="font-black text-amber-900 dark:text-amber-200 leading-tight">دورة الأيام القرآنية: {activeEvent.name}</div>
                                                <div className="text-xs font-bold text-amber-600 dark:text-amber-400">هذا الطالب مسند إليك في هذه الدورة. سيتم احتساب الجلسة في الإحصائيات.</div>
                                            </div>
                                        </div>
                                        <div className="bg-amber-500 dark:bg-amber-600 text-white px-4 py-2 rounded-xl text-xs font-black shadow-sm">
                                            تسجيل معتمد
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-10">
                                    {/* Premium Quality Warning Banner (Glassmorphism) */}
                                    {(student?.halaqa?.maxErrors != null || student?.halaqa?.maxAlerts != null) && (
                                        <div className="mb-8 p-5 rounded-[2rem] bg-white/40 dark:bg-slate-950/40 backdrop-blur-2xl border border-white/20 dark:border-slate-800/50 shadow-2xl shadow-slate-200/50 dark:shadow-none overflow-hidden relative group transition-all duration-500 hover:scale-[1.01]">
                                            {/* Decorative Glows */}
                                            <div className="absolute -top-12 -right-12 w-32 h-32 bg-red-500/10 dark:bg-red-500/20 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-1000"></div>
                                            <div className="absolute -bottom-12 -left-12 w-24 h-24 bg-amber-500/10 dark:bg-amber-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-1000"></div>

                                            <div className="flex items-center gap-5 relative z-10">
                                                <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-amber-500 text-white rounded-2xl flex items-center justify-center text-xl shadow-lg shadow-red-500/20 animate-pulse-slow">
                                                    ⚠️
                                                </div>
                                                <div className="flex-1 text-right">
                                                    <div className="text-sm sm:text-base font-black text-slate-800 dark:text-white leading-tight mb-1">
                                                        معيار جودة الجلسة والتقييم
                                                    </div>
                                                    <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 leading-relaxed uppercase tracking-wide">
                                                        &quot;الصفحة الواحدة مسموح فيها
                                                        {student.halaqa.maxErrors != null ? ` ${student.halaqa.maxErrors} أخطاء ` : ''}
                                                        {(student.halaqa.maxErrors != null && student.halaqa.maxAlerts != null) ? ' و ' : ''}
                                                        {student.halaqa.maxAlerts != null ? ` ${student.halaqa.maxAlerts} تنبيهات ` : ''}&quot;
                                                        <span className="text-red-500 dark:text-red-400 font-black mr-1">- غير ذلك يرجع الطالب -</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                    {/* Hifz Section - Logic Refined */}
                                    {(() => {
                                        // If student is Khatim, show congrats
                                        if (isKhatim) return (
                                            <div className="p-8 bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20 rounded-[2.5rem] border-2 border-amber-200 dark:border-amber-800 shadow-inner animate-in zoom-in duration-500">
                                                <div className="text-center">
                                                    <div className="text-6xl mb-4">🎉</div>
                                                    <h3 className="text-2xl font-black text-amber-800 dark:text-amber-200 mb-2">مبارك! الطالب خاتم للقرآن الكريم</h3>
                                                    <p className="text-amber-600 dark:text-amber-400 font-bold">اتم الطالب حفظ كتاب الله كاملاً - ينتقل الآن لمرحلة التثبيت والمراجعة المكثفة</p>
                                                </div>
                                            </div>
                                        );

                                        // If student Hifz is manually locked
                                        if (student?.isHifzLocked) return (
                                            <div className="p-5 mb-6 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl border border-blue-200 dark:border-blue-800 shadow-sm flex items-center gap-4">
                                                <div className="text-3xl bg-white/50 dark:bg-black/20 p-3 rounded-xl">⏸️</div>
                                                <div>
                                                    <h3 className="text-lg font-black text-blue-800 dark:text-blue-200">الحفظ الجديد متوقف مؤقتاً</h3>
                                                    <p className="text-sm text-blue-600 dark:text-blue-400 font-bold mt-1">يتم التركيز حالياً على المراجعة وتثبيت المحفوظ السابق للطالب.</p>
                                                </div>
                                            </div>
                                        );

                                        // If Quranic Day is active, show banner
                                        if (isQuranicDaySession) return (
                                            <div className="p-8 bg-gradient-to-br from-indigo-50 to-amber-50 dark:from-indigo-900/20 dark:to-amber-900/20 rounded-[2.5rem] border-2 border-amber-200 dark:border-amber-800 shadow-inner">
                                                <div className="text-center">
                                                    <div className="text-6xl mb-4">🛡️</div>
                                                    <h3 className="text-2xl font-black text-amber-800 dark:text-amber-200 mb-2">وضع الأيام القرآنية نشط</h3>
                                                    <p className="text-amber-600 dark:text-amber-400 font-bold">تم قفل قسم الحفظ - التركيز الآن على المراجعة المكثفة فقط</p>
                                                </div>
                                            </div>
                                        );

                                        // If Session is Review Only, and not specialized mode, don't show Hifz block at all
                                        if (sessionType === 'MURAJAAH' && !isKhatim && !isQuranicDaySession && !student?.isHifzLocked) return null;

                                        // If we are in Hifz or Both mode, show the form
                                        if (sessionType === 'HIFZ' || sessionType === 'BOTH') {
                                            if (activeExam) return (
                                                <div className="p-8 bg-indigo-50 rounded-[2.5rem] border-2 border-indigo-200 shadow-inner">
                                                    <div className="text-center">
                                                        <div className="text-6xl mb-4">🛑</div>
                                                        <h3 className="text-2xl font-black text-indigo-900 mb-2">محطة اختبار: {activeExam.stationName}</h3>
                                                        {/* Rest of Exam Logic remains same... */}
                                                        {activeExam.status === 'PENDING' ? (
                                                            <div className="mt-4">
                                                                <p className="text-indigo-700 font-bold mb-4">الطالب مرشح لهذا الاختبار. يجب تأكيد الموعد للمتابعة.</p>
                                                                <button type="button" onClick={() => { setSelectedExam(activeExam); setExamDate(new Date().toISOString().split('T')[0]); setExamTime(''); setShowExamModal(true); }} className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all">📅 اعتماد وتحديد موعد</button>
                                                            </div>
                                                        ) : (
                                                            <div className="mt-4">
                                                                <p className="text-indigo-700 font-bold mb-2">تم تحديد موعد الاختبار:</p>
                                                                <div className="inline-block bg-white px-6 py-3 rounded-xl shadow-sm mb-4"><div className="font-black text-indigo-900">{new Date(activeExam.examDate).toLocaleDateString('ar-SA')}</div><div className="text-indigo-500 font-bold text-sm">{activeExam.examTime}</div></div>
                                                                <div className="flex justify-center gap-3">
                                                                    <button type="button" onClick={() => handleCompleteExam(activeExam.id)} className="px-6 py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all">✅ تم اجتياز الاختبار</button>
                                                                    <button type="button" onClick={() => { setSelectedExam(activeExam); setExamDate(activeExam.examDate ? new Date(activeExam.examDate).toISOString().split('T')[0] : ''); setExamTime(activeExam.examTime || ''); setShowExamModal(true); }} className="px-6 py-3 bg-white text-indigo-600 border border-indigo-100 rounded-xl font-bold hover:bg-indigo-50 transition-all">✏️ تعديل الموعد</button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );

                                            return (
                                                <div className="p-8 bg-emerald-50/50 dark:bg-emerald-900/20 rounded-[2.5rem] border border-emerald-100 dark:border-emerald-800 shadow-inner">
                                                    <div className="flex flex-col sm:flex-row sm:justify-between items-start sm:items-center gap-4 mb-6">
                                                        <div className="flex flex-wrap items-center gap-3">
                                                            <span className="w-3 h-3 bg-emerald-500 rounded-full shadow-lg shadow-emerald-200 dark:shadow-none"></span>
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="text-emerald-800 dark:text-emerald-400 font-black text-xl">الحفظ الجديد:</span>
                                                                <div className="relative inline-block text-right ml-2" dir="rtl">
                                                                    {/* Trigger Button */}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setIsSurahDropdownOpen(!isSurahDropdownOpen)}
                                                                        className="flex items-center gap-2 pl-9 pr-4 py-1.5 bg-emerald-100/60 dark:bg-emerald-950/60 hover:bg-emerald-200/60 dark:hover:bg-emerald-900/60 border border-emerald-300/30 dark:border-emerald-800/30 rounded-2xl outline-none text-emerald-800 dark:text-emerald-300 font-black text-lg cursor-pointer transition-all shadow-sm"
                                                                    >
                                                                        <span>سورة {currentHifzSurah?.name || 'الفاتحة'}</span>
                                                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-600 dark:text-emerald-400 pointer-events-none text-[10px]">▼</span>
                                                                    </button>

                                                                    {/* Dropdown Menu */}
                                                                    {isSurahDropdownOpen && (
                                                                        <>
                                                                            {/* Backdrop */}
                                                                            <div className="fixed inset-0 z-40" onClick={() => setIsSurahDropdownOpen(false)} />

                                                                            {/* Options Box */}
                                                                            <div className="absolute z-50 right-0 mt-2 w-64 max-h-80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-emerald-100/50 dark:border-emerald-900/50 rounded-2xl shadow-2xl overflow-hidden flex flex-col transition-all duration-200 origin-top-right">
                                                                                {/* Search Input */}
                                                                                <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50">
                                                                                    <input
                                                                                        type="text"
                                                                                        placeholder="🔍 ابحث عن سورة..."
                                                                                        value={surahSearchQuery}
                                                                                        onChange={(e) => setSurahSearchQuery(e.target.value)}
                                                                                        className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-emerald-500 font-bold dark:text-white"
                                                                                        autoFocus
                                                                                    />
                                                                                </div>

                                                                                {/* Surah List */}
                                                                                <div className="overflow-y-auto flex-1 py-1 max-h-60 custom-scrollbar">
                                                                                    {quranData
                                                                                        .filter(s => s.name.includes(surahSearchQuery))
                                                                                        .map(s => (
                                                                                            <button
                                                                                                key={s.id}
                                                                                                type="button"
                                                                                                onClick={() => {
                                                                                                    setManualHifzSurahId(s.id);
                                                                                                    userEditedAyahRef.current = false;
                                                                                                    setIsSurahDropdownOpen(false);
                                                                                                    setSurahSearchQuery('');
                                                                                                }}
                                                                                                className={`w-full text-right px-4 py-2 text-sm font-bold transition-all flex justify-between items-center ${currentHifzSurah?.id === s.id
                                                                                                    ? 'bg-emerald-500 text-white'
                                                                                                    : 'text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/30'
                                                                                                    }`}
                                                                                            >
                                                                                                <span>سورة {s.name}</span>
                                                                                                <span className={`text-[10px] ${currentHifzSurah?.id === s.id ? 'text-white' : 'text-slate-400'}`}>
                                                                                                    {s.id}
                                                                                                </span>
                                                                                            </button>
                                                                                        ))
                                                                                    }
                                                                                    {quranData.filter(s => s.name.includes(surahSearchQuery)).length === 0 && (
                                                                                        <div className="text-center py-4 text-xs font-bold text-slate-400">لا توجد نتائج</div>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        </>
                                                                    )}
                                                                </div>

                                                                <div className="group relative inline-block">
                                                                    <span className="inline-flex justify-center items-center w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 text-xs font-bold cursor-help transition-all hover:bg-emerald-200 dark:hover:bg-emerald-900">ℹ</span>
                                                                    <div className="absolute z-50 bottom-full right-1/2 translate-x-1/2 mb-2 w-72 p-3 bg-slate-900 text-white text-xs rounded-xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 font-medium leading-relaxed pointer-events-none">
                                                                        <div className="font-bold mb-1 text-emerald-400">💡 تنبيه للمعلم:</div>
                                                                        قد يضطر المعلم أحياناً إلى تعديل السورة يدوياً إذا كان الطالب قد أتم تسميع السورة المقترحة مسبقاً (مثل عرض سورة مريم بينما أتم الطالب تسميعها). يمكنك دائماً تغيير السورة من القائمة المنسدلة لإعادة محاذاة مسار الحفظ بشكل تلقائي.
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className="text-xs font-bold text-emerald-600 bg-emerald-100 px-3 py-1 rounded-full">
                                                                صفحات السورة: {allowedPages[0]} - {allowedPages[allowedPages.length - 1]}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                        <div>
                                                            <label className="block text-xs font-bold text-emerald-600 mb-2 mr-2">من الصفحة</label>
                                                            <div className="flex gap-2">
                                                                <div className="relative w-2/3" dir="rtl">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setIsHifzFromPageDropdownOpen(!isHifzFromPageDropdownOpen)}
                                                                        className="w-full flex justify-between items-center px-4 py-4 premium-glass border-2 border-transparent focus:border-emerald-500 rounded-2xl outline-none transition-all font-bold dark:text-white text-right shadow-sm hover:bg-white/10 dark:hover:bg-slate-800/10"
                                                                    >
                                                                        <span>صفحة {hifzFromPage || '---'}</span>
                                                                        <span className="text-emerald-600 dark:text-emerald-400 text-xs">▼</span>
                                                                    </button>

                                                                    {isHifzFromPageDropdownOpen && (
                                                                        <>
                                                                            <div className="fixed inset-0 z-40" onClick={() => setIsHifzFromPageDropdownOpen(false)} />
                                                                            <div className="absolute z-50 right-0 left-0 mt-2 max-h-60 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-emerald-100/50 dark:border-emerald-900/50 rounded-2xl shadow-2xl overflow-y-auto py-1 custom-scrollbar">
                                                                                {allowedPages.map(p => (
                                                                                    <button
                                                                                        key={p}
                                                                                        type="button"
                                                                                        onClick={() => {
                                                                                            setHifzFromPage(p);
                                                                                            userEditedAyahRef.current = false;
                                                                                            setIsHifzFromPageDropdownOpen(false);
                                                                                            if (pageAyahMap && pageAyahMap[p] && currentHifzSurah) {
                                                                                                const pageData = pageAyahMap[p][currentHifzSurah.id];
                                                                                                if (pageData && pageData.start) setHifzFromAyah(pageData.start);
                                                                                            }
                                                                                        }}
                                                                                        className={`w-full text-right px-4 py-3 text-sm font-bold transition-all ${hifzFromPage === p
                                                                                            ? 'bg-emerald-500 text-white'
                                                                                            : 'text-slate-700 dark:text-slate-300 hover:bg-emerald-50/50 dark:hover:bg-emerald-900/20'
                                                                                            }`}
                                                                                    >
                                                                                        صفحة {p}
                                                                                    </button>
                                                                                ))}
                                                                            </div>
                                                                        </>
                                                                    )}
                                                                </div>
                                                                <div className="w-1/3 relative">
                                                                    <span className="absolute -top-6 right-0 text-[10px] text-emerald-400 font-bold">آية</span>
                                                                    <input 
                                                                        type="number" 
                                                                        value={hifzFromAyah === '' ? '' : hifzFromAyah} 
                                                                        min="1" 
                                                                        max={currentHifzSurah?.ayahs} 
                                                                        onFocus={(e) => e.target.select()} 
                                                                        onChange={e => { 
                                                                            userEditedAyahRef.current = true; 
                                                                            const val = e.target.value; 
                                                                            if (val === '') {
                                                                                setHifzFromAyah(''); 
                                                                            } else { 
                                                                                const parsed = parseInt(val); 
                                                                                const max = currentHifzSurah?.ayahs || 286; 
                                                                                const actual = parsed > max ? max : (parsed < 1 ? 1 : parsed);
                                                                                setHifzFromAyah(actual); 
                                                                                if (currentHifzSurah) {
                                                                                    const autoPage = getPageForAyah(currentHifzSurah.id, actual);
                                                                                    if (autoPage) setHifzFromPage(autoPage);
                                                                                }
                                                                            } 
                                                                        }} 
                                                                        className="w-full px-4 py-4 premium-glass border-2 border-transparent focus:border-emerald-500 rounded-2xl outline-none font-bold text-center dark:text-white" 
                                                                        placeholder="آية" 
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label className="block text-xs font-bold text-emerald-600 mb-2 mr-2">إلى الصفحة</label>
                                                            <div className="flex gap-2">
                                                                <div className="relative w-2/3" dir="rtl">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setIsHifzToPageDropdownOpen(!isHifzToPageDropdownOpen)}
                                                                        className="w-full flex justify-between items-center px-4 py-4 premium-glass border-2 border-transparent focus:border-emerald-500 rounded-2xl outline-none transition-all font-bold dark:text-white text-right shadow-sm hover:bg-white/10 dark:hover:bg-slate-800/10"
                                                                    >
                                                                        <span>صفحة {hifzToPage || '---'}</span>
                                                                        <span className="text-emerald-600 dark:text-emerald-400 text-xs">▼</span>
                                                                    </button>

                                                                    {isHifzToPageDropdownOpen && (
                                                                        <>
                                                                            <div className="fixed inset-0 z-40" onClick={() => setIsHifzToPageDropdownOpen(false)} />
                                                                            <div className="absolute z-50 right-0 left-0 mt-2 max-h-60 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-emerald-100/50 dark:border-emerald-900/50 rounded-2xl shadow-2xl overflow-y-auto py-1 custom-scrollbar">
                                                                                {allowedPages.map(p => (
                                                                                    <button
                                                                                        key={p}
                                                                                        type="button"
                                                                                        onClick={() => {
                                                                                            setHifzToPage(p);
                                                                                            userEditedAyahRef.current = false;
                                                                                            setIsHifzToPageDropdownOpen(false);
                                                                                            if (pageAyahMap && pageAyahMap[p] && currentHifzSurah) {
                                                                                                const pageData = pageAyahMap[p][currentHifzSurah.id];
                                                                                                if (pageData) {
                                                                                                    const endAyah = (typeof pageData === 'object') ? pageData.end : pageData;
                                                                                                    if (endAyah) setHifzToAyah(endAyah);
                                                                                                }
                                                                                            }
                                                                                        }}
                                                                                        className={`w-full text-right px-4 py-3 text-sm font-bold transition-all ${hifzToPage === p
                                                                                            ? 'bg-emerald-500 text-white'
                                                                                            : 'text-slate-700 dark:text-slate-300 hover:bg-emerald-50/50 dark:hover:bg-emerald-900/20'
                                                                                            }`}
                                                                                    >
                                                                                        صفحة {p}
                                                                                    </button>
                                                                                ))}
                                                                            </div>
                                                                        </>
                                                                    )}
                                                                </div>
                                                                <div className="w-1/3 relative">
                                                                    <span className="absolute -top-6 right-0 text-[10px] text-emerald-400 font-bold">آية</span>
                                                                    <input 
                                                                        type="number" 
                                                                        value={hifzToAyah === '' ? '' : hifzToAyah} 
                                                                        min="1" 
                                                                        max={currentHifzSurah?.ayahs} 
                                                                        onFocus={(e) => e.target.select()} 
                                                                        onChange={e => { 
                                                                            userEditedAyahRef.current = true; 
                                                                            const val = e.target.value; 
                                                                            if (val === '') {
                                                                                setHifzToAyah(''); 
                                                                            } else { 
                                                                                const parsed = parseInt(val); 
                                                                                const max = currentHifzSurah?.ayahs || 286; 
                                                                                const actual = parsed > max ? max : (parsed < 1 ? 1 : parsed);
                                                                                setHifzToAyah(actual); 
                                                                                if (currentHifzSurah) {
                                                                                    const autoPage = getPageForAyah(currentHifzSurah.id, actual);
                                                                                    if (autoPage) setHifzToPage(autoPage);
                                                                                }
                                                                            } 
                                                                        }} 
                                                                        className="w-full px-4 py-4 premium-glass border-2 border-transparent focus:border-emerald-500 rounded-2xl outline-none font-bold text-center dark:text-white" 
                                                                        placeholder="آية" 
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
                                                        <div>
                                                            <label className="block text-xs font-bold text-red-600 mb-2 mr-2">عدد أخطاء الحفظ</label>
                                                            <input
                                                                type="number"
                                                                value={hifzErrors === '' ? '' : hifzErrors} onFocus={() => hifzErrors === 0 && setHifzErrors('')} onBlur={() => hifzErrors === '' && setHifzErrors(0)}
                                                                onChange={e => {
                                                                    const val = e.target.value;
                                                                    if (val === '') setHifzErrors('');
                                                                    else setHifzErrors(Math.max(0, parseFloat(val) || 0));
                                                                }}
                                                                min="0"
                                                                className="w-full px-6 py-4 premium-glass border-2 border-transparent focus:border-red-400 rounded-2xl outline-none transition-all font-bold text-lg dark:text-white"
                                                                placeholder="0"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-xs font-bold text-orange-600 mb-2 mr-2">عدد تنبيهات الحفظ</label>
                                                            <input
                                                                type="number"
                                                                value={hifzAlerts === '' ? '' : hifzAlerts} onFocus={() => hifzAlerts === 0 && setHifzAlerts('')} onBlur={() => hifzAlerts === '' && setHifzAlerts(0)}
                                                                onChange={e => {
                                                                    const val = e.target.value;
                                                                    if (val === '') setHifzAlerts('');
                                                                    else setHifzAlerts(Math.max(0, parseFloat(val) || 0));
                                                                }}
                                                                min="0"
                                                                className="w-full px-6 py-4 premium-glass border-2 border-transparent focus:border-orange-400 rounded-2xl outline-none transition-all font-bold text-lg dark:text-white"
                                                                placeholder="0"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-xs font-bold text-emerald-600 mb-2 mr-2">صفحات نقية</label>
                                                            <input
                                                                type="number"
                                                                step="0.1"
                                                                value={hifzCleanPages === '' ? '' : hifzCleanPages} onFocus={() => hifzCleanPages === 0 && setHifzCleanPages('')} onBlur={() => hifzCleanPages === '' && setHifzCleanPages(0)}
                                                                onChange={e => {
                                                                    const val = e.target.value;
                                                                    if (val === '') setHifzCleanPages('');
                                                                    else setHifzCleanPages(Math.max(0, parseFloat(val) || 0));
                                                                }}
                                                                min="0"
                                                                className="w-full px-6 py-4 premium-glass border-2 border-transparent focus:border-emerald-400 rounded-2xl outline-none transition-all font-bold text-lg dark:text-white"
                                                                placeholder="0"
                                                            />
                                                        </div>
                                                    </div>

                                                    {sessionType === 'BOTH' && (
                                                        <div className="mt-8 flex justify-center border-t border-emerald-100 dark:border-emerald-800/50 pt-6">
                                                            <button
                                                                type="button"
                                                                onClick={() => setSessionType('MURAJAAH')}
                                                                className="px-6 py-2 bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-900/30 dark:hover:bg-red-900/50 dark:text-red-400 text-sm font-bold rounded-xl transition-all border border-red-200 dark:border-red-800/50 shadow-sm"
                                                                title="إزالة قسم الحفظ من هذه الجلسة"
                                                            >
                                                                إلغاء قسم الحفظ لهذه الجلسة ✕
                                                            </button>
                                                        </div>
                                                    )}

                                                </div>
                                            );
                                        }

                                        return null;
                                    })()}

                                    {/* Review Section - Hidden if mode is HIFZ only (and student is not Khatim/QuranicDay) */}
                                    {(sessionType === 'MURAJAAH' || sessionType === 'BOTH' || isKhatim || isQuranicDaySession) && (
                                        <div className="p-8 bg-indigo-50/50 dark:bg-indigo-900/20 rounded-[2.5rem] border border-indigo-100 dark:border-indigo-800 shadow-inner">
                                            {(() => {
                                                const pastReview = getPastReviewToday();
                                                if (pastReview > 0) {
                                                    let target = getMurajaahTargetPages(student?.reviewPlan);
                                                    const isCustomPlan = student?.reviewPlan && !['10', '20', '40', '60'].includes(student.reviewPlan);
                                                    if (isQuranicDaySession && !isCustomPlan) {
                                                        const count = Math.min(30, Math.max(0, student?.juzCount || 0));
                                                        if (count > 0) {
                                                            const juzStartPages = [
                                                                0, 1, 22, 42, 62, 82, 102, 122, 142, 162, 182,
                                                                202, 222, 242, 262, 282, 302, 322, 342, 362, 382,
                                                                402, 422, 442, 462, 482, 502, 522, 542, 562, 582
                                                            ];
                                                            const startJuzIndex = 31 - count;
                                                            const startPage = juzStartPages[startJuzIndex];
                                                            target = (604 - startPage + 1);
                                                        } else {
                                                            target = 20;
                                                        }
                                                    }
                                                    const remaining = Number((Math.max(0, target - pastReview)).toFixed(1));
                                                    return (
                                                        <div className="mb-6 p-5 bg-white/40 dark:bg-slate-950/40 backdrop-blur-2xl border border-white/20 dark:border-slate-800/50 rounded-2xl flex items-center gap-3 text-indigo-900 dark:text-indigo-200 text-sm font-bold shadow-md animate-in fade-in duration-300">
                                                            <span className="text-xl">📊</span>
                                                            <span>
                                                                أنجز الطالب {pastReview} صفحة مراجعة اليوم.
                                                                {remaining > 0 ? (
                                                                    <span> متبقي له <span className="text-indigo-600 dark:text-indigo-400 font-black text-base">{remaining}</span> صفحات لإكمال ورده اليومي ({target} صفحة).</span>
                                                                ) : (
                                                                    <span> أتم الطالب ورده اليومي بالكامل ({target} صفحة) ✅</span>
                                                                )}
                                                            </span>
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            })()}
                                            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
                                                <div className="flex flex-wrap items-center gap-4 justify-between sm:justify-start w-full sm:w-auto">
                                                    <h3 className="text-indigo-800 dark:text-indigo-400 font-black text-xl flex items-center gap-3">
                                                        <span className="w-3 h-3 bg-indigo-500 rounded-full shadow-lg shadow-indigo-200 dark:shadow-none"></span>
                                                        المراجعة
                                                    </h3>
                                                    <div className="group relative">
                                                        <div className="w-6 h-6 flex items-center justify-center rounded-full bg-slate-800 dark:bg-white text-white dark:text-slate-900 cursor-help text-[10px] font-black transition-all hover:scale-110 shadow-lg border border-white/20 dark:border-slate-200">
                                                            i
                                                        </div>
                                                        {/* Tooltip */}
                                                        <div className="absolute bottom-full right-0 mb-3 w-80 p-5 bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-indigo-100 dark:border-indigo-700 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 transform translate-y-2 group-hover:translate-y-0">
                                                            <div className="text-indigo-600 dark:text-indigo-400 font-black text-sm mb-2 flex items-center gap-2">
                                                                <span>ℹ️</span> تنبيه هام للمُعلم
                                                            </div>
                                                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-bold">
                                                                يتم تسجيل المراجعة عادةً <span className="text-indigo-600 dark:text-indigo-400 underline underline-offset-4 decoration-2">نزولاً</span> (من أول آية إلى آخر آية في المصحف).
                                                                <br /><br />
                                                                أما إذا كانت مراجعة الطالب <span className="text-indigo-600 dark:text-indigo-400 underline underline-offset-4 decoration-2">تصاعدية</span>، فيجب تسجيلها من (آخر آية) إلى (أول آية).
                                                                <br /><br />
                                                                <span className="text-amber-500 bg-amber-50 dark:bg-amber-900/20 px-2 py-1 rounded-lg">⚠️ ملاحظة:</span> مراعاة الاتجاه ضروري جداً لضمان دقة حساب عدد الصفحات في التقرير.
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                                {!isQuranicDaySession && (
                                                    <div className="flex w-full sm:w-auto bg-indigo-100/50 dark:bg-indigo-900/40 rounded-xl p-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => setMurajaahType('MAJOR')}
                                                            className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-xs font-bold transition-all text-center ${murajaahType === 'MAJOR' ? 'bg-indigo-500 text-white shadow-md' : 'text-indigo-600 dark:text-indigo-300 hover:bg-indigo-200/50'}`}
                                                        >
                                                            كبرى
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setMurajaahType('MINOR')}
                                                            className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-xs font-bold transition-all text-center ${murajaahType === 'MINOR' ? 'bg-indigo-500 text-white shadow-md' : 'text-indigo-600 dark:text-indigo-300 hover:bg-indigo-200/50'}`}
                                                        >
                                                            صغرى
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setMurajaahType('BOTH')}
                                                            className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-xs font-bold transition-all text-center ${murajaahType === 'BOTH' ? 'bg-indigo-500 text-white shadow-md' : 'text-indigo-600 dark:text-indigo-300 hover:bg-indigo-200/50'}`}
                                                        >
                                                            كلاهما
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="space-y-8">
                                                {reviewableSurahs.length > 0 ? (
                                                    <>
                                                        {(isQuranicDaySession || murajaahType === 'MAJOR' || murajaahType === 'BOTH') && (
                                                            <div className="p-4 premium-glass rounded-2xl border border-indigo-100 dark:border-indigo-800 shadow-sm">
                                                                <h4 className="text-sm font-black text-indigo-500 mb-4 px-2">{isQuranicDaySession ? 'المراجعة' : 'المراجعة الكبرى'}</h4>
                                                                {/* From Section */}
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-indigo-400 mb-2 mr-2">من سورة</label>
                                                                        <select
                                                                            value={mFromSurah || ''}
                                                                            onChange={e => setMFromSurah(e.target.value === '' ? '' : parseInt(e.target.value))}
                                                                            className="w-full px-6 py-4 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-400 rounded-2xl outline-none transition-all font-bold dark:text-white"
                                                                        >
                                                                            <option value="" className="text-slate-500 dark:bg-slate-900">بدون مراجعة كبرى أساسية (اكتفاء بالمحطات)</option>
                                                                            {reviewableSurahs.map(s => <option key={s.id} value={s.id} className="text-slate-900 dark:text-white dark:bg-slate-900">{s.name}</option>)}
                                                                        </select>
                                                                    </div>
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-indigo-400 mb-2 mr-2">من آية</label>
                                                                        <input
                                                                            type="number"
                                                                            value={mFromAyah}
                                                                            min="1"
                                                                            max={quranData.find(s => s.id === mFromSurah)?.ayahs}
                                                                            onFocus={(e) => e.target.select()}

                                                                            onChange={e => {
                                                                                const val = e.target.value;
                                                                                if (val === '') setMFromAyah('');
                                                                                else {
                                                                                    const parsed = parseInt(val);
                                                                                    const max = quranData.find(s => s.id === mFromSurah)?.ayahs || 1;
                                                                                    if (parsed > max) setMFromAyah(max);
                                                                                    else setMFromAyah(parsed);
                                                                                }
                                                                            }}
                                                                            className="w-full px-6 py-4 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-400 rounded-2xl outline-none transition-all font-bold dark:text-white"
                                                                        />
                                                                    </div>
                                                                </div>

                                                                {/* To Section */}
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-indigo-400 mb-2 mr-2">إلى سورة</label>
                                                                        <select
                                                                            value={mToSurah || ''}
                                                                            onChange={e => {
                                                                                if (e.target.value === '') {
                                                                                    setMToSurah('');
                                                                                    setMToAyah('');
                                                                                    return;
                                                                                }
                                                                                const surahId = parseInt(e.target.value);
                                                                                const s = quranData.find(x => x.id === surahId);
                                                                                // Batch update to prevent flickering
                                                                                setMToSurah(surahId);
                                                                                if (s) setMToAyah(s.ayahs);
                                                                            }}
                                                                            className="w-full px-6 py-4 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-400 rounded-2xl outline-none transition-all font-bold dark:text-white"
                                                                        >
                                                                            <option value="" className="text-slate-500 dark:bg-slate-900">اختر السورة...</option>
                                                                            {reviewableSurahs.map(s => <option key={s.id} value={s.id} className="text-slate-900 dark:text-white dark:bg-slate-900">{s.name}</option>)}
                                                                        </select>
                                                                    </div>
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-indigo-400 mb-2 mr-2">إلى آية</label>
                                                                        <input
                                                                            type="number"
                                                                            value={mToAyah}
                                                                            min="1"
                                                                            max={quranData.find(s => s.id === mToSurah)?.ayahs}
                                                                            onFocus={(e) => e.target.select()}

                                                                            onChange={e => {
                                                                                const val = e.target.value;
                                                                                if (val === '') setMToAyah('');
                                                                                else {
                                                                                    const parsed = parseInt(val);
                                                                                    const max = quranData.find(s => s.id === mToSurah)?.ayahs || 1;
                                                                                    if (parsed > max) setMToAyah(max);
                                                                                    else setMToAyah(parsed);
                                                                                }
                                                                            }}
                                                                            className="w-full px-6 py-4 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-400 rounded-2xl outline-none transition-all font-bold dark:text-white"
                                                                        />
                                                                    </div>
                                                                </div>

                                                                {/* Major Quality Metrics */}
                                                                <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-indigo-100 dark:border-indigo-800">
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-red-600 mb-2">أخطاء</label>
                                                                        <input type="number" value={errorsCount === '' ? '' : errorsCount} onFocus={() => errorsCount === 0 && setErrorsCount('')} onBlur={() => errorsCount === '' && setErrorsCount(0)} onChange={e => { const v = e.target.value; if (v === '') setErrorsCount(''); else setErrorsCount(Math.max(0, parseFloat(v) || 0)); }} min="0" className="w-full px-4 py-3 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-red-400 rounded-2xl outline-none font-bold dark:text-white" placeholder="0" />
                                                                    </div>
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-orange-600 mb-2">تنبيهات</label>
                                                                        <input type="number" value={alertsCount === '' ? '' : alertsCount} onFocus={() => alertsCount === 0 && setAlertsCount('')} onBlur={() => alertsCount === '' && setAlertsCount(0)} onChange={e => { const v = e.target.value; if (v === '') setAlertsCount(''); else setAlertsCount(Math.max(0, parseFloat(v) || 0)); }} min="0" className="w-full px-4 py-3 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-orange-400 rounded-2xl outline-none font-bold dark:text-white" placeholder="0" />
                                                                    </div>
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-emerald-600 mb-2">نقية</label>
                                                                        <input type="number" step="0.1" value={cleanPagesCount === '' ? '' : cleanPagesCount} onFocus={() => cleanPagesCount === 0 && setCleanPagesCount('')} onBlur={() => cleanPagesCount === '' && setCleanPagesCount(0)} onChange={e => { const v = e.target.value; if (v === '') setCleanPagesCount(''); else setCleanPagesCount(Math.max(0, parseFloat(v) || 0)); }} min="0" className="w-full px-4 py-3 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-emerald-400 rounded-2xl outline-none font-bold dark:text-white" placeholder="0" />
                                                                    </div>
                                                                </div>

                                                                {/* Major Auto Calc */}
                                                                {(() => {
                                                                    const stPagesTotal = Number(extraStations.reduce((sum, st) => sum + calculateRangePages(st.fromSurah, st.fromAyah, st.toSurah, st.toAyah), 0).toFixed(1));
                                                                    const primaryP = (mFromSurah && mToSurah && mFromAyah !== '' && mToAyah !== '') ? (parseFloat(pagesCount) || 0) : 0;
                                                                    const combinedP = Number((primaryP + stPagesTotal).toFixed(1));
                                                                    return (
                                                                        <div className="bg-indigo-50/50 dark:bg-slate-800/50 p-4 rounded-2xl border-2 border-dashed border-indigo-200 dark:border-indigo-800 flex flex-wrap justify-between items-center gap-2 mt-4">
                                                                            <div>
                                                                                <span className="text-xs font-black text-indigo-400 uppercase tracking-widest block mb-1">
                                                                                    {stPagesTotal > 0 ? 'النتيجة (المراجعة الكبرى الشاملة)' : 'النتيجة (كبرى)'}
                                                                                </span>
                                                                                <div className="text-lg font-black text-indigo-700 dark:text-indigo-300">
                                                                                    {stPagesTotal > 0 ? `${combinedP} صفحة` : resultString}
                                                                                </div>
                                                                                {stPagesTotal > 0 && (
                                                                                    <div className="text-[11px] font-bold text-indigo-500/90 dark:text-indigo-300/80 mt-0.5">
                                                                                        الأساسية {primaryP} ص + المحطات {stPagesTotal} ص = {combinedP} ص
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                            <div className="text-[10px] font-bold text-indigo-400 premium-glass px-3 py-1.5 rounded-lg border border-indigo-100 dark:border-indigo-800">
                                                                                {stPagesTotal > 0 ? `${combinedP} صفحات إجمالاً` : `${pagesCount} صفحات فعلياً`}
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })()}
                                                            </div>
                                                        )}

                                                        {!isQuranicDaySession && (murajaahType === 'MINOR' || murajaahType === 'BOTH') && (
                                                            <div className="p-4 premium-glass rounded-2xl border border-indigo-100 dark:border-indigo-800 shadow-sm mt-4">
                                                                <h4 className="text-sm font-black text-indigo-500 mb-4 px-2">المراجعة الصغرى</h4>
                                                                {/* From Section */}
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-indigo-400 mb-2 mr-2">من سورة</label>
                                                                        <select
                                                                            value={minorMFromSurah || 1}
                                                                            onChange={e => setMinorMFromSurah(parseInt(e.target.value))}
                                                                            className="w-full px-6 py-4 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-400 rounded-2xl outline-none transition-all font-bold dark:text-white"
                                                                        >
                                                                            {reviewableSurahs.map(s => <option key={s.id} value={s.id} className="text-slate-900 dark:text-white dark:bg-slate-900">{s.name}</option>)}
                                                                        </select>
                                                                    </div>
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-indigo-400 mb-2 mr-2">من آية</label>
                                                                        <input
                                                                            type="number"
                                                                            value={minorMFromAyah}
                                                                            min="1"
                                                                            max={quranData.find(s => s.id === minorMFromSurah)?.ayahs}
                                                                            onFocus={(e) => e.target.select()}

                                                                            onChange={e => {
                                                                                const val = e.target.value;
                                                                                if (val === '') setMinorMFromAyah('');
                                                                                else {
                                                                                    const parsed = parseInt(val);
                                                                                    const max = quranData.find(s => s.id === minorMFromSurah)?.ayahs || 1;
                                                                                    if (parsed > max) setMinorMFromAyah(max);
                                                                                    else setMinorMFromAyah(parsed);
                                                                                }
                                                                            }}
                                                                            className="w-full px-6 py-4 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-400 rounded-2xl outline-none transition-all font-bold dark:text-white"
                                                                        />
                                                                    </div>
                                                                </div>

                                                                {/* To Section */}
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-indigo-400 mb-2 mr-2">إلى سورة</label>
                                                                        <select
                                                                            value={minorMToSurah || 1}
                                                                            onChange={e => {
                                                                                const surahId = parseInt(e.target.value);
                                                                                setMinorMToSurah(surahId);
                                                                                // Set default To Ayah to the last ayah of the selected surah
                                                                                const s = quranData.find(x => x.id === surahId);
                                                                                if (s) setMinorMToAyah(s.ayahs);
                                                                            }}
                                                                            className="w-full px-6 py-4 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-400 rounded-2xl outline-none transition-all font-bold dark:text-white"
                                                                        >
                                                                            {reviewableSurahs.map(s => <option key={s.id} value={s.id} className="text-slate-900 dark:text-white dark:bg-slate-900">{s.name}</option>)}
                                                                        </select>
                                                                    </div>
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-indigo-400 mb-2 mr-2">إلى آية</label>
                                                                        <input
                                                                            type="number"
                                                                            value={minorMToAyah}
                                                                            min="1"
                                                                            max={quranData.find(s => s.id === minorMToSurah)?.ayahs}
                                                                            onFocus={(e) => e.target.select()}

                                                                            onChange={e => {
                                                                                const val = e.target.value;
                                                                                if (val === '') setMinorMToAyah('');
                                                                                else {
                                                                                    const parsed = parseInt(val);
                                                                                    const max = quranData.find(s => s.id === minorMToSurah)?.ayahs || 1;
                                                                                    if (parsed > max) setMinorMToAyah(max);
                                                                                    else setMinorMToAyah(parsed);
                                                                                }
                                                                            }}
                                                                            className="w-full px-6 py-4 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-400 rounded-2xl outline-none transition-all font-bold dark:text-white"
                                                                        />
                                                                    </div>
                                                                </div>
                                                                {/* Minor Murajaah Quality Metrics */}
                                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 pt-4 border-t border-indigo-100 dark:border-indigo-800">
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-red-500 mb-2 mr-2">أخطاء الصغرى</label>
                                                                        <input
                                                                            type="number"
                                                                            value={minorErrors === '' ? '' : minorErrors} onFocus={() => minorErrors === 0 && setMinorErrors('')} onBlur={() => minorErrors === '' && setMinorErrors(0)}

                                                                            onChange={e => { const v = e.target.value; if (v === '') setMinorErrors(''); else setMinorErrors(Math.max(0, parseFloat(v) || 0)); }}
                                                                            min="0"
                                                                            className="w-full px-4 py-3 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-red-400 rounded-2xl outline-none font-bold dark:text-white"
                                                                            placeholder="0"
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-orange-500 mb-2 mr-2">تنبيهات الصغرى</label>
                                                                        <input
                                                                            type="number"
                                                                            value={minorAlerts === '' ? '' : minorAlerts} onFocus={() => minorAlerts === 0 && setMinorAlerts('')} onBlur={() => minorAlerts === '' && setMinorAlerts(0)}

                                                                            onChange={e => { const v = e.target.value; if (v === '') setMinorAlerts(''); else setMinorAlerts(Math.max(0, parseFloat(v) || 0)); }}
                                                                            min="0"
                                                                            className="w-full px-4 py-3 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-orange-400 rounded-2xl outline-none font-bold dark:text-white"
                                                                            placeholder="0"
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label className="block text-xs font-bold text-emerald-500 mb-2 mr-2">نقية الصغرى</label>
                                                                        <input
                                                                            type="number"
                                                                            step="0.1"
                                                                            value={minorCleanPages === '' ? '' : minorCleanPages} onFocus={() => minorCleanPages === 0 && setMinorCleanPages('')} onBlur={() => minorCleanPages === '' && setMinorCleanPages(0)}

                                                                            onChange={e => { const v = e.target.value; if (v === '') setMinorCleanPages(''); else setMinorCleanPages(Math.max(0, parseFloat(v) || 0)); }}
                                                                            min="0"
                                                                            className="w-full px-4 py-3 bg-indigo-50/50 dark:bg-slate-800 border-2 border-transparent focus:border-emerald-400 rounded-2xl outline-none font-bold dark:text-white"
                                                                            placeholder="0"
                                                                        />
                                                                    </div>
                                                                </div>

                                                                {/* Minor Auto Calc */}
                                                                <div className="bg-indigo-50/50 dark:bg-slate-800/50 p-4 rounded-2xl border-2 border-dashed border-indigo-200 dark:border-indigo-800 flex justify-between items-center mt-4">
                                                                    <div>
                                                                        <span className="text-xs font-black text-indigo-400 uppercase tracking-widest block mb-1">النتيجة (صغرى)</span>
                                                                        <div className="text-lg font-black text-indigo-700 dark:text-indigo-300">
                                                                            {minorResultString}
                                                                        </div>
                                                                    </div>
                                                                    <div className="text-[10px] font-bold text-indigo-400 premium-glass px-3 py-1.5 rounded-lg border border-indigo-100 dark:border-indigo-800">
                                                                        {minorPagesCount} صفحات فعلياً
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}
                                                        
                                                        {/* Extra Stations UI */}
                                                        {!isQuranicDaySession && (
                                                            <div className="mt-4">
                                                                <div className="flex justify-between items-center mb-4">
                                                                    <div>
                                                                        <h4 className="text-sm font-black text-indigo-500 px-2">محطات إضافية</h4>
                                                                        <p className="text-[10px] font-bold text-slate-400 px-2">تُحتسب تلقائياً ضمن المراجعة الكبرى</p>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setExtraStations([...extraStations, { id: Date.now(), fromSurah: 1, fromAyah: 1, toSurah: 1, toAyah: 1, pagesCount: 0.5, errors: 0, alerts: 0, cleanPages: 0.5 }])}
                                                                        className="px-3 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-slate-800 dark:text-indigo-400 dark:hover:bg-slate-700 text-xs font-bold rounded-lg transition-all"
                                                                    >
                                                                        + إضافة محطة
                                                                    </button>
                                                                </div>
                                                                
                                                                {extraStations.map((st, idx) => {
                                                                    const recalc = (s) => {
                                                                        const pagesCount = calculateRangePages(s.fromSurah, s.fromAyah, s.toSurah, s.toAyah);
                                                                        const newClean = Math.max(0, Number((pagesCount - (parseInt(s.errors) || 0) - (parseInt(s.alerts) || 0)).toFixed(1)));
                                                                        return { ...s, pagesCount, cleanPages: newClean };
                                                                    };
                                                                    const stPages = calculateRangePages(st.fromSurah, st.fromAyah, st.toSurah, st.toAyah);
                                                                    return (
                                                                    <div key={st.id} className="p-4 premium-glass rounded-2xl border border-indigo-100 dark:border-indigo-800 shadow-sm mb-4 relative">
                                                                        <button type="button" onClick={() => setExtraStations(extraStations.filter(s => s.id !== st.id))} className="absolute top-2 left-2 w-6 h-6 flex items-center justify-center bg-red-50 text-red-500 hover:bg-red-100 rounded-full text-xs font-bold">✕</button>
                                                                        <div className="flex items-center gap-2 mb-3">
                                                                            <h5 className="text-xs font-bold text-slate-500">محطة {idx + 1}</h5>
                                                                            <span className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-500/30 text-[10px] font-black">
                                                                                {stPages} صفحة • ضمن الكبرى
                                                                            </span>
                                                                        </div>
                                                                        
                                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                                                                            <div className="flex gap-2">
                                                                                <select value={st.fromSurah} onChange={e => setExtraStations(extraStations.map(s => s.id === st.id ? recalc({ ...s, fromSurah: parseInt(e.target.value) }) : s))} className="w-2/3 px-3 py-2 bg-indigo-50/50 dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-900 dark:text-white">
                                                                                    {reviewableSurahs.map(s => <option key={s.id} value={s.id} className="text-slate-900 dark:text-white dark:bg-slate-900">{s.name}</option>)}
                                                                                </select>
                                                                                <input type="number" value={st.fromAyah} min="1" max={quranData.find(x => x.id === st.fromSurah)?.ayahs} onFocus={(e) => e.target.select()} onChange={e => { const val = e.target.value; setExtraStations(extraStations.map(s => { if (s.id !== st.id) return s; if (val === '') return recalc({ ...s, fromAyah: '' }); const parsed = parseInt(val); const max = quranData.find(x => x.id === s.fromSurah)?.ayahs || 1; return recalc({ ...s, fromAyah: parsed > max ? max : parsed }); })); }} className="w-1/3 px-3 py-2 bg-indigo-50/50 dark:bg-slate-800 rounded-xl text-xs font-bold text-center text-slate-900 dark:text-white" placeholder="آية" />
                                                                            </div>
                                                                            <div className="flex gap-2">
                                                                                <select value={st.toSurah} onChange={e => { const surahId = parseInt(e.target.value); const maxAyahs = quranData.find(x => x.id === surahId)?.ayahs || 1; setExtraStations(extraStations.map(s => s.id === st.id ? recalc({ ...s, toSurah: surahId, toAyah: maxAyahs }) : s)); }} className="w-2/3 px-3 py-2 bg-indigo-50/50 dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-900 dark:text-white">
                                                                                    {reviewableSurahs.map(s => <option key={s.id} value={s.id} className="text-slate-900 dark:text-white dark:bg-slate-900">{s.name}</option>)}
                                                                                </select>
                                                                                <input type="number" value={st.toAyah} min="1" max={quranData.find(x => x.id === st.toSurah)?.ayahs} onFocus={(e) => e.target.select()} onChange={e => { const val = e.target.value; setExtraStations(extraStations.map(s => { if (s.id !== st.id) return s; if (val === '') return recalc({ ...s, toAyah: '' }); const parsed = parseInt(val); const max = quranData.find(x => x.id === s.toSurah)?.ayahs || 1; return recalc({ ...s, toAyah: parsed > max ? max : parsed }); })); }} className="w-1/3 px-3 py-2 bg-indigo-50/50 dark:bg-slate-800 rounded-xl text-xs font-bold text-center text-slate-900 dark:text-white" placeholder="آية" />
                                                                            </div>
                                                                        </div>
                                                                        
                                                                        <div className="grid grid-cols-3 gap-2">
                                                                            <input type="number" placeholder="أخطاء" min="0" value={st.errors === 0 ? '' : st.errors} onFocus={(e) => e.target.select()} onChange={e => setExtraStations(extraStations.map(s => s.id === st.id ? recalc({ ...s, errors: e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value) || 0) }) : s))} className="px-3 py-2 bg-red-50/50 dark:bg-red-900/30 border border-red-100 dark:border-red-800 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 text-center" />
                                                                            <input type="number" placeholder="تنبيهات" min="0" value={st.alerts === 0 ? '' : st.alerts} onFocus={(e) => e.target.select()} onChange={e => setExtraStations(extraStations.map(s => s.id === st.id ? recalc({ ...s, alerts: e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value) || 0) }) : s))} className="px-3 py-2 bg-orange-50/50 dark:bg-orange-900/30 border border-orange-100 dark:border-orange-800 rounded-xl text-xs font-bold text-orange-600 dark:text-orange-400 text-center" />
                                                                            <input type="number" step="0.1" placeholder="نقية" min="0" value={st.cleanPages === 0 ? '' : st.cleanPages} onFocus={(e) => e.target.select()} onChange={e => setExtraStations(extraStations.map(s => s.id === st.id ? { ...s, cleanPages: e.target.value === '' ? 0 : Math.max(0, parseFloat(e.target.value) || 0) } : s))} className="px-3 py-2 bg-emerald-50/50 dark:bg-emerald-900/30 border border-emerald-100 dark:border-emerald-800 rounded-xl text-xs font-bold text-emerald-600 dark:text-emerald-400 text-center" />
                                                                        </div>
                                                                    </div>
                                                                )})}
                                                                {extraStations.length > 0 && (() => {
                                                                    const stPagesTotal = Number(extraStations.reduce((sum, st) => sum + calculateRangePages(st.fromSurah, st.fromAyah, st.toSurah, st.toAyah), 0).toFixed(1));
                                                                    const primaryP = (murajaahType === 'MAJOR' || murajaahType === 'BOTH') && mFromSurah && mToSurah && mFromAyah !== '' && mToAyah !== '' ? (parseFloat(pagesCount) || 0) : 0;
                                                                    const combined = Number((primaryP + stPagesTotal).toFixed(1));
                                                                    return (
                                                                        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-teal-50/80 dark:bg-teal-900/20 border border-teal-200/80 dark:border-teal-700/50 text-xs font-black">
                                                                            <span className="text-teal-700 dark:text-teal-300">إجمالي المحطات الإضافية: {stPagesTotal} صفحة</span>
                                                                            {primaryP > 0 && (
                                                                                <span className="text-indigo-700 dark:text-indigo-300">إجمالي المراجعة الكبرى الكلي: {combined} صفحة</span>
                                                                            )}
                                                                        </div>
                                                                    );
                                                                })()}
                                                            </div>
                                                        )}
                                                    </>
                                                ) : (
                                                    <div className="text-center py-10 bg-white/50 dark:bg-slate-800/50 rounded-3xl border-2 border-dashed border-indigo-200 dark:border-indigo-800">
                                                        <span className="text-indigo-400 font-bold italic">
                                                            لا توجد سور في المراجعة حتى الآن. سيتم إضافة السور تلقائياً بعد ختمها في &quot;الحفظ الجديد&quot;.
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                            {sessionType === 'BOTH' && !isKhatim && !isQuranicDaySession && (
                                                <div className="mt-8 flex justify-center border-t border-indigo-100 dark:border-indigo-800/50 pt-6">
                                                    <button
                                                        type="button"
                                                        onClick={() => setSessionType('HIFZ')}
                                                        className="px-6 py-2 bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-900/30 dark:hover:bg-red-900/50 dark:text-red-400 text-sm font-bold rounded-xl transition-all border border-red-200 dark:border-red-800/50 shadow-sm"
                                                        title="إزالة قسم المراجعة من هذه الجلسة"
                                                    >
                                                        إلغاء قسم المراجعة لهذه الجلسة ✕
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}


                                    <textarea
                                        placeholder="أي ملاحظات إضافية على التسميع..."
                                        value={notes}
                                        onChange={e => setNotes(e.target.value)}
                                        className="w-full p-8 bg-slate-50 dark:bg-slate-900/50 border-2 border-transparent focus:border-slate-200 dark:focus:border-slate-700 rounded-[2.5rem] outline-none min-h-[150px] transition-all text-slate-600 dark:text-slate-300 font-medium"
                                    />

                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="group relative w-full py-6 bg-slate-900 text-white rounded-[2rem] font-black text-2xl shadow-2xl shadow-slate-300 hover:bg-black transition-all active:scale-[0.98] disabled:opacity-50 overflow-hidden"
                                    >
                                        <span className="relative z-10 flex items-center justify-center gap-4">
                                            {saving ? 'جاري الحفظ...' : activePendingSessionId ? 'تعديل واعتماد جلسة الطالب' : editingSessionId ? 'تحديث تقرير اليوم 💎' : 'حفظ تقرير اليوم 💎'}
                                        </span>
                                        <div className="absolute inset-0 bg-gradient-to-r from-emerald-600 to-teal-500 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                    {/* Side History */}
                    <div className="space-y-8">
                        <div className="premium-glass rounded-[3rem] p-8 sticky top-24" ref={historyPanelRef}>
                            <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-8 flex items-center gap-4">
                                <span className="p-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-lg">📜</span>
                                سجل الإنجاز
                                <button
                                    type="button"
                                    onClick={() => setShowAllHistory(!showAllHistory)}
                                    className="mr-auto text-[10px] font-black px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-indigo-600 rounded-full transition-colors border border-slate-200 dark:border-slate-700 shadow-sm"
                                >
                                    {showAllHistory ? 'عرض الأسبوع فقط' : 'إظهار السجل الكامل'}
                                </button>
                            </h3>
                            {/* Calendar portal — rendered into document.body to escape all stacking contexts */}
                            {showDayCalendar && typeof document !== 'undefined' && createPortal(
                                <>
                                    {/* Backdrop for mobile */}
                                    {calendarPos.mobile && (
                                        <div className="fixed inset-0 z-[9998] bg-black/30 backdrop-blur-sm" onClick={() => setShowDayCalendar(false)} />
                                    )}
                                    <div
                                        className={calendarPos.mobile
                                            ? "fixed z-[9999] bottom-0 left-0 right-0 w-full bg-white dark:bg-slate-900 rounded-t-[2rem] shadow-[0_-20px_60px_rgba(0,0,0,0.2)] p-6 pb-8 select-none custom-calendar-dropdown"
                                            : "fixed z-[9999] w-[300px] bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-white/60 dark:border-slate-700/60 rounded-3xl shadow-[0_24px_64px_-8px_rgba(0,0,0,0.3)] dark:shadow-[0_24px_64px_-8px_rgba(0,0,0,0.7)] p-4 select-none custom-calendar-dropdown"
                                        }
                                        style={calendarPos.mobile ? {} : { top: calendarPos.top, left: calendarPos.left }}
                                        onClick={e => e.stopPropagation()}
                                    >
                                        <div className="flex justify-between items-center px-1 mb-3">
                                            <button type="button" onClick={calNextMonth} className="w-8 h-8 rounded-xl bg-slate-100/80 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-all font-bold outline-none focus:outline-none">{'→'}</button>
                                            <span className="font-black text-slate-800 dark:text-slate-200 text-sm">{G_MONTHS_AR[calMonth]} {calYear}</span>
                                            <button type="button" onClick={calPrevMonth} className="w-8 h-8 rounded-xl bg-slate-100/80 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-all font-bold outline-none focus:outline-none">{'←'}</button>
                                        </div>
                                        <div className="grid grid-cols-7 gap-1 text-center mb-1">
                                            {["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"].map((wd, i) => (
                                                <span key={i} className="text-[9px] sm:text-[10px] font-black text-slate-400 dark:text-slate-500 py-1 truncate">{wd}</span>
                                            ))}
                                        </div>
                                        <div className="grid grid-cols-7 gap-1">
                                            {generateCalendarDays(calYear, calMonth).map((d, i) => {
                                                const cellStr = `${d.year}-${String(d.month + 1).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
                                                const matchedDay = history.reduce((found, s) => {
                                                    if (found) return found;
                                                    const dk = formatHijri(s.date, 'long');
                                                    return new Date(s.date).toISOString().split('T')[0] === cellStr ? dk : null;
                                                }, null);
                                                const hasSession = !!matchedDay;
                                                const isSelected = matchedDay && matchedDay === selectedDay;
                                                return (
                                                    <button
                                                        key={i}
                                                        type="button"
                                                        onClick={() => { if (matchedDay) { setSelectedDay(matchedDay); setShowDayCalendar(false); } }}
                                                        className={`h-9 w-9 rounded-xl flex items-center justify-center text-xs font-bold transition-all
                                                        ${!d.isCurrentMonth ? 'text-slate-300 dark:text-slate-700' : 'text-slate-700 dark:text-slate-300'}
                                                        ${hasSession && !isSelected ? 'hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ring-1 ring-inset ring-slate-200 dark:ring-slate-700' : ''}
                                                        ${!hasSession ? 'opacity-25 cursor-default' : ''}
                                                        ${isSelected ? 'bg-emerald-600 text-white shadow-md shadow-emerald-100' : ''}
                                                    `}
                                                    >
                                                        {d.day}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {selectedDay && (
                                            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
                                                <button type="button" onClick={() => { setSelectedDay(null); setShowDayCalendar(false); }} className="text-[11px] text-slate-400 hover:text-red-500 transition-colors">✕ مسح التصفية</button>
                                            </div>
                                        )}
                                    </div>
                                </>,
                                document.body
                            )}

                            <div className="space-y-6 max-h-[calc(100vh-350px)] overflow-y-auto pl-2 custom-scrollbar rtl-scroll">

                                {(() => {
                                    let displayedHistory = [...history];
                                    if (!showAllHistory) {
                                        const oneWeekAgo = new Date();
                                        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
                                        displayedHistory = displayedHistory.filter(s => new Date(s.date) >= oneWeekAgo);
                                    }

                                    // Sort by date (desc) and then by Surah ID (desc) for precise latest-first ordering
                                    displayedHistory.sort((a, b) => {
                                        const dateDiff = new Date(b.date) - new Date(a.date);
                                        if (dateDiff !== 0) return dateDiff;
                                        const sA = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(a.murajaahFromSurah))?.id || 0;
                                        const sB = quranData.find(s => normalizeSurahName(s.name) === normalizeSurahName(b.murajaahFromSurah))?.id || 0;
                                        if (sA !== sB) return sB - sA;
                                        return (b.id || 0) - (a.id || 0);
                                    });

                                    // Build ordered unique days list (desc = newest first)
                                    const uniqueDays = [];
                                    const seenDays = new Set();
                                    displayedHistory.forEach(s => {
                                        const key = formatHijri(s.date, 'long');
                                        if (!seenDays.has(key)) { seenDays.add(key); uniqueDays.push(key); }
                                    });

                                    // If selectedDay not in uniqueDays, reset to null (show all)
                                    const activeDay = selectedDay && uniqueDays.includes(selectedDay) ? selectedDay : null;

                                    const filteredHistory = activeDay
                                        ? displayedHistory.filter(s => formatHijri(s.date, 'long') === activeDay)
                                        : displayedHistory;

                                    // Day navigator helpers
                                    const activeDayIdx = activeDay ? uniqueDays.indexOf(activeDay) : -1;
                                    const canGoPrev = activeDayIdx < uniqueDays.length - 1; // older
                                    const canGoNext = activeDayIdx > 0;                      // newer
                                    const goPrev = () => setSelectedDay(uniqueDays[activeDayIdx + 1]);
                                    const goNext = () => setSelectedDay(uniqueDays[activeDayIdx - 1]);
                                    const goToDay = (dayKey) => setSelectedDay(dayKey === activeDay ? null : dayKey);

                                    // Day navigator header (always visible)
                                    const DayNavigator = ({ dayKey, sessionsOnDay }) => {
                                        const isActive = dayKey === activeDay;
                                        const dayIdx = uniqueDays.indexOf(dayKey);
                                        const hasPrev = dayIdx < uniqueDays.length - 1;
                                        const hasNext = dayIdx > 0;
                                        // Gregorian date from first session of that day
                                        const firstSession = sessionsOnDay[0];
                                        const gregorianDate = firstSession ? new Date(firstSession.date).toLocaleDateString('ar-SA-u-ca-gregory', {
                                            day: 'numeric', month: 'long', year: 'numeric'
                                        }) : '';
                                        const hifzTarget = parseTarget(student?.dailyTargetPages || 0);
                                        const reviewTarget = getMurajaahTargetPages(student?.reviewPlan || '');
                                        let dayHifzPages = 0, dayReviewPages = 0;
                                        sessionsOnDay.forEach(s => {
                                            const sHifz = (s.hifzFromPage && s.hifzToPage) ? (s.hifzToPage - s.hifzFromPage + 1) : 0;
                                            dayHifzPages += sHifz;
                                            dayReviewPages += Math.max(0, (s.pagesCount || 0) - sHifz);
                                        });
                                        dayHifzPages = Number(dayHifzPages.toFixed(1));
                                        dayReviewPages = Number(dayReviewPages.toFixed(1));
                                        const dayAchieved = sessionsOnDay.some(s => s.isGoalAchieved);
                                        const hasExtraHifz = hifzTarget > 0 && dayHifzPages > hifzTarget;
                                        const hasExtraReview = reviewTarget > 0 && dayReviewPages > reviewTarget;
                                        const extraHifzAmount = dayHifzPages - hifzTarget;
                                        const extraReviewAmount = dayReviewPages - reviewTarget;

                                        return (
                                            <div className="mt-6 first:mt-0">
                                                {/* Date navigator row */}
                                                <div className="flex items-center gap-2 mb-3">
                                                    {/* Prev (older) */}
                                                    {isActive && (
                                                        <button
                                                            type="button"
                                                            onClick={() => goToDay(uniqueDays[dayIdx + 1])}
                                                            disabled={!hasPrev}
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-400 dark:hover:bg-slate-500 disabled:opacity-20 disabled:cursor-not-allowed transition-colors border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                                                        </button>
                                                    )}

                                                    {/* Date block — opens fixed calendar popup */}
                                                    <div className="custom-calendar-dropdown flex-1 text-center">
                                                        <button
                                                            type="button"
                                                            ref={calendarBtnRef}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                const rect = e.currentTarget.getBoundingClientRect();
                                                                const panel = historyPanelRef.current?.getBoundingClientRect();
                                                                const vw = window.innerWidth;
                                                                const isMobile = vw < 640;
                                                                if (isMobile) {
                                                                    setCalendarPos({ mobile: true, top: 0, left: 0 });
                                                                } else {
                                                                    const popupH = 420;
                                                                    const popupW = 300;
                                                                    const idealTop = rect.bottom + 8;
                                                                    const minTop = panel ? panel.top + 8 : 8;
                                                                    const maxTop = panel ? panel.bottom - popupH - 8 : window.innerHeight - popupH - 8;
                                                                    const idealLeft = rect.left + rect.width / 2 - popupW / 2;
                                                                    setCalendarPos({
                                                                        mobile: false,
                                                                        top: Math.min(Math.max(minTop, idealTop), maxTop),
                                                                        left: Math.min(Math.max(8, idealLeft), vw - popupW - 8)
                                                                    });
                                                                }
                                                                setShowDayCalendar(v => !v);
                                                            }}
                                                            className="w-full group/date"
                                                        >
                                                            <div className={`text-sm font-bold transition-colors ${isActive
                                                                ? 'text-indigo-600 dark:text-indigo-400'
                                                                : 'text-slate-700 dark:text-slate-300 group-hover/date:text-indigo-600'
                                                                }`}>
                                                                {dayKey}
                                                            </div>
                                                            <div className="text-[10px] text-slate-400 mt-0.5">{gregorianDate}</div>
                                                        </button>
                                                    </div>

                                                    {/* Next (newer) */}
                                                    <button
                                                        type="button"
                                                        onClick={() => goToDay(uniqueDays[dayIdx - 1])}
                                                        disabled={!hasNext}
                                                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-400 dark:hover:bg-slate-500 disabled:opacity-20 disabled:cursor-not-allowed transition-colors border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                                                    </button>
                                                </div>

                                                {/* Badges row */}
                                                {(dayAchieved || hasExtraHifz || hasExtraReview) && (
                                                    <div className="flex flex-wrap items-center justify-center gap-1.5 mb-3">
                                                        {dayAchieved && (
                                                            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-green-50 dark:bg-emerald-500/10 text-green-700 dark:text-emerald-400 text-[10px] font-bold rounded-full border border-green-200 dark:border-emerald-500/20">
                                                                🎯 حقق هدف اليوم
                                                            </div>
                                                        )}
                                                        {hasExtraHifz && (
                                                            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold rounded-full border border-emerald-500/20">
                                                                🚀 +{extraHifzAmount.toFixed(1)} ص حفظ
                                                            </div>
                                                        )}
                                                        {hasExtraReview && (
                                                            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold rounded-full border border-indigo-500/20">
                                                                🚀 +{extraReviewAmount.toFixed(1)} ص مراجعة
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                                <div className="h-px bg-slate-100 dark:bg-slate-800 mb-3"></div>
                                            </div>
                                        );
                                    };

                                    return filteredHistory.length > 0 ? filteredHistory.map((session, idx) => {
                                        const historyArray = filteredHistory;
                                        const currentDateFormatted = formatHijri(session.date, 'long');
                                        const prevDateFormatted = idx > 0 ? formatHijri(historyArray[idx - 1].date, 'long') : null;
                                        const showDateSeparator = currentDateFormatted !== prevDateFormatted;
                                        const sessionsOnThisDay = displayedHistory.filter(s => formatHijri(s.date, 'long') === currentDateFormatted);

                                        return (
                                            <div key={idx} className="space-y-3">
                                                {showDateSeparator && (
                                                    <DayNavigator dayKey={currentDateFormatted} sessionsOnDay={sessionsOnThisDay} />
                                                )}
                                                <div className="p-5 bg-white dark:bg-slate-900/40 rounded-2xl border border-slate-100 dark:border-slate-800 hover:shadow-md transition-all cursor-default group relative">

                                                    {/* Header: time + actions + pages */}
                                                    <div className="flex justify-between items-center mb-4">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-[11px] text-slate-400 tabular-nums">
                                                                {new Date(session.date).toLocaleTimeString('ar-SA', { hour: 'numeric', minute: '2-digit' })}
                                                            </span>
                                                            {session.hifzSurahEvaluations?.recordedByStudent && (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800/50 text-[10px] font-black">
                                                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                                    </svg>
                                                                    <span>بتسجيل الطالب</span>
                                                                </span>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => handleEditSession(session)}
                                                                className="text-slate-400 bg-slate-100 dark:bg-slate-800 hover:text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/40 dark:hover:text-blue-400 p-1.5 rounded-lg transition-colors opacity-100 md:opacity-0 md:group-hover:opacity-100 border border-slate-200 dark:border-slate-700 shadow-sm"
                                                                title="تعديل الجلسة"
                                                            >
                                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => promptDeleteSession(session.id)}
                                                                className="text-slate-400 bg-slate-100 dark:bg-slate-800 hover:text-red-600 hover:bg-red-100 dark:hover:bg-red-900/40 dark:hover:text-red-400 p-1.5 rounded-lg transition-colors opacity-100 md:opacity-0 md:group-hover:opacity-100 border border-slate-200 dark:border-slate-700 shadow-sm"
                                                                title="حذف الجلسة"
                                                            >
                                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                            </button>
                                                        </div>
                                                        {/* Pages badge — tertiary info */}
                                                        <span className="text-xs font-bold text-slate-400 tabular-nums">
                                                            {(session.pagesCount || 0).toFixed(1)} ص
                                                        </span>
                                                    </div>

                                                    {/* === LEVEL 1: Session type label === */}
                                                    {/* === LEVEL 2: Surah range (the main content) === */}

                                                    {/* Khatim */}
                                                    {(session.hifzToPage === 604 || isKhatim) && (
                                                        <div className="flex items-center gap-2 mb-3">
                                                            <span className="text-xl">🏆</span>
                                                            <span className="text-base font-bold text-amber-700 dark:text-amber-400">خاتم للقرآن الكريم</span>
                                                        </div>
                                                    )}

                                                    {/* Hifz block */}
                                                    {session.hifzSurah && !(session.hifzToPage === 604 || isKhatim) && (
                                                        <div className="mb-3">
                                                            {/* L1 */}
                                                            <div className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider mb-1">الحفظ الجديد</div>
                                                            {/* L2 */}
                                                            <div className="text-[15px] font-bold text-slate-800 dark:text-slate-100 leading-snug">
                                                                سورة {session.hifzSurah} {(() => {
                                                                    const surahObj = quranData.find(s => s.name === session.hifzSurah);
                                                                    const isFullyDone = session.isFinishedSurah || (session.hifzFromAyah === 1 && surahObj && session.hifzToAyah === surahObj.ayahs);
                                                                    return isFullyDone ? 'كاملةً' : (session.hifzFromPage === session.hifzToPage ? `(ص ${session.hifzFromPage})` : `(من ص ${session.hifzFromPage} إلى ${session.hifzToPage})`);
                                                                })()}
                                                            </div>
                                                            {(session.hifzFromAyah || session.hifzToAyah) && (
                                                                <div className="text-xs text-slate-400 mt-0.5">آية {session.hifzFromAyah} — {session.hifzToAyah}</div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Major Murajaah + Extra Stations */}
                                                    {(() => {
                                                        const b = getSessionPagesBreakdown(session);
                                                        if (!b.hasMajor) return null;
                                                        return (
                                                            <>
                                                                {b.hasPrimaryMajor && (
                                                                    <div className={session.hifzSurah ? "mt-3 pt-3 border-t border-slate-100 dark:border-slate-800" : "mb-0"}>
                                                                        {/* L1 */}
                                                                        <div className="flex items-center justify-between gap-2 mb-1">
                                                                            <div className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider">المراجعة الكبرى</div>
                                                                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[10px] font-black">{b.primaryMajorPages} ص</span>
                                                                        </div>
                                                                        {/* L2 */}
                                                                        <div className="text-[15px] font-bold text-slate-800 dark:text-slate-100 leading-snug">
                                                                            {session.murajaahFromSurah}
                                                                            {session.murajaahFromAyah && <span className="text-xs font-normal text-slate-400 mx-1">(آية {session.murajaahFromAyah})</span>}
                                                                            <span className="text-slate-300 dark:text-slate-600 mx-2 font-light">←</span>
                                                                            {session.murajaahToSurah}
                                                                            {session.murajaahToAyah && <span className="text-xs font-normal text-slate-400 mx-1">({session.murajaahToAyah === 999 ? 'نهاية السورة' : `آية ${session.murajaahToAyah}`})</span>}
                                                                        </div>
                                                                        {Array.isArray(session.hifzSurahEvaluations?.majorReviewListeners) && session.hifzSurahEvaluations.majorReviewListeners.length > 0 && (
                                                                            <div className="mt-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                                                                سمّع عند: {session.hifzSurahEvaluations.majorReviewListeners.map(l => l.type === 'TEACHER' ? `أ. ${l.name}` : `الطالب: ${l.name}`).join('، ')}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                )}

                                                                {b.hasMinor && (
                                                                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                                                        {/* L1 */}
                                                                        <div className="flex items-center justify-between gap-2 mb-1">
                                                                            <div className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">المراجعة الصغرى</div>
                                                                            <span className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-300 text-[10px] font-black">{b.minorPages} ص</span>
                                                                        </div>
                                                                        {/* L2 */}
                                                                        <div className="text-[15px] font-bold text-slate-800 dark:text-slate-100 leading-snug">
                                                                            {session.minorMurajaahFromSurah}
                                                                            {session.minorMurajaahFromAyah && <span className="text-xs font-normal text-slate-400 mx-1">(آية {session.minorMurajaahFromAyah})</span>}
                                                                            <span className="text-slate-300 dark:text-slate-600 mx-2 font-light">←</span>
                                                                            {session.minorMurajaahToSurah}
                                                                            {session.minorMurajaahToAyah && <span className="text-xs font-normal text-slate-400 mx-1">({session.minorMurajaahToAyah === 999 ? 'نهاية السورة' : `آية ${session.minorMurajaahToAyah}`})</span>}
                                                                        </div>
                                                                        {Array.isArray(session.hifzSurahEvaluations?.minorReviewListeners) && session.hifzSurahEvaluations.minorReviewListeners.length > 0 && (
                                                                            <div className="mt-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                                                                سمّع عند: {session.hifzSurahEvaluations.minorReviewListeners.map(l => l.type === 'TEACHER' ? `أ. ${l.name}` : `الطالب: ${l.name}`).join('، ')}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                )}

                                                                {b.hasStations && (
                                                                    <div className={(session.hifzSurah || b.hasPrimaryMajor || b.hasMinor) ? "mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3" : "space-y-3"}>
                                                                        {b.stationsList.map((st, i) => (
                                                                            <div key={st.id || i}>
                                                                                <div className="flex items-center justify-between gap-2 mb-1">
                                                                                    <div className="text-[10px] font-bold text-teal-500 uppercase tracking-wider">+ محطة إضافية {b.stationsList.length > 1 ? i + 1 : ''} (ضمن الكبرى)</div>
                                                                                    <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 text-[10px] font-black">{st.pagesCount} ص</span>
                                                                                </div>
                                                                                <div className="text-[15px] font-bold text-slate-800 dark:text-slate-100 leading-snug">
                                                                                    {st.fromSurahName}
                                                                                    {st.fromAyah && <span className="text-xs font-normal text-slate-400 mx-1">(آية {st.fromAyah})</span>}
                                                                                    <span className="text-slate-300 dark:text-slate-600 mx-2 font-light">←</span>
                                                                                    {st.toSurahName}
                                                                                    {st.toAyah && <span className="text-xs font-normal text-slate-400 mx-1">({st.toAyah})</span>}
                                                                                </div>
                                                                                {Array.isArray(st.reviewListeners) && st.reviewListeners.length > 0 && (
                                                                                    <div className="mt-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                                                                        سمّع عند: {st.reviewListeners.map(l => l.type === 'TEACHER' ? `أ. ${l.name}` : `الطالب: ${l.name}`).join('، ')}
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        ))}
                                                                        {((b.hasPrimaryMajor && b.hasStations) || b.stationsList.length > 1) && (
                                                                            <div className="pt-1">
                                                                                <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-black">
                                                                                    إجمالي المراجعة الكبرى: {b.majorPages} ص
                                                                                </span>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </>
                                                        );
                                                    })()}

                                                    {/* Minor only (when !b.hasMajor) */}
                                                    {session.minorMurajaahFromSurah && !getSessionPagesBreakdown(session).hasMajor && (
                                                        <div className={session.hifzSurah ? "mt-3 pt-3 border-t border-slate-100 dark:border-slate-800" : "mb-0"}>
                                                            <div className="flex items-center justify-between gap-2 mb-1">
                                                                <div className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">المراجعة الصغرى</div>
                                                                <span className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-300 text-[10px] font-black">{getSessionPagesBreakdown(session).minorPages} ص</span>
                                                            </div>
                                                            <div className="text-[15px] font-bold text-slate-800 dark:text-slate-100 leading-snug">
                                                                {session.minorMurajaahFromSurah}
                                                                {session.minorMurajaahFromAyah && <span className="text-xs font-normal text-slate-400 mx-1">(آية {session.minorMurajaahFromAyah})</span>}
                                                                <span className="text-slate-300 dark:text-slate-600 mx-2 font-light">←</span>
                                                                {session.minorMurajaahToSurah}
                                                                {session.minorMurajaahToAyah && <span className="text-xs font-normal text-slate-400 mx-1">({session.minorMurajaahToAyah === 999 ? 'نهاية السورة' : `آية ${session.minorMurajaahToAyah}`})</span>}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* === LEVEL 4: Quality metrics — only show non-zero values === */}
                                                    {(() => {
                                                        const stErrors = session.stations?.reduce((sum, st) => sum + (st.errors || 0), 0) || 0;
                                                        const stAlerts = session.stations?.reduce((sum, st) => sum + (st.alerts || 0), 0) || 0;
                                                        const stClean = session.stations?.reduce((sum, st) => sum + (st.cleanPages || 0), 0) || 0;
                                                        const totalErrors = (session.errorsCount || 0) + (session.hifzErrors || 0) + (session.minorErrorsCount || 0) + stErrors;
                                                        const totalAlerts = (session.alertsCount || 0) + (session.hifzAlerts || 0) + (session.minorAlertsCount || 0) + stAlerts;
                                                        const totalClean = (session.cleanPagesCount || 0) + (session.hifzCleanPages || 0) + (session.minorCleanPagesCount || 0) + stClean;
                                                        const hasAny = totalErrors > 0 || totalAlerts > 0 || totalClean > 0;
                                                        if (!hasAny) return null;
                                                        return (
                                                            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3 flex-wrap">
                                                                {totalErrors > 0 && (
                                                                    <span className="text-[11px] font-bold text-red-500">{totalErrors} ✗</span>
                                                                )}
                                                                {totalAlerts > 0 && (
                                                                    <span className="text-[11px] font-bold text-amber-500">{totalAlerts} ⚠</span>
                                                                )}
                                                                {totalClean > 0 && (
                                                                    <span className="text-[11px] font-bold text-emerald-500">{totalClean} ✓ نقية</span>
                                                                )}
                                                            </div>
                                                        );
                                                    })()}

                                                    {/* Teacher + Notes */}
                                                    {(session.teacher?.name || session.notes) && (
                                                        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
                                                            {session.teacher?.name && (
                                                                <div className="text-[11px] text-slate-400">✍️ {session.teacher.name}</div>
                                                            )}
                                                            {session.notes && (
                                                                <div className="text-xs text-slate-400 italic">&quot;{session.notes}&quot;</div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    }) : (
                                        <div className="text-center py-20">
                                            <div className="text-6xl mb-4 opacity-20">📭</div>
                                            <div className="text-slate-300 font-black">
                                                {showAllHistory ? 'لا يوجد سجلات بعد' : 'لا يوجد سجلات في هذا الأسبوع'}
                                            </div>
                                        </div>
                                    )
                                })()}
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {student && (
                <AddStudentModal
                    isOpen={showEditModal}
                    onClose={() => setShowEditModal(false)}
                    onAdd={() => {
                        setShowEditModal(false);
                        fetchStudent();
                    }}
                    halaqaId={student.halaqaId}
                    student={student}
                />
            )}
            <style jsx global>{`
        @keyframes pulse-slow {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.9; transform: scale(0.995); }
        }
        .animate-pulse-slow {
            animation: pulse-slow 3s ease-in-out infinite;
        }
    `}</style>

            {/* Delete Session Modal */}
            {showDeleteModal && (
                <div className="modal-overlay animate-fadeIn z-[110]" onClick={() => setShowDeleteModal(false)}>
                    <div className="modal-content animate-slideUp max-w-md text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-body py-8">
                            <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 text-red-500 rounded-full flex items-center justify-center text-4xl mx-auto mb-6 shadow-inner ring-8 ring-red-50/50 dark:ring-red-900/10">
                                🗑️
                            </div>
                            <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-3">هل أنت متأكد من حذف هذه الجلسة؟</h3>
                            <p className="text-slate-500 dark:text-slate-400 mb-2 font-bold">لن يمكن التراجع عن هذا الإجراء وسيتم حذفه من السجل نهائياً.</p>
                        </div>

                        <div className="modal-footer flex gap-4">
                            <button
                                onClick={handleDeleteSession}
                                className="flex-1 py-4 bg-red-500 text-white rounded-2xl font-black hover:bg-red-600 transition-all active:scale-95 shadow-lg shadow-red-100 dark:shadow-none"
                            >
                                نعم، احذفها
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowDeleteModal(false)}
                                className="flex-1 py-4 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-black hover:bg-slate-200 dark:hover:bg-slate-600 transition-all active:scale-95"
                            >
                                تراجع
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Student Modal */}
            {showDeleteStudentModal && (
                <div className="modal-overlay animate-fadeIn z-[120]" onClick={() => !deleting && setShowDeleteStudentModal(false)}>
                    <div className="modal-content animate-slideUp max-w-md text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-body py-8">
                            <div className="w-20 h-20 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-full flex items-center justify-center text-4xl mx-auto mb-6 shadow-inner ring-8 ring-rose-50/50 dark:ring-rose-900/10">
                                🗑️
                            </div>
                            <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-3">هل أنت متأكد من حذف هذا الطالب؟</h3>
                            <p className="text-rose-500 dark:text-rose-400 mb-2 font-bold text-sm">سيتم حذف جميع سجلات الطالب وبياناته نهائياً.</p>
                        </div>

                        <div className="modal-footer flex gap-4">
                            <button
                                type="button"
                                onClick={performDelete}
                                disabled={deleting}
                                className="flex-1 py-4 bg-rose-600 text-white rounded-2xl font-black hover:bg-rose-700 transition-all active:scale-95 shadow-lg shadow-rose-200 dark:shadow-none disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {deleting ? (
                                    <>
                                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                        <span>جاري الحذف...</span>
                                    </>
                                ) : (
                                    <span>نعم، حذف</span>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowDeleteStudentModal(false)}
                                disabled={deleting}
                                className="flex-1 py-4 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-black hover:bg-slate-200 dark:hover:bg-slate-600 transition-all active:scale-95 disabled:opacity-50"
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Cancel Session Modal */}
            {showCancelModal && (
                <div className="modal-overlay animate-fadeIn z-[110]" onClick={() => setShowCancelModal(false)}>
                    <div className="modal-content animate-slideUp max-w-md text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-body py-8">
                            <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 text-red-500 rounded-full flex items-center justify-center text-4xl mx-auto mb-6 shadow-inner ring-8 ring-red-50/50 dark:ring-red-900/10">
                                ⚠️
                            </div>
                            <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-3">هل أنت متأكد من إلغاء الجلسة؟</h3>
                            <p className="text-slate-500 dark:text-slate-400 mb-2 font-bold">لن يتم حفظ أي بيانات قمت بإدخالها حتى الآن.</p>
                        </div>

                        <div className="modal-footer flex gap-4">
                            <button
                                onClick={() => {
                                    pendingMushafMistakesRef.current = {};
                                    setIsSessionActive(false);
                                    isLoadedFromPlanRef.current = false;
                                    setSessionType(null);
                                    setEditingSessionId(null);
                                    setEditingSessionData(null);
                                    setActivePendingSessionId(null);
                                    setShowCancelModal(false);
                                }}
                                className="flex-1 py-4 bg-red-500 text-white rounded-2xl font-black hover:bg-red-600 transition-all active:scale-95 shadow-lg shadow-red-100 dark:shadow-none"
                            >
                                نعم، إلغاء
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowCancelModal(false)}
                                className="flex-1 py-4 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-black hover:bg-slate-200 dark:hover:bg-slate-600 transition-all active:scale-95"
                            >
                                تراجع
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Exam Modal */}
            {showExamModal && (
                <div className="modal-overlay animate-fadeIn z-[100]" onClick={() => setShowExamModal(false)}>
                    <div className="modal-content animate-slideUp max-w-md" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white">📅 تحديد موعد الاختبار</h3>
                        </div>

                        <div className="modal-body space-y-6">
                            <div>
                                <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2">تاريخ الاختبار</label>
                                <input
                                    type="date"
                                    value={examDate}
                                    onChange={e => setExamDate(e.target.value)}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 outline-none transition-all font-bold dark:text-white rounded-xl"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2">وقت الاختبار (مثال: بعد المغرب)</label>
                                <input
                                    type="text"
                                    value={examTime}
                                    onChange={e => setExamTime(e.target.value)}
                                    placeholder="مثال: بعد صلاة العشاء"
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 outline-none transition-all font-bold dark:text-white rounded-xl"
                                />
                            </div>
                        </div>

                        <div className="modal-footer flex gap-3">
                            <button
                                onClick={() => setShowExamModal(false)}
                                className="flex-1 py-4 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 rounded-2xl font-black hover:bg-slate-200 dark:hover:bg-slate-600 transition-all active:scale-95"
                            >
                                إلغاء
                            </button>
                            <button
                                onClick={handleScheduleExam}
                                className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-black hover:bg-indigo-700 transition-all active:scale-95 shadow-lg shadow-indigo-100 dark:shadow-none"
                            >
                                حفظ الموعد
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Session Type Selection Modal */}
            {showMissedModal && (
                <div className="modal-overlay animate-fadeIn z-[100]" onClick={() => setShowMissedModal(false)}>
                    <div className="modal-content animate-slideUp max-w-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header flex flex-col items-center text-center py-6">
                            <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center text-3xl mb-4 dark:bg-rose-900/30 dark:text-rose-400">⚠️</div>
                            <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">تنبيه: لديك أيام متأخرة</h3>
                            <p className="text-slate-500 font-bold text-sm">اختر اليوم الذي ترغب في تسميعه الآن، أو تجاوز ذلك لتسميع خطة اليوم</p>
                        </div>
                        <div className="modal-body max-h-[60vh] overflow-y-auto space-y-3">
                            {missedPlans.map((group, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => handleLoadMissedPlan(group.entries)}
                                    className="w-full text-right p-4 rounded-xl border-2 border-slate-100 dark:border-slate-800 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-all flex justify-between items-center group"
                                >
                                    <div>
                                        <div className="font-bold text-slate-800 dark:text-white text-lg">
                                            {new Date(group.date).toLocaleDateString('ar-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                                        </div>
                                        <div className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                                            {group.entries.map((e, i) => {
                                                const sName = quranData.find(s => s.id === (e.surahId || 1))?.name || '';
                                                const typeLabel = e.type === 'HIFZ' ? 'حفظ' : 'مراجعة';
                                                return <span key={i} className="inline-block bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded mx-1">{`${typeLabel}: ${sName} (${e.fromAyah}-${e.toAyah})`}</span>;
                                            })}
                                        </div>
                                    </div>
                                    <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center group-hover:bg-rose-600 group-hover:text-white transition-colors text-slate-400 shrink-0">
                                        ▶
                                    </div>
                                </button>
                            ))}
                        </div>
                        <div className="modal-footer flex flex-col sm:flex-row gap-3 mt-4">
                            <button onClick={() => { setShowMissedModal(false); handleLoadTodayPlan(); }} className="w-full sm:w-1/2 py-4 bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400 font-bold rounded-xl hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors border-2 border-teal-500">
                                تجاوز وتسميع خطة اليوم
                            </button>
                            <button onClick={() => setShowMissedModal(false)} className="w-full sm:w-1/2 py-4 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                                إغلاق
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showTypeModal && (
                <div className="modal-overlay animate-fadeIn z-[100]" onClick={() => setShowTypeModal(false)}>
                    <div className="modal-content animate-slideUp max-w-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header flex flex-col items-center text-center py-6">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-emerald-100 to-teal-100 dark:from-emerald-900/30 dark:to-teal-900/30 text-emerald-600 rounded-2xl sm:rounded-[2rem] flex items-center justify-center text-3xl sm:text-4xl mb-4 sm:mb-6 shadow-lg shadow-emerald-100 dark:shadow-none">✨</div>
                            <h3 className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-white mb-2 sm:mb-3 uppercase tracking-tight">ماذا سنسمع اليوم؟</h3>
                            <p className="text-slate-500 dark:text-slate-400 font-black text-base sm:text-lg">اختر نوع الجلسة للبدء في التسجيل</p>
                        </div>

                        <div className="modal-body">
                            <div className={`grid grid-cols-1 ${isKhatim || isQuranicDaySession ? 'max-w-xs mx-auto' : 'sm:grid-cols-3'} gap-4 sm:gap-6`}>
                                {[
                                    { id: 'HIFZ', label: 'حفظ جديد', icon: '📖', color: 'emerald', desc: 'تسميع المقدار اليومي', bg: 'bg-emerald-50 dark:bg-emerald-900/20', hidden: isKhatim || isQuranicDaySession },
                                    { id: 'MURAJAAH', label: 'مراجعة فقط', icon: '🔄', color: 'indigo', desc: 'تثبيت السور السابقة', bg: 'bg-indigo-50 dark:bg-indigo-900/20' },
                                    { id: 'BOTH', label: 'الاثنين معاً', icon: '💎', color: 'amber', desc: 'حفظ ومراجعة شاملة', bg: 'bg-amber-50 dark:bg-amber-900/20', hidden: isKhatim || isQuranicDaySession },
                                ].filter(t => !t.hidden).map((type) => (
                                    <button
                                        key={type.id}
                                        onClick={() => {
                                            setSessionType(type.id);
                                            setIsSessionActive(true);
                                            setShowTypeModal(false);
                                        }}
                                        className={`group p-6 sm:p-8 rounded-[2.5rem] border-2 border-slate-50 dark:border-slate-800 hover:border-emerald-500 transition-all text-center flex flex-col items-center gap-4 ${type.bg} relative overflow-hidden active:scale-95`}
                                    >
                                        <div className={`w-14 h-14 sm:w-16 sm:h-16 bg-white dark:bg-slate-800 shadow-xl text-slate-800 dark:text-white rounded-2xl flex items-center justify-center text-2xl sm:text-3xl group-hover:scale-110 transition-all relative z-10`}>
                                            {type.icon}
                                        </div>
                                        <div className="relative z-10">
                                            <div className="font-black text-slate-800 dark:text-white text-lg sm:text-xl mb-1">{type.label}</div>
                                            <div className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">{type.desc}</div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button
                            onClick={() => setShowTypeModal(false)}
                            className="w-full mt-6 sm:mt-12 py-3 sm:py-4 text-slate-400 font-black hover:text-red-500 transition-colors flex items-center justify-center gap-2 flex-shrink-0"
                        >
                            <span>إغلاق</span>
                            <span>✕</span>
                        </button>
                    </div>
                </div>
            )}

            {student && (
                <AddStudentModal
                    isOpen={showEditModal}
                    onClose={() => setShowEditModal(false)}
                    onAdd={() => {
                        setShowEditModal(false);
                        fetchStudent();
                    }}
                    halaqaId={student.halaqaId}
                    student={student}
                />
            )}

            {isSessionActive && !showMushafModal && (
                <button
                    type="button"
                    onClick={() => {
                        const modes = [];
                        if (sessionType === 'HIFZ' || sessionType === 'BOTH') modes.push('HIFZ');
                        if (sessionType === 'MURAJAAH' || sessionType === 'BOTH') {
                            if (murajaahType === 'MAJOR' || murajaahType === 'BOTH') modes.push('MURAJAAH');
                            if (murajaahType === 'MINOR' || murajaahType === 'BOTH') modes.push('MINOR_MURAJAAH');
                        }
                        if (modes.length > 0) {
                            setMushafMode(modes[0]);
                        }
                        setShowMushafModal(true);
                    }}
                    className="fixed bottom-8 right-8 z-40 flex items-center gap-3 bg-gradient-to-r from-emerald-600 to-teal-500 text-white px-5 py-4 rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all animate-bounce"
                >
                    <span className="text-2xl">📖</span>
                    <span className="font-black text-sm">المصحف التفاعلي</span>
                </button>
            )}

            <InteractiveMushafModal
                isOpen={showMushafModal}
                onClose={() => setShowMushafModal(false)}
                sessionActive={isSessionActive}
                mode={mushafMode}
                extraStations={extraStations}
                hasMurajaah={sessionType === 'MURAJAAH' || sessionType === 'BOTH' || !isQuranicDaySession}
                hasHifz={!isKhatim && !isQuranicDaySession}
                onModeToggle={(targetMode) => {
                    if (targetMode === 'STATION_NEW') {
                        const newId = Date.now();
                        const defS = currentHifzSurah?.id || 1;
                        const defA = currentHifzSurah?.ayahs || 1;
                        if (sessionType === 'HIFZ') setSessionType('BOTH');
                        setExtraStations(prev => [...prev, { id: newId, fromSurah: defS, fromAyah: 1, toSurah: defS, toAyah: defA, errors: 0, alerts: 0, cleanPages: 0 }]);
                        setMushafMode(`STATION_${newId}`);
                        return;
                    }
                    if (targetMode === 'HIFZ') {
                        if (sessionType === 'MURAJAAH') {
                            setSessionType('BOTH');
                        } else if (!sessionType) {
                            setSessionType('HIFZ');
                        }
                        if (!userEditedAyahRef.current) {
                            const hifzPlanEntry = todayPlan?.find(e => e.type === 'HIFZ' && !e.isCompleted);
                            if (isLoadedFromPlanRef.current && hifzPlanEntry) {
                                const pFrom = getPageForAyah(hifzPlanEntry.surahId, hifzPlanEntry.fromAyah) || 1;
                                const pTo = getPageForAyah(hifzPlanEntry.surahId, hifzPlanEntry.toAyah) || pFrom;
                                setManualHifzSurahId(hifzPlanEntry.surahId);
                                setHifzFromAyah(hifzPlanEntry.fromAyah);
                                setHifzToAyah(hifzPlanEntry.toAyah);
                                setHifzFromPage(pFrom);
                                setHifzToPage(pTo);
                            } else {
                                const smartHifz = computeHifzSmartPosition(manualHifzSurahId);
                                if (smartHifz) {
                                    setManualHifzSurahId(smartHifz.hStartSId);
                                    setHifzFromPage(smartHifz.hStartPage);
                                    setHifzFromAyah(smartHifz.hStartAyah);
                                    setHifzToPage(smartHifz.hToPage);
                                    setHifzToAyah(smartHifz.hToAyah);
                                }
                            }
                        }
                        setMushafMode('HIFZ');
                        return;
                    }
                    if (targetMode === 'MURAJAAH_ANY') {
                        if (sessionType === 'HIFZ') {
                            setSessionType('BOTH');
                        }
                        if (murajaahType === 'MINOR') setMushafMode('MINOR_MURAJAAH');
                        else setMushafMode('MURAJAAH');
                        return;
                    }
                    if (targetMode) {
                        setMushafMode(targetMode);
                    }
                }}
                onConfirmSession={handleMushafConfirm}
                onRangeChange={(range) => {
                    if (range.mode === 'HIFZ') {
                        skipAutoCalcRef.current.HIFZ = true;
                        skipAutoCalcRef.current.SYNC = true;
                        userEditedAyahRef.current = true;
                        setTimeout(() => { skipAutoCalcRef.current.SYNC = false; }, 500);
                        if (range.toAyah !== undefined) setHifzToAyah(range.toAyah);
                        if (range.toPage !== undefined) setHifzToPage(range.toPage);
                        if (range.fromAyah !== undefined) setHifzFromAyah(range.fromAyah);
                        if (range.fromPage !== undefined) setHifzFromPage(range.fromPage);
                    } else if (range.mode === 'MURAJAAH') {
                        skipAutoCalcRef.current.MAJOR = true;
                        skipAutoCalcRef.current.SYNC = true;
                        userEditedMurajaahRef.current = true;
                        setTimeout(() => { skipAutoCalcRef.current.SYNC = false; }, 500);
                        if (range.toAyah !== undefined) setMToAyah(Number(range.toAyah));
                        if (range.toSurah !== undefined) setMToSurah(Number(range.toSurah));
                        if (range.fromAyah !== undefined) setMFromAyah(Number(range.fromAyah));
                        if (range.fromSurah !== undefined) setMFromSurah(Number(range.fromSurah));
                    } else if (range.mode === 'MINOR_MURAJAAH') {
                        skipAutoCalcRef.current.MINOR = true;
                        skipAutoCalcRef.current.SYNC = true;
                        setTimeout(() => { skipAutoCalcRef.current.SYNC = false; }, 500);
                        if (range.toAyah !== undefined) setMinorMToAyah(Number(range.toAyah));
                        if (range.toSurah !== undefined) setMinorMToSurah(Number(range.toSurah));
                        if (range.fromAyah !== undefined) setMinorMFromAyah(Number(range.fromAyah));
                        if (range.fromSurah !== undefined) setMinorMFromSurah(Number(range.fromSurah));
                    } else if (range.mode?.startsWith('STATION_')) {
                        const stId = Number(range.mode.replace('STATION_', ''));
                        setExtraStations(prev => prev.map(st => st.id === stId ? {
                            ...st,
                            ...(range.fromSurah !== undefined ? { fromSurah: Number(range.fromSurah) } : {}),
                            ...(range.fromAyah !== undefined ? { fromAyah: Number(range.fromAyah) } : {}),
                            ...(range.toSurah !== undefined ? { toSurah: Number(range.toSurah) } : {}),
                            ...(range.toAyah !== undefined ? { toAyah: Number(range.toAyah) } : {})
                        } : st));
                    }
                }}
                initialPage={
                    mushafMode === 'MURAJAAH'
                        ? (getPageForAyah(Number(mFromSurah) || 1, Number(mFromAyah) || 1) || 1)
                        : mushafMode === 'MINOR_MURAJAAH'
                            ? (getPageForAyah(Number(minorMFromSurah) || 1, Number(minorMFromAyah) || 1) || 1)
                            : mushafMode?.startsWith('STATION_') 
                                ? (getPageForAyah(extraStations.find(s => s.id == mushafMode.replace('STATION_', ''))?.fromSurah || 1, extraStations.find(s => s.id == mushafMode.replace('STATION_', ''))?.fromAyah || 1) || 1)
                                : (parseInt(hifzFromPage) || student?.currentHifzPage || 1)
                }
                assignedRange={
                    mushafMode === 'MURAJAAH'
                        ? {
                            fromSurah: parseInt(mFromSurah) || 1,
                            toSurah: parseInt(mToSurah) || 1,
                            fromAyah: parseInt(mFromAyah) || 1,
                            toAyah: parseInt(mToAyah) || 1,
                            fromPage: getPageForAyah(Number(mFromSurah) || 1, Number(mFromAyah) || 1) || 1,
                            toPage: getPageForAyah(Number(mToSurah) || 1, Number(mToAyah) || 1) || 1
                        }
                        : mushafMode === 'MINOR_MURAJAAH'
                            ? {
                                fromSurah: parseInt(minorMFromSurah) || 1,
                                toSurah: parseInt(minorMToSurah) || 1,
                                fromAyah: parseInt(minorMFromAyah) || 1,
                                toAyah: parseInt(minorMToAyah) || 1,
                                fromPage: getPageForAyah(Number(minorMFromSurah) || 1, Number(minorMFromAyah) || 1) || 1,
                                toPage: getPageForAyah(Number(minorMToSurah) || 1, Number(minorMToAyah) || 1) || 1
                            }
                            : mushafMode?.startsWith('STATION_')
                                ? (() => { 
                                    const st = extraStations.find(s => s.id == mushafMode.replace('STATION_', '')); 
                                    return st ? { 
                                        fromSurah: parseInt(st.fromSurah) || 1, 
                                        toSurah: parseInt(st.toSurah) || 1,
                                        fromAyah: parseInt(st.fromAyah) || 1, 
                                        toAyah: parseInt(st.toAyah) || 1,
                                        fromPage: getPageForAyah(Number(st.fromSurah) || 1, Number(st.fromAyah) || 1) || 1, 
                                        toPage: getPageForAyah(Number(st.toSurah) || 1, Number(st.toAyah) || 1) || 1 
                                    } : null; 
                                })()
                                : {
                                    fromSurah: currentHifzSurah?.id || 1,
                                    toSurah: currentHifzSurah?.id || 1,
                                    fromAyah: parseInt(hifzFromAyah) || 1,
                                    toAyah: parseInt(hifzToAyah) || 1,
                                    fromPage: parseInt(hifzFromPage) || student?.currentHifzPage || 1,
                                    toPage: parseInt(hifzToPage) || student?.currentHifzPage || 1
                                }
                }
                assignedStartPage={
                    mushafMode === 'MURAJAAH'
                        ? (getPageForAyah(Number(mFromSurah) || 1, Number(mFromAyah) || 1) || 1)
                        : mushafMode === 'MINOR_MURAJAAH'
                            ? (getPageForAyah(Number(minorMFromSurah) || 1, Number(minorMFromAyah) || 1) || 1)
                            : mushafMode?.startsWith('STATION_') 
                                ? (getPageForAyah(extraStations.find(s => s.id == mushafMode.replace('STATION_', ''))?.fromSurah || 1, extraStations.find(s => s.id == mushafMode.replace('STATION_', ''))?.fromAyah || 1) || 1)
                                : (parseInt(hifzFromPage) || student?.currentHifzPage || 1)
                }
                studentId={studentId}
                teacherId={user?.id}
            />

            {pendingToRejectId !== null && (
                <div
                    dir="rtl"
                    className="fixed inset-0 flex items-center justify-center p-4"
                    style={{ zIndex: 10050 }}
                >
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
                        onClick={() => {
                            if (approvingPendingId === null) setPendingToRejectId(null);
                        }}
                    />
                    <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0d1522] p-6 shadow-2xl">
                        <div className="flex items-start gap-4">
                            <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400">
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                                </svg>
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                                    رفض وحذف طلب التسميع
                                </h3>
                                <p className="mt-1.5 text-sm font-medium leading-relaxed text-slate-600 dark:text-slate-300">
                                    هل أنت متأكد من رفض وحذف طلب التسميع هذا نهائياً؟ لا يمكن التراجع عن هذا الإجراء.
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 flex items-center justify-end gap-2.5">
                            <button
                                type="button"
                                disabled={approvingPendingId !== null}
                                onClick={() => setPendingToRejectId(null)}
                                className="px-4 py-2.5 rounded-xl text-sm font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                            >
                                إلغاء
                            </button>
                            <button
                                type="button"
                                disabled={approvingPendingId !== null}
                                onClick={executeRejectPending}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black text-white bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-600/20 transition-all disabled:opacity-60"
                            >
                                {approvingPendingId !== null ? (
                                    <>
                                        <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                                        <span>جاري الحذف...</span>
                                    </>
                                ) : (
                                    <>
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                        <span>رفض وحذف</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
