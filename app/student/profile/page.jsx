'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import Cropper from 'react-easy-crop';
import getCroppedImg from '../../utils/cropImage';
import { toast } from 'react-hot-toast';
import ProfileModal from '../../components/ProfileModal';

export default function StudentProfilePage() {
    const router = useRouter();
    const [student, setStudent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const [showAvatarModal, setShowAvatarModal] = useState(false);
    const fileInputRef = useRef(null);
    const [imageToCrop, setImageToCrop] = useState(null);
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
    const [isCropping, setIsCropping] = useState(false);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) { router.push('/login'); return; }
        const user = JSON.parse(storedUser);
        if (user.role !== 'STUDENT') { router.push('/login'); return; }
        fetchData(user.id);
    }, []);

    const fetchData = async (id) => {
        try {
            const res = await fetch(`/api/students?id=${id}&full=true`);
            if (res.ok) {
                const data = await res.json();
                const myData = Array.isArray(data) ? data.find(s => s.id === id || s.id === parseInt(id)) : data;
                if (myData && !myData.error) setStudent(myData);
            }
        } catch (error) {
            console.error("Error fetching data", error);
        } finally {
            setLoading(false);
        }
    };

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
        reader.addEventListener('load', () => { setImageToCrop(reader.result); setIsCropping(true); });
        reader.readAsDataURL(file);
    };

    const onCropComplete = (croppedArea, croppedAreaPixels) => { setCroppedAreaPixels(croppedAreaPixels); };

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
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filename: file.name, contentType })
            });
            if (!urlRes.ok) throw new Error('فشل في الحصول على رابط الرفع.');
            const { uploadUrl, publicUrl } = await urlRes.json();

            const uploadRes = await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': contentType } });
            if (!uploadRes.ok) throw new Error('فشل في رفع الصورة.');

            const updateRes = await fetch('/api/students', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'x-user-id': student.id.toString(), 'x-user-role': 'STUDENT' },
                body: JSON.stringify({ id: student.id, avatar: publicUrl })
            });
            if (!updateRes.ok) { const errorText = await updateRes.text(); throw new Error(`فشل في حفظ الصورة. Server returned: ${updateRes.status} ${errorText}`); }
            setStudent({ ...student, avatar: publicUrl });
            toast.success('تم رفع الصورة الشخصية بنجاح!');
        } catch (error) {
            console.error('Upload error:', error);
            toast.error(error.message.substring(0, 100));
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
                headers: { 'Content-Type': 'application/json', 'x-user-id': student.id.toString(), 'x-user-role': 'STUDENT' },
                body: JSON.stringify({ id: student.id, avatar: null })
            });
            if (!updateRes.ok) throw new Error('فشل في حذف الصورة.');
            setStudent({ ...student, avatar: null });
            setShowAvatarModal(false);
            toast.success('تم حذف الصورة بنجاح.');
        } catch (error) { toast.error(error.message); }
    };

    const handleLogout = () => {
        localStorage.removeItem('user');
        router.push('/login');
    };

    if (loading || !student) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-noto rtl" dir="rtl">
                <main className="max-w-2xl mx-auto px-4 pt-8 pb-24 space-y-6 animate-pulse">
                    <div className="h-48 bg-slate-200 dark:bg-slate-900 rounded-[2.5rem]"></div>
                    <div className="h-64 bg-slate-200 dark:bg-slate-900 rounded-[2.5rem]"></div>
                </main>
            </div>
        );
    }

    const isKhatim = student.juzCount === 30;

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-noto rtl transition-colors duration-300" dir="rtl">
            {/* Hidden File Input */}
            <input type="file" ref={fileInputRef} onChange={handleAvatarSelection} accept="image/*" className="hidden" />

            {/* Profile Modal */}
            {showProfileModal && (
                <ProfileModal student={student} onClose={() => setShowProfileModal(false)} onUpdate={(updated) => setStudent(updated)} />
            )}

            {/* Avatar View Modal */}
            {showAvatarModal && student?.avatar && (
                <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm overflow-hidden flex flex-col shadow-2xl">
                        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800">
                            <h3 className="font-bold">صورتك الشخصية</h3>
                            <button onClick={() => setShowAvatarModal(false)} className="text-slate-500 hover:text-red-500 w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">✖</button>
                        </div>
                        <div className="p-8 flex justify-center bg-slate-100 dark:bg-slate-950 relative">
                            <img loading="lazy" src={student.avatar} alt="صورة شخصية" className="w-48 h-48 rounded-[2rem] object-cover shadow-xl relative z-10" />
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-800 space-y-3">
                            <button onClick={() => { setShowAvatarModal(false); fileInputRef.current?.click(); }} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-bold transition-colors shadow-lg shadow-emerald-600/20">تغيير الصورة</button>
                            <button onClick={handleRemoveAvatar} className="w-full bg-red-100 hover:bg-red-200 text-red-600 dark:bg-red-500/10 dark:hover:bg-red-500/20 dark:text-red-500 py-3 rounded-xl font-bold transition-colors">حذف الصورة</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Crop Modal */}
            {isCropping && imageToCrop && (
                <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md overflow-hidden flex flex-col h-[500px]">
                        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800">
                            <h3 className="font-bold">تعديل الصورة الشخصية</h3>
                            <button onClick={() => { setIsCropping(false); setImageToCrop(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} className="text-slate-500 hover:text-red-500">✖</button>
                        </div>
                        <div className="relative flex-1 bg-slate-900">
                            <Cropper image={imageToCrop} crop={crop} zoom={zoom} aspect={1} cropShape="round" showGrid={false} onCropChange={setCrop} onCropComplete={onCropComplete} onZoomChange={setZoom} />
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-800 space-y-4">
                            <div className="flex items-center gap-4">
                                <span className="text-sm">🔍</span>
                                <input type="range" value={zoom} min={1} max={3} step={0.1} onChange={(e) => setZoom(e.target.value)} className="flex-1 w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer" />
                            </div>
                            <div className="flex gap-3">
                                <button onClick={handleUploadCroppedImage} disabled={isUploadingAvatar} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded-xl font-bold transition-colors disabled:opacity-50">
                                    {isUploadingAvatar ? 'جاري الرفع...' : 'حفظ واعتماد'}
                                </button>
                                <button onClick={() => { setIsCropping(false); setImageToCrop(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} className="px-6 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 rounded-xl font-bold transition-colors">إلغاء</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <main className="max-w-2xl mx-auto px-4 pt-32 pb-24">
                {/* Page Title */}
                <div className="flex items-center gap-4 mb-6">
                    <h1 className="text-2xl md:text-3xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                        <span className="w-11 h-11 bg-emerald-50 dark:bg-emerald-900/30 rounded-2xl flex items-center justify-center text-xl shadow-inner border border-emerald-100 dark:border-emerald-800">👤</span>
                        الملف الشخصي
                    </h1>
                </div>

                {/* Profile Header Card - Compact & Space-efficient */}
                <div className={`relative bg-gradient-to-br ${isKhatim ? 'from-amber-500 to-yellow-700' : 'from-emerald-600 to-teal-700'} rounded-[1.75rem] p-4 md:p-5 text-white mb-6 shadow-xl shadow-emerald-900/10 overflow-hidden`}>
                    <div className="absolute inset-0 overflow-hidden rounded-[1.75rem] pointer-events-none z-0">
                        <div className="absolute -top-4 -right-4 p-4 opacity-10">
                            <span className="text-7xl">{isKhatim ? '🏆' : '📖'}</span>
                        </div>
                    </div>

                    <div className="relative z-10 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                            {/* Avatar */}
                            <div className="relative shrink-0">
                                <div
                                    onClick={() => { student.avatar ? setShowAvatarModal(true) : fileInputRef.current?.click(); }}
                                    className="w-16 h-16 md:w-20 md:h-20 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-3xl shadow-inner border-2 border-white/40 cursor-pointer overflow-hidden transition-all duration-300 hover:scale-105 hover:bg-white/30 relative group"
                                    title={student.avatar ? "عرض أو تغيير الصورة" : "إضافة صورة شخصية"}
                                >
                                    {isUploadingAvatar ? (
                                        <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
                                    ) : student.avatar ? (
                                        <>
                                            <img loading="lazy" src={student.avatar} alt={student.name} className="w-full h-full object-cover relative z-10" />
                                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                <span className="text-white text-[10px] font-bold">تغيير</span>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center">
                                            <span className="text-2xl">{isKhatim ? '👑' : '👤'}</span>
                                            <span className="text-[9px] font-black text-white/90 leading-none mt-0.5">+ صورة</span>
                                        </div>
                                    )}
                                </div>

                                {/* Smart Remove Button (Only visible if avatar exists) */}
                                {student.avatar && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleRemoveAvatar();
                                        }}
                                        className="absolute -top-1.5 -left-1.5 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center text-xs shadow-md border-2 border-white dark:border-slate-900 transition-transform hover:scale-110 active:scale-95 z-20"
                                        title="إزالة الصورة الشخصية"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            <div className="min-w-0">
                                <h2 className="text-lg md:text-xl font-black truncate">{student.name}</h2>
                                <p className="text-white/80 font-bold text-xs mt-0.5 truncate">
                                    الحلقة: {student.halaqa?.name || 'غير محدد'}
                                </p>

                                {/* Smart Remove Text Option */}
                                {student.avatar && (
                                    <button
                                        onClick={handleRemoveAvatar}
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-red-200 hover:text-white bg-black/20 hover:bg-red-500/40 px-2 py-0.5 rounded-md transition-colors mt-1.5 backdrop-blur-sm"
                                    >
                                        <span>🗑️</span>
                                        <span>إزالة الصورة</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* 2-Column Layout: Right side = Action Buttons, Left side = Snug Digital ID Card */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start mb-6">
                    {/* Right Column: Actions (Settings & Logout) */}
                    <div className="space-y-3 flex flex-col justify-center">
                        {/* Settings Button */}
                        <button
                            onClick={() => setShowProfileModal(true)}
                            className="w-full bg-white dark:bg-slate-900 p-4.5 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex items-center justify-between group hover:border-emerald-500 transition-all hover:scale-[1.01]"
                        >
                            <div className="flex items-center gap-3.5">
                                <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">⚙️</div>
                                <div className="text-right">
                                    <h4 className="font-black text-base text-slate-800 dark:text-white">إعدادات الحساب</h4>
                                    <p className="text-xs font-bold text-slate-400 mt-0.5">تعديل البيانات وكلمة المرور</p>
                                </div>
                            </div>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5 text-slate-400 group-hover:text-emerald-500 transition-colors rotate-180">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                            </svg>
                        </button>

                        {/* Logout Button */}
                        <button
                            onClick={handleLogout}
                            className="w-full bg-red-50/70 dark:bg-red-900/10 p-4 rounded-2xl shadow-sm border border-red-200/60 dark:border-red-800/40 flex items-center justify-between group hover:bg-red-100/70 dark:hover:bg-red-900/20 transition-all hover:scale-[1.01]"
                        >
                            <div className="flex items-center gap-3.5">
                                <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-2xl flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">🚪</div>
                                <div className="text-right">
                                    <h4 className="font-black text-base text-red-600 dark:text-red-400">تسجيل الخروج</h4>
                                    <p className="text-xs font-bold text-red-400 dark:text-red-500/70 mt-0.5">إنهاء الجلسة والخروج</p>
                                </div>
                            </div>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5 text-red-400 group-hover:translate-x-1 transition-transform rotate-180">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                            </svg>
                        </button>
                    </div>

                    {/* Left Column: Digital ID Card (Full Size & Snug Container) */}
                    <div className="flex justify-center md:justify-end">
                        <div className="relative w-full max-w-[280px] bg-white dark:bg-slate-950 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden transform transition-all duration-300 hover:scale-[1.02]">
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
                                <div className="text-emerald-400 font-black text-[10px] uppercase tracking-tighter">بطاقة الطالب</div>
                            </div>

                            {/* Card Body */}
                            <div className="p-5 flex-1 flex flex-col items-center justify-center text-center relative">
                                {student.halaqa?.logo ? (
                                    <div className="w-16 h-16 flex items-center justify-center mb-2">
                                        <img src={student.halaqa.logo} className="max-w-full max-h-full object-contain rounded-xl" alt="halaqa-logo" />
                                    </div>
                                ) : (
                                    <div className="w-16 h-16 mb-2 flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-xl">
                                        <span className="text-2xl">👤</span>
                                    </div>
                                )}
                                <h3 className="text-lg font-black text-slate-800 dark:text-white mb-0.5">{student.name}</h3>
                                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-3">الحلقة: {student.halaqa?.name || 'غير محدد'}</p>
                                <div className="p-3 bg-white rounded-2xl shadow-inner border border-slate-100 mb-3">
                                    <QRCodeSVG value={student.id.toString()} size={110} level="H" includeMargin={true} />
                                </div>
                                <div className="flex items-center justify-between w-full mt-1 px-2">
                                    <div className="text-[10px] font-black text-slate-400">#STU-{student.id}</div>
                                    <div className="text-[10px] font-black text-emerald-500">
                                        {student.family?.name ? `مجموعة: ${student.family.name}` : ''}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
