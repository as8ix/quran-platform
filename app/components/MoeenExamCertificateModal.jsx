'use client';

import React, { useRef } from 'react';
import MoeenExamCertificate from './MoeenExamCertificate';

export default function MoeenExamCertificateModal({ isOpen, onClose, exam }) {
    const certRef = useRef(null);

    if (!isOpen || !exam) return null;

    const handlePrint = () => {
        window.print();
    };

    const handleWhatsAppShare = () => {
        const studentName = exam.student?.name || 'الطالب';
        const branchName = exam.branchName || exam.branch?.name || '';
        const score = exam.finalScore ?? 0;
        const certUrl = typeof window !== 'undefined'
            ? `${window.location.origin}/verify/exam/${exam.id}`
            : `https://mue3n.com/verify/exam/${exam.id}`;

        const text = `🎉 *شهادة إتمام واجتياز اختبار قرآني*\n` +
            `يسر مَنَصَّةُ مُعِين التَّعْلِيمِيَّة تهنئة الطالب المبارك: *${studentName}*\n` +
            `لاجتيازه اختبار: *${branchName}*\n` +
            `بدرجة: *${score} من 100*\n\n` +
            `📜 للاطلاع على الشهادة والتحقق من صحتها إلكترونياً:\n` +
            `${certUrl}`;

        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto"
            dir="rtl"
            onClick={onClose}
        >
            {/* Print-specific style tag injected */}
            <style jsx global>{`
                @media print {
                    @page {
                        size: A4 landscape;
                        margin: 0;
                    }
                    html, body {
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #fff !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    body * {
                        visibility: hidden !important;
                    }
                    #moeen-printable-certificate,
                    #moeen-printable-certificate * {
                        visibility: visible !important;
                    }
                    #moeen-printable-certificate {
                        position: fixed !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100vw !important;
                        height: 100vh !important;
                        max-width: none !important;
                        margin: 0 !important;
                        box-shadow: none !important;
                        border: none !important;
                        border-radius: 0 !important;
                    }
                }
            `}</style>

            <div
                className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-5xl my-auto overflow-hidden flex flex-col border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Modal Toolbar (hidden on print) */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 print:hidden">
                    <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl shrink-0">
                            📜
                        </div>
                        <div>
                            <h2 className="text-lg sm:text-xl font-black text-slate-800 dark:text-white">
                                شهادة إتمام واجتياز الاختبار
                            </h2>
                            <p className="text-xs text-slate-500 font-bold">
                                معتمدة رسمياً وموثقة برمز استجابة سريعة (QR) عبر منصة مُعِين
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Print Button */}
                        <button
                            type="button"
                            onClick={handlePrint}
                            className="py-2.5 px-4 bg-[#0f345c] hover:bg-[#15467c] text-white rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md shadow-[#0f345c]/20 transition-all active:scale-95 cursor-pointer"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                            </svg>
                            <span>طباعة الشهادة (A4 عرضي)</span>
                        </button>

                        {/* WhatsApp Share Button */}
                        <button
                            type="button"
                            onClick={handleWhatsAppShare}
                            className="py-2.5 px-3.5 bg-[#25D366] hover:bg-[#20ba59] text-white rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-md shadow-[#25D366]/20 transition-all active:scale-95 cursor-pointer"
                            title="إرسال لولي الأمر عبر واتساب"
                        >
                            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
                            </svg>
                            <span className="hidden sm:inline">واتساب</span>
                        </button>

                        {/* Close Button */}
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                            title="إغلاق"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Certificate Preview Body */}
                <div className="p-3 sm:p-6 overflow-y-auto max-h-[calc(90vh-90px)] bg-slate-100/70 dark:bg-slate-950/50 flex justify-center items-center">
                    <div ref={certRef} className="w-full">
                        <MoeenExamCertificate exam={exam} />
                    </div>
                </div>
            </div>
        </div>
    );
}
