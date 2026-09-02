'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '../components/Navbar';
import { formatHijri } from '../utils/dateUtils';
import { useTheme } from '../components/ThemeProvider';
import { quranData } from '../data/quranData';
import { pageAyahMap } from '../data/pageAyahMap';
import { getExactPosition, getAyahAtPosition } from '../utils/quranUtils';
import ProfileModal from '../components/ProfileModal';
import { QRCodeSVG } from 'qrcode.react';
import ViewKhayrukumCertificateModal from '../components/ViewKhayrukumCertificateModal';
import { KHAYRUKUM_BRANCHES, getPendingEligibleBranches } from '../utils/khayrukumBranches';
import PeerPointsModal from '../components/PeerPointsModal';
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
        }, 30000);

        return () => clearInterval(interval);
    }, []);

    // Observer removed for performance

    const [displaySessions, setDisplaySessions] = useState([]);

    const fetchData = async (id) => {
        try {
            const [studentRes, sessionsRes, holidaysRes, pointsRes, certsRes, attendanceRes, planRes] = await Promise.all([
                fetch(`/api/students?id=${id}&full=true`),
                fetch(`/api/sessions?studentId=${id}`),
                fetch(`/api/holidays`),
                fetch(`/api/points?studentId=${id}&aggregate=true`),
                fetch(`/api/certificates?studentId=${id}`),
                fetch(`/api/attendance?studentId=${id}`),
                fetch(`/api/students/plan?studentId=${id}`)
            ]);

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
    };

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

                <main className="max-w-2xl mx-auto px-4 pt-32 pb-12 space-y-8 animate-pulse">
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

        const criteria = student.halaqa?.streakCriteria || 'ATTENDANCE_AND_DAILY_TARGET';

        const attendedDates = attendanceLog
            .filter(a => a.status === 'PRESENT' || a.status === 'حاضر')
            .map(a => new Date(a.date).toDateString());

        const fullSessionDates = sessions
            .filter(s => s.isGoalAchieved === true)
            .map(s => new Date(s.date).toDateString());

        const anySessionDates = sessions
            .map(s => new Date(s.date).toDateString());

        let rawValidDates = [];

        if (criteria === 'ATTENDANCE_ONLY') {
            rawValidDates = attendedDates;
        } else if (criteria === 'DAILY_TARGET_ONLY') {
            rawValidDates = fullSessionDates;
        } else if (criteria === 'ATTENDANCE_AND_ANY_RECITATION') {
            rawValidDates = attendedDates.filter(d => anySessionDates.includes(d));
        } else {
            // Default: ATTENDANCE_AND_DAILY_TARGET
            rawValidDates = attendedDates.filter(d => fullSessionDates.includes(d));
        }

        const validDates = [...new Set(rawValidDates)]
            .sort((a, b) => new Date(b) - new Date(a));

        if (validDates.length === 0) return 0;

        let streak = 0;
        let today = new Date();
        today.setHours(0, 0, 0, 0);

        let currentDate = new Date(today);

        for (let i = 0; i < 90; i++) {
            let dateStr = currentDate.toDateString();
            let dayOfWeek = currentDate.getDay();
            // Weekends: Thursday (4), Friday (5), Saturday (6)
            let isWeekend = dayOfWeek === 4 || dayOfWeek === 5 || dayOfWeek === 6;

            if (validDates.includes(dateStr)) {
                streak++;
            } else if (!isWeekend) {
                if (i !== 0) {
                    break;
                }
            }
            currentDate.setDate(currentDate.getDate() - 1);
        }

        return streak;
    };

    const isKhatim = student.juzCount === 30;

    const pendingBranches = getPendingEligibleBranches(student.juzCount, student.currentHifzSurahId, certificates);
    const highestPendingBranch = pendingBranches.length > 0 ? pendingBranches[0] : null;

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-noto rtl transition-colors duration-300" dir="rtl">
            <Navbar userType="student" userName={`أهلًا ${student.name} 👋`} onLogout={() => router.push('/login')} displayId={student.displayId} />

            {showProfileModal && (
                <ProfileModal
                    student={student}
                    onClose={() => setShowProfileModal(false)}
                    onUpdate={(updated) => setStudent(updated)}
                />
            )}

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

            <main className="max-w-2xl mx-auto px-4 pt-32 pb-12">
                {/* Under Construction Banner */}
                <div className="bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 p-4 rounded-2xl text-center font-bold text-sm border border-amber-200 dark:border-amber-800/50 shadow-sm flex flex-col sm:flex-row items-center justify-center gap-3 mb-8 ">
                    <span className="text-2xl">🚧</span>
                    <span>ملاحظة: حساب الطالب لا يزال قيد التطوير والعمل. قد تواجه بعض النواقص في الميزات الحالية.</span>
                </div>

                {false && highestPendingBranch && (
                    <div className="bg-gradient-to-r from-emerald-500 to-teal-500 text-white p-4 sm:p-5 rounded-2xl md:rounded-3xl shadow-xl shadow-emerald-500/20 flex flex-col sm:flex-row items-center justify-between gap-4 mb-8  border border-emerald-400/50">
                        <div className="flex items-center gap-4 text-center sm:text-right flex-col sm:flex-row">
                            <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center text-3xl shrink-0 animate-bounce-subtle shadow-inner">
                                🌟
                            </div>
                            <div>
                                <h3 className="font-black text-lg md:text-xl">مبارك! أنت مؤهل لاختبار {highestPendingBranch.label}</h3>
                                <p className="text-emerald-50 text-sm md:text-base font-medium mt-1">
                                    لقد أتممت حفظ {highestPendingBranch.parts}، تواصل مع معلمك لترتيب دخولك لاختبار جمعية خيركم!
                                </p>
                            </div>
                        </div>
                        <div className="bg-white/20 px-4 py-2 rounded-xl font-bold text-sm shrink-0 backdrop-blur-sm">
                            إنجاز رائع 👏
                        </div>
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
                <div className={`relative bg-gradient-to-br ${isKhatim ? 'from-amber-500 to-yellow-700' : 'from-emerald-600 to-teal-700'} rounded-[2.5rem] p-8 md:p-12 pb-6 md:pb-8 text-white mb-8 shadow-2xl ${isKhatim ? 'shadow-amber-100' : 'shadow-emerald-100'}  group`}>
                    {/* Background Layer with overflow-hidden */}
                    <div className="absolute inset-0 overflow-hidden rounded-[2.5rem] pointer-events-none z-0">
                        <div className="absolute top-0 right-0 p-12 opacity-10">
                            <span className="text-9xl">{isKhatim ? '🏆' : '📖'}</span>
                        </div>
                    </div>

                    {/* Profile Settings Button */}
                    <button
                        onClick={() => setShowProfileModal(true)}
                        className="absolute top-6 left-6 z-20 p-3 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 text-white hover:bg-white/20 transition-all hover:scale-110 active:scale-95 group/btn overflow-hidden"
                        title="إعدادات الحساب"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6 group-hover/btn:rotate-45 transition-transform">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0m-9.75 0h9.75" />
                        </svg>
                    </button>
                    <div className="relative z-10 text-center md:text-right">
                        <div className="flex flex-col md:flex-row items-center gap-6 mb-2">
                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleAvatarSelection}
                                accept="image/*"
                                className="hidden"
                            />
                            <div className="relative">
                                <div
                                    onClick={() => {
                                        if (student.avatar) {
                                            setShowAvatarModal(true);
                                        } else {
                                            fileInputRef.current?.click();
                                        }
                                    }}
                                    className="w-24 h-24 bg-white/20 backdrop-blur-md rounded-[2rem] flex items-center justify-center text-4xl shadow-inner border-2 border-white/40 cursor-pointer overflow-hidden transition-all duration-300 hover:scale-105 hover:bg-white/30 relative group"
                                    title="تغيير الصورة الشخصية"
                                >
                                    {isUploadingAvatar ? (
                                        <div className="w-8 h-8 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
                                    ) : student.avatar ? (
                                        <>
                                            <img loading="lazy" decoding="async" src={student.avatar} alt={student.name} className="w-full h-full object-cover relative z-10" />
                                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                <span className="text-white text-xs font-bold">تغيير</span>
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            {isKhatim ? '👑' : '👤'}
                                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                <span className="text-white text-xs font-bold">إضافة صورة</span>
                                            </div>
                                        </>
                                    )}
                                </div>
                                {!student.avatar && (
                                    <div className="absolute -top-14 left-1/2 -translate-x-1/2 bg-gradient-to-r from-amber-400 to-orange-500 text-white text-xs font-black px-5 py-2.5 rounded-2xl shadow-2xl shadow-orange-500/30 whitespace-nowrap z-20 animate-bounce border border-white/20 flex items-center gap-2">
                                        <span>أضف صورتك الشخصية هنا</span>
                                        <span className="text-lg animate-pulse">📸</span>
                                        {/* Speech bubble arrow */}
                                        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-orange-500 rotate-45 border-r border-b border-white/20"></div>
                                    </div>
                                )}
                            </div>
                            <div>
                                <h1 className="text-4xl md:text-5xl font-black tracking-tight">
                                    {isKhatim ? 'مبارك الختم يا بطل!' : 'مرحباً يا بطل!'}
                                </h1>
                                <p className="text-lg text-white/80 mt-2 font-medium">
                                    {isKhatim ? 'هنيئاً لك هذا الإنجاز العظيم في حفظ كتاب الله' : '✨واصل تقدمك  في حفظ كتاب الله '}
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-col items-center md:items-start mt-10 gap-3">
                            <div className="flex flex-col sm:flex-row items-center gap-3">
                                <h2 className="text-xl md:text-2xl font-bold bg-white/10 px-5 py-2.5 rounded-2xl border border-white/20 shadow-sm backdrop-blur-md">{student.name}</h2>
                                {(() => {
                                const streak = calculateStreak();

                                const formatDays = (count) => {
                                    if (count === 0) return "0 يوم";
                                    if (count === 1) return "يوم واحد";
                                    if (count === 2) return "يومان";
                                    if (count >= 3 && count <= 10) return `${count} أيام`;
                                    if (count >= 11 && count <= 99) return `${count} يومًا`;
                                    return `${count} يوم`;
                                };

                                let textColor, textSecondary, borderColor, filterStyle, label, sizeClass;

                                if (streak >= 12) {
                                    // 3 Weeks (12 days) - Large Blue Fire
                                    textColor = "text-sky-600"; textSecondary = "text-sky-500/80"; borderColor = "border-sky-100";
                                    filterStyle = { filter: 'hue-rotate(210deg) saturate(1.5)' };
                                    label = "مواظبة 3 أسابيع";
                                    sizeClass = "w-14 h-14";
                                } else if (streak >= 8) {
                                    // 2 Weeks (8 days) - Medium Red Fire
                                    textColor = "text-red-600"; textSecondary = "text-red-500/80"; borderColor = "border-red-100";
                                    filterStyle = { filter: 'hue-rotate(330deg) saturate(1.5)' };
                                    label = "مواظبة أسبوعين";
                                    sizeClass = "w-12 h-12";
                                } else if (streak >= 4) {
                                    // 1 Week (4 days) - Small Yellow Fire
                                    textColor = "text-amber-500"; textSecondary = "text-amber-500/80"; borderColor = "border-amber-100";
                                    filterStyle = { filter: 'hue-rotate(30deg) brightness(1.1)' };
                                    label = "مواظبة أسبوع";
                                    sizeClass = "w-10 h-10";
                                } else if (streak > 0) {
                                    // Less than a week
                                    textColor = "text-amber-500"; textSecondary = "text-amber-500/80"; borderColor = "border-amber-100";
                                    filterStyle = { filter: 'hue-rotate(30deg) brightness(1.1)' };
                                    label = "بداية الأسبوع";
                                    sizeClass = "w-8 h-8";
                                } else {
                                    // Streak Broken / 0 Days
                                    textColor = "text-slate-400"; textSecondary = "text-slate-400/80"; borderColor = "border-slate-200/50";
                                    filterStyle = { filter: 'grayscale(1) opacity(0.6)' };
                                    label = "انطفأت الشعلة";
                                    sizeClass = "w-8 h-8";
                                }

                                return (
                                    <div className={`flex items-center gap-3 bg-white px-4 py-2 rounded-2xl shadow-xl shadow-black/5 border ${borderColor} animate-in fade-in zoom-in duration-500 relative cursor-pointer`} onClick={() => setShowStreakInfoModal(true)}>
                                        <div className={`${sizeClass} -ml-2 -my-1 transition-all duration-500`}>
                                            <img src="/fire-animated.webp" alt="نار" className="w-full h-full object-contain drop-shadow-sm" style={filterStyle} />
                                        </div>
                                        <div className="text-right pl-6">
                                            <span className={`block text-lg font-black ${textColor} leading-none`}>{formatDays(streak)}</span>
                                            <span className={`block text-[11px] font-bold ${textSecondary} leading-none mt-1`}>{label}</span>
                                        </div>
                                        <button className="absolute top-2 left-2 w-5 h-5 bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 rounded-full flex items-center justify-center text-[10px] font-black transition-colors">
                                            i
                                        </button>
                                    </div>
                                );
                            })()}
                            </div>
                            
                            {student.studentStamps && student.studentStamps.length > 0 && (
                                <div className="flex gap-2 items-center px-2">
                                    {student.studentStamps.map((stamp, idx) => stamp.halaqa?.logo && (
                                        <div key={idx} className="w-10 h-10 rounded-full bg-white/20 p-1 backdrop-blur-md shadow-sm border border-white/30 hover:scale-110 transition-transform cursor-pointer" title={stamp.halaqa.name}>
                                            <img src={stamp.halaqa.logo} alt={stamp.halaqa.name} className="w-full h-full object-cover rounded-full drop-shadow-md" />
                                        </div>
                                    ))}
                                </div>
                            )}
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

                {/* Next Assignment Card (الورد القادم) - Improved Design */}
                <div className="mb-10  ">
                    <div className="bg-[#0f172a] rounded-[3rem] p-1 shadow-2xl shadow-red-500/10 border border-red-500/20 relative group overflow-hidden">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-red-500/5 blur-[100px] pointer-events-none rounded-full"></div>

                        <div className="p-8 md:p-10">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10">
                                <h3 className="text-3xl font-black text-white flex items-center gap-4">
                                    <span className="w-12 h-12 rounded-2xl bg-red-500 flex items-center justify-center text-xl shadow-[0_0_20px_rgba(239,68,68,0.4)] animate-pulse-slow">
                                        📌
                                    </span>
                                    الورد القادم (للتحضير)
                                </h3>
                                <div className={`px-6 py-2 rounded-2xl text-sm font-black border backdrop-blur-md transition-all ${intel.status === 'green' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' :
                                    intel.status === 'orange' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' :
                                        'bg-red-500/10 border-red-500/30 text-red-400 animate-pulse'
                                    }`}>
                                    {intel.label}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {/* Next Hifz - Form Style */}
                                <div className="p-8 bg-slate-900/50 rounded-[2.5rem] border border-emerald-500/20 shadow-inner group/card hover:bg-slate-900 transition-all text-right" dir="rtl">
                                    <div className="flex justify-between items-center mb-6">
                                        <div className="text-sm font-black text-emerald-400 flex items-center gap-3">
                                            <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span>
                                            الحفظ القادم (سورة {intel.hifz.surah})
                                        </div>
                                        <span className="text-[10px] font-bold text-emerald-500/60 bg-emerald-500/5 px-3 py-1 rounded-full border border-emerald-500/10">
                                            صفحات السورة: {intel.hifz.surahPages}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <span className="block text-[10px] font-black text-emerald-400/60 mr-2 uppercase tracking-wide text-right">من الصفحة</span>
                                            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 text-center font-black text-xl text-white">
                                                {intel.hifz.fromPage}
                                                <span className="block text-[8px] text-slate-500 mt-1 uppercase">آية {intel.hifz.fromAyah}</span>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <span className="block text-[10px] font-black text-emerald-400/60 mr-2 uppercase tracking-wide text-right">إلى الصفحة</span>
                                            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 text-center font-black text-xl text-white">
                                                {intel.hifz.toPage}
                                                <span className="block text-[8px] text-slate-500 mt-1 uppercase">آية {intel.hifz.toAyah}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <p className="mt-6 text-xs text-slate-400 font-bold italic opacity-60 text-center">
                                        "إِنَّ هَذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ"
                                    </p>
                                </div>

                                {/* Next Review - Form Style */}
                                <div className="p-8 bg-slate-900/50 rounded-[2.5rem] border border-amber-500/20 shadow-inner group/card hover:bg-slate-900 transition-all text-right" dir="rtl">
                                    <div className="flex justify-between items-center mb-6">
                                        <div className="text-sm font-black text-amber-500 flex items-center gap-3">
                                            <span className="w-2.5 h-2.5 bg-amber-500 rounded-full shadow-[0_0_8px_rgba(245,158,11,0.5)]"></span>
                                            المراجعة القادمة ({intel.review.surah})
                                        </div>
                                        <span className="text-[10px] font-bold text-amber-500/60 bg-amber-500/5 px-3 py-1 rounded-full border border-amber-500/10">
                                            مقدار المراجعة: {intel.review.surahPages} صفحة
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <span className="block text-[10px] font-black text-amber-500/60 mr-2 uppercase tracking-wide text-right">من الصفحة</span>
                                            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 text-center font-black text-xl text-white">
                                                {intel.review.fromPage}
                                                <span className="block text-[8px] text-slate-500 mt-1 uppercase">آية {intel.review.fromAyah}</span>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <span className="block text-[10px] font-black text-amber-500/60 mr-2 uppercase tracking-wide text-right">إلى الصفحة</span>
                                            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 text-center font-black text-xl text-white">
                                                {intel.review.toPage}
                                                <span className="block text-[8px] text-slate-500 mt-1 uppercase">آية {intel.review.toAyah}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <p className="mt-6 text-xs text-slate-400 font-bold italic opacity-60 text-center">
                                        "تثبيت اليوم .. طمأنينة الغد"
                                    </p>
                                </div>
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

                {/* Khayrukum Branches Progress */}
                <div className="mb-10  ">
                    <div className="bg-white dark:bg-slate-900 rounded-[3rem] p-6 sm:p-8 shadow-xl border border-slate-200 dark:border-slate-800 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-64 h-64 bg-emerald-500/5 blur-[100px] pointer-events-none rounded-full"></div>

                        <div className="flex justify-between items-center mb-8 relative z-10">
                            <div className="flex items-center gap-3">
                                <span className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xl shadow-inner border border-slate-200 dark:border-slate-700">📜</span>
                                <div>
                                    <h3 className="text-xl font-black text-slate-800 dark:text-white">مسار فروع خيركم</h3>
                                    <p className="text-xs text-slate-500 font-bold mt-1">تتبع تقدمك للوصول إلى ختم القرآن الكريم</p>
                                </div>
                            </div>
                        </div>

                        <div className="relative pt-4 pb-6 overflow-x-auto pb-scrollbar" dir="ltr">
                            <div className="min-w-[1000px] flex justify-between relative px-6 mx-auto">
                                {/* Track Line */}
                                <div className="absolute top-6 left-6 right-6 h-3 bg-slate-100 dark:bg-slate-800 -translate-y-1/2 rounded-full z-0 shadow-inner"></div>

                                {/* Active Track Line */}
                                <div
                                    className="absolute top-6 right-6 h-3 bg-gradient-to-l from-emerald-400 to-emerald-600 -translate-y-1/2 rounded-full z-0 transition-all duration-1000 shadow-[0_0_10px_rgba(16,185,129,0.3)]"
                                    style={{ width: `calc(${(Math.min(student.juzCount, 30) / 30) * 100}% - 48px)` }}
                                ></div>

                                {[...KHAYRUKUM_BRANCHES].reverse().map((branch, index) => {
                                    const isEarned = certificates.some(c => parseInt(c.branchNumber) === branch.number);
                                    const isEligible = student.juzCount >= branch.juzRequired && !isEarned;
                                    const isLocked = student.juzCount < branch.juzRequired;

                                    return (
                                        <div key={branch.number} className="relative z-10 flex flex-col items-center group w-14 cursor-help" title={`نهاية الفرع: سورة ${branch.endSurah}`}>
                                            <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-lg mb-3 transition-all duration-300 ${isEarned ? 'bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-lg shadow-emerald-500/40 border-2 border-emerald-200 dark:border-emerald-800' :
                                                isEligible ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-amber-900 shadow-lg shadow-amber-500/40 animate-bounce-subtle border-2 border-white dark:border-slate-900' :
                                                    'bg-white dark:bg-slate-900 text-slate-400 border-4 border-slate-100 dark:border-slate-800 group-hover:border-slate-200 dark:group-hover:border-slate-700'
                                                }`}>
                                                {isEarned ? '✓' : branch.number}
                                            </div>

                                            {/* Tooltip on hover */}
                                            <div className="absolute -top-12 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-800 text-white text-[10px] py-1 px-3 rounded-lg whitespace-nowrap pointer-events-none z-20">
                                                سورة {branch.endSurah}
                                                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
                                            </div>

                                            <div className="text-[11px] font-black text-center text-slate-700 dark:text-slate-300 mt-1 w-20 leading-tight">
                                                {branch.label}
                                            </div>
                                            <div className="text-[9px] font-bold text-center text-slate-400 mt-1 w-20 leading-tight">
                                                {branch.parts}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Student Card & Points Section */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10  ">
                    {/* Digital ID Card */}
                    <div className="premium-glass p-6 rounded-[2.5rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-white dark:border-slate-700 flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 overflow-hidden relative group">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl transition-all duration-500 group-hover:bg-emerald-500/20"></div>
                        <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl transition-all duration-500 group-hover:bg-blue-500/20"></div>

                        <div className="relative z-10 w-full max-w-[280px] bg-white dark:bg-slate-950 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden transform transition-transform duration-500 hover:scale-105 hover:-rotate-1">
                            {/* Card Header */}
                            <div className="bg-slate-900 p-3 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 bg-white/10 rounded-lg p-1">
                                        <img src="/logo.svg" className="max-w-full max-h-full object-contain" alt="logo" />
                                    </div>
                                    <div className="h-5 flex items-center">
                                        <img src="/logo-text-dark.png" className="h-full object-contain" alt="logo-text" />
                                    </div>
                                </div>
                                <div className="text-emerald-400 font-black text-[10px] uppercase tracking-tighter">
                                    بطاقة الطالب
                                </div>
                            </div>

                            {/* Card Body */}
                            <div className="p-5 flex-1 flex flex-col items-center justify-center text-center relative">
                                {student.halaqa?.logo ? (
                                    <div className="w-16 h-16 flex items-center justify-center mb-2">
                                        <img
                                            src={student.halaqa.logo}
                                            decoding="async"
                                            className="max-w-full max-h-full object-contain rounded-xl"
                                            alt="halaqa-logo"
                                        />
                                    </div>
                                ) : (
                                    <div className="w-16 h-16 mb-2 flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-xl">
                                        <span className="text-2xl">👤</span>
                                    </div>
                                )}
                                <h3 className="text-lg font-black text-slate-800 dark:text-white mb-0.5">{student.name}</h3>
                                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-4">الحلقة: {student.halaqa?.name || 'غير محدد'}</p>

                                <div className="p-3 bg-white rounded-2xl shadow-inner border border-slate-100 mb-3 group-hover:shadow-emerald-500/20 transition-shadow">
                                    <QRCodeSVG value={student.id.toString()} size={110} level="H" includeMargin={true} />
                                </div>

                                <div className="flex items-center justify-between w-full mt-2 px-2">
                                    <div className="text-[10px] font-black text-slate-400">#STU-{student.id}</div>
                                    <div className="text-[10px] font-black text-emerald-500">
                                        {student.family?.name ? `مجموعة: ${student.family.name}` : ''}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Points Card */}
                    <div className="premium-glass p-8 rounded-[2.5rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-white dark:border-slate-700 flex flex-col justify-center items-center text-center bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 group hover:border-indigo-500 transition-colors">
                        <div className="w-24 h-24 bg-white dark:bg-indigo-900/50 rounded-full flex items-center justify-center text-5xl mb-6 shadow-xl shadow-indigo-200/50 dark:shadow-none border border-indigo-100 dark:border-indigo-800 transform group-hover:scale-110 transition-transform duration-500">
                            🌟
                        </div>
                        <h3 className="text-slate-500 dark:text-slate-400 font-bold mb-2 uppercase tracking-widest text-sm">مجموع النقاط</h3>
                        <div className="text-6xl font-black text-indigo-600 dark:text-indigo-400 drop-shadow-sm mb-2">
                            {points}
                        </div>
                        <p className="text-indigo-600/60 dark:text-indigo-400/60 text-sm font-bold bg-indigo-100 dark:bg-indigo-900/40 px-4 py-1.5 rounded-full">نقطة في رصيدك</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
                    {/* Hifz Progress Card */}
                    <div className="premium-glass p-8 rounded-[2.5rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-white dark:border-slate-700 relative overflow-hidden   flex items-center gap-6 group hover:border-emerald-500 transition-colors">
                        {/* Circular Progress SVG */}
                        <div className="relative w-32 h-32 flex-shrink-0">
                            <svg className="w-full h-full transform -rotate-90">
                                {/* Background Circle */}
                                <circle
                                    cx="64"
                                    cy="64"
                                    r="52"
                                    fill="transparent"
                                    stroke="currentColor"
                                    strokeWidth="10"
                                    className="text-slate-100 dark:text-slate-700"
                                />
                                {/* Progress Circle */}
                                <circle
                                    cx="64"
                                    cy="64"
                                    r="52"
                                    fill="transparent"
                                    stroke="currentColor"
                                    strokeWidth="10"
                                    strokeDasharray={2 * Math.PI * 52}
                                    strokeDashoffset={2 * Math.PI * 52 - ((student.juzCount / 30) * 2 * Math.PI * 52)}
                                    strokeLinecap="round"
                                    className={`${isKhatim ? 'text-amber-500' : 'text-emerald-500'} transition-all duration-1000 ease-out`}
                                />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className={`text-2xl font-black ${isKhatim ? 'text-amber-600' : 'text-emerald-600'}`}>
                                    {Math.round((student.juzCount / 30) * 100)}%
                                </span>
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-widest">إلى الختم</span>
                            </div>
                        </div>

                        <div className="flex-1">
                            <div className="flex justify-between items-start mb-2">
                                <div>
                                    <h3 className="text-slate-400 dark:text-slate-500 font-bold text-[10px] uppercase tracking-wider mb-1">الحفظ الحالي</h3>
                                    <div className="text-2xl font-black text-slate-800 dark:text-white leading-tight">
                                        {isKhatim ? (
                                            <span className="text-amber-600">كامل القرآن</span>
                                        ) : (
                                            <>سورة <span className="text-emerald-600 dark:text-emerald-500">{student.hifzProgress || 'الفاتحة'}</span></>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 mt-2">
                                <span className={`px-3 py-1 rounded-full text-xs font-black ${isKhatim ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400' : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400'} border border-emerald-200/50 dark:border-emerald-800`}>
                                    {student.juzCount} / 30 جزء
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Review Plan Card */}
                    <div className="premium-glass p-8 rounded-[2.5rem] shadow-xl shadow-slate-200/50 dark:shadow-none border border-white dark:border-slate-700 border-b-8 border-b-amber-500 dark:border-b-amber-600   flex flex-col justify-center group hover:border-r-8 hover:border-r-amber-500 transition-all">
                        <div className="flex justify-between items-center">
                            <div>
                                <h3 className="text-slate-400 dark:text-slate-500 font-bold text-[10px] uppercase tracking-wider mb-1">خطة المراجعة الكلية</h3>
                                <div className="text-3xl font-black text-amber-600 dark:text-amber-500">
                                    {student.reviewPlan || 'لم تحدد'}
                                </div>
                            </div>
                            <div className="w-16 h-16 bg-amber-50 dark:bg-amber-900/30 text-amber-500 dark:text-amber-400 rounded-3xl flex items-center justify-center text-3xl shadow-inner border border-amber-100 dark:border-amber-800 transform group-hover:rotate-12 transition-transform">
                                🔄
                            </div>
                        </div>
                        <p className="text-slate-400 dark:text-slate-500 text-xs font-bold mt-4 italic">المراجعة حياة الحفظ 🤍</p>
                    </div>
                </div>

                {/* Study Plan / Today's Assignment */}
                <div className="mb-10 max-w-2xl mx-auto">
                    <div className="flex items-center gap-4 mb-6">
                        <h3 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                            <span className="text-3xl">🎯</span>
                            خطتي القرآنية
                        </h3>
                        <div className="flex-1 h-0.5 bg-gradient-to-r from-slate-200 to-transparent dark:from-slate-800"></div>
                    </div>

                    {planEntries.length === 0 ? (
                        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 p-6 rounded-3xl text-center shadow-sm relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-10 text-6xl">⚠️</div>
                            <div className="relative z-10">
                                <h4 className="text-xl font-black text-red-700 dark:text-red-400 mb-2">لا توجد خطة محفوظة!</h4>
                                <p className="text-red-600 dark:text-red-300 font-bold text-sm mb-4">
                                    يبدو أن المعلم لم يقم بتوليد خطة الحفظ والمراجعة الخاصة بك بعد.
                                    يرجى التواصل مع معلمك لضبط خطتك القرآنية لضمان سيرك بانتظام.
                                </p>
                            </div>
                        </div>
                    ) : (() => {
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

                        const todayStr = new Date().toISOString().split('T')[0];
                        const todaysEntry = groupedEntries.find(g => new Date(g.date).toISOString().split('T')[0] === todayStr && !g.isCompleted);
                        const nextPendingEntry = !todaysEntry ? groupedEntries.find(g => !g.isCompleted) : null;
                        
                        const entryToShow = todaysEntry || nextPendingEntry;

                        if (!entryToShow) {
                            return (
                                <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/50 p-6 rounded-3xl text-center shadow-sm">
                                    <span className="text-4xl mb-3 block">🎉</span>
                                    <h4 className="text-xl font-black text-emerald-700 dark:text-emerald-400 mb-1">أتممت خطتك بالكامل!</h4>
                                    <p className="text-emerald-600 dark:text-emerald-300 font-bold text-sm">
                                        ما شاء الله، لقد أنجزت جميع واجبات الخطة المحددة. تواصل مع معلمك لتجديد الخطة.
                                    </p>
                                </div>
                            );
                        }

                        const isFuture = new Date(entryToShow.date).toISOString().split('T')[0] > todayStr;
                        const isPast = new Date(entryToShow.date).toISOString().split('T')[0] < todayStr;

                        let hifzText = '';
                        if (entryToShow.hifzEntries.length > 0) {
                            const sortedH = [...entryToShow.hifzEntries].sort((a, b) => b.surahId - a.surahId); // Assuming descending like in generation
                            hifzText = sortedH.map(h => {
                                const surah = quranData.find(s => s.id === h.surahId);
                                return `سورة ${surah ? surah.name : h.surahId} (الآيات:\u00A0${h.fromAyah}\u00A0\u2011\u00A0${h.toAyah})`;
                            }).join(' و ');
                        }

                        let reviewText = '';
                        if (entryToShow.reviewEntries.length > 0) {
                            reviewText = entryToShow.reviewEntries.map(r => {
                                const fromPage = r.fromAyah;
                                const toPage = r.toAyah;
                                if (!fromPage || !toPage || fromPage <= 0 || toPage <= 0) return `مراجعة (${r.toAyah}) صفحات`;
                                
                                const surahIds = new Set();
                                for (let p = fromPage; p <= toPage; p++) {
                                    const mapping = pageAyahMap[p.toString()];
                                    if (mapping) {
                                        Object.keys(mapping).forEach(id => { if (id !== 'totalWeight' && !isNaN(parseInt(id))) { surahIds.add(parseInt(id)); } });
                                    }
                                }
                                if (surahIds.size === 0) return `صفحات (${fromPage}\u00A0\u2011\u00A0${toPage})`;
                                
                                const sortedIds = Array.from(surahIds).sort((a, b) => b - a);
                                const firstSurah = quranData.find(s => s.id === sortedIds[0]);
                                const lastSurah = quranData.find(s => s.id === sortedIds[sortedIds.length - 1]);
                                
                                if (sortedIds.length === 1 || firstSurah?.id === lastSurah?.id) {
                                    return `سورة ${firstSurah ? firstSurah.name : sortedIds[0]} (صفحة\u00A0${fromPage}\u00A0\u2011\u00A0${toPage})`;
                                } else {
                                    return `من ${firstSurah ? firstSurah.name : sortedIds[0]} إلى ${lastSurah ? lastSurah.name : sortedIds[sortedIds.length - 1]} (صفحة\u00A0${fromPage}\u00A0\u2011\u00A0${toPage})`;
                                }
                            }).join(' و ');
                        }

                        return (
                            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] shadow-lg border border-slate-100 dark:border-slate-800 relative overflow-hidden group">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 blur-[50px] rounded-full pointer-events-none"></div>
                                <div className="flex justify-between items-center mb-6 relative z-10 border-b border-slate-100 dark:border-slate-800 pb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center text-xl shadow-inner border border-indigo-100 dark:border-indigo-800">
                                            {isPast ? '⚠️' : isFuture ? '⏳' : '📅'}
                                        </div>
                                        <div>
                                            <h4 className="font-black text-lg text-slate-800 dark:text-white">
                                                {isPast ? 'واجب متأخر' : isFuture ? 'الواجب القادم' : 'واجب اليوم'}
                                            </h4>
                                            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                                {formatHijri(new Date(entryToShow.date), 'long')}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-left">
                                        {isPast && <span className="bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400 px-3 py-1 rounded-full text-xs font-black">متأخر</span>}
                                        {!isPast && !isFuture && <span className="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400 px-3 py-1 rounded-full text-xs font-black">مطلوب اليوم</span>}
                                    </div>
                                </div>

                                <div className="space-y-4 relative z-10">
                                    {entryToShow.hifzEntries.length > 0 && (
                                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center text-lg">📖</div>
                                                <div>
                                                    <h5 className="font-black text-slate-800 dark:text-white">حفظ جديد</h5>
                                                    <p className="text-xs font-bold text-slate-500">{entryToShow.hifzEntries.length} مقطع</p>
                                                </div>
                                            </div>
                                            <div className="text-sm font-bold text-slate-600 dark:text-slate-300 text-right sm:text-left bg-white dark:bg-slate-900 px-4 py-2 rounded-xl shadow-sm border border-slate-100 dark:border-slate-800 w-full sm:w-auto">
                                                {hifzText}
                                            </div>
                                        </div>
                                    )}
                                    {entryToShow.reviewEntries.length > 0 && (
                                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center text-lg">🔄</div>
                                                <div>
                                                    <h5 className="font-black text-slate-800 dark:text-white">مراجعة كبرى</h5>
                                                    <p className="text-xs font-bold text-slate-500">{entryToShow.reviewEntries.reduce((acc, r) => acc + (r.toAyah - r.fromAyah + 1), 0)} صفحة</p>
                                                </div>
                                            </div>
                                            <div className="text-sm font-bold text-slate-600 dark:text-slate-300 text-right sm:text-left bg-white dark:bg-slate-900 px-4 py-2 rounded-xl shadow-sm border border-slate-100 dark:border-slate-800 w-full sm:w-auto">
                                                {reviewText}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })()}
                </div>

                {/* Khayrukum Certificates Section */}
                {certificates && certificates.length > 0 && (
                    <div className="mb-10   max-w-2xl mx-auto">
                        <div className="flex items-center gap-4 mb-6">
                            <h3 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                                <span className="text-3xl">📜</span>
                                شهادات خيركم
                            </h3>
                            <div className="flex-1 h-0.5 bg-gradient-to-r from-slate-200 to-transparent dark:from-slate-800"></div>
                        </div>

                        <div className="relative">
                            {/* Navigation Buttons */}
                            {certificates.length > 1 && (
                                <>
                                    <button
                                        onClick={() => setCurrentCertIndex(prev => prev === 0 ? certificates.length - 1 : prev - 1)}
                                        className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-3 md:translate-x-6 z-10 w-10 h-10 md:w-12 md:h-12 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center shadow-lg border border-slate-100 dark:border-slate-700 text-sky-600 hover:scale-110 transition-transform focus:outline-none"
                                    >
                                        <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"></path></svg>
                                    </button>
                                    <button
                                        onClick={() => setCurrentCertIndex(prev => prev === certificates.length - 1 ? 0 : prev + 1)}
                                        className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-3 md:-translate-x-6 z-10 w-10 h-10 md:w-12 md:h-12 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center shadow-lg border border-slate-100 dark:border-slate-700 text-sky-600 hover:scale-110 transition-transform focus:outline-none"
                                    >
                                        <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7"></path></svg>
                                    </button>
                                </>
                            )}

                            {/* Certificate Content */}
                            <div className="overflow-hidden rounded-[2.5rem] px-2 py-2">
                                <div className="transition-all duration-300 transform">
                                    {(() => {
                                        const cert = certificates[currentCertIndex];
                                        const isPdf = cert.fileUrl.endsWith('.pdf');
                                        return (
                                            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-sky-100 dark:border-slate-800 shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
                                                {/* Header */}
                                                <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center shrink-0 text-right" dir="rtl">
                                                    <div>
                                                        <h4 className="text-xl md:text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                                                            <span className="text-3xl">📜</span>
                                                            {cert.title ? cert.title : `شهادة اجتياز الفرع ${cert.branchNumber}`}
                                                        </h4>
                                                        <p className="text-slate-500 dark:text-slate-400 mt-1 font-bold text-sm">
                                                            بتقدير {cert.grade}% - بتاريخ {new Date(cert.examDate).toLocaleDateString('ar-SA')}
                                                        </p>
                                                    </div>
                                                    <button
                                                        onClick={() => window.open(cert.fileUrl, '_blank')}
                                                        className="hidden md:flex py-3 px-5 bg-sky-600 text-white rounded-2xl font-black text-sm hover:bg-sky-700 shadow-xl shadow-sky-200/50 dark:shadow-none hover:-translate-y-1 transition-all active:scale-95 items-center justify-center gap-2"
                                                    >
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
                                                        طباعة / حفظ
                                                    </button>
                                                </div>

                                                {/* Body (File Viewer) */}
                                                <div className="p-4 md:p-6 overflow-y-auto bg-slate-50/50 dark:bg-slate-950 flex-1 flex items-center justify-center min-h-[500px]">
                                                    {isPdf ? (
                                                        <iframe
                                                            src={`${cert.fileUrl}#view=FitH`}
                                                            className="w-full h-[500px] md:h-[600px] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-inner"
                                                            title={`شهادة ${cert.branchNumber}`}
                                                        />
                                                    ) : (
                                                        <img
                                                            src={cert.fileUrl}
                                                            alt={`شهادة الفرع ${cert.branchNumber}`}
                                                            className="max-w-full max-h-[600px] rounded-2xl shadow-lg border-4 border-white dark:border-slate-800 object-contain"
                                                        />
                                                    )}
                                                </div>

                                                {/* Mobile Print Button */}
                                                <div className="md:hidden p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
                                                    <button
                                                        onClick={() => window.open(cert.fileUrl, '_blank')}
                                                        className="w-full py-3 bg-sky-600 text-white rounded-xl font-black text-sm hover:bg-sky-700 shadow-lg active:scale-95 flex items-center justify-center gap-2"
                                                    >
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
                                                        طباعة / حفظ الشهادة
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>

                            {/* Indicators */}
                            {certificates.length > 1 && (
                                <div className="flex justify-center gap-2 mt-4">
                                    {certificates.map((_, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => setCurrentCertIndex(idx)}
                                            className={`w-2.5 h-2.5 rounded-full transition-all ${idx === currentCertIndex ? 'bg-sky-500 w-6' : 'bg-slate-300 dark:bg-slate-700'}`}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}


                {/* Achievement Log - Detailed View like Teacher's Recording Form */}
                <div className="bg-[#0f172a] rounded-[3rem] p-6 md:p-10 shadow-2xl border border-slate-800/60 mb-20 max-w-2xl mx-auto   relative overflow-hidden text-right" dir="rtl">
                    <div className="absolute top-0 left-0 w-32 h-32 bg-indigo-500/5 blur-[80px] rounded-full"></div>

                    <h3 className="text-xl sm:text-2xl font-black text-white mb-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative z-10 text-right">
                        <span className="flex items-center gap-4">
                            <span className="p-3 bg-slate-800 rounded-2xl text-xl shadow-lg border border-slate-700">📜</span>
                            سجل الإنجاز
                        </span>
                        <span className="text-xs font-bold text-slate-500 bg-slate-800/50 px-4 py-2 rounded-xl border border-slate-700/50">
                            {displaySessions.length} جلسة مؤخراً
                        </span>
                    </h3>

                    <div className="space-y-12 max-h-[1000px] overflow-y-auto pl-2 custom-scrollbar rtl-scroll relative z-10">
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
                                            <div className="h-px bg-slate-800 flex-1"></div>
                                            <div className="flex flex-col items-center gap-2">
                                                <div className="text-[10px] sm:text-xs font-black text-slate-400 bg-slate-900 px-4 sm:px-6 py-2 rounded-2xl border border-slate-800 shadow-[0_0_15px_rgba(0,0,0,0.5)]">
                                                    📅 {currentDateFormatted}
                                                </div>
                                                <div className="flex flex-wrap items-center justify-center gap-1.5">
                                                    {sessionsOnThisDay.some(s => s.isGoalAchieved) && (
                                                        <div className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-500/10 text-green-400 text-[10px] font-black rounded-lg border border-green-500/20 shadow-sm z-10">
                                                            <span>🎯</span> حقق هدف اليوم
                                                        </div>
                                                    )}
                                                    {hasExtraHifz && (
                                                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-500/10 text-emerald-400 text-[10px] font-black rounded-lg border border-emerald-500/20 shadow-sm z-10">
                                                            <span>🚀 زيادة حفظ:</span>
                                                            <span>+{extraHifzAmount.toFixed(1)} ص</span>
                                                        </span>
                                                    )}
                                                    {hasExtraReview && (
                                                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-500/10 text-indigo-400 text-[10px] font-black rounded-lg border border-indigo-500/20 shadow-sm z-10">
                                                            <span>🚀 زيادة مراجعة:</span>
                                                            <span>+{extraReviewAmount.toFixed(1)} ص</span>
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="h-px bg-slate-800 flex-1"></div>
                                        </div>
                                    )}

                                    <div className="bg-slate-900/40 rounded-[2rem] sm:rounded-[3rem] p-5 sm:p-8 border border-white/5 backdrop-blur-sm relative group hover:border-indigo-500/30 transition-all duration-500 shadow-xl overflow-hidden text-right">
                                        {/* Header Section */}
                                        <div className="flex flex-col sm:flex-row justify-between items-center sm:items-center gap-4 mb-8 pb-6 border-b border-white/5 text-center sm:text-right">
                                            <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-right w-full sm:w-auto">
                                                <div className="w-14 h-14 bg-indigo-500/10 text-indigo-400 rounded-2xl flex flex-col items-center justify-center border border-indigo-500/20 shadow-inner">
                                                    <span className="text-xl font-black">{session.pagesCount || 0}</span>
                                                    <span className="text-[8px] font-bold uppercase tracking-widest">صفحة</span>
                                                </div>
                                                <div className="text-center sm:text-right">
                                                    <div className="text-[9px] sm:text-xs font-black text-slate-500 uppercase tracking-widest">توقيت الجلسة</div>
                                                    <div className="text-white font-black text-sm">
                                                        {new Date(session.date).toLocaleTimeString('ar-SA', { hour: 'numeric', minute: '2-digit' })}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {session.isGoalAchieved && (
                                                    <div className="bg-emerald-500/10 text-emerald-400 px-4 py-2 rounded-2xl text-[10px] font-black border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)] flex items-center gap-2">
                                                        <span>🎯</span> حقق الهدف
                                                    </div>
                                                )}
                                                {session.isExtraToday && (
                                                    <div className="bg-green-500/10 text-green-400 px-4 py-2 rounded-2xl text-[10px] font-black border border-green-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)] flex items-center gap-2">
                                                        <span>🚀</span> زيادة
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Hifz Details (Detailed Layout like Image 2) */}
                                        {session.hifzSurah && (
                                            <div className="mb-10 animate-in fade-in slide-in-from-right-2 duration-700 text-right">
                                                <div className="flex justify-between items-center mb-6">
                                                    <h4 className="text-lg font-black text-emerald-400 flex items-center gap-3 text-right">
                                                        <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span>
                                                        الحفظ الجديد (سورة {session.hifzSurah})
                                                    </h4>
                                                </div>

                                                <div className="grid grid-cols-2 gap-4 mb-6">
                                                    <div className="space-y-2 text-right">
                                                        <span className="block text-[10px] font-black text-slate-500 mr-2 uppercase tracking-wide text-right">من الصفحة</span>
                                                        <div className="bg-slate-950/80 p-5 rounded-3xl border border-slate-800 text-center relative">
                                                            <div className="text-2xl font-black text-white">{session.hifzFromPage}</div>
                                                            <div className="text-[10px] font-bold text-emerald-500 uppercase mt-1">آية {session.hifzFromAyah || 1}</div>
                                                        </div>
                                                    </div>
                                                    <div className="space-y-2 text-right">
                                                        <span className="block text-[10px] font-black text-slate-500 mr-2 uppercase tracking-wide text-right">إلى الصفحة</span>
                                                        <div className="bg-slate-950/80 p-5 rounded-3xl border border-slate-800 text-center relative">
                                                            <div className="text-2xl font-black text-white">{session.hifzToPage}</div>
                                                            <div className="text-[10px] font-bold text-emerald-500 uppercase mt-1">آية {session.hifzToAyah || '؟'}</div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Quality Stats Grid for Hifz */}
                                                <div className="grid grid-cols-3 gap-3">
                                                    <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 text-center">
                                                        <div className="text-[9px] font-black text-red-500 mb-2 uppercase">أخطاء</div>
                                                        <div className="text-xl font-black text-white">{session.hifzErrors || 0}</div>
                                                    </div>
                                                    <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 text-center">
                                                        <div className="text-[9px] font-black text-amber-500 mb-2 uppercase">تنبيهات</div>
                                                        <div className="text-xl font-black text-white">{session.hifzAlerts || 0}</div>
                                                    </div>
                                                    <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 text-center">
                                                        <div className="text-[9px] font-black text-emerald-500 mb-2 uppercase">نقية</div>
                                                        <div className="text-xl font-black text-white">{session.hifzCleanPages || 0}</div>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Murajaah Details */}
                                        {session.murajaahToSurah && (
                                            <div className="mb-8 pt-8 border-t border-white/5 animate-in fade-in slide-in-from-right-2 duration-700 text-right">
                                                <h4 className="text-lg font-black text-indigo-400 flex items-center gap-3 mb-6 text-right">
                                                    <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full shadow-[0_0_8px_rgba(99,102,241,0.5)]"></span>
                                                    المراجعة الكبرى
                                                </h4>
                                                <div className="bg-slate-950/80 p-4 sm:p-6 rounded-3xl border border-slate-800 mb-4">
                                                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                                                        <div className="text-center flex-1 w-full">
                                                            <div className="text-[10px] text-slate-500 font-bold mb-1">من سورة</div>
                                                            <div className="text-base sm:text-lg font-black text-white">{session.murajaahFromSurah}</div>
                                                            <div className="text-[9px] text-indigo-400 font-bold uppercase mt-1">آية {session.murajaahFromAyah || 1}</div>
                                                        </div>
                                                        <div className="px-4 text-slate-700 rotate-90 sm:rotate-0">←</div>
                                                        <div className="text-center flex-1 w-full">
                                                            <div className="text-[10px] text-slate-500 font-bold mb-1">إلى سورة</div>
                                                            <div className="text-base sm:text-lg font-black text-white">{session.murajaahToSurah}</div>
                                                            <div className="text-[9px] text-indigo-400 font-bold uppercase mt-1">آية {session.murajaahToAyah || '؟'}</div>
                                                        </div>
                                                    </div>
                                                </div>
                                                {/* Quality Stats Grid for Murajaah */}
                                                <div className="grid grid-cols-3 gap-3">
                                                    <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 text-center">
                                                        <div className="text-[9px] font-black text-red-500 mb-2 uppercase">أخطاء</div>
                                                        <div className="text-xl font-black text-white">{session.errorsCount || 0}</div>
                                                    </div>
                                                    <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 text-center">
                                                        <div className="text-[9px] font-black text-amber-500 mb-2 uppercase">تنبيهات</div>
                                                        <div className="text-xl font-black text-white">{session.alertsCount || 0}</div>
                                                    </div>
                                                    <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 text-center">
                                                        <div className="text-[9px] font-black text-indigo-500 mb-2 uppercase">نقية</div>
                                                        <div className="text-xl font-black text-white">{session.cleanPagesCount || 0}</div>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {session.notes && (
                                            <div className="mt-8 pt-6 border-t border-white/5 text-xs text-slate-400 italic font-medium text-right">
                                                <div className="text-[10px] font-black text-slate-600 mb-2 tracking-widest uppercase text-right">ملاحظات المعلم:</div>
                                                " {session.notes} "
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        }) : (
                            <div className="text-center py-32 bg-slate-900/40 rounded-[3rem] border border-dashed border-slate-800">
                                <div className="text-6xl mb-6 opacity-20">📅</div>
                                <h4 className="text-xl font-black text-slate-700">لا يوجد سجلات حالياً</h4>
                                <p className="text-slate-500 mt-2 font-medium">ستظهر تقارير يوميتك هنا بمجرد تسجيلها</p>
                            </div>
                        )}
                    </div>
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
                                    <li>أيام الإجازات الأسبوعية (الخميس، الجمعة، السبت) <span className="text-sky-500">لا تقطع</span> الشعلة.</li>
                                    <li>الغياب ليوم واحد يؤدي إلى <span className="text-red-500">انطفاء الشعلة</span> والعودة للصفر!</li>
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
        </div>
    );
}
