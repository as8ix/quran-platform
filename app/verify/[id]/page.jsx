'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import Link from 'next/link';

function VerifyInvoiceContent() {
    const searchParams = useSearchParams();
    const params = useParams();
    const token = searchParams.get('token');
    const invoiceId = params?.id;

    const [invoiceData, setInvoiceData] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!token) {
            setError('رابط غير صالح. يرجى مسح رمز الاستجابة السريعة (QR) من الفاتورة مباشرة.');
            return;
        }

        const validateToken = async () => {
            try {
                const res = await fetch('/api/verify/validate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token, invoiceId })
                });

                const json = await res.json();
                
                if (res.ok) {
                    setInvoiceData(json.data);
                } else {
                    setError(json.error || 'فشل التحقق من السند');
                }
            } catch (e) {
                console.error('Error validating token', e);
                setError('تعذر الاتصال بخادم التحقق.');
            }
        };

        validateToken();
    }, [token, invoiceId]);

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 font-noto" dir="rtl">
            <div className="max-w-md w-full bg-white rounded-[2rem] shadow-xl border border-slate-100 p-8 overflow-hidden relative">
                
                {/* Header */}
                <div className="text-center mb-8 border-b-2 border-slate-100 pb-6">
                    <div className="flex flex-col items-center justify-center mb-4">
                        <img src="/logo.svg" alt="شعار منصة معين" className="w-20 h-20 mb-3 object-contain" />
                        <img src="/logo-text.png" alt="منصة معين" className="h-12 object-contain" />
                    </div>
                    <div className="text-sm font-bold text-slate-400 uppercase tracking-widest">نظام التحقق الإلكتروني</div>
                </div>

                {error ? (
                    <div className="text-center py-8">
                        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">
                            ❌
                        </div>
                        <h2 className="text-lg font-bold text-slate-800 mb-2">فشل التحقق</h2>
                        <p className="text-sm text-slate-500">{error}</p>
                    </div>
                ) : !invoiceData ? (
                    <div className="text-center py-8 text-slate-500 font-bold">
                        جاري التحقق...
                    </div>
                ) : (
                    <div className="animate-fade-in">
                        <div className="flex flex-col items-center text-center mb-6">
                            <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center text-4xl mb-4 shadow-inner">
                                ✅
                            </div>
                            <h2 className="text-2xl font-black text-slate-800">فاتورة صحيحة</h2>
                            <p className="text-sm font-bold text-emerald-600 mt-1">تم التحقق بنجاح من صحة السند</p>
                        </div>

                        <div className="space-y-4 bg-slate-50 rounded-2xl p-5 border border-slate-100 mb-6">
                            <div className="flex justify-between items-center border-b border-slate-200/60 pb-3">
                                <span className="text-xs font-bold text-slate-500">رقم الفاتورة</span>
                                <span className="font-mono font-bold text-slate-800 text-sm">{invoiceData.id}</span>
                            </div>
                            <div className="flex justify-between items-center border-b border-slate-200/60 pb-3">
                                <span className="text-xs font-bold text-slate-500">الجهة / المسجد</span>
                                <span className="font-bold text-slate-800 text-sm">🕌 {invoiceData.mosque}</span>
                            </div>
                            <div className="flex justify-between items-center border-b border-slate-200/60 pb-3">
                                <span className="text-xs font-bold text-slate-500">تاريخ الإصدار</span>
                                <span className="font-bold text-slate-800 text-sm">{invoiceData.date}</span>
                            </div>
                            <div className="flex justify-between items-center border-b border-slate-200/60 pb-3">
                                <span className="text-xs font-bold text-slate-500">الخدمة (الباقة)</span>
                                <span className="font-bold text-slate-800 text-sm">
                                    {invoiceData.plan === 'Basic' ? 'الباقة الأساسية' : 
                                     invoiceData.plan === 'Advanced' ? 'الباقة المتقدمة' : 
                                     invoiceData.plan === 'Premium' ? 'الباقة الاحترافية' : 
                                     invoiceData.plan === 'Enterprise' ? 'باقة المؤسسات' : invoiceData.plan}
                                </span>
                            </div>
                            <div className="flex justify-between items-center border-b border-slate-200/60 pb-3">
                                <span className="text-xs font-bold text-slate-500">المبلغ المدفوع</span>
                                <span className="font-black text-blue-600 text-lg">{invoiceData.amount} ر.س</span>
                            </div>
                            <div className="flex justify-between items-center pt-1">
                                <span className="text-xs font-bold text-slate-500">حالة الدفع</span>
                                <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-bold">
                                    {invoiceData.status === 'PAID' ? 'مدفوعة بالكامل' : invoiceData.status}
                                </span>
                            </div>
                        </div>

                        {/* Display QR Code for Reference */}
                        <div className="flex flex-col items-center justify-center border-t border-slate-100 pt-6 mt-6">
                            <div className="text-xs font-bold text-slate-400 mb-3">رمز الفاتورة المرجعي</div>
                            <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
                                <QRCodeSVG
                                    value={typeof window !== 'undefined' ? window.location.href : ''}
                                    size={100}
                                    bgColor="#ffffff"
                                    fgColor="#0f172a"
                                    level="M"
                                    includeMargin={true}
                                />
                            </div>
                        </div>
                        <div className="flex gap-4 mt-8 no-print">
                            <button 
                                onClick={() => window.print()}
                                className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg flex items-center justify-center gap-2"
                            >
                                <span>🖨️</span> حفظ بصيغة PDF / طباعة
                            </button>
                        </div>
                    </div>
                )}

                {/* Footer */}
                <div className="text-center mt-8 pt-6 border-t border-slate-100 no-print">
                    <Link href="/" className="text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors">
                        العودة إلى منصة معين
                    </Link>
                </div>
            </div>
        </div>
    );
}

export default function VerifyInvoicePage() {
    return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center font-bold text-slate-500 font-noto">جاري التحقق...</div>}>
            <VerifyInvoiceContent />
        </Suspense>
    );
}
