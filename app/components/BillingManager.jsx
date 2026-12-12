'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Navbar from '@/app/components/Navbar';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';

function formatStandardDate(dateInput) {
  if (!dateInput) return '-';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '-';
  const day = d.getDate();
  const month = d.getMonth() + 1;
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export default function BillingManager({ userType: initialUserType = 'supervisor' }) {
  const [effectiveUserType, setEffectiveUserType] = useState(initialUserType);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('user');
      if (stored) {
        const u = JSON.parse(stored);
        if (u.role === 'TEACHER') setEffectiveUserType('teacher');
        else if (u.role === 'SUPERVISOR') setEffectiveUserType('supervisor');
      }
    } catch (e) {}
  }, []);

  const isTeacher = effectiveUserType === 'teacher';
  const homePath = isTeacher ? '/teacher' : '/supervisor';
  const homeLabel = isTeacher ? 'لوحة المعلم' : 'لوحة المشرف';
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [billingCycle, setBillingCycle] = useState('MONTHLY'); // 'MONTHLY' | 'YEARLY'
  const [selectedPlanForUpgrade, setSelectedPlanForUpgrade] = useState(null);
  const [senderName, setSenderName] = useState('');
  const [senderBank, setSenderBank] = useState('');
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedIban, setCopiedIban] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [secureToken, setSecureToken] = useState(null);

  const handleViewReceiptDoc = async (rec) => {
    const d = new Date(rec.reviewedAt || rec.createdAt);
    const year = d.getFullYear() || 2026;
    const inv = {
      id: `INV-${year}-${String(rec.id).padStart(3, '0')}`,
      mosqueName: data?.mosque?.name || 'جامع الحديقة',
      plan: rec.planRequested,
      billingCycle: rec.billingCycle || 'MONTHLY',
      amount: Number(rec.amount) || 0,
      date: formatStandardDate(d),
      dueDate: formatStandardDate(d),
      status: 'PAID',
      paymentMethod: 'BANK_TRANSFER',
      senderName: rec.senderName || '',
      senderBank: rec.senderBank || '',
    };

    setSelectedInvoice(inv);
    setSecureToken(null);
    try {
      const res = await fetch('/api/verify/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inv),
      });
      if (res.ok) {
        const json = await res.json();
        setSecureToken(json.token);
      }
    } catch (e) {
      console.error('Failed to generate token', e);
    }
  };

  const fetchSubscriptionData = async () => {
    try {
      const res = await fetch('/api/subscription');
      if (!res.ok) throw new Error('فشل تحميل بيانات الاشتراك');
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error(err);
      toast.error('حدث خطأ أثناء تحميل بيانات الاشتراك');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    fetch('/api/subscription')
      .then(res => {
        if (!res.ok) throw new Error('فشل تحميل بيانات الاشتراك');
        return res.json();
      })
      .then(json => {
        if (isMounted) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(err => {
        console.error(err);
        if (isMounted) {
          toast.error('حدث خطأ أثناء تحميل بيانات الاشتراك');
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('الحد الأقصى لحجم الإيصال هو 5 ميجابايت');
      return;
    }

    setReceiptFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setReceiptPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCopyIban = (iban) => {
    navigator.clipboard.writeText(iban);
    setCopiedIban(true);
    toast.success('تم نسخ رقم الآيبان إلى الحافظة');
    setTimeout(() => setCopiedIban(false), 2500);
  };

  const handleSubmitReceipt = async (e) => {
    e.preventDefault();
    if (!selectedPlanForUpgrade) {
      toast.error('يرجى اختيار الباقة المراد الاشتراك بها');
      return;
    }
    if (!receiptPreview) {
      toast.error('يرجى إرفاق صورة إيصال التحويل');
      return;
    }

    const plan = data?.plans?.[selectedPlanForUpgrade];
    const amount = billingCycle === 'YEARLY' ? plan?.yearlyPrice : plan?.monthlyPrice;

    try {
      setSubmitting(true);
      const res = await fetch('/api/subscription', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-client-role': isTeacher ? 'TEACHER' : 'SUPERVISOR',
        },
        body: JSON.stringify({
          planRequested: selectedPlanForUpgrade,
          billingCycle,
          amount,
          receiptUrl: receiptPreview,
          senderName: senderName || (isTeacher ? 'معلم الحلقة' : 'مشرف المجمع'),
          senderBank,
          mosqueId: data?.mosque?.id,
          submittedByRole: isTeacher ? 'TEACHER' : 'SUPERVISOR',
        }),
      });

      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || 'فشل إرسال الإيصال');

      toast.success('تم إرسال إيصال التحويل بنجاح! سيتم اعتماده قريباً');
      setSelectedPlanForUpgrade(null);
      setReceiptFile(null);
      setReceiptPreview(null);
      setSenderName('');
      setSenderBank('');
      fetchSubscriptionData();
    } catch (err) {
      toast.error(err.message || 'حدث خطأ أثناء الإرسال');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400 font-bold">جاري تحميل بيانات الاشتراك والفوترة...</p>
        </div>
      </div>
    );
  }

  const sub = data?.subscription;
  const plans = data?.plans;
  const usage = data?.usage;
  const bank = data?.bankDetails;
  const isPro = sub?.plan === 'PRO';

  // Calculate days remaining
  const daysRemaining = sub?.endDate
    ? Math.max(0, Math.ceil((new Date(sub.endDate) - new Date()) / (1000 * 60 * 60 * 24)))
    : 0;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white transition-colors duration-300 pb-20 print:bg-white print:text-black print:pb-0 print:overflow-visible" dir="rtl">
      {/* Global Print Isolation Styles */}
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body, html {
            background: #ffffff !important;
            color: #000000 !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .no-print, [class*="print:hidden"] {
            display: none !important;
          }
        }
      `}</style>

      <div className="print:hidden">
        <Navbar userType={effectiveUserType} />
      </div>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 print:p-0 print:m-0 print:max-w-none">
        <div className="print:hidden">
          {/* Header Breadcrumb */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 mb-2">
              <Link href={homePath} className="hover:text-emerald-600 transition-colors">
                {homeLabel}
              </Link>
              <span>/</span>
              <span className="text-slate-800 dark:text-slate-200 font-bold">الاشتراك والفوترة</span>
            </div>
            <h1 className="text-3xl font-black font-amiri text-slate-900 dark:text-white">
              {isTeacher ? 'إدارة اشتراك الحلقة 💳' : 'إدارة اشتراك المجمع والترقية 💳'}
            </h1>
          </div>

          <Link
            href={homePath}
            className="self-start sm:self-auto px-5 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm hover:border-emerald-500 transition-colors shadow-sm flex items-center gap-2"
          >
            <span>← العودة لـ {homeLabel}</span>
          </Link>
        </div>

        {/* Current Active Plan Card */}
        <div className="relative overflow-hidden rounded-[2.5rem] bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xl mb-10">
          <div className="absolute top-0 left-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center text-3xl shadow-lg shadow-emerald-500/20">
                {isPro ? '👑' : '🕌'}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                    {sub?.status === 'TRIAL' ? 'فترة تجريبية ⏳' : 'اشتراك نشط ✅'}
                  </span>
                  <span className="text-xs text-slate-400 font-bold">
                    دورة {sub?.billingCycle === 'YEARLY' ? 'سنوية' : 'شهرية'}
                  </span>
                </div>
                <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                  الباقة {sub?.planDetails?.name || sub?.plan}
                </h2>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 text-center min-w-[200px]">
              <div className="text-xs text-slate-400 font-bold mb-1">المتبقي على انتهاء الاشتراك</div>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {daysRemaining} يوم
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                ينتهي في: {sub?.endDate ? formatStandardDate(sub.endDate) : 'غير محدد'}
              </div>
            </div>
          </div>

          {/* Usage Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mt-6">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-400 mb-1">الحلقات النشطة</div>
              <div className="text-xl font-black text-slate-800 dark:text-white">
                {usage?.halaqas}{' '}
                <span className="text-sm font-normal text-slate-400">
                  / {usage?.maxHalaqat === Infinity ? 'غير محدود' : `${usage?.maxHalaqat} حلقات`}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-400 mb-1">الطلاب المسجلين</div>
              <div className="text-xl font-black text-slate-800 dark:text-white">
                {usage?.students}{' '}
                <span className="text-sm font-normal text-slate-400">
                  / {usage?.maxStudents === Infinity ? 'غير محدود' : `${usage?.maxStudents} طالب`}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-400 mb-1">حسابات دخول الطلاب</div>
              <div className="text-base font-black text-slate-800 dark:text-white flex items-center gap-1.5 mt-1">
                {sub?.planDetails?.allowsStudentLogin ? (
                  <span className="text-emerald-500 font-bold">✓ مفعلة ومتاحة</span>
                ) : (
                  <span className="text-slate-400 font-bold">🔒 حصرية للمتقدمة</span>
                )}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-400 mb-1">نظام الاختبارات القرآنية</div>
              <div className="text-base font-black text-slate-800 dark:text-white flex items-center gap-1.5 mt-1">
                {sub?.planDetails?.allowsExams ? (
                  <span className="text-amber-500 font-bold">👑 متاح بالكامل</span>
                ) : (
                  <span className="text-slate-400 font-bold">🔒 حصري للاحترافية</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Upgrade / Renewal Plans Section */}
        <div className="mb-14">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="text-3xl font-black font-amiri text-slate-900 dark:text-white mb-3">
              اختر باقتك أو قم بالترقية 🚀
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-sm">
              يمكنك ترقية باقتك في أي وقت؛ سيتم احتساب المدة الجديدة وإضافتها مباشرة إلى رصيدك.
            </p>

            {/* Billing Cycle Switch */}
            <div className="inline-flex items-center bg-slate-200/70 dark:bg-slate-800 p-1.5 rounded-2xl mt-5 shadow-inner">
              <button
                type="button"
                onClick={() => setBillingCycle('MONTHLY')}
                className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${
                  billingCycle === 'MONTHLY'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                دفع شهري
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('YEARLY')}
                className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${
                  billingCycle === 'YEARLY'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>دفع سنوي</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-md font-black ${
                  billingCycle === 'YEARLY'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                }`}>
                  وفر شهرين 🔥
                </span>
              </button>
            </div>
          </div>

          {/* Pricing Grid */}
          <div className="grid md:grid-cols-3 gap-6 items-stretch pt-4">
            {/* Basic Plan */}
            <div
              className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between border-2 transition-all ${
                sub?.plan === 'BASIC'
                  ? 'bg-emerald-50/30 dark:bg-emerald-950/20 border-emerald-500 shadow-xl'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-xl font-black text-slate-800 dark:text-white">الأساسية</h3>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                    معلم فردي
                  </span>
                </div>
                <div className="mb-6">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-black text-slate-900 dark:text-white">
                      {billingCycle === 'YEARLY' ? '125' : '150'}
                    </span>
                    <span className="text-sm font-bold text-slate-500">ر.س / شهر</span>
                  </div>
                  {billingCycle === 'YEARLY' ? (
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold mt-1">
                      تدفع 1,500 ر.س سنوياً (وفرت 300 ر.س)
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400 font-medium mt-1">
                      تجديد شهري مرن بدون التزام
                    </div>
                  )}
                </div>

                <ul className="space-y-3 text-xs font-bold text-slate-600 dark:text-slate-300 mb-8">
                  <li className="flex items-center gap-2">✓ حلقة واحدة (معلم فقط)</li>
                  <li className="flex items-center gap-2">✓ حتى 30 طالباً</li>
                  <li className="flex items-center gap-2">✓ تسجيل الحفظ والمراجعة والأخطاء</li>
                  <li className="flex items-center gap-2">✓ الخطط القرآنية ومتابعة الإنجاز</li>
                  <li className="flex items-center gap-2">✓ عجلة الحظ لاختيار الطلاب</li>
                  <li className="flex items-center gap-2">✓ دعم فني</li>
                  <li className="flex items-center gap-2 text-slate-400 line-through">✗ بدون لوحة تحكم المشرف</li>
                  <li className="flex items-center gap-2 text-slate-400 line-through">✗ بدون حسابات دخول الطلاب</li>
                  <li className="flex items-center gap-2 text-slate-400 line-through">✗ بدون نظام النقاط</li>
                </ul>
              </div>

              <button
                onClick={() => setSelectedPlanForUpgrade('BASIC')}
                className="w-full py-3.5 px-4 rounded-2xl font-black text-sm bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white transition-all text-center"
              >
                {sub?.plan === 'BASIC' ? 'تجديد الباقة الحالية' : 'اختيار الباقة الأساسية'}
              </button>
            </div>

            {/* Pro Plan (Featured Center) */}
            <div
              className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between border-2 relative transition-all md:scale-[1.03] md:z-10 ${
                sub?.plan === 'PRO'
                  ? 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-500 shadow-2xl shadow-amber-500/15 ring-4 ring-amber-400/20'
                  : 'bg-gradient-to-b from-amber-50/60 via-white to-white dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900 border-amber-400 dark:border-amber-500 shadow-2xl shadow-amber-500/15 ring-4 ring-amber-400/20'
              }`}
            >
              <div>
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-xl font-black text-amber-700 dark:text-amber-400">الاحترافية</h3>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 font-bold">
                    غير محدودة
                  </span>
                </div>
                <div className="mb-6">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-black text-amber-600 dark:text-amber-400">
                      {billingCycle === 'YEARLY' ? '500' : '600'}
                    </span>
                    <span className="text-sm font-bold text-slate-500">ر.س / شهر</span>
                  </div>
                  {billingCycle === 'YEARLY' ? (
                    <div className="text-[11px] text-amber-600 dark:text-amber-400 font-bold mt-1">
                      تدفع 6,000 ر.س سنوياً (وفرت 1,200 ر.س)
                    </div>
                  ) : (
                    <div className="text-[11px] text-amber-600/80 dark:text-amber-400/80 font-medium mt-1">
                      كافة المميزات مفتوحة بدون أي قيود
                    </div>
                  )}
                </div>

                <ul className="space-y-3 text-xs font-bold text-slate-700 dark:text-slate-200 mb-8">
                  <li className="flex items-center gap-2">✓ حلقات وطلاب غير محدودين</li>
                  <li className="flex items-center gap-2 font-black text-amber-600 dark:text-amber-400">
                    ✓ نظام الاختبارات القرآنية المتطور
                  </li>
                  <li className="flex items-center gap-2">✓ الأيام القرآنية والمسابقات المفتوحة</li>
                  <li className="flex items-center gap-2">✓ حفظ شهادات خيركم</li>
                  <li className="flex items-center gap-2">✓ تقارير تحليلية مخصصة</li>
                  <li className="flex items-center gap-2">✓ دعم فني</li>
                </ul>
              </div>

              <button
                onClick={() => setSelectedPlanForUpgrade('PRO')}
                className="w-full py-3.5 px-4 rounded-2xl font-black text-sm bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg hover:shadow-xl hover:scale-[1.01] active:scale-95 transition-all text-center"
              >
                {sub?.plan === 'PRO' ? 'تجديد الباقة الاحترافية' : 'ترقية إلى الباقة الاحترافية'}
              </button>
            </div>

            {/* Advanced Plan */}
            <div
              className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between border-2 relative transition-all ${
                sub?.plan === 'ADVANCED'
                  ? 'bg-emerald-50/40 dark:bg-emerald-950/30 border-emerald-500 shadow-xl'
                  : 'bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-700/60 shadow-lg'
              }`}
            >
              <div>
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-xl font-black text-emerald-700 dark:text-emerald-400">المتقدمة</h3>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold">
                    حتى 5 حلقات
                  </span>
                </div>
                <div className="mb-6">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-black text-emerald-600 dark:text-emerald-400">
                      {billingCycle === 'YEARLY' ? '250' : '300'}
                    </span>
                    <span className="text-sm font-bold text-slate-500">ر.س / شهر</span>
                  </div>
                  {billingCycle === 'YEARLY' ? (
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold mt-1">
                      تدفع 3,000 ر.س سنوياً (وفرت 600 ر.س)
                    </div>
                  ) : (
                    <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 font-medium mt-1">
                      الأفضل لمعظم المساجد والجوامع
                    </div>
                  )}
                </div>

                <ul className="space-y-3 text-xs font-bold text-slate-700 dark:text-slate-200 mb-8">
                  <li className="flex items-center gap-2">✓ حتى 5 حلقات وحساب مشرف شامل</li>
                  <li className="flex items-center gap-2">✓ حتى 150 طالباً</li>
                  <li className="flex items-center gap-2 font-black text-emerald-600 dark:text-emerald-400">
                    ✓ تفعيل حسابات دخول الطلاب والتنافس
                  </li>
                  <li className="flex items-center gap-2">✓ نظام النقاط الكامل (تلقائي ويدوي)</li>
                  <li className="flex items-center gap-2">✓ نظام الأسر والفرق التنافسية</li>
                  <li className="flex items-center gap-2">✓ الخطط القرآنية وتصدير Excel</li>
                  <li className="flex items-center gap-2">✓ دعم فني</li>
                </ul>
              </div>

              <button
                onClick={() => setSelectedPlanForUpgrade('ADVANCED')}
                className="w-full py-3.5 px-4 rounded-2xl font-black text-sm bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg hover:shadow-xl hover:scale-[1.01] active:scale-95 transition-all text-center"
              >
                {sub?.plan === 'ADVANCED' ? 'تجديد الباقة المتقدمة' : 'ترقية إلى الباقة المتقدمة'}
              </button>
            </div>
          </div>
        </div>

        {/* Bank Transfer Modal / Drawer */}
        {selectedPlanForUpgrade && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in">
            <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-[2.5rem] p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-black font-amiri text-slate-900 dark:text-white">
                    تأكيد التحويل البنكي 🏦
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    طلب الاشتراك في الباقة{' '}
                    <span className="font-bold text-emerald-600">
                      {plans?.[selectedPlanForUpgrade]?.name}
                    </span>{' '}
                    ({billingCycle === 'YEARLY' ? 'سنوياً' : 'شهرياً'})
                  </p>
                </div>
                <button
                  onClick={() => setSelectedPlanForUpgrade(null)}
                  className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center hover:bg-slate-200"
                >
                  ✕
                </button>
              </div>

              {/* Bank Account Details Card */}
              <div className="bg-emerald-50/70 dark:bg-emerald-950/40 rounded-3xl p-6 border border-emerald-200 dark:border-emerald-800 mb-6">
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-400 mb-3">
                  بيانات الحساب البنكي الرسمي للمنصة:
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">البنك:</span>
                    <span className="font-bold text-slate-800 dark:text-white">{bank?.bankName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">اسم المستفيد:</span>
                    <span className="font-bold text-slate-800 dark:text-white">{bank?.accountName}</span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60">
                    <span className="text-slate-500 dark:text-slate-400">رقم الآيبان (IBAN):</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900 dark:text-white text-xs sm:text-sm bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700">
                        {bank?.iban}
                      </span>
                      <button
                        onClick={() => handleCopyIban(bank?.iban)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center gap-1"
                      >
                        {copiedIban ? 'تم النسخ ✓' : 'نسخ'}
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60">
                    <span className="text-slate-500 dark:text-slate-400">المبلغ المطلوب تحويله:</span>
                    <div className="text-left">
                      <span className="font-black text-2xl text-emerald-700 dark:text-emerald-400">
                        {billingCycle === 'YEARLY'
                          ? plans?.[selectedPlanForUpgrade]?.yearlyPrice
                          : plans?.[selectedPlanForUpgrade]?.monthlyPrice}{' '}
                        ر.س
                      </span>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-bold">
                        {billingCycle === 'YEARLY' ? 'دفع سنوي (تغطية 12 شهراً)' : 'دفع شهري (تغطية شهر واحد)'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Upload Receipt Form */}
              <form onSubmit={handleSubmitReceipt} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    اسم صاحب الحساب المحوّل (اختياري للتحقق السريع)
                  </label>
                  <input
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="مثال: جامع التقوى أو فلان الفلاني"
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    إرفاق صورة إيصال التحويل (صورة أو لقطة شاشة) *
                  </label>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-black file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer"
                    required
                  />
                </div>

                {receiptPreview && (
                  <div className="mt-3 p-3 bg-slate-100 dark:bg-slate-800 rounded-2xl text-center">
                    <p className="text-xs font-bold text-slate-500 mb-2">معاينة الإيصال:</p>
                    <img
                      src={receiptPreview}
                      alt="إيصال التحويل"
                      className="max-h-48 mx-auto rounded-xl object-contain shadow-md"
                    />
                  </div>
                )}

                <div className="flex gap-3 pt-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-4 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black text-sm shadow-lg hover:shadow-xl hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50"
                  >
                    {submitting ? 'جاري الإرسال...' : 'تأكيد وإرسال إيصال التحويل 🚀'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPlanForUpgrade(null)}
                    className="py-4 px-6 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold text-sm hover:bg-slate-200"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Recent Transfer Receipts History */}
        {data?.recentReceipts?.length > 0 && (
          <div className="mt-12 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-md">
            <h3 className="text-xl font-black font-amiri text-slate-900 dark:text-white mb-4">
              سجل الحوالات والإيصالات السابقة 📄
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
                    <th className="py-3 px-4 font-bold">التاريخ</th>
                    <th className="py-3 px-4 font-bold">الباقة المطلوبة</th>
                    <th className="py-3 px-4 font-bold">المبلغ</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                    <th className="py-3 px-4 font-bold">ملاحظات الإدارة</th>
                    <th className="py-3 px-4 font-bold text-center">المستند الرسمي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.recentReceipts.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {formatStandardDate(rec.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800 dark:text-white">
                        {plans?.[rec.planRequested]?.name || rec.planRequested} ({rec.billingCycle === 'YEARLY' ? 'سنوي' : 'شهري'})
                      </td>
                      <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">
                        {rec.amount} ر.س
                      </td>
                      <td className="py-3 px-4">
                        {rec.status === 'APPROVED' && (
                          <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            معتمد ومفعل ✓
                          </span>
                        )}
                        {rec.status === 'PENDING' && (
                          <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            قيد المراجعة ⏳
                          </span>
                        )}
                        {rec.status === 'REJECTED' && (
                          <span className="px-3 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                            مرفوض ✕
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {rec.adminNote || '—'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {rec.status === 'APPROVED' ? (
                          <button
                            type="button"
                            onClick={() => handleViewReceiptDoc(rec)}
                            className="px-3.5 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-300 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
                            title="عرض سند القبض الإلكتروني والفاتورة"
                          >
                            <span>📄</span>
                            <span>سند القبض</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        </div>

        {/* ── Official Electronic Receipt / Invoice Modal for Supervisor ── */}
        {selectedInvoice && (
          <div 
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 print:p-0 print:static print:bg-white print:overflow-visible overflow-y-auto cursor-pointer"
            onClick={() => setSelectedInvoice(null)}
          >
            <div 
              className="bg-white text-slate-800 rounded-3xl sm:rounded-[2.5rem] p-4 sm:p-6 md:p-8 max-w-xl w-full shadow-2xl border border-slate-100 relative print:border-none print:shadow-none print:p-0 print:m-0 print:max-w-none print:max-h-none print:overflow-visible my-auto max-h-[92dvh] overflow-y-auto cursor-default flex flex-col justify-between" 
              style={{ direction: 'rtl' }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close Button */}
              <button 
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedInvoice(null);
                }}
                className="absolute top-4 left-4 sm:top-6 sm:left-6 z-30 w-9 h-9 sm:w-10 sm:h-10 bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-sm print:hidden no-print cursor-pointer"
                aria-label="إغلاق"
              >
                ✕
              </button>

              <div>
                {/* Receipt Header */}
                <div className="text-center border-b-2 border-slate-100 pb-3 sm:pb-4 mb-3 sm:mb-4">
                  <img src="/logo-text.png" alt="شعار مُعين" className="h-8 sm:h-10 mx-auto mb-2" />
                  <div className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest">منصة معين لإدارة حلقات القرآن الكريم</div>
                  <h2 className="text-lg sm:text-xl font-black text-slate-800 mt-1 sm:mt-2">سند قبض إلكتروني</h2>
                  <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5">سند مالي رسمي معتمد صادر من المنصة</p>
                </div>

                {/* Receipt Details Grid */}
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mb-3 sm:mb-4 text-xs sm:text-[13px]">
                  <div>
                    <span className="text-slate-400 block font-bold text-[11px]">رقم المستند:</span>
                    <span className="font-mono font-bold text-slate-700">{selectedInvoice.id}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-bold text-[11px]">تاريخ الإصدار والدفع:</span>
                    <span className="font-bold text-slate-700">{selectedInvoice.date}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-bold text-[11px]">المستفيد (الجهة):</span>
                    <span className="font-bold text-slate-700">🕌 {selectedInvoice.mosqueName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-bold text-[11px]">الباقة المفعلة:</span>
                    <span className="font-bold text-slate-700">
                      {plans?.[selectedInvoice.plan]?.name || selectedInvoice.plan}
                      <span className="text-[11px] text-slate-400 block font-normal mt-0.5">
                        ({selectedInvoice.billingCycle === 'YEARLY' ? 'دفع سنوي - 12 شهراً' : 'دفع شهري - 30 يوماً'})
                      </span>
                    </span>
                  </div>
                </div>

                {/* Financial Breakdown Table */}
                <div className="bg-slate-50 rounded-2xl p-3 sm:p-4 mb-3 sm:mb-4 border border-slate-100">
                  <div className="flex justify-between border-b border-slate-200/60 pb-2 sm:pb-3 mb-2 sm:mb-3 text-xs sm:text-sm font-bold text-slate-500">
                    <span>البند / الخدمة</span>
                    <span>المبلغ</span>
                  </div>
                  <div className="flex justify-between text-xs sm:text-sm font-bold text-slate-800 mb-2 sm:mb-3">
                    <span>
                      اشتراك {selectedInvoice.billingCycle === 'YEARLY' ? 'سنوي (12 شهراً)' : 'شهري (30 يوماً)'} في منصة مُعين
                    </span>
                    <span className="whitespace-nowrap">{selectedInvoice.amount} ر.س</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 sm:pt-3 text-base sm:text-lg font-black text-slate-900">
                    <span>إجمالي المبلغ المدفوع</span>
                    <span className="text-emerald-600 whitespace-nowrap">{selectedInvoice.amount} ر.س</span>
                  </div>
                </div>

                {/* Seal & Compliance representation */}
                <div className="flex justify-between items-center border-t-2 border-slate-100 pt-3 sm:pt-4">
                  <div className="text-right">
                    <div className="text-[11px] sm:text-xs font-black text-emerald-600 flex items-center gap-1.5 mb-1">
                      <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full inline-block"></span>
                      حالة الفاتورة: مدفوعة ومعتمدة رسمياً
                    </div>
                    <div className="text-[10px] text-slate-400 font-bold">
                      طريقة السداد: تحويل بنكي معتمد {selectedInvoice.senderBank ? `(${selectedInvoice.senderBank})` : ''}
                    </div>
                  </div>
                  
                  {/* Secure Verification QR Code */}
                  <div className="flex flex-col items-center gap-1">
                    <div className="bg-white p-1 rounded-xl border border-slate-200 flex items-center justify-center min-w-[76px] min-h-[76px] sm:min-w-[96px] sm:min-h-[96px]">
                      {secureToken ? (
                        <QRCodeSVG
                          value={typeof window !== 'undefined'
                            ? `${window.location.origin}/verify/${selectedInvoice.id}?token=${secureToken}`
                            : `/verify/${selectedInvoice.id}`
                          }
                          size={68}
                          bgColor="#ffffff"
                          fgColor="#0f172a"
                          level="M"
                          includeMargin={true}
                        />
                      ) : (
                        <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                      )}
                    </div>
                    <span className="text-[8px] sm:text-[9px] text-slate-400 font-bold">امسح للتحقق</span>
                  </div>
                </div>
              </div>

              {/* Actions (no-print) */}
              <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-4 mt-4 sm:mt-6 print:hidden no-print pt-2 border-t border-slate-100">
                <button 
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
                  className="w-full sm:flex-1 py-3 sm:py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs sm:text-sm transition-all active:scale-95 cursor-pointer text-center"
                >
                  إغلاق النافذة
                </button>
                <button 
                  type="button"
                  onClick={() => window.print()}
                  className="w-full sm:flex-1 py-3 sm:py-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs sm:text-sm transition-all shadow-lg flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
                >
                  <span>🖨️</span>
                  <span className="whitespace-nowrap">طباعة السند / PDF</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
