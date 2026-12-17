'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '../lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import Navbar from '../components/Navbar';
import { formatHijri } from '../utils/dateUtils';
import { useTheme } from '../components/ThemeProvider';
import { quranData } from '../data/quranData';
import { pageAyahMap } from '../data/pageAyahMap';
import { getExactPosition, getAyahAtPosition, getSessionPagesBreakdown, parseSessionStations, calculateRangePages } from '../utils/quranUtils';
import { calculateStudentStreak } from '../utils/streakUtils';
import ProfileModal from '../components/ProfileModal';
import { QRCodeSVG } from 'qrcode.react';
import ViewKhayrukumCertificateModal from '../components/ViewKhayrukumCertificateModal';
import { KHAYRUKUM_BRANCHES, getPendingEligibleBranches } from '../utils/khayrukumBranches';
import PeerPointsModal from '../components/PeerPointsModal';
import StudentSelfRecordModal from '../components/StudentSelfRecordModal';
import Cropper from 'react-easy-crop';
import getCroppedImg from '../utils/cropImage';
import { toast } from 'react-hot-toast';

export default function StudentDashboard() {
    const router = useRouter();
    const [student, setStudent] = useState(null);
    const [sessions, setSessions] = useState([]);
    const [holidays, setHolidays] = useState([]);
    const [points, setPoints] = useState(0);
    const [loading, setLoading] = useState(true);
    const [attendanceLog, setAttendanceLog] = useState([]);
    const [planEntries, setPlanEntries] = useState([]);
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [certificates, setCertificates] = useState([]);
    const [selectedCertificate, setSelectedCertificate] = useState(null);
    const [currentCertIndex, setCurrentCertIndex] = useState(0);
    const [showPeerPointsModal, setShowPeerPointsModal] = useState(false);
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const [showAvatarModal, setShowAvatarModal] = useState(false);
    const fileInputRef = useRef(null);
    const [imageToCrop, setImageToCrop] = useState(null);
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
    const [isCropping, setIsCropping] = useState(false);
    const [showStreakInfoModal, setShowStreakInfoModal] = useState(false);
    const [isAchievementLogOpen, setIsAchievementLogOpen] = useState(false);
    const [canSelfRecord, setCanSelfRecord] = useState(false);
    const [selfRecordTeacherId, setSelfRecordTeacherId] = useState(null);
    const [halaqaTeachers, setHalaqaTeachers] = useState([]);
    const [reviewTeachers, setReviewTeachers] = useState([]);
    const [halaqaStudents, setHalaqaStudents] = useState([]);
    const [pendingSelfSessions, setPendingSelfSessions] = useState([]);
    const [showSelfRecordModal, setShowSelfRecordModal] = useState(false);
    const selfRecSnapInitRef = useRef(false);

    const handleAvatarSelection = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(file.name);
        if (!isImage) {
            toast.error('يرجى اختيار ملف صورة (JPG, PNG, WEBP, GIF).');
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            toast.error('حجم الصورة يجب أن لا يتجاوز 2 ميجابايت.');
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        const reader = new FileReader();
        reader.addEventListener('load', () => {
            setImageToCrop(reader.result);
            setIsCropping(true);
        });
        reader.readAsDataURL(file);
    };

    const onCropComplete = (croppedArea, croppedAreaPixels) => {
        setCroppedAreaPixels(croppedAreaPixels);
    };

    const handleUploadCroppedImage = async () => {
        if (!imageToCrop || !croppedAreaPixels) return;

        setIsUploadingAvatar(true);
        setIsCropping(false);

        try {
            const croppedImageBlob = await getCroppedImg(imageToCrop, croppedAreaPixels);
            if (!croppedImageBlob) throw new Error('فشل في قص الصورة');

            const file = new File([croppedImageBlob], `avatar-${Date.now()}.jpg`, { type: 'image/jpeg' });
            const contentType = 'image/jpeg';

            const urlRes = await fetch('/api/upload-url', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filename: file.name, contentType })
            });

            if (!urlRes.ok) throw new Error('فشل في الحصول على رابط الرفع.');

            const { uploadUrl, publicUrl } = await urlRes.json();

            const uploadRes = await fetch(uploadUrl, {
                method: 'PUT',
                body: file,
                headers: {
                    'Content-Type': contentType
                }
            });

            if (!uploadRes.ok) throw new Error('فشل في رفع الصورة.');

            const updateRes = await fetch('/api/students', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': student.id.toString(),
                    'x-user-role': 'STUDENT'
                },
                body: JSON.stringify({ id: student.id, avatar: publicUrl })
            });

            if (!updateRes.ok) {
                const errorText = await updateRes.text();
                throw new Error(`فشل في حفظ الصورة. Server returned: ${updateRes.status} ${errorText}`);
            }
            setStudent({ ...student, avatar: publicUrl });
            toast.success('تم رفع الصورة الشخصية بنجاح!');

        } catch (error) {
            console.error('Upload error:', error);
            toast((t) => (
                <div className="flex flex-col gap-2">
                    <span className="font-bold text-red-600">حدث خطأ أثناء حفظ الصورة</span>
                    <span className="text-sm text-slate-700 dark:text-slate-200 break-words max-w-[250px]" dir="ltr">
                        {error.message.substring(0, 100)}{error.message.length > 100 ? '...' : ''}
                    </span>
                    <button
                        onClick={() => {
                            navigator.clipboard.writeText(error.message);
                            toast.success('تم النسخ بنجاح!', { id: t.id });
                        }}
                        className="bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-white px-3 py-1 rounded-md text-xs font-bold self-end transition-colors"
                    >
                        نسخ التفاصيل 📋
                    </button>
                </div>
            ), { duration: 10000 });
        } finally {
            setIsUploadingAvatar(false);
            setImageToCrop(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleRemoveAvatar = async () => {
        try {
            const updateRes = await fetch('/api/students', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': student.id.toString(),
                    'x-user-role': 'STUDENT'
                },
                body: JSON.stringify({ id: student.id, avatar: null })
            });

            if (!updateRes.ok) throw new Error('فشل في حذف الصورة.');

            setStudent({ ...student, avatar: null });
            setShowAvatarModal(false);
            toast.success('تم حذف الصورة بنجاح.');
        } catch (error) {
            toast.error(error.message);
        }
    };

    const getFirstName = (fullName) => {
        if (!fullName) return '';
        return fullName.trim().split(/\s+/)[0];
    };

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

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) {
            router.push('/login');
            return;
        }

        const user = JSON.parse(storedUser);
        if (user.role !== 'STUDENT') {
            router.push('/login');
            return;
        }

        fetchData(user.id);

        // Reduced from 3s to 30s — on weak mosque network, 3s polling causes
        // requests to pile up and compete, making the whole page feel sluggish
        const interval = setInterval(() => {
            fetch(`/api/points?studentId=${user.id}&aggregate=true&t=${Date.now()}`, { cache: 'no-store' })
                .then(res => res.json())
                .then(pointsData => {
                    const myPoints = pointsData.find(p => p.id === user.id || p.id === parseInt(user.id));
                    setPoints(myPoints ? myPoints.totalPoints : 0);
                })
                .catch(e => console.error(e));
            fetchSelfRecording(user.id);
        }, 30000);

        return () => clearInterval(interval);
    }, []);

    // Observer removed for performance

    const [displaySessions, setDisplaySessions] = useState([]);

    const fetchSelfRecording = useCallback(async (id) => {
        try {
            const res = await fetch(`/api/self-recording?studentId=${id}&t=${Date.now()}`, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                setCanSelfRecord(Boolean(data.canSelfRecord));
                setSelfRecordTeacherId(data.teacherId || null);
                setHalaqaTeachers(Array.isArray(data.halaqaTeachers) ? data.halaqaTeachers : []);
                setReviewTeachers(Array.isArray(data.reviewTeachers) ? data.reviewTeachers : []);
                setHalaqaStudents(Array.isArray(data.halaqaStudents) ? data.halaqaStudents : []);
                setPendingSelfSessions(Array.isArray(data.pendingSessions) ? data.pendingSessions : []);
            }
        } catch (err) {
            console.error('Error fetching self-recording status:', err);
        }
    }, []);

    const fetchData = useCallback(async (id) => {
        try {
            const [studentRes, sessionsRes, holidaysRes, pointsRes, certsRes, attendanceRes, planRes, selfRecRes] = await Promise.all([
                fetch(`/api/students?id=${id}&full=true`),
                fetch(`/api/sessions?studentId=${id}`),
                fetch(`/api/holidays`),
                fetch(`/api/points?studentId=${id}&aggregate=true`),
                fetch(`/api/certificates?studentId=${id}`),
                fetch(`/api/attendance?studentId=${id}`),
                fetch(`/api/students/plan?studentId=${id}`),
                fetch(`/api/self-recording?studentId=${id}&t=${Date.now()}`, { cache: 'no-store' })
            ]);

            if (selfRecRes && selfRecRes.ok) {
                const selfData = await selfRecRes.json();
                setCanSelfRecord(Boolean(selfData.canSelfRecord));
                setSelfRecordTeacherId(selfData.teacherId || null);
                setHalaqaTeachers(Array.isArray(selfData.halaqaTeachers) ? selfData.halaqaTeachers : []);
                setReviewTeachers(Array.isArray(selfData.reviewTeachers) ? selfData.reviewTeachers : []);
                setHalaqaStudents(Array.isArray(selfData.halaqaStudents) ? selfData.halaqaStudents : []);
                setPendingSelfSessions(Array.isArray(selfData.pendingSessions) ? selfData.pendingSessions : []);
            }

            if (studentRes.ok) {
                const studentData = await studentRes.json();
                const myData = Array.isArray(studentData) ? studentData.find(s => s.id === id || s.id === parseInt(id)) : studentData;
                if (myData && !myData.error) setStudent(myData);
            }

            if (holidaysRes.ok) {
                setHolidays(await holidaysRes.json());
            }

            if (pointsRes.ok) {
                const pointsData = await pointsRes.json();
                const myPoints = pointsData.find(p => p.id === id || p.id === parseInt(id));
                setPoints(myPoints ? myPoints.totalPoints : 0);
            }

            if (certsRes.ok) {
                const certsData = await certsRes.json();
                const sortedCerts = (certsData || []).sort((a, b) => parseInt(b.branchNumber) - parseInt(a.branchNumber));
                setCertificates(sortedCerts);
                setCurrentCertIndex(0);
            }

            if (attendanceRes && attendanceRes.ok) {
                const attendanceData = await attendanceRes.json();
                setAttendanceLog(attendanceData || []);
            }

            if (planRes && planRes.ok) {
                const planData = await planRes.json();
                setPlanEntries(planData || []);
            }

            if (sessionsRes.ok) {
                const rawSessions = await sessionsRes.json();
                const sortedAll = [...rawSessions].sort((a, b) => new Date(b.date) - new Date(a.date));
                setSessions(sortedAll);

                const filtered = sortedAll.slice(0, 20);
                setDisplaySessions(filtered);
            }
        } catch (error) {
            console.error("Error fetching data", error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!student?.id || !student?.halaqaId) return;
        selfRecSnapInitRef.current = false;
        const triggerKey = `halaqa_${student.halaqaId}`;

        const unsubscribe = onSnapshot(
            doc(db, 'self_recording_triggers', triggerKey),
            (snap) => {
                if (!selfRecSnapInitRef.current) {
                    selfRecSnapInitRef.current = true;
                    return;
                }
                const snapData = snap.data();
                fetchSelfRecording(student.id);
                if (
                    snapData?.event === 'APPROVE_ALL' ||
                    (snapData?.event === 'APPROVE' && (!snapData.studentId || Number(snapData.studentId) === Number(student.id)))
                ) {
                    fetchData(student.id);
                }
            },
            (err) => {
                console.error('Student self-recording realtime listener error:', err);
            }
        );

        return () => unsubscribe();
    }, [student?.id, student?.halaqaId, fetchSelfRecording, fetchData]);

    const juzData = [
        { juz: 1, startPage: 2 }, { juz: 2, startPage: 22 }, { juz: 3, startPage: 42 },
        { juz: 4, startPage: 62 }, { juz: 5, startPage: 82 }, { juz: 6, startPage: 102 },
        { juz: 7, startPage: 122 }, { juz: 8, startPage: 142 }, { juz: 9, startPage: 162 },
        { juz: 10, startPage: 182 }, { juz: 11, startPage: 202 }, { juz: 12, startPage: 222 },
        { juz: 13, startPage: 242 }, { juz: 14, startPage: 262 }, { juz: 15, startPage: 282 },
        { juz: 16, startPage: 302 }, { juz: 17, startPage: 322 }, { juz: 18, startPage: 342 },
        { juz: 19, startPage: 362 }, { juz: 20, startPage: 382 }, { juz: 21, startPage: 402 },
        { juz: 22, startPage: 422 }, { juz: 23, startPage: 442 }, { juz: 24, startPage: 462 },
        { juz: 25, startPage: 482 }, { juz: 26, startPage: 502 }, { juz: 27, startPage: 522 },
        { juz: 28, startPage: 542 }, { juz: 29, startPage: 562 }, { juz: 30, startPage: 582 },
        { juz: 31, startPage: 605 }
    ];

    const getSurahPages = (surahId) => {
        const surah = quranData.find(s => s.id === surahId);
        if (!surah) return [];
        const nextSurah = quranData.find(s => s.id === surahId + 1);
        let endPage = nextSurah ? nextSurah.startPage : 604;

        if (pageAyahMap && pageAyahMap[endPage]) {
            if (!pageAyahMap[endPage][surahId]) {
                endPage = endPage - 1;
            }
        }
        const pages = [];
        for (let i = surah.startPage; i <= endPage; i++) pages.push(i);
        return pages;
    };

    const calculateIntelligence = () => {
        if (!student) return null;

        // --- Hifz Logic with Direction Detection ---
        const currentSurahId = student.currentHifzSurahId || 114;
        const surah = quranData.find(s => s.id === currentSurahId) || quranData[113];
        const allowedPages = getSurahPages(currentSurahId);

        // Filter sessions for this specific surah to detect direction
        const hifzHistory = sessions.filter(s => s.hifzSurah === surah.name && s.hifzToPage);
        let hifzDirection = 'ASC'; // Default: 1 -> 604
        if (hifzHistory.length >= 2) {
            // If latest page is GREATER than previous, we are moving ASCENDING (Forward)
            if (hifzHistory[0].hifzToPage > hifzHistory[1].hifzToPage) {
                hifzDirection = 'ASC';
            } else if (hifzHistory[0].hifzToPage < hifzHistory[1].hifzToPage) {
                hifzDirection = 'DESC';
            }
        }

        const lastSessionForSurah = hifzHistory[0];

        let hifzFromPage = surah.startPage;
        let hifzToPage = surah.startPage;
        let hifzFromAyah = 1;
        let hifzToAyah = surah.ayahs;

        if (lastSessionForSurah && lastSessionForSurah.hifzToPage) {
            const lastPage = lastSessionForSurah.hifzToPage;
            const nextPage = (hifzDirection === 'ASC') ? lastPage + 1 : lastPage - 1;

            if (allowedPages.includes(nextPage)) {
                hifzFromPage = nextPage;

                // Get Start Ayah for nextPage
                if (pageAyahMap && pageAyahMap[nextPage] && pageAyahMap[nextPage][currentSurahId]) {
                    const pageData = pageAyahMap[nextPage][currentSurahId];
                    hifzFromAyah = (typeof pageData === 'object') ? (hifzDirection === 'ASC' ? pageData.start : pageData.end) : 1;
                }

                // Calculate ToPage based on target
                const target = student.dailyTargetPages || 1;
                let potentialToPage = (hifzDirection === 'ASC') ? hifzFromPage + (Math.ceil(target) - 1) : hifzFromPage - (Math.ceil(target) - 1);

                const lastAllowed = allowedPages[allowedPages.length - 1];
                const firstAllowed = allowedPages[0];
                if (hifzDirection === 'ASC' && potentialToPage > lastAllowed) potentialToPage = lastAllowed;
                if (hifzDirection === 'DESC' && potentialToPage < firstAllowed) potentialToPage = firstAllowed;

                hifzToPage = potentialToPage;

                // Get End Ayah for hifzToPage
                if (pageAyahMap && pageAyahMap[hifzToPage] && pageAyahMap[hifzToPage][currentSurahId]) {
                    const pageData = pageAyahMap[hifzToPage][currentSurahId];
                    hifzToAyah = (typeof pageData === 'object') ? (hifzDirection === 'ASC' ? pageData.end : pageData.start) : pageData;
                }
            } else {
                // Finished Surah or edge case
                hifzFromPage = hifzDirection === 'DESC' ? allowedPages[allowedPages.length - 1] : allowedPages[0];
                hifzToPage = hifzFromPage;
                if (pageAyahMap && pageAyahMap[hifzFromPage] && pageAyahMap[hifzFromPage][currentSurahId]) {
                    const pageData = pageAyahMap[hifzFromPage][currentSurahId];
                    hifzFromAyah = (typeof pageData === 'object') ? pageData.start : 1;
                    hifzToAyah = (typeof pageData === 'object') ? pageData.end : pageData;
                }
            }
        } else {
            // Fresh start for this surah
            hifzFromPage = surah.startPage;
            const target = student.dailyTargetPages || 1;
            let potentialToPage = hifzFromPage + (Math.ceil(target) - 1);
            const lastAllowed = allowedPages[allowedPages.length - 1];
            if (potentialToPage > lastAllowed) potentialToPage = lastAllowed;

            hifzToPage = potentialToPage;

            // Set From/To Ayahs
            if (pageAyahMap && pageAyahMap[hifzFromPage] && pageAyahMap[hifzFromPage][currentSurahId]) {
                const pageData = pageAyahMap[hifzFromPage][currentSurahId];
                hifzFromAyah = (typeof pageData === 'object') ? pageData.start : 1;
            }
            if (pageAyahMap && pageAyahMap[hifzToPage] && pageAyahMap[hifzToPage][currentSurahId]) {
                const pageData = pageAyahMap[hifzToPage][currentSurahId];
                hifzToAyah = (typeof pageData === 'object') ? pageData.end : pageData;
            }
        }

        // --- Review Logic with Direction Detection ---
        const murajaahHistory = sessions.filter(s => s.murajaahToSurah);
        let mDirection = 'ASC'; // Default: Fatiha -> Nas
        if (murajaahHistory.length >= 2) {
            const s0Id = quranData.find(s => s.name === murajaahHistory[0].murajaahToSurah)?.id || 0;
            const s1Id = quranData.find(s => s.name === murajaahHistory[1].murajaahToSurah)?.id || 0;
            // If latest ID is smaller than previous, we are going DESCENDING (Nas -> Fatiha)
            if (s0Id < s1Id && s0Id !== 0 && s1Id !== 0) {
                mDirection = 'DESC';
            } else if (s0Id > s1Id && s0Id !== 0 && s1Id !== 0) {
                mDirection = 'ASC';
            }
        }

        const latestSessionOverall = murajaahHistory[0];
        const lastReviewSurahName = latestSessionOverall?.murajaahToSurah || student.hifzProgress || 'الفاتحة';
        const lastReviewSurah = quranData.find(s => s.name === lastReviewSurahName) || quranData[0];
        const lastReviewFromSurahName = latestSessionOverall?.murajaahFromSurah || lastReviewSurahName;
        const lastReviewFromSurah = quranData.find(s => s.name === lastReviewFromSurahName) || lastReviewSurah;

        let rStartSurah, rEndSurah, rStartPage, rEndPage;
        let reviewFromAyah = 1, reviewToAyah = 1;
        let reviewGoal = '';

        if (student.reviewPlan?.includes('جزء')) {
            const currentJuzIdx = juzData.findIndex(j => j.startPage > (lastReviewSurah.startPage || 1)) - 1;

            let targetIncrement = 1;
            if (student.reviewPlan.includes('نصف')) targetIncrement = 0.5;
            else if (student.reviewPlan.includes('ربع')) targetIncrement = 0.25;
            else if (student.reviewPlan.includes('جزئين')) targetIncrement = 2;
            else if (student.reviewPlan.includes('ثلاث')) targetIncrement = 3;

            const lastPagesCount = latestSessionOverall?.pagesCount || 0;
            const threshold = (targetIncrement * 20) * 0.6;
            let moveNextBlock = lastPagesCount >= threshold;

            let targetJuzIdx = currentJuzIdx;
            const relevantSurah = mDirection === 'DESC' ? lastReviewSurah : lastReviewFromSurah;
            let isSecondHalf = relevantSurah.startPage >= (juzData[currentJuzIdx].startPage + 10);

            if (moveNextBlock) {
                if (targetIncrement === 0.5) {
                    if (mDirection === 'DESC') {
                        if (!isSecondHalf) { targetJuzIdx = currentJuzIdx - 1; isSecondHalf = true; }
                        else { isSecondHalf = false; }
                    } else {
                        if (isSecondHalf) { targetJuzIdx = currentJuzIdx + 1; isSecondHalf = false; }
                        else { isSecondHalf = true; }
                    }
                } else {
                    targetJuzIdx = mDirection === 'DESC' ? currentJuzIdx - 1 : currentJuzIdx + 1;
                }
            }

            if (targetJuzIdx < 0) targetJuzIdx = 0;
            if (targetJuzIdx > 29) targetJuzIdx = 29;

            const targetJuz = juzData[targetJuzIdx];
            const nextJuzStartPage = juzData[targetJuzIdx + 1]?.startPage || 605;

            if (targetIncrement === 0.5) {
                const midPage = targetJuz.startPage + 10;
                let startP, endP;
                if (isSecondHalf) { startP = midPage; endP = nextJuzStartPage - 1; }
                else { startP = targetJuz.startPage; endP = midPage - 1; }

                rStartSurah = quranData.find(s => s.startPage >= startP) || quranData[0];
                rEndSurah = quranData.slice().reverse().find(s => s.startPage <= endP) || quranData[113];
                rStartPage = startP; rEndPage = endP;
            } else {
                const endJuzIdx = Math.max(0, Math.min(29, mDirection === 'DESC' ? targetJuzIdx + Math.floor(targetIncrement) - 1 : targetJuzIdx - Math.floor(targetIncrement) + 1));
                const endJuzEndPage = (juzData[endJuzIdx + 1]?.startPage || 605) - 1;

                rStartSurah = quranData.find(s => s.startPage >= targetJuz.startPage) || quranData[0];
                rEndSurah = quranData.slice().reverse().find(s => s.startPage <= endJuzEndPage) || quranData[113];
                rStartPage = targetJuz.startPage; rEndPage = endJuzEndPage;
            }
            reviewGoal = `من ${rStartSurah.name} إلى ${rEndSurah.name}`;

            if (pageAyahMap && pageAyahMap[rStartPage] && pageAyahMap[rStartPage][rStartSurah.id]) {
                const pageData = pageAyahMap[rStartPage][rStartSurah.id];
                reviewFromAyah = (typeof pageData === 'object') ? pageData.start : 1;
            }
            if (pageAyahMap && pageAyahMap[rEndPage] && pageAyahMap[rEndPage][rEndSurah.id]) {
                const pageData = pageAyahMap[rEndPage][rEndSurah.id];
                reviewToAyah = (typeof pageData === 'object') ? pageData.end : pageData;
            }
        } else {
            const nextReviewStartSurah = quranData.find(s => s.id === (mDirection === 'DESC' ? lastReviewSurah.id - 1 : lastReviewSurah.id + 1)) || lastReviewSurah;

            let targetPages = 0;
            const planStr = student.reviewPlan || "";
            const match = planStr.match(/\d+/);
            if (match) {
                targetPages = parseInt(match[0]);
            } else if (planStr.includes('وجه') || planStr.includes('صفحة')) {
                targetPages = 1;
            }

            if (targetPages > 0) {
                const startA = Number(latestSessionOverall?.murajaahToAyah) || 1;
                let startSId = nextReviewStartSurah.id;

                // If they have history, start from where they left off
                if (latestSessionOverall && latestSessionOverall.murajaahToSurah) {
                    const lastSurahObj = quranData.find(s => s.name === latestSessionOverall.murajaahToSurah);
                    if (lastSurahObj) {
                        const isFinished = Number(latestSessionOverall.murajaahToAyah) >= Number(lastSurahObj.ayahs);
                        if (isFinished) {
                            startSId = mDirection === 'DESC' ? lastSurahObj.id - 1 : lastSurahObj.id + 1;
                            if (startSId < 1) startSId = 114;
                            if (startSId > 114) startSId = 1;
                        } else {
                            startSId = lastSurahObj.id;
                        }
                    }
                }

                rStartSurah = quranData.find(s => s.id === startSId) || nextReviewStartSurah;
                const startPos = getExactPosition(rStartSurah.id, startSId === nextReviewStartSurah.id ? startA : 1, false);

                if (startPos !== null) {
                    rStartPage = Math.floor(startPos);
                    reviewFromAyah = startSId === nextReviewStartSurah.id ? startA : 1;

                    const sign = mDirection === 'DESC' ? -1 : 1;
                    let endPos = startPos + (sign * targetPages);
                    if (endPos < 1) endPos = 1;
                    if (endPos > 604.99) endPos = 604.99;

                    const predicted = getAyahAtPosition(endPos);
                    if (predicted) {
                        rEndSurah = quranData.find(s => s.id === predicted.surahId) || rStartSurah;
                        rEndPage = Math.floor(endPos);
                        reviewToAyah = predicted.ayah;
                    } else {
                        rEndSurah = rStartSurah;
                        rEndPage = rStartPage;
                        reviewToAyah = 1;
                    }
                } else {
                    rStartSurah = nextReviewStartSurah;
                    rEndSurah = nextReviewStartSurah;
                    rStartPage = nextReviewStartSurah.startPage || 1;
                    rEndPage = rStartPage;
                }

                if (rStartSurah.id !== rEndSurah.id) {
                    reviewGoal = `من سورة ${rStartSurah.name} إلى ${rEndSurah.name}`;
                } else {
                    reviewGoal = `من سورة ${rStartSurah.name}`;
                }
            } else {
                rStartSurah = nextReviewStartSurah; rEndSurah = nextReviewStartSurah;
                rStartPage = nextReviewStartSurah.startPage || 1; rEndPage = rStartPage;
                reviewGoal = `من سورة ${nextReviewStartSurah.name}`;
            }
        }

        let reviewFromPage = Math.min(rStartPage, rEndPage);
        let reviewToPage = Math.max(rStartPage, rEndPage);
        let reviewFromSurah = rStartPage < rEndPage ? rStartSurah : rEndSurah;
        let reviewToSurah = rStartPage < rEndPage ? rEndSurah : rStartSurah;

        // Use the exactly predicted Ayahs. Adjust if direction is descending to keep 'From' as the smaller value.
        if (mDirection === 'DESC') {
            const tempAyah = reviewFromAyah;
            reviewFromAyah = reviewToAyah;
            reviewToAyah = tempAyah;
        }

        const reviewObj = {
            surah: reviewFromSurah.id !== reviewToSurah.id ? `${reviewFromSurah.name} إلى ${reviewToSurah.name}` : reviewFromSurah.name,
            surahPages: Math.abs(reviewToPage - reviewFromPage) + 1,
            fromPage: reviewFromPage,
            toPage: reviewToPage,
            fromAyah: reviewFromAyah,
            toAyah: reviewToAyah,
            text: reviewGoal
        };

        // --- Lag Status Logic ---
        const lastDate = sessions.length > 0 ? new Date(sessions[0].date) : null;
        const today = new Date();
        const getPlanDaysBetween = (start, end) => {
            if (!start) return 0;
            let count = 0; let cur = new Date(start); cur.setHours(0, 0, 0, 0);
            let targetEnd = new Date(end); targetEnd.setHours(0, 0, 0, 0);
            cur.setDate(cur.getDate() + 1);
            while (cur <= targetEnd) {
                const day = cur.getDay();
                if (day >= 0 && day <= 3) {
                    const dateStr = cur.toISOString().split('T')[0];
                    const isH = holidays.some(h => {
                        const hStart = new Date(h.startDate).toISOString().split('T')[0];
                        const hEnd = new Date(h.endDate).toISOString().split('T')[0];
                        return dateStr >= hStart && dateStr <= hEnd && (!h.halaqaId || h.halaqaId === student.halaqaId);
                    });
                    if (!isH) count++;
                }
                cur.setDate(cur.getDate() + 1);
            }
            return count;
        };

        const missedDays = getPlanDaysBetween(lastDate, today);
        let status = 'green'; let label = 'أنت مبدع ومستمر!';
        if (missedDays === 1) { status = 'orange'; label = 'متأخر يوماً واحداً'; }
        else if (missedDays > 1) { status = 'red'; label = `متأخر ${missedDays} أيام!`; }

        return {
            hifz: {
                surah: surah.name,
                fromPage: hifzFromPage,
                toPage: hifzToPage,
                fromAyah: hifzFromAyah,
                toAyah: hifzToAyah,
                range: `ص ${hifzFromPage} - ص ${hifzToPage}`,
                surahPages: `${allowedPages[0]} - ${allowedPages[allowedPages.length - 1]}`
            },
            review: reviewObj,
            status,
            label
        };
    };

    // ThemeProvider no longer blocks on mounted — guard removed

    if (loading && !student) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-noto rtl transition-colors duration-300" dir="rtl">
                {/* Navbar skeleton */}
                <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border-b border-slate-200 dark:border-slate-800 fixed top-0 w-full z-50 h-20 animate-pulse">
                    <div className="max-w-2xl mx-auto px-4 h-full flex items-center justify-between">
                        <div className="h-8 w-32 bg-slate-200 dark:bg-slate-800 rounded-xl"></div>
                        <div className="h-8 w-24 bg-slate-200 dark:bg-slate-800 rounded-xl"></div>
                    </div>
                </div>

                <main className="max-w-2xl mx-auto px-4 pt-8 pb-12 space-y-8 animate-pulse">
                    {/* Hero Header Skeleton */}
                    <div className="h-48 bg-slate-200 dark:bg-slate-900 rounded-[2.5rem] p-8 flex items-center gap-6 border border-slate-100 dark:border-slate-850">
                        <div className="w-20 h-20 bg-slate-350 dark:bg-slate-800 rounded-3xl"></div>
                        <div className="space-y-3 flex-1">
                            <div className="h-8 w-1/3 bg-slate-350 dark:bg-slate-800 rounded-xl"></div>
                            <div className="h-4 w-2/3 bg-slate-350 dark:bg-slate-800 rounded-xl"></div>
                        </div>
                    </div>

                    {/* Next Assignment Card Skeleton */}
                    <div className="bg-[#0f172a] rounded-[3rem] p-8 md:p-10 border border-slate-800 space-y-6">
                        <div className="h-8 w-1/2 bg-slate-800 rounded-xl"></div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="h-40 bg-slate-900/50 rounded-[2rem] border border-slate-800"></div>
                            <div className="h-40 bg-slate-900/50 rounded-[2rem] border border-slate-800"></div>
                        </div>
                    </div>

                    {/* Progress Cards Skeleton */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="h-36 bg-slate-200 dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-850"></div>
                        <div className="h-36 bg-slate-200 dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-850"></div>
                    </div>

                    {/* Achievement Log Skeleton */}
                    <div className="bg-[#0f172a] rounded-[3rem] p-8 border border-slate-800 h-80"></div>
                </main>
            </div>
        );
    }

    const intel = calculateIntelligence();

    if (!student) {
        const handleLogout = () => {
            localStorage.removeItem('user');
            router.push('/login');
        };
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-main)]">
                <div className="w-12 h-12 border-4 border-red-500 border-t-red-600 rounded-full animate-spin"></div>
                <p className="mt-4 text-red-500 font-bold">حدث خطأ في تحميل البيانات</p>
                <button onClick={handleLogout} className="mt-4 px-4 py-2 bg-red-600 text-white rounded">
                    تسجيل الخروج
                </button>
            </div>
        );
    }

    const calculateStreak = () => {
        if (!attendanceLog || !sessions) return 0;
        return calculateStudentStreak(attendanceLog, sessions, student.halaqa?.streakCriteria);
    };

    const isKhatim = student.juzCount === 30;

    const formatArabicPagesCount = (count, suffix = '') => {
        const num = parseInt(count, 10);
        if (isNaN(num) || num <= 0) return '';
        let text = '';
        if (num === 1) text = 'صفحة واحدة';
        else if (num === 2) text = 'صفحتان';
        else if (num >= 3 && num <= 10) text = `${num} صفحات`;
        else text = `${num} صفحة`;
        return suffix ? `${text} ${suffix}` : text;
    };

    // Process plan entries for the unified assignment card
    const todayStr = new Date().toISOString().split('T')[0];
    let activePlanEntry = null;
    let planHifzSummary = null;
    let planReviewSummaries = null;
    let planDateLabel = null;
    let planStatusType = 'auto'; // 'today' | 'overdue' | 'future' | 'auto'

    if (planEntries && planEntries.length > 0) {
        const dateGroups = {};
        const groupedEntries = [];

        planEntries.forEach(entry => {
            try {
                const dateKey = new Date(entry.date).toISOString().split('T')[0];
                if (!dateGroups[dateKey]) {
                    dateGroups[dateKey] = {
                        date: entry.date,
                        hifzEntries: [],
                        reviewEntries: [],
                        isCompleted: true
                    };
                    groupedEntries.push(dateGroups[dateKey]);
                }
                if (entry.isCompleted === false) {
                    dateGroups[dateKey].isCompleted = false;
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

        const todaysEntry = groupedEntries.find(g => new Date(g.date).toISOString().split('T')[0] === todayStr && !g.isCompleted);
        const nextPendingEntry = !todaysEntry ? groupedEntries.find(g => !g.isCompleted) : null;
        activePlanEntry = todaysEntry || nextPendingEntry;

        if (activePlanEntry) {
            const entryDateStr = new Date(activePlanEntry.date).toISOString().split('T')[0];
            const isToday = entryDateStr === todayStr;
            const isPast = entryDateStr < todayStr;
            const isFuture = entryDateStr > todayStr;

            if (isToday) {
                planStatusType = 'today';
                planDateLabel = `مطلوب اليوم • ${formatHijri(new Date(activePlanEntry.date), 'long')}`;
            } else if (isPast) {
                planStatusType = 'overdue';
                planDateLabel = `واجب متأخر • ${formatHijri(new Date(activePlanEntry.date), 'long')}`;
            } else if (isFuture) {
                planStatusType = 'future';
                planDateLabel = `الواجب القادم • ${formatHijri(new Date(activePlanEntry.date), 'long')}`;
            }

            if (activePlanEntry.hifzEntries.length > 0) {
                const sortedH = [...activePlanEntry.hifzEntries].sort((a, b) => b.surahId - a.surahId);
                const firstH = sortedH[0];
                const surahObj = quranData.find(s => s.id === firstH.surahId);
                planHifzSummary = {
                    surah: surahObj ? surahObj.name : `سورة ${firstH.surahId}`,
                    fromAyah: firstH.fromAyah,
                    toAyah: firstH.toAyah,
                    count: activePlanEntry.hifzEntries.length
                };
            }

            if (activePlanEntry.reviewEntries.length > 0) {
                planReviewSummaries = [];
                const sortedEntries = [...activePlanEntry.reviewEntries].sort((a, b) => {
                    const fromA = a.fromAyah || 0;
                    const fromB = b.fromAyah || 0;
                    return fromA - fromB;
                });

                for (const entry of sortedEntries) {
                    let fromSurahName = '';
                    let toSurahName = '';

                    if (entry.surahId) {
                        const sObj = quranData.find(s => s.id === entry.surahId);
                        if (sObj) fromSurahName = sObj.name;
                    }
                    
                    const targetId = entry.toSurahId || entry.surahId;
                    if (targetId) {
                        const sObj = quranData.find(s => s.id === targetId);
                        if (sObj) toSurahName = sObj.name;
                    }

                    const minPage = entry.fromAyah;
                    const maxPage = entry.toAyah;

                    if (!fromSurahName && minPage && pageAyahMap[minPage.toString()]) {
                        const keys = Object.keys(pageAyahMap[minPage.toString()]).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k)));
                        if (keys.length > 0) {
                            const sObj = quranData.find(s => s.id === parseInt(keys[0]));
                            if (sObj) fromSurahName = sObj.name;
                        }
                    }
                    if (!toSurahName && maxPage && pageAyahMap[maxPage.toString()]) {
                        const keys = Object.keys(pageAyahMap[maxPage.toString()]).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k)));
                        if (keys.length > 0) {
                            const sObj = quranData.find(s => s.id === parseInt(keys[keys.length - 1]));
                            if (sObj) toSurahName = sObj.name;
                        }
                    }

                    planReviewSummaries.push({
                        pagesCount: (maxPage || 0) - (minPage || 0) + 1,
                        fromPage: minPage,
                        toPage: maxPage,
                        fromSurah: fromSurahName,
                        toSurah: toSurahName
                    });
                }
            }
        }
    }

    const pendingBranches = getPendingEligibleBranches(student.juzCount, student.currentHifzSurahId, certificates);
    const highestPendingBranch = pendingBranches.length > 0 ? pendingBranches[0] : null;

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-noto rtl transition-colors duration-300" dir="rtl">


            {showAvatarModal && student?.avatar && (
                <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm overflow-hidden flex flex-col shadow-2xl">
                        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800">
                            <h3 className="font-bold">صورتك الشخصية</h3>
                            <button onClick={() => setShowAvatarModal(false)} className="text-slate-500 hover:text-red-500 w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                                ✖
                            </button>
                        </div>
                        <div className="p-8 flex justify-center bg-slate-100 dark:bg-slate-950 relative">
                            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/5 pointer-events-none"></div>
                            <img loading="lazy" decoding="async" src={student.avatar} alt="صورة شخصية" className="w-48 h-48 rounded-[2rem] object-cover shadow-xl relative z-10" />
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-800 space-y-3">
                            <button
                                onClick={() => { setShowAvatarModal(false); fileInputRef.current?.click(); }}
                                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-bold transition-colors shadow-lg shadow-emerald-600/20"
                            >
                                تغيير الصورة
                            </button>
                            <button
                                onClick={handleRemoveAvatar}
                                className="w-full bg-red-100 hover:bg-red-200 text-red-600 dark:bg-red-500/10 dark:hover:bg-red-500/20 dark:text-red-500 py-3 rounded-xl font-bold transition-colors"
                            >
                                حذف الصورة
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isCropping && imageToCrop && (
                <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md overflow-hidden flex flex-col h-[500px]">
                        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800">
                            <h3 className="font-bold">تعديل الصورة الشخصية</h3>
                            <button onClick={() => { setIsCropping(false); setImageToCrop(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} className="text-slate-500 hover:text-red-500">
                                ✖
                            </button>
                        </div>
                        <div className="relative flex-1 bg-slate-900">
                            <Cropper
                                image={imageToCrop}
                                crop={crop}
                                zoom={zoom}
                                aspect={1}
                                cropShape="round"
                                showGrid={false}
                                onCropChange={setCrop}
                                onCropComplete={onCropComplete}
                                onZoomChange={setZoom}
                            />
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-800 space-y-4">
                            <div className="flex items-center gap-4">
                                <span className="text-sm">🔍</span>
                                <input
                                    type="range"
                                    value={zoom}
                                    min={1}
                                    max={3}
                                    step={0.1}
                                    aria-labelledby="Zoom"
                                    onChange={(e) => setZoom(e.target.value)}
                                    className="flex-1 w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                                />
                            </div>
                            <div className="flex gap-3">
                                <button
                                    onClick={handleUploadCroppedImage}
                                    disabled={isUploadingAvatar}
                                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded-xl font-bold transition-colors disabled:opacity-50"
                                >
                                    {isUploadingAvatar ? 'جاري الرفع...' : 'حفظ واعتماد'}
                                </button>
                                <button
                                    onClick={() => { setIsCropping(false); setImageToCrop(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                                    className="px-6 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 rounded-xl font-bold transition-colors"
                                >
                                    إلغاء
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <main className="max-w-2xl mx-auto px-4 pt-8 pb-12">
                {/* Under Construction Banner */}
                <div className="bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 p-4 rounded-2xl text-center font-bold text-sm border border-amber-200 dark:border-amber-800/50 shadow-sm flex flex-col sm:flex-row items-center justify-center gap-3 mb-8 ">
                    <span className="text-2xl">🚧</span>
                    <span>ملاحظة: حساب الطالب لا يزال قيد التطوير والعمل. قد تواجه بعض النواقص في الميزات الحالية.</span>
                </div>



                {/* Self-Recording Banner & Pending Sessions for Enabled Students */}
                {(canSelfRecord || pendingSelfSessions.length > 0) && (
                    <div className="mb-8 space-y-4">
                        {canSelfRecord && (
                            <div
                                onClick={() => setShowSelfRecordModal(true)}
                                className="bg-gradient-to-r from-emerald-50 to-teal-50/80 dark:from-emerald-950/35 dark:to-slate-900 p-5 rounded-[2rem] border border-emerald-200 dark:border-emerald-700/60 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4 hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer group"
                            >
                                <div className="flex items-center gap-4 text-center sm:text-right flex-col sm:flex-row">
                                    <div className="w-12 h-12 bg-emerald-600 text-white rounded-2xl flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <h3 className="font-black text-emerald-900 dark:text-slate-100 text-lg sm:text-xl">تسجيل تسميع اليوم</h3>
                                        <p className="text-emerald-700 dark:text-slate-300 text-xs sm:text-sm font-medium mt-0.5">
                                            أتاح لك المعلم تسجيل مقاطع الحفظ والمراجعة والجلسات لرفعها للاعتماد
                                        </p>
                                    </div>
                                </div>
                                <div className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-3 rounded-xl font-black text-sm shrink-0 shadow-sm flex items-center gap-2 transition-colors">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                                    </svg>
                                    <span>تسجيل جلسة جديدة</span>
                                </div>
                            </div>
                        )}

                        {pendingSelfSessions.length > 0 && (
                            <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-5 border border-amber-200 dark:border-slate-700/80 shadow-md space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-black text-sm">
                                        <svg className="w-5 h-5 text-amber-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                        <span>جلسات مرسلة بانتظار اعتماد المعلم ({pendingSelfSessions.length})</span>
                                    </div>
                                </div>
                                <div className="space-y-2.5">
                                    {pendingSelfSessions.map((ps) => {
                                        const p = ps.payload || {};
                                        const stList = parseSessionStations(p.stations);
                                        const primaryMajorP = p.murajaahFromSurah
                                            ? calculateRangePages(p.murajaahFromSurah, p.murajaahFromAyah || 1, p.murajaahToSurah || p.murajaahFromSurah, p.murajaahToAyah || 999)
                                            : 0;
                                        const todayRiyadh = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date());
                                        const targetDateOnly = p.sessionDateOnly || (p.sessionDate ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date(p.sessionDate)) : null);
                                        const isPastDay = Boolean(targetDateOnly && targetDateOnly < todayRiyadh);
                                        const sessionDayLabel = targetDateOnly
                                            ? formatHijri(`${targetDateOnly}T12:00:00`, 'noYear')
                                            : null;
                                        const formatListeners = (list) => (Array.isArray(list) ? list.map(l => l.type === 'TEACHER' ? `أ. ${l.name}` : `الطالب: ${l.name}`).join('، ') : '');
                                        return (
                                            <div key={ps.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 flex flex-col gap-1.5 text-right">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-black">
                                                            بانتظار الاعتماد
                                                        </span>
                                                        {sessionDayLabel && (
                                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black inline-flex items-center gap-1 ${
                                                                isPastDay
                                                                    ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300'
                                                                    : 'bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                                            }`}>
                                                                <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                                </svg>
                                                                <span>يوم التسميع: {sessionDayLabel}</span>
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                                        {p.pagesCount || 0} صفحة • {new Date(ps.createdAt).toLocaleTimeString('ar-SA', { hour: 'numeric', minute: '2-digit' })}
                                                    </span>
                                                </div>
                                                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 space-y-1">
                                                    {p.recitedToTeacherName && (
                                                        <div className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                                                            <svg className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                            </svg>
                                                            <span>سمّع الحفظ عند: أ. {p.recitedToTeacherName}</span>
                                                        </div>
                                                    )}
                                                    {p.hifzSurah && (
                                                        <div className="text-emerald-700 dark:text-emerald-400">الحفظ: سورة {p.hifzSurah} (آية {p.hifzFromAyah} - {p.hifzToAyah})</div>
                                                    )}
                                                    {p.murajaahFromSurah && (
                                                        <div>
                                                            <div className="text-indigo-700 dark:text-indigo-400">المراجعة الكبرى: {p.murajaahFromSurah} ({p.murajaahFromAyah}) ← {p.murajaahToSurah} ({p.murajaahToAyah}) ({primaryMajorP} ص)</div>
                                                            {Array.isArray(p.majorReviewListeners) && p.majorReviewListeners.length > 0 && (
                                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 pr-2">سمّع عند: {formatListeners(p.majorReviewListeners)}</div>
                                                            )}
                                                        </div>
                                                    )}
                                                    {p.minorMurajaahFromSurah && (
                                                        <div>
                                                            <div className="text-sky-700 dark:text-sky-400">المراجعة الصغرى: {p.minorMurajaahFromSurah} ({p.minorMurajaahFromAyah}) ← {p.minorMurajaahToSurah} ({p.minorMurajaahToAyah})</div>
                                                            {Array.isArray(p.minorReviewListeners) && p.minorReviewListeners.length > 0 && (
                                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 pr-2">سمّع عند: {formatListeners(p.minorReviewListeners)}</div>
                                                            )}
                                                        </div>
                                                    )}
                                                    {stList.map((st, stIdx) => (
                                                        <div key={st.id || stIdx}>
                                                            <div className="text-teal-700 dark:text-teal-400">
                                                                + محطة إضافية {stList.length > 1 ? stIdx + 1 : ''}: {st.fromSurahName} ({st.fromAyah}) ← {st.toSurahName} ({st.toAyah}) • {st.pagesCount} ص
                                                            </div>
                                                            {Array.isArray(st.reviewListeners) && st.reviewListeners.length > 0 && (
                                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 pr-2">سمّع عند: {formatListeners(st.reviewListeners)}</div>
                                                            )}
                                                        </div>
                                                    ))}
                                                    {(!p.majorReviewListeners?.length && !p.minorReviewListeners?.length && !stList.some(s => s.reviewListeners?.length) && Array.isArray(p.reviewListeners) && p.reviewListeners.length > 0) && (
                                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">سمّع المراجعة عند: {formatListeners(p.reviewListeners)}</div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Award Points Banner for Authorized Students */}
                {student.canAwardPoints && (
                    <div onClick={() => router.push('/student/points')} className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 p-4 rounded-[2rem] border border-emerald-200 dark:border-emerald-800/50 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4 mb-8  hover:scale-[1.02] active:scale-95 transition-all cursor-pointer group">
                        <div className="flex items-center gap-4 text-center sm:text-right flex-col sm:flex-row">
                            <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center text-3xl shrink-0 shadow-sm group-hover:rotate-12 transition-transform">
                                🌟
                            </div>
                            <div>
                                <h3 className="font-black text-emerald-800 dark:text-emerald-300 text-lg md:text-xl">رصد نقاط للزملاء</h3>
                                <p className="text-emerald-600 dark:text-emerald-400/80 text-sm font-bold mt-0.5">
                                    أنت طالب مفوض، انقر هنا لفتح لوحة رصد النقاط لزملائك
                                </p>
                            </div>
                        </div>
                        <div className="bg-emerald-500 hover:bg-emerald-600 text-white px-6 py-3 rounded-xl font-black text-sm shrink-0 shadow-lg shadow-emerald-500/20 transition-colors">
                            فتح اللوحة
                        </div>
                    </div>
                )}

                {/* Hero Header */}
                <div className={`relative bg-gradient-to-r ${isKhatim ? 'from-amber-600 via-amber-500 to-yellow-600' : 'from-emerald-700 via-emerald-600 to-teal-700'} rounded-[2.5rem] p-6 sm:p-8 text-white mb-8 shadow-xl ${isKhatim ? 'shadow-amber-500/20' : 'shadow-emerald-600/20'} overflow-hidden`} dir="rtl">
                    {/* Subtle Background Glow */}
                    <div className="absolute -top-12 -left-12 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>
                    <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-black/10 rounded-full blur-2xl pointer-events-none"></div>

                    <div className="relative z-10 flex flex-row items-center gap-4 sm:gap-6 text-right">
                        {/* Avatar */}
                        <div className="relative shrink-0">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white/15 backdrop-blur-md rounded-2xl sm:rounded-[1.5rem] flex items-center justify-center text-3xl sm:text-4xl shadow-inner border-2 border-white/30 overflow-hidden">
                                {student.avatar ? (
                                    <img loading="lazy" decoding="async" src={student.avatar} alt={student.name} className="w-full h-full object-cover" />
                                ) : (
                                    <span>{isKhatim ? '👑' : '👤'}</span>
                                )}
                            </div>
                            {student.studentStamps && student.studentStamps.length > 0 && student.studentStamps[0]?.halaqa?.logo && (
                                <div className="absolute -bottom-1 -left-1 w-7 h-7 rounded-full bg-white p-0.5 shadow-md border border-slate-200" title={student.studentStamps[0].halaqa.name}>
                                    <img src={student.studentStamps[0].halaqa.logo} alt="شعار الحلقة" className="w-full h-full object-cover rounded-full" />
                                </div>
                            )}
                        </div>

                        {/* Text Details */}
                        <div className="flex-1 min-w-0">
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-bold text-emerald-50 mb-1.5 border border-white/20">
                                <span>{isKhatim ? '🎓 حافظ لكتاب الله' : '📖 طالب مسجل'}</span>
                                {student.halaqa?.name && <span>• {student.halaqa.name}</span>}
                            </div>
                            <h1 className="text-xl sm:text-2xl md:text-3xl tracking-tight leading-snug break-words">
                                {isKhatim ? (
                                    <span className="font-black text-white">مبارك الختم يا بطل! 🎓</span>
                                ) : (
                                    <>
                                        <span className="font-bold text-white/80">مرحباً بك، </span>
                                        <span className="font-black text-amber-300 drop-shadow-sm">{student.name}</span>
                                        <span className="font-bold text-amber-200"> 👋</span>
                                    </>
                                )}
                            </h1>
                            <p className="text-xs sm:text-sm text-emerald-100 font-medium mt-1">
                                {isKhatim ? 'هنيئاً لك هذا الإنجاز العظيم في حفظ كتاب الله' : '✨ واصل تقدمك في حفظ كتاب الله وإتقانه'}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Virtual Halaqa Link Banner */}
                {student.halaqa?.meetingLink && student.halaqa?.meetingIsActive && (
                    <div className="mb-10 ">
                        <a
                            href={student.halaqa.meetingLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-sky-600 hover:bg-sky-500 text-white p-5 rounded-[2.5rem] shadow-xl shadow-sky-500/20 flex flex-col sm:flex-row items-center justify-center gap-4 transition-all hover:scale-[1.02] active:scale-95 border border-sky-400/50 group"
                        >
                            <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center text-3xl shrink-0 group-hover:rotate-12 transition-transform shadow-inner">
                                📹
                            </div>
                            <div className="text-center sm:text-right">
                                <h3 className="font-black text-xl md:text-2xl">الدخول للحلقة الافتراضية 🔗</h3>
                                <p className="text-sky-100 text-sm md:text-base font-bold mt-1">
                                    انقر هنا للانضمام إلى لقاء الحلقة عن بعد
                                </p>
                            </div>
                        </a>
                    </div>
                )}

                {/* Unified Quran Assignment & Plan Card - Light & Dark Mode */}
                <div className="mb-10">
                    <div className="bg-white dark:bg-[#0f172a] rounded-[2.5rem] md:rounded-[3rem] p-1 shadow-xl dark:shadow-2xl dark:shadow-emerald-500/10 border border-slate-200 dark:border-emerald-500/20 relative group overflow-hidden">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 blur-[100px] pointer-events-none rounded-full"></div>

                        <div className="p-6 sm:p-8 md:p-10">
                            {/* Card Header */}
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 sm:mb-10">
                                <div>
                                    <h3 className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                                        <span className="w-12 h-12 rounded-2xl bg-emerald-600 dark:bg-emerald-500 text-white flex items-center justify-center text-xl shadow-[0_0_20px_rgba(16,185,129,0.3)]">
                                            🎯
                                        </span>
                                        الخطة القرآنية
                                    </h3>
                                    {planDateLabel && (
                                        <p className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 mt-2 mr-1">
                                            {planDateLabel}
                                        </p>
                                    )}
                                </div>

                                <div className="flex items-center gap-2">
                                    {planStatusType === 'today' && (
                                        <div className="px-5 py-2 rounded-2xl text-xs sm:text-sm font-black border backdrop-blur-md bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-400">
                                            📅 مطلوب اليوم
                                        </div>
                                    )}
                                    {planStatusType === 'overdue' && (
                                        <div className="px-5 py-2 rounded-2xl text-xs sm:text-sm font-black border backdrop-blur-md bg-red-50 text-red-700 border-red-200 dark:bg-red-500/10 dark:border-red-500/30 dark:text-red-400 animate-pulse">
                                            ⚠️ واجب متأخر
                                        </div>
                                    )}
                                    {planStatusType === 'future' && (
                                        <div className="px-5 py-2 rounded-2xl text-xs sm:text-sm font-black border backdrop-blur-md bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/10 dark:border-indigo-500/30 dark:text-indigo-400">
                                            ⏳ الواجب القادم
                                        </div>
                                    )}
                                    {planStatusType === 'auto' && (
                                        <div className={`px-5 py-2 rounded-2xl text-xs sm:text-sm font-black border backdrop-blur-md transition-all ${
                                            intel.status === 'green' ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-400' :
                                            intel.status === 'orange' ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-400' :
                                                'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/10 dark:border-red-500/30 dark:text-red-400 animate-pulse'
                                        }`}>
                                            {intel.label}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* No Plan Notice */}
                            {planStatusType === 'auto' && (
                                <div className="flex items-center gap-3 mb-6 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
                                    <span className="text-xl shrink-0">ℹ️</span>
                                    <p className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400">
                                        لا توجد خطة مقررة لك حالياً. يرجى مراجعة معلمك لإضافة خطة جديدة.
                                    </p>
                                </div>
                            )}

                            {/* Main Assignment Grid */}
                            <div className={`grid grid-cols-1 ${(isKhatim || student?.currentHifzSurahId === 1) ? 'max-w-md mx-auto w-full' : 'md:grid-cols-2'} gap-6 sm:gap-8`}>
                                {/* Hifz Section */}
                                {!(isKhatim || student?.currentHifzSurahId === 1 || (student?.isHifzLocked && !planHifzSummary)) && planStatusType !== 'auto' && (
                                    <div className="p-6 sm:p-8 bg-emerald-50/50 dark:bg-slate-900/50 rounded-[2rem] sm:rounded-[2.5rem] border border-emerald-500/20 shadow-inner group/card hover:bg-emerald-50 dark:hover:bg-slate-900 transition-all text-right flex flex-col justify-between" dir="rtl">
                                        <div>
                                            <div className="mb-6 space-y-1.5 min-h-[58px] flex flex-col justify-start">
                                                <div className="flex justify-between items-center gap-2">
                                                    <div className="text-base font-black text-emerald-700 dark:text-emerald-400 flex items-center gap-2.5">
                                                        <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)] shrink-0"></span>
                                                        <span>الحفظ المقرر</span>
                                                    </div>
                                                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100/80 dark:bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-500/20 whitespace-nowrap shrink-0">
                                                        {planHifzSummary ? formatArabicPagesCount(planHifzSummary.count, 'بالخطة') : ''}
                                                    </span>
                                                </div>
                                                <div className="pr-5 text-xs sm:text-sm font-bold text-emerald-800/90 dark:text-emerald-300/90 leading-snug">
                                                    {planHifzSummary ? `سورة ${planHifzSummary.surah}` : ''}
                                                </div>
                                            </div>

                                            {planHifzSummary && (
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <span className="block text-[10px] font-black text-emerald-700/70 dark:text-emerald-400/60 mr-2 uppercase tracking-wide text-right">من الآية</span>
                                                        <div className="bg-white dark:bg-slate-950 px-2 py-3 rounded-2xl border border-emerald-100 dark:border-slate-800 text-center shadow-sm min-h-[92px] flex flex-col items-center justify-center">
                                                            <span className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white leading-tight">{planHifzSummary.fromAyah}</span>
                                                            <span className="block text-[11px] text-slate-400 dark:text-slate-500 mt-1 font-medium leading-snug text-center">سورة {planHifzSummary.surah}</span>
                                                        </div>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <span className="block text-[10px] font-black text-emerald-700/70 dark:text-emerald-400/60 mr-2 uppercase tracking-wide text-right">إلى الآية</span>
                                                        <div className="bg-white dark:bg-slate-950 px-2 py-3 rounded-2xl border border-emerald-100 dark:border-slate-800 text-center shadow-sm min-h-[92px] flex flex-col items-center justify-center">
                                                            <span className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white leading-tight">{planHifzSummary.toAyah}</span>
                                                            <span className="block text-[11px] text-slate-400 dark:text-slate-500 mt-1 font-medium leading-snug text-center">سورة {planHifzSummary.surah}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <p className="mt-6 text-xs text-slate-500 dark:text-slate-400 font-bold italic opacity-70 text-center">
                                            "إِنَّ هَذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ"
                                        </p>
                                    </div>
                                )}

                                {/* Review Section */}
                                {planStatusType !== 'auto' && (
                                <div className="p-6 sm:p-8 bg-amber-50/50 dark:bg-slate-900/50 rounded-[2rem] sm:rounded-[2.5rem] border border-amber-500/20 shadow-inner group/card hover:bg-amber-50 dark:hover:bg-slate-900 transition-all text-right flex flex-col justify-between" dir="rtl">
                                    <div>
                                        <div className="mb-6 space-y-1.5 min-h-[58px] flex flex-col justify-start">
                                            <div className="flex justify-between items-center gap-2">
                                                <div className="text-base font-black text-amber-700 dark:text-amber-500 flex items-center gap-2.5">
                                                    <span className="w-2.5 h-2.5 bg-amber-500 rounded-full shadow-[0_0_8px_rgba(245,158,11,0.5)] shrink-0"></span>
                                                    <span>المراجعة المقررة</span>
                                                </div>
                                                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 bg-amber-100/80 dark:bg-amber-500/10 px-3 py-1 rounded-full border border-amber-200 dark:border-amber-500/20 whitespace-nowrap shrink-0">
                                                    {planReviewSummaries ? `المقدار: ${planReviewSummaries.reduce((acc, s) => acc + (s.pagesCount || 0), 0)} آية` : ''}
                                                </span>
                                            </div>
                                            <div className="pr-5 text-xs sm:text-sm font-bold text-amber-800/90 dark:text-amber-300/90 leading-snug">
                                                {planReviewSummaries && planReviewSummaries.length > 0 ? (
                                                    planReviewSummaries.map((s, i) => (
                                                        <div key={i} className={i > 0 ? "mt-1 pt-1 border-t border-amber-200/50 dark:border-amber-500/20" : ""}>
                                                            {s.fromSurah === s.toSurah ? `سورة ${s.fromSurah}` : `من ${s.fromSurah} إلى ${s.toSurah}`}
                                                        </div>
                                                    ))
                                                ) : '—'}
                                            </div>
                                        </div>

                                        {planReviewSummaries && (
                                            <div className="space-y-3">
                                                {planReviewSummaries.map((summary, idx) => (
                                                    <div key={idx} className="grid grid-cols-2 gap-4">
                                                        <div className="space-y-2">
                                                            <span className="block text-[10px] font-black text-amber-700/70 dark:text-amber-400/60 mr-2 uppercase tracking-wide text-right">من الآية</span>
                                                            <div className="bg-white dark:bg-slate-950 px-2 py-3 rounded-2xl border border-amber-100 dark:border-slate-800 text-center shadow-sm min-h-[92px] flex flex-col items-center justify-center">
                                                                <span className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white leading-tight">{summary.fromPage || '—'}</span>
                                                                {summary.fromSurah && (
                                                                    <span className="block text-[11px] text-slate-400 dark:text-slate-500 mt-1 font-medium leading-snug text-center">سورة {summary.fromSurah}</span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className="space-y-2">
                                                            <span className="block text-[10px] font-black text-amber-700/70 dark:text-amber-400/60 mr-2 uppercase tracking-wide text-right">إلى الآية</span>
                                                            <div className="bg-white dark:bg-slate-950 px-2 py-3 rounded-2xl border border-amber-100 dark:border-slate-800 text-center shadow-sm min-h-[92px] flex flex-col items-center justify-center">
                                                                <span className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white leading-tight">{summary.toPage || '—'}</span>
                                                                {summary.toSurah && (
                                                                    <span className="block text-[11px] text-slate-400 dark:text-slate-500 mt-1 font-medium leading-snug text-center">سورة {summary.toSurah}</span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <p className="mt-6 text-xs text-slate-500 dark:text-slate-400 font-bold italic opacity-70 text-center">
                                        "تثبيت اليوم .. طمأنينة الغد"
                                    </p>
                                </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Khatim Special Card */}
                {isKhatim && (
                    <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-2 border-amber-200 dark:border-amber-800 rounded-[2.5rem] p-8 mb-10 text-center shadow-lg relative overflow-hidden">
                        <div className="absolute inset-0 opacity-5 pointer-events-none select-none overflow-hidden flex flex-wrap gap-4 items-center justify-center text-4xl">
                            {Array(20).fill('🏆')}
                        </div>
                        <div className="relative z-10">
                            <div className="text-6xl mb-4 animate-tada inline-block">🎓</div>
                            <h3 className="text-3xl font-black text-amber-900 dark:text-amber-100 mb-2">لقد أتممت حفظ القرآن كاملاً!</h3>
                            <p className="text-amber-700 dark:text-amber-400 font-bold max-w-2xl mx-auto">
                                "خيركم من تعلم القرآن وعلمه"، نفع الله بك وبعلمك الأمة.
                            </p>
                        </div>
                    </div>
                )}



                {/* Achievement Log - Collapsible Section (Light & Dark Mode) */}
                <div className={`bg-white dark:bg-[#0f172a] rounded-[2.5rem] md:rounded-[3rem] shadow-xl dark:shadow-2xl border border-slate-200 dark:border-slate-800/60 mb-20 max-w-2xl mx-auto relative overflow-hidden text-right transition-all duration-300 ${isAchievementLogOpen ? 'p-6 md:p-10' : 'p-5 sm:p-6 hover:border-slate-300 dark:hover:border-slate-700'}`} dir="rtl">
                    <div className="absolute top-0 left-0 w-32 h-32 bg-indigo-500/5 blur-[80px] rounded-full pointer-events-none"></div>

                    {/* Collapsible Header */}
                    <div
                        onClick={() => setIsAchievementLogOpen(!isAchievementLogOpen)}
                        className={`flex items-center justify-between gap-4 relative z-10 cursor-pointer select-none group/hdr ${isAchievementLogOpen ? 'mb-8 pb-6 border-b border-slate-100 dark:border-slate-800/80' : ''}`}
                    >
                        <div className="flex items-center gap-3 sm:gap-4">
                            <span className="p-3 bg-slate-100 dark:bg-slate-800 group-hover/hdr:bg-slate-200 dark:group-hover/hdr:bg-slate-700/80 rounded-2xl text-xl shadow-sm border border-slate-200 dark:border-slate-700 transition-colors">📜</span>
                            <div>
                                <h3 className="text-lg sm:text-2xl font-black text-slate-800 dark:text-white group-hover/hdr:text-emerald-600 dark:group-hover/hdr:text-emerald-400 transition-colors">
                                    سجل الإنجاز
                                </h3>
                                {!isAchievementLogOpen && (
                                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                                        انقر لعرض تفاصيل الجلسات والتسميع السابقة
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-2 sm:gap-3">
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-3 sm:px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700/60">
                                {displaySessions.length} جلسة
                            </span>
                            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-center text-slate-600 dark:text-slate-300 group-hover/hdr:bg-emerald-600 group-hover/hdr:text-white transition-all shadow-sm">
                                <svg
                                    className={`w-5 h-5 transform transition-transform duration-300 ${isAchievementLogOpen ? 'rotate-180' : 'rotate-0'}`}
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>
                        </div>
                    </div>

                    {/* Collapsible Body */}
                    {isAchievementLogOpen && (
                        <div className="space-y-12 max-h-[1000px] overflow-y-auto pl-2 custom-scrollbar rtl-scroll relative z-10 animate-in fade-in slide-in-from-top-4 duration-300">
                        {displaySessions.length > 0 ? displaySessions.map((session, idx) => {
                            const currentDateFormatted = formatHijri(new Date(session.date), 'long');
                            const prevDateFormatted = idx > 0 ? formatHijri(new Date(displaySessions[idx - 1].date), 'long') : null;
                            const showDateSeparator = currentDateFormatted !== prevDateFormatted;

                            const sessionsOnThisDay = sessions.filter(s => formatHijri(new Date(s.date), 'long') === currentDateFormatted);

                            // Calculate target vs actual to find extra (زيادة)
                            const hifzTarget = parseTarget(student?.dailyTargetPages || 0);
                            const reviewTarget = getMurajaahTargetPages(student?.reviewPlan || '');

                            let dayHifzPages = 0;
                            let dayReviewPages = 0;

                            sessionsOnThisDay.forEach(s => {
                                const sHifz = (s.hifzFromPage && s.hifzToPage) ? (s.hifzToPage - s.hifzFromPage + 1) : 0;
                                const sReview = (s.pagesCount || 0) - sHifz;
                                dayHifzPages += sHifz;
                                dayReviewPages += Math.max(0, sReview);
                            });

                            dayHifzPages = Number(dayHifzPages.toFixed(1));
                            dayReviewPages = Number(dayReviewPages.toFixed(1));

                            const hasExtraHifz = hifzTarget > 0 && dayHifzPages > hifzTarget;
                            const hasExtraReview = reviewTarget > 0 && dayReviewPages > reviewTarget;

                            const extraHifzAmount = dayHifzPages - hifzTarget;
                            const extraReviewAmount = dayReviewPages - reviewTarget;

                            return (
                                <div key={session.id || idx} className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: `${idx * 100}ms` }}>
                                    {showDateSeparator && (
                                        <div className="flex items-center gap-4 py-4 mt-8 first:mt-0 relative">
                                            <div className="h-px bg-slate-200 dark:bg-slate-800 flex-1"></div>
                                            <div className="flex flex-col items-center gap-2">
                                                <div className="text-[10px] sm:text-xs font-black text-slate-700 dark:text-slate-400 bg-slate-100 dark:bg-slate-900 px-4 sm:px-6 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                                                    📅 {currentDateFormatted}
                                                </div>
                                                <div className="flex flex-wrap items-center justify-center gap-1.5">
                                                    {sessionsOnThisDay.some(s => s.isGoalAchieved) && (
                                                        <div className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-green-400 text-[10px] font-black rounded-lg border border-emerald-200 dark:border-green-500/20 shadow-sm z-10">
                                                            <span>🎯</span> حقق هدف اليوم
                                                        </div>
                                                    )}
                                                    {hasExtraHifz && (
                                                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 text-[10px] font-black rounded-lg border border-emerald-200 dark:border-emerald-500/20 shadow-sm z-10">
                                                            <span>🚀 زيادة حفظ:</span>
                                                            <span>+{extraHifzAmount.toFixed(1)} ص</span>
                                                        </span>
                                                    )}
                                                    {hasExtraReview && (
                                                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400 text-[10px] font-black rounded-lg border border-indigo-200 dark:border-indigo-500/20 shadow-sm z-10">
                                                            <span>🚀 زيادة مراجعة:</span>
                                                            <span>+{extraReviewAmount.toFixed(1)} ص</span>
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="h-px bg-slate-200 dark:bg-slate-800 flex-1"></div>
                                        </div>
                                    )}

                                    <div className="bg-slate-50/80 dark:bg-slate-900/40 rounded-[2rem] sm:rounded-[3rem] p-5 sm:p-8 border border-slate-200/80 dark:border-white/5 backdrop-blur-sm relative group hover:border-indigo-500/30 transition-all duration-500 shadow-sm dark:shadow-xl overflow-hidden text-right">
                                        {/* Header Section */}
                                        <div className="flex flex-col sm:flex-row justify-between items-center sm:items-center gap-4 mb-8 pb-6 border-b border-slate-200/60 dark:border-white/5 text-center sm:text-right">
                                            <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-right w-full sm:w-auto">
                                                <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-2xl flex flex-col items-center justify-center border border-indigo-100 dark:border-indigo-500/20 shadow-inner">
                                                    <span className="text-xl font-black">{session.pagesCount || 0}</span>
                                                    <span className="text-[8px] font-bold uppercase tracking-widest">صفحة</span>
                                                </div>
                                                <div className="text-center sm:text-right">
                                                    <div className="text-[9px] sm:text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">توقيت الجلسة</div>
                                                    <div className="text-slate-800 dark:text-white font-black text-sm">
                                                        {new Date(session.date).toLocaleTimeString('ar-SA', { hour: 'numeric', minute: '2-digit' })}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {session.isGoalAchieved && (
                                                    <div className="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 px-4 py-2 rounded-2xl text-[10px] font-black border border-emerald-200 dark:border-emerald-500/20 shadow-sm flex items-center gap-2">
                                                        <span>🎯</span> حقق الهدف
                                                    </div>
                                                )}
                                                {session.isExtraToday && (
                                                    <div className="bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400 px-4 py-2 rounded-2xl text-[10px] font-black border border-green-200 dark:border-green-500/20 shadow-sm flex items-center gap-2">
                                                        <span>🚀</span> زيادة
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Hifz Details (Detailed Layout like Image 2) */}
                                        {session.hifzSurah && (
                                            <div className="mb-10 animate-in fade-in slide-in-from-right-2 duration-700 text-right">
                                                <div className="flex justify-between items-center mb-6">
                                                    <h4 className="text-lg font-black text-emerald-700 dark:text-emerald-400 flex items-center gap-3 text-right">
                                                        <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span>
                                                        الحفظ الجديد (سورة {session.hifzSurah})
                                                    </h4>
                                                </div>

                                                <div className="grid grid-cols-2 gap-4 mb-6">
                                                    <div className="space-y-2 text-right">
                                                        <span className="block text-[10px] font-black text-slate-500 mr-2 uppercase tracking-wide text-right">من الصفحة</span>
                                                        <div className="bg-white dark:bg-slate-950/80 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 text-center relative shadow-sm">
                                                            <div className="text-2xl font-black text-slate-800 dark:text-white">{session.hifzFromPage}</div>
                                                            <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-500 uppercase mt-1">آية {session.hifzFromAyah || 1}</div>
                                                        </div>
                                                    </div>
                                                    <div className="space-y-2 text-right">
                                                        <span className="block text-[10px] font-black text-slate-500 mr-2 uppercase tracking-wide text-right">إلى الصفحة</span>
                                                        <div className="bg-white dark:bg-slate-950/80 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 text-center relative shadow-sm">
                                                            <div className="text-2xl font-black text-slate-800 dark:text-white">{session.hifzToPage}</div>
                                                            <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-500 uppercase mt-1">آية {session.hifzToAyah || '؟'}</div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Quality Stats Grid for Hifz */}
                                                <div className="grid grid-cols-3 gap-3">
                                                    <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                        <div className="text-[9px] font-black text-red-600 dark:text-red-500 mb-2 uppercase">أخطاء</div>
                                                        <div className="text-xl font-black text-slate-800 dark:text-white">{session.hifzErrors || 0}</div>
                                                    </div>
                                                    <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                        <div className="text-[9px] font-black text-amber-600 dark:text-amber-500 mb-2 uppercase">تنبيهات</div>
                                                        <div className="text-xl font-black text-slate-800 dark:text-white">{session.hifzAlerts || 0}</div>
                                                    </div>
                                                    <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                        <div className="text-[9px] font-black text-emerald-600 dark:text-emerald-500 mb-2 uppercase">نقية</div>
                                                        <div className="text-xl font-black text-slate-800 dark:text-white">{session.hifzCleanPages || 0}</div>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Murajaah Details */}
                                        {session.murajaahToSurah && (() => {
                                            const b = getSessionPagesBreakdown(session);
                                            return (
                                            <div className="mb-8 pt-8 border-t border-slate-200/60 dark:border-white/5 animate-in fade-in slide-in-from-right-2 duration-700 text-right">
                                                <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                                                    <h4 className="text-lg font-black text-indigo-700 dark:text-indigo-400 flex items-center gap-3 text-right">
                                                        <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full shadow-[0_0_8px_rgba(99,102,241,0.5)]"></span>
                                                        المراجعة الكبرى
                                                    </h4>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/30 text-xs font-black">
                                                            {b.primaryMajorPages} صفحة
                                                        </span>
                                                        {b.hasStations && (
                                                            <span className="px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-500/30 text-xs font-black">
                                                                إجمالي الكبرى مع المحطات: {b.majorPages} صفحة
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="bg-white dark:bg-slate-950/80 p-4 sm:p-6 rounded-3xl border border-slate-200 dark:border-slate-800 mb-4 shadow-sm">
                                                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                                                        <div className="text-center flex-1 w-full">
                                                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-bold mb-1">من سورة</div>
                                                            <div className="text-base sm:text-lg font-black text-slate-800 dark:text-white">{session.murajaahFromSurah}</div>
                                                            <div className="text-[9px] text-indigo-600 dark:text-indigo-400 font-bold uppercase mt-1">آية {session.murajaahFromAyah || 1}</div>
                                                        </div>
                                                        <div className="px-4 text-slate-400 dark:text-slate-700 rotate-90 sm:rotate-0">←</div>
                                                        <div className="text-center flex-1 w-full">
                                                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-bold mb-1">إلى سورة</div>
                                                            <div className="text-base sm:text-lg font-black text-slate-800 dark:text-white">{session.murajaahToSurah}</div>
                                                            <div className="text-[9px] text-indigo-600 dark:text-indigo-400 font-bold uppercase mt-1">آية {session.murajaahToAyah || '؟'}</div>
                                                        </div>
                                                    </div>
                                                </div>
                                                {/* Quality Stats Grid for Murajaah */}
                                                <div className="grid grid-cols-3 gap-3">
                                                    <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                        <div className="text-[9px] font-black text-red-600 dark:text-red-500 mb-2 uppercase">أخطاء</div>
                                                        <div className="text-xl font-black text-slate-800 dark:text-white">{session.errorsCount || 0}</div>
                                                    </div>
                                                    <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                        <div className="text-[9px] font-black text-amber-600 dark:text-amber-500 mb-2 uppercase">تنبيهات</div>
                                                        <div className="text-xl font-black text-slate-800 dark:text-white">{session.alertsCount || 0}</div>
                                                    </div>
                                                    <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                        <div className="text-[9px] font-black text-indigo-600 dark:text-indigo-500 mb-2 uppercase">نقية</div>
                                                        <div className="text-xl font-black text-slate-800 dark:text-white">{session.cleanPagesCount || 0}</div>
                                                    </div>
                                                </div>
                                            </div>
                                            );
                                        })()}

                                        {/* Minor Murajaah Details */}
                                        {session.minorMurajaahFromSurah && (
                                            <div className="mb-8 pt-8 border-t border-slate-200/60 dark:border-white/5 animate-in fade-in slide-in-from-right-2 duration-700 text-right">
                                                <h4 className="text-lg font-black text-blue-700 dark:text-blue-400 flex items-center gap-3 mb-6 text-right">
                                                    <span className="w-2.5 h-2.5 bg-blue-500 rounded-full shadow-[0_0_8px_rgba(59,130,246,0.5)]"></span>
                                                    المراجعة الصغرى
                                                </h4>
                                                <div className="bg-white dark:bg-slate-950/80 p-4 sm:p-6 rounded-3xl border border-slate-200 dark:border-slate-800 mb-4 shadow-sm">
                                                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                                                        <div className="text-center flex-1 w-full">
                                                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-bold mb-1">من سورة</div>
                                                            <div className="text-base sm:text-lg font-black text-slate-800 dark:text-white">{session.minorMurajaahFromSurah}</div>
                                                            <div className="text-[9px] text-blue-600 dark:text-blue-400 font-bold uppercase mt-1">آية {session.minorMurajaahFromAyah || 1}</div>
                                                        </div>
                                                        <div className="px-4 text-slate-400 dark:text-slate-700 rotate-90 sm:rotate-0">←</div>
                                                        <div className="text-center flex-1 w-full">
                                                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-bold mb-1">إلى سورة</div>
                                                            <div className="text-base sm:text-lg font-black text-slate-800 dark:text-white">{session.minorMurajaahToSurah}</div>
                                                            <div className="text-[9px] text-blue-600 dark:text-blue-400 font-bold uppercase mt-1">آية {session.minorMurajaahToAyah === 999 ? 'نهاية السورة' : (session.minorMurajaahToAyah || '؟')}</div>
                                                        </div>
                                                    </div>
                                                </div>
                                                {(session.minorErrorsCount > 0 || session.minorAlertsCount > 0 || session.minorCleanPagesCount > 0) && (
                                                    <div className="grid grid-cols-3 gap-3">
                                                        <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                            <div className="text-[9px] font-black text-red-600 dark:text-red-500 mb-2 uppercase">أخطاء</div>
                                                            <div className="text-xl font-black text-slate-800 dark:text-white">{session.minorErrorsCount || 0}</div>
                                                        </div>
                                                        <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                            <div className="text-[9px] font-black text-amber-600 dark:text-amber-500 mb-2 uppercase">تنبيهات</div>
                                                            <div className="text-xl font-black text-slate-800 dark:text-white">{session.minorAlertsCount || 0}</div>
                                                        </div>
                                                        <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                            <div className="text-[9px] font-black text-blue-600 dark:text-blue-500 mb-2 uppercase">نقية</div>
                                                            <div className="text-xl font-black text-slate-800 dark:text-white">{session.minorCleanPagesCount || 0}</div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Extra Stations Details */}
                                        {(() => {
                                            const b = getSessionPagesBreakdown(session);
                                            const stationsList = b.stationsList;
                                            if (!stationsList || stationsList.length === 0) return null;

                                            return (
                                                <div className="mb-8 pt-8 border-t border-slate-200/60 dark:border-white/5 animate-in fade-in slide-in-from-right-2 duration-700 text-right">
                                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                                                        <h4 className="text-lg font-black text-teal-700 dark:text-teal-400 flex items-center gap-3 text-right">
                                                            <span className="w-2.5 h-2.5 bg-teal-500 rounded-full shadow-[0_0_8px_rgba(20,184,166,0.5)]"></span>
                                                            المحطات الإضافية
                                                            {stationsList.length > 1 && (
                                                                <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 font-bold">
                                                                    {stationsList.length} محطات
                                                                </span>
                                                            )}
                                                        </h4>
                                                        <span className="px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-500/30 text-xs font-black">
                                                            تُحتسب ضمن المراجعة الكبرى ({b.stationsPages} ص)
                                                        </span>
                                                    </div>
                                                    <div className="space-y-6">
                                                        {stationsList.map((st, idx) => {
                                                            const sFrom = st.fromSurahName;
                                                            const sTo = st.toSurahName;
                                                            const hasStats = (st.errors !== undefined && st.errors !== null) || 
                                                                             (st.alerts !== undefined && st.alerts !== null) || 
                                                                             (st.cleanPages !== undefined && st.cleanPages !== null);

                                                            return (
                                                                <div key={st.id || idx} className="space-y-3">
                                                                    <div className="flex items-center justify-between gap-2 px-1">
                                                                        <div className="text-xs font-black text-teal-600 dark:text-teal-400 flex items-center gap-1.5">
                                                                            <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                                                            </svg>
                                                                            <span>محطة إضافية {stationsList.length > 1 ? idx + 1 : ''}</span>
                                                                        </div>
                                                                        <span className="px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-500/30 text-[11px] font-black">
                                                                            {st.pagesCount} صفحة
                                                                        </span>
                                                                    </div>
                                                                    <div className="bg-white dark:bg-slate-950/80 p-4 sm:p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                                                                        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                                                                            <div className="text-center flex-1 w-full">
                                                                                <div className="text-[10px] text-slate-400 dark:text-slate-500 font-bold mb-1">من سورة</div>
                                                                                <div className="text-base sm:text-lg font-black text-slate-800 dark:text-white">{sFrom}</div>
                                                                                <div className="text-[9px] text-teal-600 dark:text-teal-400 font-bold uppercase mt-1">آية {st.fromAyah || 1}</div>
                                                                            </div>
                                                                            <div className="px-4 text-slate-400 dark:text-slate-700 rotate-90 sm:rotate-0">←</div>
                                                                            <div className="text-center flex-1 w-full">
                                                                                <div className="text-[10px] text-slate-400 dark:text-slate-500 font-bold mb-1">إلى سورة</div>
                                                                                <div className="text-base sm:text-lg font-black text-slate-800 dark:text-white">{sTo}</div>
                                                                                <div className="text-[9px] text-teal-600 dark:text-teal-400 font-bold uppercase mt-1">آية {st.toAyah === 999 ? 'نهاية السورة' : (st.toAyah || '؟')}</div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    {hasStats && (
                                                                        <div className="grid grid-cols-3 gap-3">
                                                                            <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                                                <div className="text-[9px] font-black text-red-600 dark:text-red-500 mb-2 uppercase">أخطاء</div>
                                                                                <div className="text-xl font-black text-slate-800 dark:text-white">{st.errors || 0}</div>
                                                                            </div>
                                                                            <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                                                <div className="text-[9px] font-black text-amber-600 dark:text-amber-500 mb-2 uppercase">تنبيهات</div>
                                                                                <div className="text-xl font-black text-slate-800 dark:text-white">{st.alerts || 0}</div>
                                                                            </div>
                                                                            <div className="bg-white dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                                                                                <div className="text-[9px] font-black text-teal-600 dark:text-teal-500 mb-2 uppercase">نقية</div>
                                                                                <div className="text-xl font-black text-slate-800 dark:text-white">{st.cleanPages || 0}</div>
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {session.notes && (
                                            <div className="mt-8 pt-6 border-t border-slate-200/60 dark:border-white/5 text-xs text-slate-600 dark:text-slate-400 italic font-medium text-right">
                                                <div className="text-[10px] font-black text-slate-400 dark:text-slate-600 mb-2 tracking-widest uppercase text-right">ملاحظات المعلم:</div>
                                                " {session.notes} "
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        }) : (
                            <div className="text-center py-32 bg-slate-50 dark:bg-slate-900/40 rounded-[3rem] border border-dashed border-slate-200 dark:border-slate-800">
                                <div className="text-6xl mb-6 opacity-20">📅</div>
                                <h4 className="text-xl font-black text-slate-400 dark:text-slate-700">لا يوجد سجلات حالياً</h4>
                                <p className="text-slate-500 mt-2 font-medium">ستظهر تقارير يوميتك هنا بمجرد تسجيلها</p>
                            </div>
                        )}
                        </div>
                    )}
                </div>
            </main>

            {showStreakInfoModal && (
                <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-md overflow-hidden shadow-2xl relative">
                        <button onClick={() => setShowStreakInfoModal(false)} className="absolute top-4 left-4 w-10 h-10 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 rounded-full flex items-center justify-center text-lg font-black transition-colors z-10">
                            ✕
                        </button>
                        <div className="p-8 pb-6 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-slate-800 dark:to-slate-900 border-b border-amber-100 dark:border-slate-800 text-center relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 blur-3xl rounded-full"></div>
                            <div className="w-20 h-20 mx-auto mb-4 bg-white dark:bg-slate-800 rounded-3xl flex items-center justify-center shadow-lg border border-amber-200 dark:border-slate-700 relative z-10">
                                <span className="text-4xl">🔥</span>
                            </div>
                            <h3 className="font-black text-2xl text-slate-900 dark:text-white relative z-10">شعلة المواظبة</h3>
                            <p className="text-sm font-bold text-slate-500 mt-2 relative z-10">حافظ على حضورك وتسميعك يومياً لتزيد من قوة الشعلة!</p>
                        </div>
                        <div className="p-6 space-y-4 max-h-[50vh] overflow-y-auto custom-scrollbar">
                            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                                <div className="w-12 h-12 shrink-0"><img src="/fire-animated.webp" alt="نار" className="w-full h-full object-contain drop-shadow-sm" style={{ filter: 'hue-rotate(30deg) brightness(1.1)' }} /></div>
                                <div className="text-right">
                                    <h4 className="font-black text-amber-500 text-sm">بداية الأسبوع</h4>
                                    <p className="text-[11px] font-bold text-slate-500 leading-tight mt-1">من يوم إلى 3 أيام مواظبة.</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                                <div className="w-12 h-12 shrink-0"><img src="/fire-animated.webp" alt="نار" className="w-full h-full object-contain drop-shadow-sm" style={{ filter: 'hue-rotate(330deg) saturate(1.5)' }} /></div>
                                <div className="text-right">
                                    <h4 className="font-black text-red-500 text-sm">مواظبة أسبوعين</h4>
                                    <p className="text-[11px] font-bold text-slate-500 leading-tight mt-1">من 8 أيام مواظبة فأكثر.</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                                <div className="w-12 h-12 shrink-0"><img src="/fire-animated.webp" alt="نار" className="w-full h-full object-contain drop-shadow-sm" style={{ filter: 'hue-rotate(210deg) saturate(1.5)' }} /></div>
                                <div className="text-right">
                                    <h4 className="font-black text-sky-500 text-sm">مواظبة 3 أسابيع (الأسطورة)</h4>
                                    <p className="text-[11px] font-bold text-slate-500 leading-tight mt-1">12 يوماً مواظبة فأكثر!</p>
                                </div>
                            </div>

                            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-right">
                                <h4 className="font-black text-sm text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2 justify-end">
                                    كيف تعمل؟ 💡
                                </h4>
                                <ul className="text-[12px] font-bold text-slate-500 space-y-3 list-disc list-inside">
                                    <li>تزيد الشعلة يومياً عند <span className="text-emerald-500">حضورك وتسميعك</span> في الحلقة.</li>
                                    <li>أيام الإجازات والأيام التي لا يوجد فيها تحضير <span className="text-sky-500">لا تقطع</span> الشعلة.</li>
                                    <li>الغياب أو الاستئذان في يوم تحضير يؤدي إلى <span className="text-red-500">انطفاء الشعلة</span> والعودة للصفر!</li>
                                </ul>
                            </div>
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-800 border-t border-slate-100 dark:border-slate-700">
                            <button onClick={() => setShowStreakInfoModal(false)} className="w-full bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-900 py-3.5 rounded-xl font-black transition-all active:scale-95 shadow-lg">
                                فهمت ذلك!
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <StudentSelfRecordModal
                isOpen={showSelfRecordModal}
                onClose={() => setShowSelfRecordModal(false)}
                student={student}
                teacherId={selfRecordTeacherId || student?.halaqa?.teacherId}
                halaqaTeachers={halaqaTeachers}
                reviewTeachers={reviewTeachers}
                halaqaStudents={halaqaStudents}
                onSuccess={() => {
                    if (student?.id) fetchSelfRecording(student.id);
                }}
            />
        </div>
    );
}
