'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../../components/Navbar';
import BackButton from '../../components/BackButton';
import { useTheme } from '../../components/ThemeProvider';
import LoadingScreen from '../../components/LoadingScreen';
import Cropper from 'react-easy-crop';
import getCroppedImg from '../../utils/cropImage';

export default function TeacherProfilePage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Form states
    const [name, setName] = useState('');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    // Avatar Cropping states
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const fileInputRef = useRef(null);
    const [imageToCrop, setImageToCrop] = useState(null);
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
    const [isCropping, setIsCropping] = useState(false);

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

            if (!uploadRes.ok) throw new Error('فشل في رفع الصورة لـ Cloudflare.');

            const updateRes = await fetch('/api/profile', {
                method: 'PUT',
                headers: { 
                    'Content-Type': 'application/json',
                    'x-user-id': user.id.toString(),
                    'x-user-role': user.role
                },
                body: JSON.stringify({ id: user.id, avatar: publicUrl })
            });

            if (!updateRes.ok) {
                const errorText = await updateRes.text();
                throw new Error(`Server returned: ${updateRes.status} ${errorText}`);
            }

            const updatedUser = await updateRes.json();
            const newUser = { ...user, avatar: updatedUser.avatar };
            localStorage.setItem('user', JSON.stringify(newUser));
            setUser(newUser);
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

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const parsedUser = JSON.parse(storedUser);
            setUser(parsedUser);
            setName(parsedUser.name || '');
            setUsername(parsedUser.username || '');
            setLoading(false);
        } else {
            router.push('/login');
        }
    }, [router]);

    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        
        if (password && password !== confirmPassword) {
            toast.error('كلمات المرور غير متطابقة');
            return;
        }

        setSaving(true);
        try {
            const res = await fetch('/api/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: user.id,
                    name,
                    username,
                    password: password || undefined
                })
            });

            if (res.ok) {
                const updatedUser = await res.json();
                // Update local storage
                const newUser = { ...user, name: updatedUser.name, username: updatedUser.username };
                localStorage.setItem('user', JSON.stringify(newUser));
                setUser(newUser);
                toast.success('تم تحديث الملف الشخصي بنجاح');
                setPassword('');
                setConfirmPassword('');
            } else {
                const error = await res.json();
                toast.error(error.error || 'حدث خطأ أثناء التحديث');
            }
        } catch (error) {
            console.error(error);
            toast.error('حدث خطأ في الاتصال');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <LoadingScreen />;

    return (
        <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] font-noto rtl" dir="rtl">
            <Navbar userType="teacher" userName={user?.name} onLogout={() => router.push('/login')} displayId={user?.displayId} />
            
            <main className="max-w-4xl mx-auto px-4 pt-32 pb-12">
                <BackButton href="/teacher" text="رجوع للوحة التحكم" className="mb-8" />
                <div className="premium-glass p-8 rounded-[3rem] shadow-2xl border border-white/20 dark:border-slate-800/50">
                    <div className="flex items-center gap-4 mb-10 pb-6 border-b border-slate-100 dark:border-slate-800">
                        <div className="w-16 h-16 bg-emerald-600 text-white rounded-2xl flex items-center justify-center text-3xl font-black shadow-lg shadow-emerald-200 dark:shadow-none overflow-hidden">
                            {user?.avatar ? (
                                <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" />
                            ) : (
                                '👤'
                            )}
                        </div>
                        <div>
                            <h1 className="text-3xl font-black text-slate-800 dark:text-white">إعدادات الحساب</h1>
                            <p className="text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest text-xs mt-1">تعديل بياناتك الشخصية وكلمة المرور</p>
                        </div>
                    </div>

                    <form onSubmit={handleUpdateProfile} className="space-y-8">
                        {/* Avatar Section */}
                        <div className="flex flex-col items-center justify-center mb-8">
                            <div className="relative group cursor-pointer" onClick={() => !isUploadingAvatar && fileInputRef.current?.click()}>
                                <div className="w-32 h-32 bg-emerald-600 text-white rounded-full flex items-center justify-center text-5xl font-black shadow-lg shadow-emerald-200 dark:shadow-none overflow-hidden border-4 border-slate-100 dark:border-slate-800 group-hover:border-emerald-400 transition-all">
                                    {user?.avatar ? (
                                        <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" />
                                    ) : (
                                        '👤'
                                    )}
                                </div>
                                <div className="absolute inset-0 bg-black/40 rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <span className="text-white text-xs font-bold bg-black/60 px-3 py-1.5 rounded-full">
                                        تغيير الصورة
                                    </span>
                                </div>
                                {isUploadingAvatar && (
                                    <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center">
                                        <div className="w-8 h-8 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
                                    </div>
                                )}
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    className="hidden"
                                    accept="image/jpeg,image/png,image/webp,image/gif"
                                    onChange={handleAvatarSelection}
                                    disabled={isUploadingAvatar}
                                />
                            </div>
                            <p className="text-slate-500 dark:text-slate-400 font-bold text-xs mt-3">اضغط على الدائرة لتغيير صورتك</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div>
                                <label className="block text-sm font-black text-slate-500 dark:text-slate-400 mb-3 mr-1">الاسم الكامل</label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="w-full px-6 py-4 bg-white/50 dark:bg-slate-900/50 border-2 border-slate-100 dark:border-slate-800 focus:border-emerald-500 rounded-2xl outline-none font-bold transition-all"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-black text-slate-500 dark:text-slate-400 mb-3 mr-1">اسم المستخدم</label>
                                <input
                                    type="text"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className="w-full px-6 py-4 bg-white/50 dark:bg-slate-900/50 border-2 border-slate-100 dark:border-slate-800 focus:border-emerald-500 rounded-2xl outline-none font-bold transition-all"
                                    required
                                />
                            </div>
                        </div>

                        <div className="p-8 bg-slate-50/50 dark:bg-slate-900/30 rounded-[2rem] border border-slate-100 dark:border-slate-800">
                            <h3 className="text-lg font-black text-slate-800 dark:text-white mb-6 flex items-center gap-2">
                                <span className="text-xl">🔐</span> تغيير كلمة المرور
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div>
                                    <label className="block text-sm font-black text-slate-500 dark:text-slate-400 mb-3 mr-1">كلمة المرور الجديدة</label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            placeholder="اتركها فارغة إذا لم ترد التغيير"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            className="w-full px-6 py-4 bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 focus:border-indigo-500 rounded-2xl outline-none font-bold transition-all"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-600 transition-colors"
                                        >
                                            {showPassword ? (
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
                                                </svg>
                                            ) : (
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                                                </svg>
                                            )}
                                        </button>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-black text-slate-500 dark:text-slate-400 mb-3 mr-1">تأكيد كلمة المرور</label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            placeholder="أعد كتابة كلمة المرور"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            className="w-full px-6 py-4 bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 focus:border-indigo-500 rounded-2xl outline-none font-bold transition-all"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-600 transition-colors"
                                        >
                                            {showPassword ? (
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
                                                </svg>
                                            ) : (
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                                                </svg>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex gap-4 pt-4">
                            <button
                                type="submit"
                                disabled={saving}
                                className="flex-1 px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black shadow-lg shadow-emerald-200 dark:shadow-none transition-all disabled:opacity-50 active:scale-95 flex items-center justify-center gap-2"
                            >
                                {saving ? (
                                    <><svg className="animate-spin h-4 w-4 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>جاري الحفظ...</>
                                ) : 'حفظ التعديلات ✨'}
                            </button>
                            <button
                                type="button"
                                onClick={() => router.push('/teacher')}
                                className="px-8 py-4 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-2xl font-black transition-all hover:bg-slate-50 dark:hover:bg-slate-700"
                            >
                                إلغاء
                            </button>
                        </div>
                    </form>
                </div>
            </main>

            {/* Image Cropper Modal */}
            {isCropping && imageToCrop && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl flex flex-col h-[80vh] max-h-[600px]">
                        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50">
                            <h3 className="font-black text-lg text-slate-800 dark:text-white">وزن الصورة الشخصية</h3>
                            <button onClick={() => { setIsCropping(false); setImageToCrop(null); }} className="p-2 bg-slate-200 dark:bg-slate-800 rounded-full hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors">
                                <svg className="w-5 h-5 text-slate-600 dark:text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        
                        <div className="relative flex-1 bg-black w-full h-full">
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
                        
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800">
                            <div className="flex flex-col gap-4">
                                <div className="flex items-center gap-4">
                                    <span className="text-sm font-bold text-slate-500">تصغير</span>
                                    <input
                                        type="range"
                                        value={zoom}
                                        min={1}
                                        max={3}
                                        step={0.1}
                                        aria-labelledby="Zoom"
                                        onChange={(e) => setZoom(e.target.value)}
                                        className="w-full accent-emerald-500"
                                    />
                                    <span className="text-sm font-bold text-slate-500">تكبير</span>
                                </div>
                                <button
                                    onClick={handleUploadCroppedImage}
                                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl transition-all"
                                >
                                    حفظ واعتماد الصورة
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
