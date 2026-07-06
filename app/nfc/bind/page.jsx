'use client';

import { useEffect, useRef, useState } from 'react';
import Navbar from '../../components/Navbar';
import BackButton from '../../components/BackButton';
import LoadingScreen from '../../components/LoadingScreen';
import { useTheme } from '../../components/ThemeProvider';

export default function NFCBindPage() {
    const { mounted } = useTheme();
    const [user, setUser] = useState(null);

    // بيانات الطلاب
    const [students, setStudents] = useState([]);
    const [loadingStudents, setLoadingStudents] = useState(true);
    const [search, setSearch] = useState('');

    // حالة الماسح
    const [scannedUid, setScannedUid] = useState('');
    const [scanInput, setScanInput] = useState('');
    const [scanStatus, setScanStatus] = useState('idle'); // idle | scanning | found | not_found
    const [boundStudent, setBoundStudent] = useState(null); // طالب مرتبط بهذه البطاقة
    const scanInputRef = useRef(null);

    // الطالب المختار للربط
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [binding, setBinding] = useState(false);
    const [bindResult, setBindResult] = useState(null); // { success, message }

    // إحصائيات
    const [boundCount, setBoundCount] = useState(0);

    useEffect(() => {
        const stored = localStorage.getItem('user');
        if (stored) {
            const parsed = JSON.parse(stored);
            if (!['TEACHER', 'SUPERVISOR', 'DEVELOPER'].includes(parsed.role)) {
                window.location.href = '/login';
            }
            setUser(parsed);
        } else {
            window.location.href = '/login';
        }
    }, []);

    useEffect(() => {
        if (!user) return;
        fetchStudents();
    }, [user]);

    const fetchStudents = async () => {
        setLoadingStudents(true);
        try {
            const url = user.role === 'TEACHER'
                ? `/api/students?teacherId=${user.id}`
                : '/api/students';
            const res = await fetch(url, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                setStudents(data);
                setBoundCount(data.filter(s => s.nfcUid).length);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoadingStudents(false);
        }
    };

    // تركيز على حقل المسح تلقائياً
    const focusScanInput = () => {
        scanInputRef.current?.focus();
    };

    // معالجة مسح البطاقة
    const handleScanKeyDown = (e) => {
        if (e.key === 'Enter' && scanInput.trim()) {
            processUid(scanInput.trim().toUpperCase());
            setScanInput('');
        }
    };

    const processUid = async (uid) => {
        setScannedUid(uid);
        setScanStatus('scanning');
        setBoundStudent(null);
        setSelectedStudent(null);
        setBindResult(null);

        // ابحث هل البطاقة مربوطة بطالب
        try {
            const res = await fetch(`/api/nfc?uid=${uid}`, { cache: 'no-store' });
            if (res.ok) {
                const student = await res.json();
                setBoundStudent(student);
                setScanStatus('found');
            } else {
                setScanStatus('not_found');
            }
        } catch (e) {
            setScanStatus('not_found');
        }
    };

    // ربط البطاقة بالطالب
    const bindCard = async () => {
        if (!selectedStudent || !scannedUid) return;
        setBinding(true);
        setBindResult(null);
        try {
            const res = await fetch('/api/nfc', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ studentId: selectedStudent.id, uid: scannedUid }),
            });
            const data = await res.json();
            if (res.ok) {
                setBindResult({ success: true, message: `✅ تم ربط البطاقة بـ ${selectedStudent.name}` });
                setBoundStudent(selectedStudent);
                setScanStatus('found');
                // تحديث القائمة
                setStudents(prev => prev.map(s =>
                    s.id === selectedStudent.id ? { ...s, nfcUid: scannedUid } : s
                ));
                setBoundCount(prev => prev + 1);
            } else {
                setBindResult({ success: false, message: data.error || 'فشل الربط' });
            }
        } catch (e) {
            setBindResult({ success: false, message: 'خطأ في الاتصال' });
        } finally {
            setBinding(false);
        }
    };

    // إلغاء ربط بطاقة
    const unbindCard = async (studentId) => {
        try {
            await fetch(`/api/nfc?studentId=${studentId}`, { method: 'DELETE' });
            setStudents(prev => prev.map(s =>
                s.id === studentId ? { ...s, nfcUid: null } : s
            ));
            setBoundCount(prev => prev - 1);
            if (boundStudent?.id === studentId) {
                setBoundStudent(null);
                setScanStatus('not_found');
            }
        } catch (e) {
            console.error(e);
        }
    };

    const filteredStudents = students.filter(s =>
        s.name.includes(search) || (s.halaqa?.name || '').includes(search)
    );

    if (!mounted || !user) return <LoadingScreen message="جاري التحميل..." />;

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-noto" dir="rtl">
            <Navbar userType={user.role?.toLowerCase()} userName="ربط بطاقات NFC" />

            <div className="max-w-5xl mx-auto pt-28 px-4 pb-20">
                <BackButton text="رجوع" className="mb-6" />

                {/* رأس الصفحة */}
                <div className="bg-gradient-to-br from-indigo-600 to-violet-700 text-white p-8 rounded-[2rem] shadow-xl mb-8">
                    <div className="flex justify-between items-start flex-wrap gap-4">
                        <div>
                            <h1 className="text-3xl font-black mb-1">ربط بطاقات NFC 🏷️</h1>
                            <p className="opacity-85 font-medium">امسح البطاقة بالجوال ثم اختر الطالب لربطها</p>
                        </div>
                        <div className="flex gap-4">
                            <div className="bg-white/10 rounded-2xl px-6 py-3 text-center">
                                <div className="text-3xl font-black">{boundCount}</div>
                                <div className="text-xs opacity-75 mt-1">بطاقة مربوطة</div>
                            </div>
                            <div className="bg-white/10 rounded-2xl px-6 py-3 text-center">
                                <div className="text-3xl font-black">{students.length - boundCount}</div>
                                <div className="text-xs opacity-75 mt-1">بدون بطاقة</div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                    {/* === قسم المسح === */}
                    <div className="flex flex-col gap-4">

                        {/* منطقة المسح */}
                        <div
                            onClick={focusScanInput}
                            className="bg-white dark:bg-slate-900 rounded-[1.5rem] border-2 border-dashed border-slate-200 dark:border-slate-700 p-8 flex flex-col items-center gap-4 cursor-pointer hover:border-indigo-400 transition-all"
                        >
                            <div className={`w-24 h-24 rounded-full flex items-center justify-center text-5xl shadow-lg transition-all ${
                                scanStatus === 'idle' ? 'bg-slate-100 dark:bg-slate-800 animate-pulse' :
                                scanStatus === 'scanning' ? 'bg-indigo-100 dark:bg-indigo-900/40 animate-spin' :
                                scanStatus === 'found' ? 'bg-emerald-100 dark:bg-emerald-900/40' :
                                'bg-amber-100 dark:bg-amber-900/40'
                            }`}>
                                {scanStatus === 'idle' && '📱'}
                                {scanStatus === 'scanning' && '🔄'}
                                {scanStatus === 'found' && '✅'}
                                {scanStatus === 'not_found' && '🆕'}
                            </div>

                            <div className="text-center">
                                {scanStatus === 'idle' && (
                                    <>
                                        <p className="font-black text-slate-700 dark:text-slate-200 text-lg">اضغط هنا وامسح البطاقة</p>
                                        <p className="text-slate-400 text-sm mt-1">ضع البطاقة على الجوال أو اكتب الـ UID يدوياً</p>
                                    </>
                                )}
                                {scanStatus === 'found' && boundStudent && (
                                    <>
                                        <p className="font-black text-emerald-600 text-lg">بطاقة مربوطة</p>
                                        <p className="text-slate-700 dark:text-slate-200 font-bold mt-1">{boundStudent.name}</p>
                                        <p className="text-slate-400 text-xs mt-0.5">{boundStudent.halaqa?.name}</p>
                                    </>
                                )}
                                {scanStatus === 'not_found' && (
                                    <>
                                        <p className="font-black text-amber-600 text-lg">بطاقة جديدة</p>
                                        <p className="text-slate-400 text-sm mt-1">اختر طالباً من القائمة لربطها</p>
                                    </>
                                )}
                            </div>

                            {/* حقل المسح المخفي */}
                            <input
                                ref={scanInputRef}
                                value={scanInput}
                                onChange={e => setScanInput(e.target.value)}
                                onKeyDown={handleScanKeyDown}
                                className="opacity-0 absolute w-0 h-0"
                                tabIndex={0}
                                autoComplete="off"
                            />
                        </div>

                        {/* إدخال يدوي */}
                        <div className="bg-white dark:bg-slate-900 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 p-4 flex gap-2">
                            <input
                                type="text"
                                placeholder="أو أدخل UID يدوياً..."
                                className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm font-bold outline-none focus:border-indigo-500 dark:text-white placeholder:text-slate-400 uppercase"
                                onKeyDown={e => {
                                    if (e.key === 'Enter' && e.target.value.trim()) {
                                        processUid(e.target.value.trim().toUpperCase());
                                        e.target.value = '';
                                    }
                                }}
                            />
                            <button
                                onClick={e => {
                                    const inp = e.target.previousSibling;
                                    if (inp.value.trim()) {
                                        processUid(inp.value.trim().toUpperCase());
                                        inp.value = '';
                                    }
                                }}
                                className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors text-sm"
                            >
                                بحث
                            </button>
                        </div>

                        {/* الـ UID الممسوح */}
                        {scannedUid && (
                            <div className="bg-white dark:bg-slate-900 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 p-4">
                                <p className="text-xs text-slate-400 font-bold mb-1">الـ UID الممسوح:</p>
                                <code className="text-indigo-600 dark:text-indigo-400 font-black text-sm tracking-wider">{scannedUid}</code>
                            </div>
                        )}

                        {/* زر الربط */}
                        {scanStatus === 'not_found' && selectedStudent && (
                            <button
                                onClick={bindCard}
                                disabled={binding}
                                className="w-full py-4 bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-black text-lg rounded-[1.5rem] shadow-lg hover:shadow-indigo-200 hover:scale-[1.02] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {binding ? 'جاري الربط...' : `🔗 ربط البطاقة بـ ${selectedStudent.name}`}
                            </button>
                        )}

                        {/* إلغاء ربط */}
                        {scanStatus === 'found' && boundStudent && (
                            <button
                                onClick={() => unbindCard(boundStudent.id)}
                                className="w-full py-3 bg-rose-50 dark:bg-rose-900/20 text-rose-600 border border-rose-200 dark:border-rose-800 font-bold rounded-[1.5rem] hover:bg-rose-100 transition-colors"
                            >
                                ❌ إلغاء ربط البطاقة عن {boundStudent.name}
                            </button>
                        )}

                        {/* نتيجة الربط */}
                        {bindResult && (
                            <div className={`p-4 rounded-2xl font-bold text-center ${bindResult.success ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800' : 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 border border-rose-200 dark:border-rose-800'}`}>
                                {bindResult.message}
                            </div>
                        )}
                    </div>

                    {/* === قائمة الطلاب === */}
                    <div className="bg-white dark:bg-slate-900 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 overflow-hidden flex flex-col">
                        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
                            <input
                                type="text"
                                placeholder="🔍 ابحث عن طالب..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm font-bold outline-none focus:border-indigo-500 dark:text-white placeholder:text-slate-400"
                            />
                        </div>

                        <div className="overflow-y-auto flex-1" style={{ maxHeight: '500px' }}>
                            {loadingStudents ? (
                                <div className="p-8 text-center text-slate-400 font-bold animate-pulse">جاري تحميل الطلاب...</div>
                            ) : (
                                filteredStudents.map(student => {
                                    const isSelected = selectedStudent?.id === student.id;
                                    const hasBound = !!student.nfcUid;
                                    return (
                                        <div
                                            key={student.id}
                                            onClick={() => {
                                                if (scanStatus === 'not_found') {
                                                    setSelectedStudent(isSelected ? null : student);
                                                }
                                            }}
                                            role="button"
                                            className={`w-full flex items-center gap-3 p-4 border-b border-slate-50 dark:border-slate-800 text-right transition-all ${
                                                isSelected ? 'bg-indigo-50 dark:bg-indigo-900/30 border-r-4 border-r-indigo-500' :
                                                'hover:bg-slate-50 dark:hover:bg-slate-800'
                                            } ${scanStatus !== 'not_found' ? 'cursor-default' : 'cursor-pointer'}`}
                                        >
                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0 ${
                                                hasBound ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400' :
                                                'bg-slate-100 text-slate-400 dark:bg-slate-800'
                                            }`}>
                                                {hasBound ? '🏷️' : '○'}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-bold text-sm text-slate-800 dark:text-white truncate">{student.name}</p>
                                                <p className="text-[11px] text-slate-400">{student.halaqa?.name || 'بدون حلقة'}</p>
                                                {hasBound && (
                                                    <div className="flex items-center gap-2 mt-0.5">
                                                        <code className="text-[10px] text-indigo-400">{student.nfcUid}</code>
                                                        <button
                                                            onClick={e => { e.stopPropagation(); unbindCard(student.id); }}
                                                            className="text-[10px] text-rose-400 hover:text-rose-600 font-bold"
                                                        >
                                                            إلغاء
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                            {isSelected && (
                                                <span className="text-indigo-600 font-black text-sm">✓</span>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
