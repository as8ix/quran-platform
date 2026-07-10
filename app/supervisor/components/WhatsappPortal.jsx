'use client';

import { useState, useEffect, useRef } from 'react';
import { toast } from 'react-hot-toast';
import { QRCodeCanvas } from 'qrcode.react';

export default function WhatsappPortal({ onClose }) {
    const [status, setStatus] = useState('LOADING');
    const [qrCode, setQrCode] = useState(null);
    const [halaqas, setHalaqas] = useState([]);
    const [countdown, setCountdown] = useState(20);
    const countdownRef = useRef(null);
    const textareaRef = useRef(null);
    
    // Form state
    const [targetGroup, setTargetGroup] = useState('TEST');
    const [testPhone, setTestPhone] = useState('0509762389');
    const [messageTemplate, setMessageTemplate] = useState('');
    const [sending, setSending] = useState(false);
    const [delayMode, setDelayMode] = useState('normal');
    const [recipientType, setRecipientType] = useState('student'); // 'student' or 'parent'
    const [attachment, setAttachment] = useState(null);

    useEffect(() => {
        checkStatus();
        fetchHalaqas();
        
        // Poll every 2 seconds to get fresh QR
        const interval = setInterval(() => {
            if (status !== 'CONNECTED') checkStatus();
        }, 2000);
        
        return () => clearInterval(interval);
    }, [status]);

    // Countdown timer when QR is ready
    useEffect(() => {
        if (status === 'QR_READY' && qrCode) {
            setCountdown(20);
            if (countdownRef.current) clearInterval(countdownRef.current);
            countdownRef.current = setInterval(() => {
                setCountdown(prev => {
                    if (prev <= 1) {
                        clearInterval(countdownRef.current);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        } else {
            if (countdownRef.current) clearInterval(countdownRef.current);
        }
        return () => { if (countdownRef.current) clearInterval(countdownRef.current); };
    }, [qrCode]);

    const checkStatus = async () => {
        try {
            const res = await fetch('/api/whatsapp/status');
            const data = await res.json();
            setStatus(data.status);
            setQrCode(data.qr);
        } catch (error) {
            console.error("Status check failed", error);
        }
    };

    const fetchHalaqas = async () => {
        try {
            const res = await fetch(`/api/mosques/${(typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem('user'))?.mosqueId : null) || '1'}/halaqas`);
            if (res.ok) {
                setHalaqas(await res.json());
            }
        } catch (e) {}
    };

    const handleConnect = async () => {
        setStatus('CONNECTING');
        try {
            const res = await fetch('/api/whatsapp/connect', { method: 'POST' });
            const data = await res.json();
            if (res.ok) {
                setStatus(data.status);
                setQrCode(data.qr);
            } else {
                toast.error(data.error || "حدث خطأ في الخادم");
                setStatus('DISCONNECTED');
            }
        } catch (error) {
            toast.error("فشل الاتصال بالخادم");
            setStatus('DISCONNECTED');
        }
    };

    const handleLogout = async () => {
        try {
            await fetch('/api/whatsapp/logout', { method: 'POST' });
            setStatus('DISCONNECTED');
            setQrCode(null);
        } catch (error) {
            toast.error("فشل تسجيل الخروج");
        }
    };

    const handleSend = async () => {
        if (!messageTemplate.trim()) {
            toast.error("الرجاء كتابة رسالة");
            return;
        }
        if (targetGroup === 'TEST' && !testPhone.trim()) {
            toast.error("الرجاء إدخال رقم الاختبار");
            return;
        }

        const formData = new FormData();
        formData.append('targetGroup', targetGroup);
        formData.append('messageTemplate', messageTemplate);
        formData.append('testPhone', testPhone.trim());
        formData.append('delayMode', delayMode);
        formData.append('recipientType', recipientType);
        if (attachment) {
            // Check file size (16MB limit)
            const MAX_SIZE = 16 * 1024 * 1024; // 16MB
            if (attachment.size > MAX_SIZE) {
                toast.error("حجم الملف يجب أن لا يتجاوز 16 ميجابايت");
                return;
            }
            formData.append('attachment', attachment);
        }

        setSending(true);
        try {
            const res = await fetch('/api/whatsapp/send', {
                method: 'POST',
                body: formData
            });
            const data = await res.json();
            
            if (res.ok) {
                toast.success(data.message, { duration: 6000 });
            } else {
                toast.error(data.error || "فشل الإرسال");
            }
        } catch (error) {
            toast.error("خطأ في الاتصال");
        } finally {
            setSending(false);
        }
    };

    // Apply WhatsApp formatting to selected text or wrap cursor
    const applyFormat = (marker) => {
        const ta = textareaRef.current;
        if (!ta) return;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const selected = messageTemplate.substring(start, end);
        const before = messageTemplate.substring(0, start);
        const after = messageTemplate.substring(end);
        const newText = selected
            ? `${before}${marker}${selected}${marker}${after}`
            : `${before}${marker}${marker}${after}`;
        setMessageTemplate(newText);
        setTimeout(() => {
            ta.focus();
            const newPos = selected
                ? start + marker.length + selected.length + marker.length
                : start + marker.length;
            ta.setSelectionRange(newPos, newPos);
        }, 0);
    };

    // Insert text at cursor position (not wrapping)
    const insertAtCursor = (text) => {
        const ta = textareaRef.current;
        if (!ta) return;
        const start = ta.selectionStart;
        const before = messageTemplate.substring(0, start);
        const after = messageTemplate.substring(start);
        const newText = before + text + after;
        setMessageTemplate(newText);
        setTimeout(() => {
            ta.focus();
            const newPos = start + text.length;
            ta.setSelectionRange(newPos, newPos);
        }, 0);
    };

    return (
        <div className="max-w-4xl mx-auto mt-6" dir="rtl">
            <div className="flex items-center justify-between mb-8">
                <h1 className="text-3xl font-bold text-slate-800 dark:text-white flex items-center gap-3">
                    <svg className="w-8 h-8 text-[#25D366]" fill="currentColor" viewBox="0 0 24 24"><path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.099.824zm3.427-10.089c-2.604-2.604-6.828-2.604-9.432 0-2.529 2.529-2.596 6.575-.145 9.176l-.979 3.58 3.659-.958c2.478 2.302 6.35 2.25 8.897-.297 2.604-2.604 2.604-6.828 0-9.432v0z"/></svg>
                    بوابة إرسال الواتساب
                </h1>
                <button onClick={onClose} className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-300 transition-colors">
                    إغلاق البوابة
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Connection Status Panel */}
                <div className="col-span-1 bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col items-center justify-center text-center">
                    <h2 className="text-xl font-bold mb-4 text-slate-800 dark:text-white">حالة الاتصال</h2>
                    
                    {status === 'LOADING' && (
                        <div className="text-slate-500 animate-pulse">جاري التحقق...</div>
                    )}

                    {status === 'DISCONNECTED' && (
                        <div className="flex flex-col items-center gap-4">
                            <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
                                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                            </div>
                            <span className="text-slate-600 dark:text-slate-400 font-medium">غير متصل</span>
                            <button onClick={handleConnect} className="mt-2 px-6 py-2.5 bg-[#25D366] text-white rounded-xl font-bold hover:bg-[#128C7E] transition-all">
                                ربط الواتساب الآن
                            </button>
                        </div>
                    )}

                    {status === 'CONNECTING' && (
                        <div className="flex flex-col items-center gap-4">
                            <div className="animate-spin w-12 h-12 border-4 border-[#25D366] border-t-transparent rounded-full"></div>
                            <span className="text-slate-600 font-medium">جاري إنشاء الجلسة...</span>
                        </div>
                    )}

                    {status === 'QR_READY' && qrCode && (
                        <div className="flex flex-col items-center gap-3 w-full">
                            <div className="text-center">
                                <p className="text-slate-700 dark:text-slate-300 text-sm font-bold mb-1">امسح الكود من الواتساب</p>
                                <p className="text-slate-500 dark:text-slate-400 text-xs">الأجهزة المرتبطة ← ربط جهاز</p>
                            </div>
                            <div className={`p-3 bg-white rounded-2xl shadow border-4 transition-colors ${countdown <= 5 ? 'border-red-400 animate-pulse' : 'border-emerald-400'}`}>
                                <QRCodeCanvas value={qrCode} size={220} level="M" />
                            </div>
                            <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold ${countdown <= 5 ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-700'}`}>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                                {countdown > 0 ? `يتجدد بعد ${countdown} ثانية` : 'جاري تجديد الكود...'}
                            </div>
                        </div>
                    )}

                    {status === 'CONNECTED' && (
                        <div className="flex flex-col items-center gap-4">
                            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"/></svg>
                            </div>
                            <span className="text-emerald-600 font-bold text-lg">متصل وجاهز</span>
                            <button onClick={handleLogout} className="mt-2 px-4 py-2 text-sm bg-red-50 text-red-600 rounded-lg font-medium hover:bg-red-100 transition-all border border-red-200">
                                تسجيل الخروج
                            </button>
                        </div>
                    )}
                </div>

                <div className="col-span-1 md:col-span-2 bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-100 dark:border-slate-700">
                    <h2 className="text-xl font-bold mb-6 text-slate-800 dark:text-white">إرسال التنبيهات والرسائل</h2>
                    
                    <div className={`transition-opacity ${status !== 'CONNECTED' ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
                        <div className="mb-4">
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">الفئة المستهدفة</label>
                            <select 
                                value={targetGroup}
                                onChange={(e) => setTargetGroup(e.target.value)}
                                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-500 text-slate-800 dark:text-slate-200"
                            >
                                <optgroup label="🧪 اختبار">
                                    <option value="TEST">اختبار - رقم مخصص</option>
                                </optgroup>
                                <optgroup label="💰 حسب حالة الرسوم">
                                    <option value="PENDING_TERM1">غير المسددين (الترم الأول)</option>
                                    <option value="PENDING_TERM2">غير المسددين (الترم الثاني)</option>
                                    <option value="PENDING_SUMMER">غير المسددين (الصيفي)</option>
                                </optgroup>
                                <optgroup label="👥 جميع الطلاب">
                                    <option value="ALL">جميع الطلاب في المنصة</option>
                                </optgroup>
                                {halaqas.length > 0 && (
                                    <optgroup label="🕌 حلقة معينة">
                                        {halaqas.map(h => (
                                            <option key={h.id} value={`HALAQA_${h.id}`}>{h.name}</option>
                                        ))}
                                    </optgroup>
                                )}
                            </select>
                        </div>

                        {/* Recipient Type - only for bulk */}
                        {targetGroup !== 'TEST' && (
                            <div className="mb-4">
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">المستلم</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        onClick={() => setRecipientType('student')}
                                        className={`py-3 px-4 rounded-xl text-sm font-bold border-2 transition-all flex items-center justify-center gap-2 ${
                                            recipientType === 'student'
                                                ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
                                                : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-emerald-300'
                                        }`}
                                    >
                                        <span>🧑‍🎓</span> رقم الطالب
                                    </button>
                                    <button
                                        onClick={() => setRecipientType('parent')}
                                        className={`py-3 px-4 rounded-xl text-sm font-bold border-2 transition-all flex items-center justify-center gap-2 ${
                                            recipientType === 'parent'
                                                ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400'
                                                : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-indigo-300'
                                        }`}
                                    >
                                        <span>👨‍👦</span> رقم ولي الأمر
                                    </button>
                                </div>
                            </div>
                        )}

                        {targetGroup === 'TEST' && (
                            <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
                                <label className="block text-sm font-bold text-blue-700 dark:text-blue-400 mb-2">🧪 رقم الاختبار</label>
                                <input
                                    type="tel"
                                    value={testPhone}
                                    onChange={(e) => setTestPhone(e.target.value)}
                                    placeholder="05XXXXXXXX"
                                    className="w-full px-4 py-3 bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-700 rounded-xl focus:outline-none focus:border-blue-500 text-slate-800 dark:text-slate-200 font-mono text-lg tracking-widest"
                                    dir="ltr"
                                />
                                <p className="text-xs text-blue-600 dark:text-blue-400 mt-2">سيتم إرسال رسالة تجريبية لهذا الرقم فقط</p>
                            </div>
                        )}

                        <div className="mb-6">
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                                نص الرسالة
                            </label>

                            {/* Formatting toolbar */}
                            <div className="flex flex-wrap items-center gap-1 mb-2 p-2 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                                <span className="text-xs text-slate-400 ml-1">تنسيق:</span>
                                <button type="button" onClick={() => applyFormat('*')} title="خط عريض Bold" className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 font-bold text-slate-700 dark:text-slate-200 text-sm transition-all hover:border-emerald-400">
                                    B
                                </button>
                                <button type="button" onClick={() => applyFormat('_')} title="خط مائل Italic" className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 italic text-slate-700 dark:text-slate-200 text-sm transition-all hover:border-emerald-400">
                                    I
                                </button>
                                <button type="button" onClick={() => applyFormat('~')} title="خط وسط Strikethrough" className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 line-through text-slate-700 dark:text-slate-200 text-sm transition-all hover:border-emerald-400">
                                    S
                                </button>
                                <button type="button" onClick={() => applyFormat('`')} title="كود مضمّن Inline Code" className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 font-mono text-slate-700 dark:text-slate-200 text-sm transition-all hover:border-emerald-400">
                                    `A`
                                </button>
                                <button type="button" onClick={() => applyFormat('```')} title="كود بلوك Monospace" className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 font-mono text-slate-700 dark:text-slate-200 text-sm transition-all hover:border-emerald-400">
                                    {"```"}
                                </button>
                                <div className="w-px h-5 bg-slate-300 dark:bg-slate-600 mx-1"></div>
                                <button type="button" onClick={() => insertAtCursor('\n• ')} title="قائمة" className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-sm transition-all hover:border-emerald-400">
                                    • قائمة
                                </button>
                                <button type="button" onClick={() => insertAtCursor('\n')} title="سطر جديد" className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs transition-all hover:border-emerald-400">
                                    ↵ سطر
                                </button>
                                <div className="w-px h-5 bg-slate-300 dark:bg-slate-600 mx-1"></div>
                                <button type="button" onClick={() => insertAtCursor('[اسم_الطالب]')} title="متغير اسم الطالب" className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-700 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-400 text-xs font-bold transition-all">
                                    + اسم الطالب
                                </button>
                            </div>

                            <textarea
                                ref={textareaRef}
                                value={messageTemplate}
                                onChange={(e) => setMessageTemplate(e.target.value)}
                                rows="7"
                                placeholder="مثال: *السلام عليكم* ولي أمر الطالب [اسم_الطالب]، نذكركم بأهمية تسديد الرسوم..."
                                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-500 text-slate-800 dark:text-slate-200 resize-none font-mono text-sm"
                                dir="rtl"
                            ></textarea>
                            <p className="text-xs text-slate-400 mt-1">
                                💡 حدّد نصاً ثم اضغط على أحد أزرار التنسيق لتطبيقه عليه مباشرةً
                            </p>
                        </div>

                        {/* File Attachment */}
                        <div className="mb-6">
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">إرفاق ملف (اختياري)</label>
                            <div className="flex items-center gap-3">
                                <label className="flex-1 cursor-pointer flex items-center justify-center gap-2 px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-600 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                    <svg className="w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"/></svg>
                                    <span className="text-sm text-slate-600 dark:text-slate-400">
                                        {attachment ? attachment.name : 'اختر صورة، فيديو، أو ملف PDF'}
                                    </span>
                                    <input 
                                        type="file" 
                                        className="hidden" 
                                        accept="image/*,video/mp4,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" 
                                        onChange={(e) => setAttachment(e.target.files[0])} 
                                    />
                                </label>
                                {attachment && (
                                    <button onClick={() => setAttachment(null)} className="p-3 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors border border-red-100 dark:border-red-900">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
                                    </button>
                                )}
                            </div>
                            <p className="text-xs text-slate-400 mt-2">يفضل ألا يتجاوز حجم الفيديو 16 ميجابايت.</p>
                        </div>

                        {/* Speed selector - only for bulk sends */}
                        {targetGroup !== 'TEST' && (
                            <div className="mb-5">
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">سرعة الإرسال</label>
                                <div className="grid grid-cols-3 gap-2">
                                    <button
                                        onClick={() => setDelayMode('fast')}
                                        className={`py-2.5 px-3 rounded-xl text-sm font-bold border-2 transition-all flex flex-col items-center gap-1 ${
                                            delayMode === 'fast'
                                                ? 'border-orange-400 bg-orange-50 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400'
                                                : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-orange-300'
                                        }`}
                                    >
                                        <span>⚡ سريع</span>
                                        <span className="text-xs font-normal opacity-75">5 - 10 ثوانٍ</span>
                                    </button>
                                    <button
                                        onClick={() => setDelayMode('normal')}
                                        className={`py-2.5 px-3 rounded-xl text-sm font-bold border-2 transition-all flex flex-col items-center gap-1 ${
                                            delayMode === 'normal'
                                                ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
                                                : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-emerald-300'
                                        }`}
                                    >
                                        <span>🛡️ متوازن</span>
                                        <span className="text-xs font-normal opacity-75">10 - 20 ثانية</span>
                                    </button>
                                    <button
                                        onClick={() => setDelayMode('safe')}
                                        className={`py-2.5 px-3 rounded-xl text-sm font-bold border-2 transition-all flex flex-col items-center gap-1 ${
                                            delayMode === 'safe'
                                                ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                                                : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-blue-300'
                                        }`}
                                    >
                                        <span>🔒 آمن جداً</span>
                                        <span className="text-xs font-normal opacity-75">20 - 35 ثانية</span>
                                    </button>
                                </div>
                                {delayMode === 'fast' && (
                                    <p className="text-xs text-orange-600 mt-2">⚠️ مناسب للأعداد الصغيرة (أقل من 50) وإذا كان الرقم قديماً ومعروفاً للمستلمين.</p>
                                )}
                            </div>
                        )}

                        <button 
                            onClick={handleSend}
                            disabled={sending || status !== 'CONNECTED' || (targetGroup === 'TEST' && !testPhone.trim())}
                            className={`w-full py-4 text-white rounded-xl font-bold text-lg shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${targetGroup === 'TEST' ? 'bg-blue-500 hover:bg-blue-600 shadow-blue-200' : 'bg-[#25D366] hover:bg-[#128C7E] shadow-[#25D366]/30'}`}
                        >
                            {sending ? (
                                <>
                                    <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                    جاري تهيئة الإرسال...
                                </>
                            ) : (
                                <>
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>
                                    {targetGroup === 'TEST' ? 'إرسال رسالة اختبار' : 'إرسال الرسائل الآن (في الخلفية)'}
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
