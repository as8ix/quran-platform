'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import Navbar from '../../../components/Navbar';
import { useTheme } from '../../../components/ThemeProvider';
import LoadingScreen from '../../../components/LoadingScreen';
import BackButton from '../../../components/BackButton';

export default function PrintCardsPage() {
    const router = useRouter();
    const { mounted } = useTheme();
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [cardColor, setCardColor] = useState('bg-slate-900');
    const [showNfcGuide, setShowNfcGuide] = useState(false);

    const CARD_COLORS = [
        { id: 'slate', class: 'bg-slate-900', label: 'أسود داكن' },
        { id: 'emerald', class: 'bg-emerald-600', label: 'أخضر زمردي' },
        { id: 'indigo', class: 'bg-indigo-600', label: 'أزرق نيلي' },
        { id: 'rose', class: 'bg-rose-600', label: 'أحمر وردي' },
        { id: 'amber', class: 'bg-amber-500', label: 'أصفر كهرماني' },
        { id: 'sky', class: 'bg-sky-600', label: 'أزرق سماوي' },
    ];

    useEffect(() => {
        // Force light mode on this page
        const html = document.documentElement;
        const hadDark = html.classList.contains('dark');
        if (hadDark) {
            html.classList.remove('dark');
        }

        const params = new URLSearchParams(window.location.search);
        const halaqaId = params.get('halaqaId');
        fetchStudents(halaqaId);

        return () => {
            // Restore dark mode on unmount if it was active
            if (hadDark) {
                html.classList.add('dark');
            }
        };
    }, []);

    const fetchStudents = async (halaqaId) => {
        try {
            const url = halaqaId ? `/api/students?halaqaId=${halaqaId}` : '/api/students';
            const res = await fetch(url);
            if (res.ok) {
                const allStudents = await res.json();
                let filtered = allStudents;
                
                if (halaqaId) {
                    filtered = allStudents.filter(s => s.halaqaId === parseInt(halaqaId));
                } else {
                    filtered = allStudents.filter(s => s.halaqa?.name === 'حلقة التجربة الصيفية');
                }
                
                setStudents(filtered);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    if (!mounted || loading) return <LoadingScreen message="جاري تجهيز البطاقات..." />;

    const user = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}') : {};

    // Chunk students into pages of exactly 9 cards (3x3 grid)
    const chunkArray = (arr, size) => {
        return Array.from({ length: Math.ceil(arr.length / size) }, (v, i) =>
            arr.slice(i * size, i * size + size)
        );
    };
    const studentPages = chunkArray(students, 9);

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 rtl font-noto" dir="rtl">
            {showNfcGuide && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 no-print" onClick={() => setShowNfcGuide(false)}>
                    <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl border border-slate-100" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                                <span className="text-indigo-500">ℹ️</span> كيف أربط الـ NFC مع البطاقة؟
                            </h2>
                            <button onClick={() => setShowNfcGuide(false)} className="text-slate-400 hover:text-rose-500 bg-slate-100 hover:bg-rose-50 rounded-full w-8 h-8 flex items-center justify-center font-bold transition-all">✕</button>
                        </div>
                        
                        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 font-medium">
                            <div className="bg-amber-50 text-amber-800 p-4 rounded-xl border border-amber-200">
                                <span className="font-black text-base block mb-2">💡 الطريقة الأسهل (بدون تطبيقات خارجية):</span>
                                <ol className="list-decimal list-inside space-y-1.5">
                                    <li>اضغط على زر <strong>🏷️ ربط البطاقات</strong> في الأعلى لفتح صفحة الربط.</li>
                                    <li>مرر البطاقة الفارغة خلف جوالك ليقرأها النظام.</li>
                                    <li>اختر اسم الطالب من القائمة واضغط "ربط". (انتهى!)</li>
                                </ol>
                            </div>
                            
                            <div className="bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-xl border border-indigo-100 dark:border-indigo-800/50">
                                <h3 className="font-black text-indigo-700 dark:text-indigo-400 mb-3 text-base">⚙️ الطريقة الثانية (تطبيق NFC Tools):</h3>
                                <ol className="list-decimal list-inside space-y-2">
                                    <li>حمّل تطبيق <strong>NFC Tools</strong> من المتجر وافتحه.</li>
                                    <li>في هذه الصفحة، اضغط على زر <strong>🔗 رابط NFC Tools</strong> تحت بطاقة الطالب لنسخه.</li>
                                    <li>في التطبيق، اذهب إلى تبويب <strong>كتابة (Write)</strong> ثم <strong>إضافة سجل (Add a record)</strong>.</li>
                                    <li>اختر <strong>رابط (URL / URI)</strong> والصق الرابط الذي نسخته.</li>
                                    <li>اضغط موافق (OK) في الأعلى، ثم اضغط على زر <strong>كتابة (Write)</strong>.</li>
                                    <li>مرر البطاقة الفارغة خلف جوالك حتى تسمع النغمة ورسالة <strong>اكتملت الكتابة!</strong></li>
                                </ol>
                            </div>
                        </div>
                        <div className="mt-6">
                            <button onClick={() => setShowNfcGuide(false)} className="w-full py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-colors">
                                حسناً، فهمت
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <div className="no-print">
                <Navbar userType={user.role?.toLowerCase() || 'supervisor'} userName="طباعة البطاقات" />
                <div className="max-w-4xl mx-auto pt-28 px-4 mb-6">
                    <BackButton text="رجوع" className="mb-4" />
                    <div className="bg-emerald-600 text-white p-8 rounded-[2rem] shadow-xl flex justify-between items-center flex-col md:flex-row gap-6 text-center md:text-right">
                        <div className="w-full">
                            <h1 className="text-2xl md:text-3xl font-black mb-2 flex items-center justify-center md:justify-start gap-2">
                                بطاقات الطلاب الذكية 💳
                                <button onClick={() => setShowNfcGuide(true)} className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-sm transition-colors cursor-pointer border border-white/10" title="كيف أربط البطاقات؟">ℹ️</button>
                            </h1>
                            <p className="font-bold opacity-90">جاهزة للطباعة والقص واستخدامها في نظام النقاط</p>
                        </div>
                        <div className="flex flex-col gap-3 w-full md:w-auto">
                            <div className="flex items-center gap-3 bg-black/10 px-4 py-2.5 rounded-xl justify-center sm:justify-start">
                                <span className="text-sm font-bold opacity-90 whitespace-nowrap">اختر لون البطاقة:</span>
                                <div className="flex gap-1.5 flex-wrap">
                                    {CARD_COLORS.map(color => (
                                        <button
                                            key={color.id}
                                            onClick={() => setCardColor(color.class)}
                                            title={color.label}
                                            className={`w-7 h-7 rounded-full border-2 transition-all ${color.class} ${cardColor === color.class ? 'border-white scale-110 shadow-md' : 'border-transparent opacity-60 hover:opacity-100'}`}
                                        />
                                    ))}
                                </div>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-3">
                                <button 
                                    onClick={() => router.push('/nfc/bind')}
                                    className="bg-slate-900 text-white px-5 py-2.5 rounded-xl font-black shadow-lg hover:bg-slate-800 transition-all flex items-center justify-center gap-2 flex-1"
                                >
                                    <span>🏷️</span> ربط البطاقات
                                </button>
                                <button 
                                    onClick={() => window.print()}
                                    className="bg-white text-emerald-600 px-5 py-2.5 rounded-xl font-black shadow-lg hover:bg-emerald-50 transition-all flex items-center justify-center gap-2 flex-1"
                                >
                                    <span>🖨️</span> طباعة
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <main className="max-w-6xl mx-auto px-4 pb-20 print:p-0">
                {studentPages.map((pageStudents, pageIndex) => (
                    <div key={pageIndex} className="print-page grid-container grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print:gap-x-[0.5cm] print:gap-y-[0.5cm] mb-8 print:mb-0">
                        {pageStudents.map(student => (
                            <div key={student.id} className="card-container relative overflow-hidden bg-white border border-slate-200 rounded-2xl shadow-sm print:shadow-none">
                                {/* Card Header */}
                                <div className={`${cardColor} p-2 flex items-center justify-between`}>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-7 h-7 flex items-center justify-center flex-shrink-0">
                                            <img src="/logo.svg" decoding="async" className="max-w-full max-h-full object-contain" alt="logo" />
                                        </div>
                                        <div className="h-4 flex items-center">
                                            <img src="/logo-text-dark.png" className="h-full object-contain" alt="logo-text" />
                                        </div>
                                    </div>
                                    <div className="text-white font-black text-[9px] uppercase tracking-tighter">
                                        بطاقة الطالب
                                    </div>
                                </div>

                                {/* Card Body */}
                                <div className="p-3 flex-1 flex flex-col items-center justify-center text-center">
                                    {student.halaqa?.logo ? (
                                        <div className="w-16 h-16 flex items-center justify-center mb-1">
                                            <img 
                                                src={student.halaqa.logo} 
                                                decoding="async"
                                                className="max-w-full max-h-full object-contain rounded-xl transform scale-110" 
                                                alt="halaqa-logo" 
                                            />
                                        </div>
                                    ) : (
                                        <div className="w-16 h-16 mb-1"></div>
                                    )}
                                    <h3 className="text-sm font-black text-slate-800 mb-0.5">{student.name}</h3>
                                    <p className="text-[8px] font-bold text-slate-400 mb-0.5">الحلقة: {student.halaqa?.name}</p>

                                    <div className="p-2 bg-white rounded-2xl shadow-inner border border-slate-50 mb-2">
                                        <QRCodeSVG value={student.id.toString()} size={85} level="H" includeMargin={true} />
                                    </div>

                                    <div className="flex items-center justify-between w-full mt-1 px-1">
                                        <div className="text-[6px] font-black text-slate-300">#STU-{student.id}</div>
                                        <div className="text-[6px] font-black text-emerald-500">
                                            {student.family?.name ? `مجموعة: ${student.family.name}` : ''}
                                        </div>
                                    </div>
                                    
                                    {/* Copy NFC URL Button (Hidden in Print) */}
                                    <button 
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            const baseUrl = window.location.hostname === 'localhost' ? 'https://mue3n.com' : window.location.origin;
                                            const url = `${baseUrl}/nfc?id=${student.id}`;
                                            navigator.clipboard.writeText(url);
                                            
                                            // Temporary feedback
                                            const btn = e.currentTarget;
                                            const originalText = btn.innerHTML;
                                            btn.innerHTML = '✅ تم النسخ';
                                            btn.classList.add('bg-emerald-100', 'text-emerald-700');
                                            setTimeout(() => {
                                                btn.innerHTML = originalText;
                                                btn.classList.remove('bg-emerald-100', 'text-emerald-700');
                                            }, 2000);
                                        }}
                                        className="no-print mt-2 w-full py-1.5 bg-slate-100 hover:bg-indigo-50 text-indigo-600 text-[10px] font-bold rounded-lg border border-slate-200 transition-colors flex items-center justify-center gap-1"
                                    >
                                        <span>🔗</span> رابط NFC Tools
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                ))}
            </main>

            <style jsx>{`
                @media print {
                    @page { 
                        size: A4 portrait;
                        margin: 0;
                    }
                    .no-print { display: none !important; }
                    html, body, body > div { 
                        background: white !important; 
                        margin: 0 !important; 
                        padding: 0 !important; 
                        width: 21cm !important;
                        height: 29.7cm !important;
                        box-sizing: border-box;
                    }
                    main { 
                        width: 21cm !important; 
                        height: 29.7cm !important;
                        margin: 0 !important; 
                        padding: 0 !important;
                        display: block !important;
                        box-sizing: border-box;
                    }
                    .print-page {
                        page-break-after: always;
                        break-after: page;
                        width: 21cm !important;
                        height: 29.7cm !important;
                        display: grid !important;
                        grid-template-columns: 6.2cm 6.2cm 6.2cm !important;
                        grid-template-rows: 8.8cm 8.8cm 8.8cm !important;
                        gap: 0.4cm !important;
                        justify-content: center !important;
                        align-content: center !important;
                        box-sizing: border-box;
                        margin: 0 !important;
                        padding: 0 !important;
                    }
                    .print-page:last-child {
                        page-break-after: avoid;
                        break-after: avoid;
                    }
                    .card-container { 
                        width: 6.2cm !important;
                        height: 8.8cm !important;
                        display: flex;
                        flex-direction: column;
                        border: 1px solid #ddd !important;
                        background: white !important;
                        margin: 0 !important;
                        box-sizing: border-box;
                    }
                }
            `}</style>
        </div>
    );
}
