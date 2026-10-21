'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import MoeenExamCertificate from '../../../components/MoeenExamCertificate';
import { formatHijri } from '../../../utils/dateUtils';

export default function VerifyExamPage() {
    const { id } = useParams();
    const [exam, setExam] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showFullCert, setShowFullCert] = useState(false);

    useEffect(() => {
        if (!id) return;
        const fetchExam = async () => {
            try {
                const res = await fetch(`/api/quran-exams/${id}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.status !== 'APPROVED') {
                        setError('هذا الاختبار لم يتم اعتماده رسمياً بعد.');
                    } else {
                        setExam(data);
                    }
                } else {
                    setError('لم يتم العثور على وثيقة مسجلة بهذا الرقم في منصة مُعِين.');
                }
            } catch (err) {
                console.error(err);
                setError('حدث خطأ أثناء محاولة التحقق من صحة الوثيقة.');
            } finally {
                setLoading(false);
            }
        };
        fetchExam();
    }, [id]);

    const handlePrint = () => {
        window.print();
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center p-4 font-noto" dir="rtl">
                <div className="w-16 h-16 border-4 border-[#0f345c] border-t-transparent rounded-full animate-spin mb-4" />
                <p className="text-slate-600 font-bold">جاري التحقق من صحة الوثيقة في سجلات منصة مُعِين...</p>
            </div>
        );
    }

    if (error || !exam) {
        return (
            <div className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center p-4 font-noto" dir="rtl">
                <div className="max-w-md w-full bg-white rounded-3xl p-8 text-center shadow-xl border border-rose-100">
                    <div className="w-20 h-20 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                        ⚠️
                    </div>
                    <h1 className="text-2xl font-black text-slate-800 mb-2">تعذر التحقق من الوثيقة</h1>
                    <p className="text-slate-600 text-sm leading-relaxed mb-6">{error || 'البيانات غير متوفرة'}</p>
                    <a
                        href="/"
                        className="inline-block py-3 px-6 bg-[#0f345c] text-white rounded-xl font-bold text-sm hover:bg-[#15467c] transition-all"
                    >
                        العودة للرئيسية
                    </a>
                </div>
            </div>
        );
    }

    const studentName = exam.student?.name || 'الطالب';
    const halaqaName = exam.student?.halaqa?.name ? `حلقة ${exam.student.halaqa.name}` : 'الحلقة';
    const mosqueName = exam.student?.halaqa?.mosque?.name ? `مسجد ${exam.student.halaqa.mosque.name}` : 'المسجد';
    const branchName = exam.branchName || exam.branch?.name || '';
    const examinerName = exam.examiner?.name || 'معلم الحلقة';
    const score = Number((exam.finalScore ?? 0).toFixed(2));
    const certRefNumber = `MOEEN-${String(exam.id).padStart(6, '0')}`;

    const examDateObj = exam.examDate ? new Date(exam.examDate) : new Date(exam.createdAt || Date.now());
    const examDateHijri = formatHijri(examDateObj, 'numeric');

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-noto py-8 px-4" dir="rtl">
            {/* Print Styles */}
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

            <div className="max-w-4xl mx-auto space-y-6">

                {/* Brand Header */}
                <div className="text-center space-y-2 print:hidden">
                    <div className="inline-flex items-center gap-3 bg-white dark:bg-slate-900 px-5 py-2.5 rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800">
                        <img src="/logo.svg" alt="شعار منصة معين" className="w-8 h-8 object-contain" />
                        <span className="font-amiri text-lg font-black text-[#0f345c] dark:text-sky-300">
                            مَنَصَّةُ مُعِين التَّعْلِيمِيَّة
                        </span>
                        <span className="text-xs text-slate-400 font-bold">•</span>
                        <span className="text-xs text-[#8c6b23] font-bold">بوابة التحقق الإلكتروني</span>
                    </div>
                </div>

                {/* Verification Success Banner */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 shadow-xl border border-emerald-100 dark:border-emerald-900/40 relative overflow-hidden print:hidden">
                    <div className="absolute top-0 right-0 left-0 h-2 bg-gradient-to-r from-emerald-500 via-teal-400 to-[#b88930]" />

                    <div className="flex flex-col md:flex-row items-center md:items-start gap-5 text-center md:text-right">
                        <div className="w-20 h-20 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 rounded-3xl flex items-center justify-center text-4xl shrink-0 shadow-inner">
                            ✓
                        </div>

                        <div className="flex-1 space-y-2">
                            <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-100/80 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 rounded-full text-xs font-black">
                                <span>وثيقة رسمية معتمدة ومسجلة</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-black text-slate-800 dark:text-white">
                                شهادة إتمام واجتياز اختبار قرآني
                            </h1>
                            <p className="text-slate-500 text-sm leading-relaxed">
                                تشهد مَنَصَّةُ مُعِين التَّعْلِيمِيَّة بصحة وسلامة البيانات الواردة في هذه الشهادة واجتياز الطالب للاختبار وفق المعايير المعتمدة.
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row md:flex-col gap-2 w-full md:w-auto">
                            <button
                                onClick={() => setShowFullCert(!showFullCert)}
                                className="py-2.5 px-4 bg-[#0f345c] hover:bg-[#15467c] text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer"
                            >
                                <span>{showFullCert ? 'إخفاء معاينة الشهادة' : 'معاينة الشهادة الكاملة 📜'}</span>
                            </button>
                            <button
                                onClick={handlePrint}
                                className="py-2.5 px-4 bg-[#b88930] hover:bg-[#9a7122] text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer"
                            >
                                <span>طباعة الشهادة (A4) 🖨️</span>
                            </button>
                        </div>
                    </div>

                    {/* Quick Metadata Details Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200/50 dark:border-slate-700/50">
                            <div className="text-[11px] text-slate-500 font-bold mb-1">اسم الطالب</div>
                            <div className="text-sm font-black text-slate-800 dark:text-white">{studentName}</div>
                        </div>

                        <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200/50 dark:border-slate-700/50">
                            <div className="text-[11px] text-slate-500 font-bold mb-1">فرع الاختبار</div>
                            <div className="text-sm font-black text-[#b88930]">{branchName}</div>
                        </div>

                        <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200/50 dark:border-slate-700/50">
                            <div className="text-[11px] text-slate-500 font-bold mb-1">الدرجة النهائية</div>
                            <div className="text-base font-black text-emerald-600 dark:text-emerald-400 font-mono">
                                {score} <span className="text-xs text-slate-400">/ 100</span>
                            </div>
                        </div>

                        <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200/50 dark:border-slate-700/50">
                            <div className="text-[11px] text-slate-500 font-bold mb-1">رقم القيد والتسجيل</div>
                            <div className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">{certRefNumber}</div>
                        </div>
                    </div>

                    {/* Secondary Details: Halaqa, Mosque, Teacher, Date */}
                    <div className="mt-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-2">
                        <span>{halaqaName} • {mosqueName}</span>
                        <span>المعلم الممتحن: أ. {examinerName}</span>
                        <span>تاريخ الاختبار: {examDateHijri} هـ</span>
                    </div>
                </div>

                {/* Printable Certificate View */}
                <div className={`${showFullCert ? 'block' : 'hidden md:block print:block'}`}>
                    <div className="text-center mb-3 text-xs text-slate-500 font-bold print:hidden">
                        معاينة الشهادة كما تطبع على ورق A4 عرضي:
                    </div>
                    <MoeenExamCertificate exam={exam} />
                </div>

            </div>
        </div>
    );
}
