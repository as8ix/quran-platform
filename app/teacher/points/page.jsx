'use client';

import { useState, useEffect, useRef } from 'react';
import { toast } from 'react-hot-toast';
import Navbar from '../../components/Navbar';
import BackButton from '../../components/BackButton';
import { useTheme } from '../../components/ThemeProvider';
import LoadingScreen from '../../components/LoadingScreen';
import { Html5Qrcode } from 'html5-qrcode';
import { useRouter } from 'next/navigation';
import PlanLockScreen from '../../components/PlanLockScreen';
import {
    cHasStudents, cReadStudents, cSaveStudents,
    cIsFresh, cGet, cSet, cHas
} from '../../lib/teacherCache';

export default function TeacherPointsPage() {
    const { isDarkMode } = useTheme(); // mounted no longer needed

    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [subscription, setSubscription] = useState(null);

    const [students, setStudents] = useState(() => {
        if (typeof window === 'undefined') return [];
        try {
            const uStr = localStorage.getItem('user');
            if (uStr) {
                const u = JSON.parse(uStr);
                const cached = cReadStudents(u.id); // memory first, then localStorage
                if (cached) return cached;
            }
        } catch(e) {}
        return [];
    });

    const [families, setFamilies] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const uStr = localStorage.getItem('user');
                if (uStr) {
                    const u = JSON.parse(uStr);
                    const cache = localStorage.getItem(`teacher_families_${u.id}`);
                    if (cache) return JSON.parse(cache);
                }
            } catch(e) {}
        }
        return [];
    });

    const [pointsLog, setPointsLog] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const uStr = localStorage.getItem('user');
                if (uStr) {
                    const u = JSON.parse(uStr);
                    const cache = localStorage.getItem(`teacher_points_${u.id}`);
                    if (cache) return JSON.parse(cache);
                }
            } catch(e) {}
        }
        return [];
    });
    const [pointsData, setPointsData] = useState({ amount: 5, reason: 'حضور مبكر', category: 'ATTENDANCE' });
    const [isScanning, setIsScanning] = useState(false);
    const [mode, setMode] = useState('add'); // 'add' or 'deduct'
    const [user, setUser] = useState(null);
    const html5QrCodeRef = useRef(null);
    const isProcessingRef = useRef(false);
    const successAudioRef = useRef(null);
    const [showFamilyModal, setShowFamilyModal] = useState(false);
    const [showMultiStudentModal, setShowMultiStudentModal] = useState(false);
    const [selectedStudentIds, setSelectedStudentIds] = useState([]);
    const [multiStudentSearch, setMultiStudentSearch] = useState('');
    const [isLogOpen, setIsLogOpen] = useState(false);

    // ── حالات حذف / تصفير النقاط نهائياً من قاعدة البيانات ──
    const [myHalaqas, setMyHalaqas] = useState([]);
    const [showResetModal, setShowResetModal] = useState(false);
    const [isResetting, setIsResetting] = useState(false);
    const [resetHalaqaScope, setResetHalaqaScope] = useState('all');
    const [resetMode, setResetMode] = useState('all'); // 'all' | 'from_date' | 'after_date' | 'before_date'
    const [resetDateTime, setResetDateTime] = useState(() => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T00:00`;
    });
    const [resetEndDateTime, setResetEndDateTime] = useState(() => {
        const d = new Date();
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T23:59`;
    });

    // Preload audio for faster feedback
    useEffect(() => {
        successAudioRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2358/2358-preview.mp3');
        successAudioRef.current.load();
    }, []);

    const [isPointsEnabled, setIsPointsEnabled] = useState(true);
    const [primaryHalaqaId, setPrimaryHalaqaId] = useState(null);
    const [isNFCMode, setIsNFCMode] = useState(() => {
        if (typeof window === 'undefined') return false;
        try {
            const nfc = localStorage.getItem('nfc_mode');
            return nfc ? JSON.parse(nfc).active === true : false;
        } catch { return false; }
    });

    const toggleNFCMode = () => {
        if (!isPointsEnabled) return;
        if (isNFCMode) {
            localStorage.removeItem('nfc_mode');
            setIsNFCMode(false);
        } else {
            const config = {
                active: true,
                teacherId: user?.id,
                amount: pointsData.amount,
                reason: pointsData.reason,
                category: pointsData.category,
                mode
            };
            localStorage.setItem('nfc_mode', JSON.stringify(config));
            setIsNFCMode(true);
        }
    };

    // تحديث إعدادات NFC عند تغيير إعدادات النقاط
    useEffect(() => {
        if (isNFCMode && user) {
            const config = {
                active: true,
                teacherId: user.id,
                amount: pointsData.amount,
                reason: pointsData.reason,
                category: pointsData.category,
                mode
            };
            localStorage.setItem('nfc_mode', JSON.stringify(config));
        }
    }, [pointsData, mode, isNFCMode, user]);

    useEffect(() => {
        const storedUserStr = localStorage.getItem('user');
        if (!storedUserStr) { router.push('/login'); return; }
        const storedUser = JSON.parse(storedUserStr);
        setUser(storedUser);

        fetch('/api/subscription')
            .then(res => res.json())
            .then(data => {
                if (data?.subscription) setSubscription(data.subscription);
            })
            .catch(console.error);

        const hasCache = cHasStudents(storedUser.id); // memory OR localStorage
        const isFresh  = cIsFresh(storedUser.id);

        if (hasCache) {
            // ⚡ Show instantly — students already in state from useState initializer
            setLoading(false);
            checkPointsStatus(storedUser.id);
            if (isFresh) {
                // Cache fresh: silent background revalidation after 3s
                setTimeout(() => fetchTestData(false, storedUser.id), 3000);
            } else {
                // Cache stale: revalidate now, no loading screen
                fetchTestData(false, storedUser.id);
            }
        } else {
            // First time — fetch with loading screen
            setLoading(true);
            fetchTestData(true, storedUser.id);
            checkPointsStatus(storedUser.id);
        }
    }, []);

    useEffect(() => {
        if (user) {
            // Polling for instant updates from other assistants
            const interval = setInterval(() => {
                if (isScanning || isProcessingRef.current) return;
                fetch(`/api/points?teacherId=${user.id}&t=${Date.now()}`, { cache: 'no-store' })
                    .then(res => {
                        if (!res.ok) throw new Error('Not OK');
                        return res.json();
                    })
                    .then(logs => {
                        if (Array.isArray(logs)) setPointsLog(logs);
                    })
                    .catch(e => console.error(e));
            }, 30000); // Increased from 3s to 30s — reduces strain on weak mosque network

            
            return () => clearInterval(interval);
        }
    }, [user, isScanning]);

    const checkPointsStatus = async (userId) => {
        const uid = userId ?? user?.id;
        if (!uid) return;
        try {
            const res = await fetch(`/api/halaqas?t=${Date.now()}`);
            if (res.ok) {
                const allHalaqas = await res.json();
                const teacherHalaqas = allHalaqas.filter(h =>
                    h.teacherId === uid ||
                    (h.assistants && h.assistants.some(a => a.id === uid))
                );
                setMyHalaqas(teacherHalaqas);
                const enabled = teacherHalaqas.some(h => h.pointsEnabled);
                setIsPointsEnabled(enabled);
                if (teacherHalaqas.length > 0) {
                    setPrimaryHalaqaId(teacherHalaqas[0].id);
                }
            }
        } catch (e) {
            console.error(e);
        }
    };

    const shouldBeScanningRef = useRef(false);
    const isStoppingRef = useRef(false);

    useEffect(() => {
        shouldBeScanningRef.current = isScanning;
        let timeoutId;
        if (isScanning) {
            isProcessingRef.current = false;
            timeoutId = setTimeout(() => {
                if (shouldBeScanningRef.current) {
                    startScanner();
                }
            }, 250);
        } else {
            stopScanner();
        }
        return () => {
            shouldBeScanningRef.current = false;
            if (timeoutId) clearTimeout(timeoutId);
            stopScanner();
        };
    }, [isScanning]);

    const startScanner = async () => {
        try {
            // 1. Wait for the DOM element #reader to be fully mounted by React
            let retries = 0;
            while (!document.getElementById("reader") && retries < 30) {
                await new Promise(resolve => setTimeout(resolve, 50));
                retries++;
            }

            if (!document.getElementById("reader")) {
                const hasReader = document.body.innerHTML.includes('id="reader"') || document.body.innerHTML.includes("id='reader'") || document.body.innerHTML.includes('id=reader');
                throw new Error(`لم يتم العثور على عنصر قارئ الباركود (id=reader) في الصفحة. (موجود في كود HTML: ${hasReader ? 'نعم' : 'لا'})`);
            }

            const config = { 
                fps: 10, 
                qrbox: { width: 280, height: 280 },
                aspectRatio: 1.0
            };

            // 2. Get all available cameras
            const devices = await Html5Qrcode.getCameras();
            if (!devices || devices.length === 0) {
                throw new Error("لم يتم العثور على أي كاميرا في الجهاز.");
            }

            console.log("Found cameras:", devices);

            // Wait briefly to let the hardware release the camera from the getCameras check
            await new Promise(resolve => setTimeout(resolve, 250));

            // 2. Select the best camera
            let selectedCamera = null;

            // Prioritize back camera if on mobile/devices
            const backKeywords = ['back', 'rear', 'environment', 'خلفية', 'خلفي', 'main'];
            const backCamera = devices.find(device => {
                const label = (device.label || '').toLowerCase();
                return backKeywords.some(keyword => label.includes(keyword));
            });

            if (backCamera) {
                selectedCamera = backCamera;
            } else {
                // Filter out virtual cameras (OBS, Snap Camera, etc.)
                const virtualKeywords = ['virtual', 'obs', 'snap', 'iria', 'droid', 'logi virtual', 'manycam'];
                const realCamera = devices.find(device => {
                    const label = (device.label || '').toLowerCase();
                    return !virtualKeywords.some(keyword => label.includes(keyword));
                });
                selectedCamera = realCamera || devices[0];
            }

            console.log("Selected camera:", selectedCamera);

            // 3. Start scanning with the selected camera
            if (html5QrCodeRef.current) {
                try {
                    if (html5QrCodeRef.current.isScanning) {
                        await html5QrCodeRef.current.stop();
                    }
                } catch (e) {}
                try {
                    html5QrCodeRef.current.clear();
                } catch (e) {}
                html5QrCodeRef.current = null;
            }

            const html5QrCode = new Html5Qrcode("reader");
            html5QrCodeRef.current = html5QrCode;
            await html5QrCode.start(
                selectedCamera.id,
                config,
                onScanSuccess
            );

            if (!shouldBeScanningRef.current) {
                console.log("Scanner started but shouldBeScanning is false. Stopping immediately.");
                await stopScanner();
            }

        } catch (err) {
            console.error("Scanner start error:", err);
            toast.error(`فشل في تشغيل الكاميرا: ${err?.message || err || 'تأكد من إعطاء الصلاحيات الكافية'}`);
            setIsScanning(false);
        }
    };

    const stopScanner = async () => {
        if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
            if (isStoppingRef.current) return;
            isStoppingRef.current = true;
            try {
                await html5QrCodeRef.current.stop();
                html5QrCodeRef.current.clear();
            } catch (err) {
                console.error("Scanner stop error:", err);
            } finally {
                isStoppingRef.current = false;
            }
        }
    };

    const lastScannedRef = useRef({ id: null, time: 0 });

    const onScanSuccess = (decodedText) => {
        if (isProcessingRef.current) return;

        const studentId = parseInt(decodedText);
        if (isNaN(studentId)) return;

        isProcessingRef.current = true;
        
        const now = Date.now();
        if (lastScannedRef.current.id === studentId && (now - lastScannedRef.current.time) < 3000) {
            isProcessingRef.current = false;
            return;
        }

        lastScannedRef.current = { id: studentId, time: now };
        
        const student = students.find(s => s.id === studentId);
        if (!student) {
            toast.error('طالب غير مسجل في حلقتك');
            isProcessingRef.current = false;
            return;
        }

        setIsScanning(false);
        
        // Play sound immediately from preloaded ref
        if (successAudioRef.current) {
            successAudioRef.current.currentTime = 0;
            successAudioRef.current.play().catch(e => {});
        }

        handleAwardPoints(studentId, student.name);
    };



    const fetchTestData = async (isInitial = false, userId) => {
        const uid = userId ?? user?.id;
        if (!uid) return;
        

        try {
            const [res, famRes, pRes] = await Promise.all([
                fetch(`/api/students?teacherId=${uid}&t=${Date.now()}`),
                fetch(`/api/families?teacherId=${uid}&t=${Date.now()}`),
                fetch(`/api/points?teacherId=${uid}&t=${Date.now()}`, { cache: 'no-store' })
            ]);
            
            if (res.ok) {
            const data = await res.json();
            const famData = await famRes.json();
            const pData = await pRes.json();

            if (res.ok && Array.isArray(data)) {
                setStudents(data);
                cSaveStudents(uid, data); // saves to shared memory + localStorage + timestamps
            } else if (students.length === 0) setStudents([]);

            if (famRes.ok) {
                setFamilies(famData);
                try { localStorage.setItem(`teacher_families_${uid}`, JSON.stringify(famData)); } catch(e) {}
            }
            if (pRes.ok) {
                if (Array.isArray(pData)) {
                    setPointsLog(pData);
                    try { localStorage.setItem(`teacher_points_${uid}`, JSON.stringify(pData)); } catch(e) {}
                }
            }
            } // close if (res.ok)
        } catch (error) {
            console.error('Error fetching data:', error);
            toast.error('خطأ في تحديث البيانات: ' + (error?.message || 'خطأ غير معروف'));
        } finally {
            if (isInitial) setLoading(false);
        }
    };

    const handleAwardPoints = async (studentId, studentName = '') => {
        const finalAmount = mode === 'deduct' ? -Math.abs(pointsData.amount) : Math.abs(pointsData.amount);
        
        // --- Optimistic UI Update ---
        // Add to log immediately so user sees it fast
        const tempLogEntry = {
            student: { name: studentName },
            amount: finalAmount,
            category: pointsData.category,
            reason: pointsData.reason,
            createdAt: new Date().toISOString(),
            isOptimistic: true // marker to know it's not confirmed yet
        };
        setPointsLog(prev => [tempLogEntry, ...(Array.isArray(prev) ? prev : [])]);

        try {
            const res = await fetch('/api/points', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    studentId,
                    ...pointsData,
                    amount: finalAmount
                })
            });

            if (res.ok) {
                if (mode === 'deduct') {
                    toast.error(`تم خصم ${Math.abs(finalAmount)} نقطة من ${studentName}`, { icon: '📉' });
                } else {
                    toast.success(`تم رصد ${pointsData.amount} نقطة لـ ${studentName}`);
                }
                // Silently refresh data in background to confirm
                fetchTestData(false);
            } else {
                const errorData = await res.json();
                toast.error(errorData.error || 'فشل في رصد النقاط');
                // Remove the optimistic entry if failed
                setPointsLog(prev => (Array.isArray(prev) ? prev.filter(log => log !== tempLogEntry) : []));
            }
        } catch (error) {
            console.error(error);
            setPointsLog(prev => (Array.isArray(prev) ? prev.filter(log => log !== tempLogEntry) : []));
        } finally {
            isProcessingRef.current = false;
        }
    };

    const handleAwardFamilyPoints = async (familyId, familyName) => {
        const finalAmount = mode === 'deduct' ? -Math.abs(pointsData.amount) : Math.abs(pointsData.amount);
        
        const tempLogEntry = {
            student: { name: `(مجموعة) ${familyName}` },
            amount: finalAmount,
            category: pointsData.category,
            reason: pointsData.reason,
            createdAt: new Date().toISOString(),
            isOptimistic: true
        };
        setPointsLog(prev => [tempLogEntry, ...(Array.isArray(prev) ? prev : [])]);
        setShowFamilyModal(false);

        try {
            const res = await fetch('/api/points', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    familyId,
                    ...pointsData,
                    amount: finalAmount
                })
            });

            if (res.ok) {
                if (mode === 'deduct') {
                    toast.error(`تم خصم ${Math.abs(finalAmount)} نقطة من جميع طلاب ${familyName}`, { icon: '📉' });
                } else {
                    toast.success(`تم رصد ${pointsData.amount} نقطة لجميع طلاب ${familyName}`);
                }
                fetchTestData(false);
            } else {
                const errorData = await res.json();
                toast.error(errorData.error || 'فشل في تقييم المجموعة');
                setPointsLog(prev => (Array.isArray(prev) ? prev.filter(log => log !== tempLogEntry) : []));
            }
        } catch (error) {
            console.error(error);
            toast.error('حدث خطأ في الاتصال بالخادم');
            setPointsLog(prev => (Array.isArray(prev) ? prev.filter(log => log !== tempLogEntry) : []));
        }
    };

    const handleAwardMultiStudentPoints = async () => {
        if (selectedStudentIds.length === 0) {
            toast.error('يرجى اختيار طالب واحد على الأقل');
            return;
        }
        const finalAmount = mode === 'deduct' ? -Math.abs(pointsData.amount) : Math.abs(pointsData.amount);

        // Optimistic entries for all selected students
        const optimisticEntries = selectedStudentIds.map(sid => {
            const st = students.find(s => s.id === sid);
            return {
                student: { name: st?.name || 'طالب' },
                amount: finalAmount,
                category: pointsData.category,
                reason: pointsData.reason,
                createdAt: new Date().toISOString(),
                isOptimistic: true
            };
        });
        setPointsLog(prev => [...optimisticEntries, ...(Array.isArray(prev) ? prev : [])]);
        setShowMultiStudentModal(false);
        setSelectedStudentIds([]);
        setMultiStudentSearch('');

        let successCount = 0;
        let failCount = 0;
        await Promise.all(selectedStudentIds.map(async (sid) => {
            try {
                const res = await fetch('/api/points', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        studentId: sid,
                        ...pointsData,
                        amount: finalAmount
                    })
                });
                if (res.ok) successCount++;
                else failCount++;
            } catch { failCount++; }
        }));

        // Remove optimistic entries
        setPointsLog(prev => Array.isArray(prev) ? prev.filter(l => !optimisticEntries.includes(l)) : []);

        if (successCount > 0) {
            if (mode === 'deduct') {
                toast.error(`تم خصم ${Math.abs(finalAmount)} نقطة من ${successCount} طالب`, { icon: '📉' });
            } else {
                toast.success(`تم رصد ${pointsData.amount} نقطة لـ ${successCount} طالب`);
            }
        }
        if (failCount > 0) toast.error(`فشل رصد نقاط ${failCount} طالب`);
        fetchTestData(false);
    };

    const handleDeletePoint = async (pointId) => {
        if (!confirm('هل أنت متأكد من حذف هذه النقاط؟')) return;
        
        try {
            const res = await fetch(`/api/points?pointId=${pointId}`, { method: 'DELETE' });
            if (res.ok) {
                toast.success('تم حذف النقاط بنجاح');
                setPointsLog(prev => Array.isArray(prev) ? prev.filter(p => p.id !== pointId) : []);
                fetchTestData(false);
            } else {
                toast.error('حدث خطأ أثناء حذف النقاط');
            }
        } catch (error) {
            toast.error('حدث خطأ في الاتصال');
        }
    };

    const handleResetPoints = async () => {
        if (!user?.id) return;

        let confirmMsg = '';
        let queryParams = new URLSearchParams();

        if (resetHalaqaScope === 'all') {
            queryParams.set('teacherId', String(user.id));
        } else {
            queryParams.set('halaqaId', String(resetHalaqaScope));
        }

        const scopeLabel = resetHalaqaScope === 'all'
            ? (myHalaqas.length > 1 ? 'جميع حلقاتك' : (myHalaqas[0]?.name || 'حلقتك'))
            : (myHalaqas.find(h => String(h.id) === String(resetHalaqaScope))?.name || 'الحلقة المحددة');

        if (resetMode === 'all') {
            confirmMsg = `تأكيد تصفير النقاط:\nهل أنت متأكد من تصفير جميع نقاط الطلاب والمجموعات في (${scopeLabel})؟\n\nلا يمكن التراجع عن هذا الإجراء.`;
        } else if (resetMode === 'after_date') {
            if (!resetDateTime) {
                toast.error('يرجى تحديد التاريخ والوقت');
                return;
            }
            const fromIso = new Date(resetDateTime).toISOString();
            queryParams.set('fromDate', fromIso);
            const formatted = new Date(resetDateTime).toLocaleString('ar-SA');
            confirmMsg = `تأكيد حذف النقاط:\nسيتم حذف النقاط المسجلة منذ (${formatted}) وحتى الآن في (${scopeLabel}).\n\nهل ترغب بالمتابعة؟`;
        } else if (resetMode === 'from_date') {
            if (!resetDateTime || !resetEndDateTime) {
                toast.error('يرجى تحديد تاريخ البداية وتاريخ النهاية');
                return;
            }
            const startObj = new Date(resetDateTime);
            const endObj = new Date(resetEndDateTime);
            if (startObj > endObj) {
                toast.error('تاريخ البداية يجب أن يكون قبل تاريخ النهاية');
                return;
            }
            queryParams.set('fromDate', startObj.toISOString());
            queryParams.set('toDate', endObj.toISOString());
            const formattedStart = startObj.toLocaleString('ar-SA');
            const formattedEnd = endObj.toLocaleString('ar-SA');
            confirmMsg = `تأكيد حذف النقاط:\nسيتم حذف النقاط المسجلة خلال الفترة من (${formattedStart}) إلى (${formattedEnd}) في (${scopeLabel}).\n\nهل ترغب بالمتابعة؟`;
        }

        if (!confirm(confirmMsg)) return;

        setIsResetting(true);
        try {
            const res = await fetch(`/api/points?${queryParams.toString()}`, { method: 'DELETE' });
            const data = await res.json();
            if (res.ok) {
                const deletedCount = data?.count ?? data?.deleted ?? 0;
                toast.success(`تم حذف ${deletedCount} سجل نقاط بنجاح`);
                setShowResetModal(false);
                try {
                    localStorage.removeItem(`teacher_points_${user.id}`);
                    localStorage.removeItem(`teacher_leaderboard_student_${user.id}`);
                    localStorage.removeItem(`teacher_leaderboard_family_${user.id}`);
                } catch (e) {}
                await fetchTestData(false, user.id);
            } else {
                toast.error(data?.error || 'حدث خطأ أثناء حذف النقاط');
            }
        } catch (error) {
            console.error(error);
            toast.error('حدث خطأ في الاتصال بالخادم');
        } finally {
            setIsResetting(false);
        }
    };

    const categories = [
        { id: 'ATTENDANCE', name: 'حضور', icon: '⏰', defaultReason: 'حضور مبكر' },
        { id: 'QURAN', name: 'قرآن', icon: '📖', defaultReason: 'حفظ وتسميع' },
        { id: 'SPORTS', name: 'رياضة', icon: '⚽', defaultReason: 'مشاركة رياضية' },
        { id: 'CULTURAL', name: 'ثقافي', icon: '💡', defaultReason: 'مشاركة ثقافية' },
        { id: 'SOCIAL', name: 'اجتماعي', icon: '🤝', defaultReason: 'مبادرة اجتماعية' },
        { id: 'BEHAVIOR', name: 'سلوك', icon: '⚖️', defaultReason: 'سلوك' },
        { id: 'MEDIA', name: 'إعلامي', icon: '📸', defaultReason: 'مشاركة إعلامية' },
    ];

    if (subscription && subscription.plan === 'BASIC') {
        return (
            <PlanLockScreen
                plan="ADVANCED"
                featureTitle="نظام النقاط والمنافسات 🪙"
                featureDescription="نظام النقاط الكامل، ورصد التحفيز الفردي ومنافسة الأسر متاح في الباقة المتقدمة وما فوق."
                backUrl="/teacher"
                backLabel="العودة للوحة المعلم"
                userType="teacher"
                userName={user?.name}
            />
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 rtl font-noto pb-20" dir="rtl">
            <Navbar userType="teacher" userName={user?.name} />
            
            <main className="max-w-6xl mx-auto px-4 pt-28 pb-12">
                <BackButton 
                    href="/teacher" 
                    text="العودة للوحة التحكم" 
                    className="mb-8" 
                />

                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10">
                    <div>
                        <h1 className="text-4xl font-black text-slate-800 dark:text-white mb-2">رصد نقاط طلابي 🏷️</h1>
                        <p className="text-slate-500 dark:text-slate-400 font-bold text-lg">قم بمسح الباركود الخاص بالطالب لرصد النقاط</p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        {(() => {
                            const hId = primaryHalaqaId || user?.halaqaId;
                            return (
                                <>
                                    <button 
                                        onClick={() => window.location.href = `/teacher/points/leaderboard${hId ? `?halaqaId=${hId}` : ''}`}
                                        className="flex items-center gap-3 px-6 py-4 bg-amber-500 text-white rounded-2xl font-black shadow-lg shadow-amber-200 transition-all active:scale-95"
                                    >
                                        <span>🏆</span>
                                        لوحة الصدارة
                                    </button>
                                    <button 
                                        onClick={() => window.location.href = `/teacher/points/reports${hId ? `?halaqaId=${hId}` : ''}`}
                                        className="flex items-center gap-3 px-6 py-4 bg-emerald-600 dark:bg-emerald-500 text-white rounded-2xl font-black shadow-lg shadow-emerald-200 dark:shadow-none hover:bg-emerald-700 transition-all active:scale-95"
                                    >
                                        <span>📊</span>
                                        تقارير النقاط
                                    </button>
                                    <button 
                                        onClick={() => window.location.href = `/teacher/points/families${hId ? `?halaqaId=${hId}` : ''}`}
                                        className="flex items-center gap-3 px-6 py-4 bg-indigo-600 dark:bg-indigo-500 text-white rounded-2xl font-black shadow-lg shadow-indigo-200 dark:shadow-none hover:bg-indigo-700 transition-all active:scale-95"
                                    >
                                        <span>👥</span>
                                        المجموعات والأسر
                                    </button>
                                    <button 
                                        onClick={() => {
                                            if (hId) {
                                                window.location.href = `/teacher/points/print?halaqaId=${hId}`;
                                            } else {
                                                toast.error('لم يتم العثور على حلقة لطباعة بطاقاتها');
                                            }
                                        }}
                                        className="flex items-center gap-3 px-6 py-4 bg-slate-800 text-white rounded-2xl font-black shadow-lg transition-all active:scale-95 border border-slate-700"
                                    >
                                        <span>🖨️</span>
                                        طباعة البطاقات
                                    </button>
                                    <button 
                                        onClick={() => { window.location.href = `/teacher/points/families-ranking`; }}
                                        className="flex items-center gap-3 px-6 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-lg transition-all active:scale-95 border border-indigo-500"
                                    >
                                        <span>📊</span>
                                        ترتيب الاسر
                                    </button>
                                    <button 
                                        onClick={() => { window.location.href = `/teacher/points/pages-ranking`; }}
                                        className="flex items-center gap-3 px-6 py-4 bg-violet-600 text-white rounded-2xl font-black shadow-lg transition-all active:scale-95 border border-violet-500"
                                    >
                                        <span>📖</span>
                                        صدارة الصفحات
                                    </button>
                                </>
                            );
                        })()}
                        <button 
                            onClick={() => isPointsEnabled && setIsScanning(!isScanning)}
                            disabled={!isPointsEnabled}
                            className={`flex items-center gap-3 px-8 py-4 rounded-2xl font-black transition-all shadow-xl active:scale-95 ${!isPointsEnabled ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : (isScanning ? 'bg-rose-500 text-white shadow-rose-200' : 'bg-emerald-600 text-white shadow-emerald-200')}`}
                        >
                            <span className="text-2xl">{!isPointsEnabled ? '🔒' : (isScanning ? '🛑' : '📷')}</span>
                            {!isPointsEnabled ? 'النشاط متوقف حالياً' : (isScanning ? 'إغلاق الكاميرا' : 'فتح الكاميرا للرصد')}
                        </button>
                        <button
                            onClick={toggleNFCMode}
                            disabled={!isPointsEnabled}
                            className={`flex items-center gap-3 px-8 py-4 rounded-2xl font-black transition-all shadow-xl active:scale-95 ${
                                !isPointsEnabled
                                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                                    : isNFCMode
                                        ? 'bg-violet-600 text-white shadow-violet-300 ring-4 ring-violet-400 animate-pulse'
                                        : 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300 border-2 border-violet-400'
                            }`}
                        >
                            <span className="text-2xl">📶</span>
                            {isNFCMode ? 'إيقاف وضع NFC' : 'تفعيل وضع NFC'}
                        </button>
                        <button 
                            onClick={() => isPointsEnabled && setShowFamilyModal(true)}
                            disabled={!isPointsEnabled}
                            className={`flex items-center gap-3 px-8 py-4 rounded-2xl font-black transition-all shadow-xl active:scale-95 ${!isPointsEnabled ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : 'bg-amber-500 text-white shadow-amber-200'}`}
                        >
                            <span className="text-2xl">👥</span>
                            تقييم مجموعة بالكامل
                        </button>
                        <button 
                            onClick={() => isPointsEnabled && setShowMultiStudentModal(true)}
                            disabled={!isPointsEnabled}
                            className={`flex items-center gap-3 px-8 py-4 rounded-2xl font-black transition-all shadow-xl active:scale-95 ${!isPointsEnabled ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : 'bg-sky-500 text-white shadow-sky-200'}`}
                        >
                            <span className="text-2xl">🎯</span>
                            تقييم فردي متعدد
                        </button>
                        <button
                            onClick={() => setShowResetModal(true)}
                            className="flex items-center gap-3 px-6 py-4 rounded-2xl font-black transition-all shadow-xl active:scale-95 bg-rose-600 hover:bg-rose-700 text-white shadow-rose-200 dark:shadow-none border border-rose-500"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            حذف / تصفير النقاط
                        </button>
                    </div>
                </div>

                {/* بنر وضع NFC المفعّل */}
                {isNFCMode && isPointsEnabled && (
                    <div className="mb-6 p-5 bg-violet-50 dark:bg-violet-900/20 border-2 border-violet-500/40 rounded-3xl flex items-center gap-5">
                        <div className="w-14 h-14 bg-violet-600 text-white rounded-2xl flex items-center justify-center text-3xl shrink-0 animate-pulse">📶</div>
                        <div className="flex-1">
                            <h3 className="text-lg font-black text-violet-700 dark:text-violet-300">وضع رصد NFC مفعّل</h3>
                            <p className="text-sm text-violet-600 dark:text-violet-400 mt-0.5">
                                قرّب أي بطاقة NFC لرصد <span className="font-black">{pointsData.amount} نقطة</span> — {pointsData.reason}
                            </p>
                        </div>
                        <button
                            onClick={toggleNFCMode}
                            className="px-4 py-2 bg-violet-600 text-white rounded-xl font-bold text-sm hover:bg-violet-700 transition-all shrink-0"
                        >
                            إيقاف
                        </button>
                    </div>
                )}

                {!isPointsEnabled && (
                    <div className="mb-8 p-6 bg-rose-50 dark:bg-rose-900/20 border-2 border-rose-500/30 rounded-3xl flex items-center gap-6 animate-pulse">
                        <div className="w-16 h-16 bg-rose-500 text-white rounded-2xl flex items-center justify-center text-3xl shrink-0">🚫</div>
                        <div>
                            <h3 className="text-xl font-black text-rose-700 dark:text-rose-400">نشاط النقاط متوقف</h3>
                            <p className="text-rose-600 dark:text-rose-500/70 font-bold">عذراً، قام المشرف بإيقاف صلاحية رصد النقاط لحلقتك حالياً. يرجى مراجعة الإدارة.</p>
                        </div>
                    </div>
                )}

                <div className={`premium-glass p-6 rounded-[2rem] border-2 mb-8 flex flex-wrap items-center gap-6 transition-all duration-500 ${mode === 'deduct' ? 'border-rose-500/50 bg-rose-50/10' : 'border-emerald-500/20'}`}>
                    <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <button 
                            onClick={() => setMode('add')}
                            className={`px-6 py-2 rounded-xl text-sm font-black transition-all ${mode === 'add' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400'}`}
                        >
                            ➕ إضافة
                        </button>
                        <button 
                            onClick={() => setMode('deduct')}
                            className={`px-6 py-2 rounded-xl text-sm font-black transition-all ${mode === 'deduct' ? 'bg-rose-600 text-white shadow-lg' : 'text-slate-400'}`}
                        >
                            ➖ خصم
                        </button>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="font-black text-slate-500">النقاط:</span>
                        <input 
                            type="number" 
                            className={`w-20 px-4 py-2 bg-white dark:bg-slate-900 border-2 rounded-xl font-black text-center outline-none focus:ring-2 transition-all ${mode === 'deduct' ? 'text-rose-600 border-rose-100 dark:border-rose-900/30 focus:border-rose-500 ring-rose-500/20' : 'text-emerald-600 border-slate-100 dark:border-slate-800 focus:border-emerald-500 ring-emerald-500/20'}`}
                            value={pointsData.amount === '' ? '' : pointsData.amount}
                            onChange={(e) => {
                                const val = e.target.value;
                                setPointsData({...pointsData, amount: val === '' ? '' : Math.abs(parseInt(val) || 0)});
                            }}
                            onFocus={(e) => e.target.select()}
                        />
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="font-black text-slate-500">التصنيف:</span>
                        <div className="flex flex-wrap gap-2">
                            {categories.map(c => (
                                <button 
                                    key={c.id}
                                    onClick={() => setPointsData({...pointsData, category: c.id, reason: c.defaultReason})}
                                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border-2 ${pointsData.category === c.id ? (mode === 'deduct' ? 'bg-rose-600 text-white border-rose-600' : 'bg-emerald-600 text-white border-emerald-600 shadow-md') : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400 hover:border-emerald-200'}`}
                                >
                                    {c.icon} {c.name}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="flex items-center gap-3 flex-1 min-w-[200px]">
                        <span className="font-black text-slate-500 shrink-0">السبب:</span>
                        <input 
                            type="text" 
                            className={`w-full max-w-sm px-4 py-2 bg-white dark:bg-slate-900 border-2 rounded-xl font-bold outline-none focus:ring-2 transition-all ${mode === 'deduct' ? 'text-rose-600 border-rose-100 dark:border-rose-900/30 focus:border-rose-500 ring-rose-500/20' : 'text-emerald-600 border-slate-100 dark:border-slate-800 focus:border-emerald-500 ring-emerald-500/20'}`}
                            value={pointsData.reason}
                            onChange={(e) => setPointsData({...pointsData, reason: e.target.value})}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                    <div className={`space-y-6 max-w-sm mx-auto w-full ${isScanning ? 'fixed inset-0 z-[100] bg-black p-0 md:relative md:inset-auto md:bg-transparent flex flex-col justify-center' : ''}`}>
                        {isScanning && (
                            <button 
                                onClick={() => setIsScanning(false)}
                                className="absolute top-6 right-6 z-[110] w-12 h-12 bg-white/20 backdrop-blur-md text-white rounded-full flex items-center justify-center font-black md:hidden"
                            >
                                ✕
                            </button>
                        )}
                        <div className={`premium-glass rounded-[2rem] border-4 ${mode === 'deduct' ? 'border-rose-500' : 'border-emerald-500'} relative overflow-hidden bg-black aspect-square flex items-center justify-center w-full shadow-2xl`}>
                            <div id="reader" className={`absolute inset-0 w-full h-full overflow-hidden ${isScanning ? 'scale-110' : ''}`}></div>
                            {!isScanning && (
                                <div className="text-center opacity-40 relative z-10 pointer-events-none flex flex-col items-center">
                                    <div className="text-6xl mb-4">📷</div>
                                    <p className="font-black text-sm text-slate-300">اضغط بالأعلى لبدء الرصد</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {!isScanning && (
                        <div className="space-y-6">
                            <div className="premium-glass p-8 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-2xl transition-all duration-300">
                                <button 
                                    onClick={() => setIsLogOpen(!isLogOpen)}
                                    className={`w-full text-2xl font-black text-slate-800 dark:text-white flex items-center justify-between ${isLogOpen ? 'mb-8' : 'mb-0'} group outline-none`}
                                >
                                    <div className="flex items-center gap-3">
                                        <span className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">📜</span> 
                                        <span>آخر عمليات الرصد لطلابك</span>
                                    </div>
                                    <div className={`w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-sm transition-transform duration-300 ${isLogOpen ? 'rotate-180' : ''}`}>
                                        ▼
                                    </div>
                                </button>
                                
                                {isLogOpen && (
                                    <div className="space-y-4 max-h-[500px] overflow-y-auto custom-scrollbar animate-in slide-in-from-top-4 fade-in duration-300">
                                    {pointsLog.length > 0 ? pointsLog.map((log, i) => (
                                        <div key={i} className="p-5 bg-white/50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-800 flex items-center gap-5">
                                            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-2xl">
                                                {categories.find(c => c.id === log.category)?.icon || '⭐'}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex justify-between items-center gap-4">
                                                    <div className="text-right flex-1 min-w-0">
                                                        <span className="text-lg font-black text-slate-800 dark:text-slate-200 leading-tight inline">
                                                            {log.student ? log.student.name : (log.family ? `(مجموعة) ${log.family.name}` : 'غير معروف')}
                                                        </span>
                                                        {log.student && log.student.family?.name && (
                                                            <span className="text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 px-2.5 py-1 rounded-lg ms-2 inline-flex items-center align-middle">
                                                                {log.student.family.name}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        <span className={log.amount < 0 ? "text-rose-600 font-black shrink-0" : "text-emerald-600 font-black shrink-0"}>
                                                            {log.amount > 0 ? '+' : ''}{log.amount}
                                                        </span>
                                                        {!log.isOptimistic && (
                                                            <button 
                                                                onClick={() => handleDeletePoint(log.id)}
                                                                className="text-rose-500 hover:text-rose-700 bg-rose-50 dark:bg-rose-900/30 dark:hover:bg-rose-900/50 hover:bg-rose-100 p-2 rounded-lg transition-colors"
                                                                title="حذف هذه النقاط"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="text-[10px] text-slate-400 font-bold italic mt-1">
                                                    {log.reason} - {new Date(log.createdAt).toLocaleTimeString('ar-SA')}
                                                    <span className="ms-2 px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
                                                        الراصد: {log.teacher ? log.teacher.name.split(' ')[0] : (log.observerStudent ? log.observerStudent.name.split(' ')[0] : 'النظام')}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    )) : (
                                        <div className="text-center py-10 text-slate-400 font-bold">لا يوجد عمليات رصد مسجلة مؤخراً</div>
                                    )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </main>

            <style jsx global>{`
                #reader {
                    width: 100% !important;
                    min-height: 250px !important;
                    border: none !important;
                }
                #reader video {
                    display: block !important;
                    width: 100% !important;
                    height: 100% !important;
                    min-height: 350px !important;
                    object-fit: cover !important;
                }
            `}</style>
            
            {showFamilyModal && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[2rem] p-8 shadow-2xl relative">
                        <button 
                            onClick={() => setShowFamilyModal(false)}
                            className="absolute top-6 left-6 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                        </button>
                        
                        <div className="text-center mb-8">
                            <div className="w-20 h-20 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                                <span className="text-4xl">👥</span>
                            </div>
                            <h2 className="text-2xl font-black text-slate-800 dark:text-white">تقييم مجموعة بالكامل</h2>
                            <p className="text-slate-500 dark:text-slate-400 mt-2">
                                سيتم تطبيق {mode === 'deduct' ? 'خصم' : 'رصد'} {pointsData.amount} نقطة على جميع أعضاء المجموعة المحددة
                            </p>
                        </div>

                        {families.length === 0 ? (
                            <div className="text-center py-8 text-slate-500 font-bold">
                                لا توجد مجموعات مسجلة حالياً
                            </div>
                        ) : (
                            <div className={`grid gap-4 max-h-[60vh] overflow-y-auto p-1 custom-scrollbar ${families.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                                {families.map(family => (
                                    <button
                                        key={family.id}
                                        onClick={() => handleAwardFamilyPoints(family.id, family.name)}
                                        className={`group relative flex items-center gap-4 p-4 rounded-3xl border-2 transition-all hover:scale-[1.02] active:scale-95 ${mode === 'deduct' ? 'bg-rose-50 dark:bg-rose-900/20 border-rose-100 dark:border-rose-800/50 hover:border-rose-500 shadow-sm' : 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800/50 hover:border-emerald-500 shadow-sm'}`}
                                    >
                                        <div className={`w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center shadow-inner transition-transform group-hover:rotate-6 ${mode === 'deduct' ? 'bg-rose-100 dark:bg-rose-900/40 text-rose-600' : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600'}`}>
                                            <span className="text-2xl">👥</span>
                                        </div>
                                        <div className="flex-1 text-right min-w-0">
                                            <span className={`block font-black text-base sm:text-lg mb-1 truncate transition-colors ${mode === 'deduct' ? 'text-rose-800 dark:text-rose-300' : 'text-emerald-800 dark:text-emerald-300'}`}>
                                                {family.name}
                                            </span>
                                            <span className={`inline-block px-3 py-1 text-xs font-black rounded-lg shadow-sm border ${mode === 'deduct' ? 'bg-white dark:bg-slate-800 text-rose-600 border-rose-100 dark:border-rose-800' : 'bg-white dark:bg-slate-800 text-emerald-600 border-emerald-100 dark:border-emerald-800'}`}>
                                                {mode === 'deduct' ? '-' : '+'}{pointsData.amount} نقطة
                                            </span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Modal: تقييم فردي متعدد */}
            {showMultiStudentModal && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-[2rem] p-8 shadow-2xl relative flex flex-col max-h-[90vh]">
                        <button 
                            onClick={() => { setShowMultiStudentModal(false); setSelectedStudentIds([]); setMultiStudentSearch(''); }}
                            className="absolute top-6 left-6 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                        </button>

                        <div className="text-center mb-6">
                            <div className="w-20 h-20 bg-sky-100 dark:bg-sky-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                                <span className="text-4xl">🎯</span>
                            </div>
                            <h2 className="text-2xl font-black text-slate-800 dark:text-white">تقييم فردي متعدد</h2>
                            <p className="text-slate-500 dark:text-slate-400 mt-2">
                                اختر الطلاب الذين تريد {mode === 'deduct' ? 'خصم' : 'رصد'}{' '}
                                <span className={`font-black ${mode === 'deduct' ? 'text-rose-600 dark:text-rose-400' : 'text-sky-600 dark:text-sky-400'}`}>{pointsData.amount} نقطة</span>
                                {' '}لهم — <span className="font-bold">{pointsData.reason}</span>
                            </p>
                        </div>

                        {/* Search */}
                        <div className="relative mb-4">
                            <input
                                type="text"
                                placeholder="ابحث باسم الطالب..."
                                value={multiStudentSearch}
                                onChange={e => setMultiStudentSearch(e.target.value)}
                                className="w-full px-5 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl font-bold text-slate-800 dark:text-white outline-none focus:border-sky-400 transition-all"
                            />
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg">🔍</span>
                        </div>

                        {/* Select all / deselect all bar */}
                        {(() => {
                            const filtered = students.filter(s =>
                                !multiStudentSearch.trim() || s.name.toLowerCase().includes(multiStudentSearch.toLowerCase())
                            );
                            const allSelected = filtered.length > 0 && filtered.every(s => selectedStudentIds.includes(s.id));
                            return (
                                <div className="mb-3 flex items-center justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-2">
                                        {selectedStudentIds.length > 0 && (
                                            <span className={`px-4 py-1.5 rounded-full text-sm font-black text-white ${mode === 'deduct' ? 'bg-rose-500' : 'bg-sky-500'}`}>
                                                {selectedStudentIds.length} طالب محدد
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => {
                                                if (allSelected) {
                                                    setSelectedStudentIds(prev => prev.filter(id => !filtered.some(s => s.id === id)));
                                                } else {
                                                    const newIds = filtered.map(s => s.id);
                                                    setSelectedStudentIds(prev => [...new Set([...prev, ...newIds])]);
                                                }
                                            }}
                                            className={`text-xs font-black px-4 py-1.5 rounded-full border-2 transition-all active:scale-95 ${
                                                allSelected
                                                    ? 'border-rose-400 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20'
                                                    : (mode === 'deduct'
                                                        ? 'border-rose-400 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20'
                                                        : 'border-sky-400 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-900/20')
                                            }`}
                                        >
                                            {allSelected ? '✕ إلغاء تحديد الكل' : '✓ تحديد الكل'}
                                        </button>
                                        {selectedStudentIds.length > 0 && (
                                            <button
                                                onClick={() => setSelectedStudentIds([])}
                                                className="text-xs text-slate-400 hover:text-rose-500 font-bold transition-colors"
                                            >مسح</button>
                                        )}
                                    </div>
                                </div>
                            );
                        })()}

                        {/* Students list */}
                        <div className="overflow-y-auto flex-1 custom-scrollbar">
                            {students.length === 0 ? (
                                <div className="text-center py-8 text-slate-400 font-bold">لا يوجد طلاب مسجلون</div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-1">
                                    {students
                                        .filter(s => !multiStudentSearch.trim() || s.name.toLowerCase().includes(multiStudentSearch.toLowerCase()))
                                        .map(student => {
                                            const selected = selectedStudentIds.includes(student.id);
                                            return (
                                                <button
                                                    key={student.id}
                                                    onClick={() => setSelectedStudentIds(prev =>
                                                        selected ? prev.filter(id => id !== student.id) : [...prev, student.id]
                                                    )}
                                                    className={`flex items-center gap-3 p-4 rounded-2xl border-2 transition-all text-right ${
                                                        selected
                                                            ? (mode === 'deduct'
                                                                ? 'bg-rose-50 dark:bg-rose-900/30 border-rose-500 shadow-md'
                                                                : 'bg-sky-50 dark:bg-sky-900/30 border-sky-500 shadow-md')
                                                            : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-sky-300'
                                                    }`}
                                                >
                                                    <div className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-lg font-black transition-all ${
                                                        selected
                                                            ? (mode === 'deduct' ? 'bg-rose-500 text-white' : 'bg-sky-500 text-white')
                                                            : 'bg-white dark:bg-slate-700 text-slate-400'
                                                    }`}>
                                                        {selected ? '✓' : student.name.charAt(0)}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-black text-sm text-slate-800 dark:text-white truncate">{student.name}</p>
                                                        {student.family?.name && (
                                                            <p className="text-xs text-slate-400 font-bold truncate">{student.family.name}</p>
                                                        )}
                                                    </div>
                                                    {selected && (
                                                        <span className={`text-xs font-black shrink-0 ${ mode === 'deduct' ? 'text-rose-600' : 'text-sky-600' }`}>
                                                            {mode === 'deduct' ? '-' : '+'}{pointsData.amount}
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })
                                    }
                                </div>
                            )}
                        </div>

                        {/* Confirm button */}
                        <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
                            <button
                                onClick={handleAwardMultiStudentPoints}
                                disabled={selectedStudentIds.length === 0}
                                className={`w-full py-4 rounded-2xl font-black text-white text-lg transition-all ${
                                    selectedStudentIds.length === 0
                                        ? 'bg-slate-300 dark:bg-slate-700 cursor-not-allowed'
                                        : (mode === 'deduct'
                                            ? 'bg-rose-500 hover:bg-rose-600 shadow-lg shadow-rose-200 active:scale-95'
                                            : 'bg-sky-500 hover:bg-sky-600 shadow-lg shadow-sky-200 active:scale-95')
                                }`}
                            >
                                {selectedStudentIds.length === 0
                                    ? 'اختر طالباً على الأقل'
                                    : `${mode === 'deduct' ? 'خصم' : 'رصد'} ${pointsData.amount} نقطة لـ ${selectedStudentIds.length} طالب`
                                }
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: حذف / تصفير النقاط نهائياً من قاعدة البيانات */}
            {showResetModal && (
                <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[2rem] p-6 sm:p-8 shadow-2xl relative border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto custom-scrollbar">
                        <button
                            onClick={() => !isResetting && setShowResetModal(false)}
                            className="absolute top-6 left-6 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                        </button>

                        <div className="text-center mb-6">
                            <div className="w-16 h-16 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-3">
                                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                            </div>
                            <h2 className="text-2xl font-black text-slate-800 dark:text-white">حذف وتصفير النقاط</h2>
                            <p className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 mt-1.5">
                                حدد طريقة الحذف المطلوبة؛ علماً بأنه لا يمكن استرجاع النقاط بعد الحذف
                            </p>
                        </div>

                        {/* اختيار الحلقة إن كان لدى المعلم أكثر من حلقة */}
                        {myHalaqas.length > 1 && (
                            <div className="mb-5">
                                <label className="block text-xs font-black text-slate-500 dark:text-slate-400 mb-2">نطاق الحلقة:</label>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setResetHalaqaScope('all')}
                                        className={`px-4 py-2 rounded-xl text-xs font-black border-2 transition-all ${
                                            resetHalaqaScope === 'all'
                                                ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                        }`}
                                    >
                                        جميع الحلقات ({myHalaqas.length})
                                    </button>
                                    {myHalaqas.map(h => (
                                        <button
                                            key={h.id}
                                            type="button"
                                            onClick={() => setResetHalaqaScope(String(h.id))}
                                            className={`px-4 py-2 rounded-xl text-xs font-black border-2 transition-all inline-flex items-center gap-1.5 ${
                                                String(resetHalaqaScope) === String(h.id)
                                                    ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                                                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                            }`}
                                        >
                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                            </svg>
                                            <span>{h.name}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* خيارات الحذف والتصفير */}
                        <div className="space-y-3 mb-6">
                            <label className="block text-xs font-black text-slate-500 dark:text-slate-400 mb-1">خيارات الحذف:</label>

                            {/* 1. تصفير جميع النقاط */}
                            <button
                                type="button"
                                onClick={() => setResetMode('all')}
                                className={`w-full text-right p-4 rounded-2xl border-2 transition-all flex items-start gap-3.5 ${
                                    resetMode === 'all'
                                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-rose-300'
                                }`}
                            >
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${resetMode === 'all' ? 'bg-rose-600 text-white' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <div className="font-black text-slate-800 dark:text-white text-sm sm:text-base">تصفير جميع النقاط</div>
                                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                                        حذف كافة نقاط الطلاب والمجموعات وبدء الرصد من الصفر.
                                    </p>
                                </div>
                            </button>

                            {/* 2. حذف النقاط منذ تاريخ محدد */}
                            <button
                                type="button"
                                onClick={() => setResetMode('after_date')}
                                className={`w-full text-right p-4 rounded-2xl border-2 transition-all flex items-start gap-3.5 ${
                                    resetMode === 'after_date'
                                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-rose-300'
                                }`}
                            >
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${resetMode === 'after_date' ? 'bg-rose-600 text-white' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <div className="font-black text-slate-800 dark:text-white text-sm sm:text-base">حذف النقاط منذ تاريخ محدد</div>
                                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                                        حذف جميع النقاط المسجلة بدءاً من التاريخ المحدد وحتى الآن.
                                    </p>
                                </div>
                            </button>

                            {/* 3. حذف النقاط خلال فترة محددة */}
                            <button
                                type="button"
                                onClick={() => setResetMode('from_date')}
                                className={`w-full text-right p-4 rounded-2xl border-2 transition-all flex items-start gap-3.5 ${
                                    resetMode === 'from_date'
                                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-rose-300'
                                }`}
                            >
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${resetMode === 'from_date' ? 'bg-rose-600 text-white' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <div className="font-black text-slate-800 dark:text-white text-sm sm:text-base">حذف النقاط خلال فترة محددة</div>
                                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                                        حذف النقاط المسجلة بين تاريخ البداية وتاريخ النهاية.
                                    </p>
                                </div>
                            </button>
                        </div>

                        {/* حقول التاريخ حسب الوضع المختار */}
                        {resetMode !== 'all' && (
                            <div className="mb-6 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4">
                                {/* اختصارات سريعة */}
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const d = new Date();
                                            const pad = n => String(n).padStart(2, '0');
                                            const dayStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
                                            setResetDateTime(`${dayStr}T00:00`);
                                            setResetEndDateTime(`${dayStr}T23:59`);
                                        }}
                                        className="px-3 py-1.5 text-xs font-black rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-rose-400 transition-all inline-flex items-center gap-1.5"
                                    >
                                        <svg className="w-3.5 h-3.5 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                        <span>اليوم</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const d = new Date();
                                            d.setDate(d.getDate() - 1);
                                            const pad = n => String(n).padStart(2, '0');
                                            const dayStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
                                            setResetDateTime(`${dayStr}T00:00`);
                                            setResetEndDateTime(`${dayStr}T23:59`);
                                        }}
                                        className="px-3 py-1.5 text-xs font-black rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-rose-400 transition-all inline-flex items-center gap-1.5"
                                    >
                                        <svg className="w-3.5 h-3.5 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                                        </svg>
                                        <span>أمس</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const now = new Date();
                                            const start = new Date();
                                            start.setDate(now.getDate() - 7);
                                            const pad = n => String(n).padStart(2, '0');
                                            setResetDateTime(`${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}T00:00`);
                                            setResetEndDateTime(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T23:59`);
                                        }}
                                        className="px-3 py-1.5 text-xs font-black rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-rose-400 transition-all inline-flex items-center gap-1.5"
                                    >
                                        <svg className="w-3.5 h-3.5 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                        <span>آخر 7 أيام</span>
                                    </button>
                                </div>

                                <div>
                                    <label className="block text-xs font-black text-slate-600 dark:text-slate-300 mb-1.5">
                                        {resetMode === 'after_date' ? 'بداية الحذف من تاريخ ووقت:' : 'من تاريخ ووقت:'}
                                    </label>
                                    <input
                                        type="datetime-local"
                                        dir="ltr"
                                        value={resetDateTime}
                                        onChange={e => setResetDateTime(e.target.value)}
                                        className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 font-bold text-slate-800 dark:text-white outline-none focus:border-rose-500"
                                    />
                                </div>

                                {resetMode === 'from_date' && (
                                    <div>
                                        <label className="block text-xs font-black text-slate-600 dark:text-slate-300 mb-1.5">
                                            إلى تاريخ ووقت:
                                        </label>
                                        <input
                                            type="datetime-local"
                                            dir="ltr"
                                            value={resetEndDateTime}
                                            onChange={e => setResetEndDateTime(e.target.value)}
                                            className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 font-bold text-slate-800 dark:text-white outline-none focus:border-rose-500"
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={handleResetPoints}
                                disabled={isResetting}
                                className="flex-1 py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:bg-rose-400 text-white font-black text-base shadow-lg shadow-rose-200 dark:shadow-none transition-all active:scale-95 flex items-center justify-center gap-2"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                                <span>
                                    {isResetting
                                        ? 'جاري التنفيذ...'
                                        : resetMode === 'all'
                                            ? 'تصفير جميع النقاط'
                                            : 'حذف النقاط المحددة'}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowResetModal(false)}
                                disabled={isResetting}
                                className="px-6 py-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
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
