'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function NFCHandler() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [status, setStatus] = useState('loading'); // loading | awarding | success | error | redirecting
    const [message, setMessage] = useState('جاري التحقق...');
    const [studentName, setStudentName] = useState('');
    const [awardedPoints, setAwardedPoints] = useState(0);

    useEffect(() => {
        const studentId = searchParams.get('id');
        const uid = searchParams.get('uid');

        if (uid) {
            handleNFCByUid(uid);
            return;
        }

        if (!studentId || isNaN(parseInt(studentId))) {
            setStatus('error');
            setMessage('رابط البطاقة غير صالح');
            return;
        }

        handleNFC(parseInt(studentId));
    }, []);

    // بحث عن الطالب بالـ UID ثم تنفيذ المنطق
    const handleNFCByUid = async (uid) => {
        try {
            const res = await fetch(`/api/nfc?uid=${encodeURIComponent(uid)}`, { cache: 'no-store' });
            if (!res.ok) {
                setStatus('error');
                setMessage('هذه البطاقة غير مربوطة بأي طالب بعد');
                return;
            }
            const student = await res.json();
            await handleNFC(student.id);
        } catch (e) {
            console.error('NFC UID lookup error:', e);
            setStatus('error');
            setMessage('حدث خطأ في قراءة البطاقة');
        }
    };

    const handleNFC = async (studentId) => {
        try {
            // 1. جلب بيانات الطالب
            const studentRes = await fetch(`/api/students/${studentId}`, { cache: 'no-store' });
            if (!studentRes.ok) {
                setStatus('error');
                setMessage('هذه البطاقة غير مرتبطة بطالب');
                return;
            }
            const student = await studentRes.json();
            setStudentName(student.name);

            // 2. قراءة الجلسة الحالية
            const userStr = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
            const user = userStr ? JSON.parse(userStr) : null;

            // ===== حالة 1: غير مسجّل دخول =====
            if (!user) {
                setStatus('redirecting');
                setMessage('جاري الانتقال لتسجيل الدخول...');
                setTimeout(() => {
                    router.push(`/login?nfc=1&studentId=${studentId}`);
                }, 1000);
                return;
            }

            const role = user.role?.toUpperCase();

            // ===== حالة 2: طالب مسجّل =====
            if (role === 'STUDENT') {
                setStatus('redirecting');
                setMessage('جاري الانتقال للوحتك...');
                setTimeout(() => router.push('/student'), 800);
                return;
            }

            // ===== حالة 3: معلم / مشرف =====
            if (role === 'TEACHER' || role === 'SUPERVISOR' || role === 'DEVELOPER') {

                // تحقق من وضع رصد النقاط بالـ NFC
                const nfcModeStr = typeof window !== 'undefined' ? localStorage.getItem('nfc_mode') : null;
                if (nfcModeStr) {
                    const nfcConfig = JSON.parse(nfcModeStr);
                    if (nfcConfig.active) {
                        // لمنع التكرار عند إعادة تحميل الصفحة (10 ثواني)
                        const lastAwardStr = localStorage.getItem(`nfc_last_award_${studentId}`);
                        if (lastAwardStr) {
                            const lastAward = parseInt(lastAwardStr);
                            if (Date.now() - lastAward < 10000) {
                                setStatus('error');
                                setMessage('تم رصد النقاط لهذا الطالب للتو (منع التكرار).');
                                setTimeout(() => {
                                    try { window.close(); } catch(e) {}
                                    router.push('/teacher/points');
                                }, 2000);
                                return;
                            }
                        }

                        // 🔴 وضع رصد النقاط
                        setStatus('awarding');
                        setMessage(`جاري رصد النقاط لـ ${student.name}...`);

                        const finalAmount = nfcConfig.mode === 'deduct'
                            ? -Math.abs(nfcConfig.amount)
                            : Math.abs(nfcConfig.amount);

                        const res = await fetch('/api/points', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                studentId,
                                amount: finalAmount,
                                reason: nfcConfig.reason,
                                category: nfcConfig.category
                            })
                        });

                        if (res.ok) {
                            localStorage.setItem(`nfc_last_award_${studentId}`, Date.now().toString());
                            setAwardedPoints(finalAmount);
                            setStatus('success');
                            setMessage(
                                finalAmount > 0
                                    ? `تم رصد ${finalAmount} نقطة بنجاح ✅`
                                    : `تم خصم ${Math.abs(finalAmount)} نقطة 📉`
                            );
                            
                            // محاولة إغلاق الصفحة (النافذة الجديدة) أو العودة
                            setTimeout(() => {
                                try {
                                    // إذا تم فتح الرابط في تبويب جديد بواسطة النظام، قد ينجح الإغلاق
                                    window.close();
                                } catch(e) {}
                                
                                const returnUrl = nfcConfig.returnUrl || '/teacher/points';
                                router.push(returnUrl);
                            }, 2000);
                        } else {
                            const err = await res.json();
                            setStatus('error');
                            setMessage(err.error || 'فشل في رصد النقاط');
                        }
                        return;
                    }
                }

                // تحقق من وضع تسجيل الجلسة
                const sessionModeStr = typeof window !== 'undefined' ? localStorage.getItem('nfc_session_mode') : null;
                if (sessionModeStr) {
                    const sessionConfig = JSON.parse(sessionModeStr);
                    if (sessionConfig.active) {
                        // 📝 وضع تسجيل الجلسة — افتح الطالب مباشرة في صفحة الجلسات
                        setStatus('redirecting');
                        setMessage(`فتح ملف ${student.name} لتسجيل الجلسة...`);
                        setTimeout(() => router.push(`/teacher/student/${studentId}?session=new`), 800);
                        return;
                    }
                }

                // معلم في وضعه الطبيعي → فتح صفحة الطالب
                setStatus('redirecting');
                setMessage(`جاري فتح ملف ${student.name}...`);
                setTimeout(() => router.push(`/teacher/student/${studentId}`), 800);
            }

        } catch (e) {
            console.error('NFC page error:', e);
            setStatus('error');
            setMessage('حدث خطأ غير متوقع');
        }
    };

    const statusConfig = {
        loading:     { icon: '📶', color: 'from-slate-500 to-slate-600', spin: true },
        awarding:    { icon: '⚡', color: 'from-violet-500 to-violet-700', spin: true },
        success:     { icon: '✅', color: 'from-emerald-500 to-green-600', spin: false },
        error:       { icon: '❌', color: 'from-rose-500 to-red-600', spin: false },
        redirecting: { icon: '🔄', color: 'from-indigo-500 to-blue-600', spin: true },
    };

    const cfg = statusConfig[status] || statusConfig.loading;

    return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6" dir="rtl">
            <div className="flex flex-col items-center gap-8 text-center max-w-sm w-full">

                {/* أيقونة الحالة */}
                <div className={`w-28 h-28 rounded-full bg-gradient-to-br ${cfg.color} flex items-center justify-center shadow-2xl ${cfg.spin ? 'animate-pulse' : ''}`}>
                    <span className="text-5xl">{cfg.icon}</span>
                </div>

                {/* اسم الطالب */}
                {studentName && (
                    <div className="text-white">
                        <p className="text-slate-400 text-sm mb-1">البطاقة تخص</p>
                        <p className="text-2xl font-black">{studentName}</p>
                    </div>
                )}

                {/* الرسالة */}
                <p className="text-slate-300 text-lg font-semibold">{message}</p>

                {/* نقاط مرصودة */}
                {status === 'success' && awardedPoints !== 0 && (
                    <div className={`px-8 py-4 rounded-2xl text-white font-black text-3xl shadow-xl ${awardedPoints > 0 ? 'bg-emerald-600' : 'bg-rose-600'}`}>
                        {awardedPoints > 0 ? `+${awardedPoints}` : awardedPoints} نقطة
                    </div>
                )}

                {/* زر إعادة المحاولة في حالة الخطأ */}
                {status === 'error' && (
                    <button
                        onClick={() => window.history.back()}
                        className="mt-4 px-6 py-3 bg-slate-700 text-white rounded-xl font-bold hover:bg-slate-600 transition-all"
                    >
                        العودة
                    </button>
                )}

                {/* شريط تقدم للتوجيه */}
                {status === 'redirecting' && (
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-500 rounded-full animate-progress-bar" />
                    </div>
                )}
            </div>

            <style jsx>{`
                @keyframes progress-bar {
                    from { width: 0%; }
                    to { width: 100%; }
                }
                .animate-progress-bar {
                    animation: progress-bar 1.2s ease-in-out forwards;
                }
            `}</style>
        </div>
    );
}

export default function NFCPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-slate-950 flex items-center justify-center">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-slate-500 to-slate-700 flex items-center justify-center animate-pulse">
                    <span className="text-4xl">📶</span>
                </div>
            </div>
        }>
            <NFCHandler />
        </Suspense>
    );
}
