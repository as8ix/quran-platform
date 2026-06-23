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
    
    // Scoped merged Halaqa states
    const [primaryHalaqaId, setPrimaryHalaqaId] = useState(null);
    const [mergedHalaqaName, setMergedHalaqaName] = useState(null);
    const [printScope, setPrintScope] = useState('all'); // 'all' | 'my' | 'other'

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
        if (halaqaId) {
            fetchHalaqaInfo(parseInt(halaqaId));
        }

        return () => {
            // Restore dark mode on unmount if it was active
            if (hadDark) {
                html.classList.add('dark');
            }
        };
    }, []);

    const fetchHalaqaInfo = async (hId) => {
        try {
            const res = await fetch(`/api/halaqas?id=${hId}`);
            if (res.ok) {
                const data = await res.json();
                if (data.length > 0) {
                    const h = data[0];
                    setPrimaryHalaqaId(h.id);
                    const mergeName = h.mergedWith?.name || h.mergedPartner?.name || null;
                    setMergedHalaqaName(mergeName);
                }
            }
        } catch (e) {
            console.error(e);
        }
    };

    const fetchStudents = async (halaqaId) => {
        try {
            const user = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}') : {};
            let url = '/api/students';
            if (halaqaId) {
                url = `/api/students?halaqaId=${halaqaId}`;
            } else if (user.role === 'TEACHER' && user.id) {
                url = `/api/students?teacherId=${user.id}`;
            }
            
            const res = await fetch(url);
            if (res.ok) {
                const allStudents = await res.json();
                let filtered = allStudents;
                
                if (!halaqaId) {
                    // Fallback to the old name if no ID provided (for safety)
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
    const displayedStudents = students.filter(student => {
        if (!primaryHalaqaId || !mergedHalaqaName) return true;
        if (printScope === 'all') return true;
        return printScope === 'my' 
            ? student.halaqaId === primaryHalaqaId 
            : student.halaqaId !== primaryHalaqaId;
    });

    const studentPages = chunkArray(displayedStudents, 9);

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 rtl font-noto" dir="rtl">
            <div className="no-print">
                <Navbar userType={user.role?.toLowerCase() || 'teacher'} userName="طباعة البطاقات" />
                <div className="max-w-4xl mx-auto pt-28 px-4 mb-6">
                    <BackButton text="رجوع" className="mb-4" />
                    <div className="bg-emerald-600 text-white p-8 rounded-[2rem] shadow-xl flex justify-between items-center">
                        <div>
                            <h1 className="text-3xl font-black mb-2">بطاقات الطلاب الذكية 💳</h1>
                            <p className="font-bold opacity-90">جاهزة للطباعة والقص واستخدامها في نظام النقاط</p>
                        </div>
                        <div className="flex gap-4">
                            <button 
                                onClick={() => window.print()}
                                className="bg-white text-emerald-600 px-6 py-3 rounded-xl font-black shadow-lg hover:scale-105 transition-all flex items-center gap-2"
                            >
                                <span>🖨️</span> ابدأ الطباعة
                            </button>
                        </div>
                    </div>

                    {mergedHalaqaName && (
                        <div className="flex bg-slate-200/60 p-1 rounded-2xl border border-slate-300/50 text-xs mt-6 max-w-lg mx-auto">
                            <button 
                                onClick={() => setPrintScope('all')}
                                className={`flex-1 py-3 rounded-xl font-black transition-all ${printScope === 'all' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                🗂️ الكل ({students.length})
                            </button>
                            <button 
                                onClick={() => setPrintScope('my')}
                                className={`flex-1 py-3 rounded-xl font-black transition-all ${printScope === 'my' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                👥 طلابي ({students.filter(s => s.halaqaId === primaryHalaqaId).length})
                            </button>
                            <button 
                                onClick={() => setPrintScope('other')}
                                className={`flex-1 py-3 rounded-xl font-black transition-all ${printScope === 'other' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                👥 طلاب حلقة {mergedHalaqaName} ({students.filter(s => s.halaqaId !== primaryHalaqaId).length})
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <main className="max-w-6xl mx-auto px-4 pb-20 print:p-0">
                {studentPages.map((pageStudents, pageIndex) => (
                    <div key={pageIndex} className="print-page grid-container grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print:gap-x-[0.5cm] print:gap-y-[0.5cm] mb-8 print:mb-0">
                        {pageStudents.map(student => (
                            <div key={student.id} className="card-container relative overflow-hidden bg-white border border-slate-200 rounded-2xl shadow-sm print:shadow-none">
                                {/* Card Header */}
                                <div className="bg-slate-900 p-2 flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-7 h-7 flex items-center justify-center flex-shrink-0">
                                            <img src="/logo.svg" className="max-w-full max-h-full object-contain" alt="logo" />
                                        </div>
                                        <div className="h-4 flex items-center">
                                            <img src="/logo-text-dark.png" className="h-full object-contain" alt="logo-text" />
                                        </div>
                                    </div>
                                    <div className="text-emerald-400 font-black text-[9px] uppercase tracking-tighter">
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
