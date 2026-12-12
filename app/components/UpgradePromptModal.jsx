'use client';

import React from 'react';
import Link from 'next/link';

export default function UpgradePromptModal({
  isOpen,
  onClose,
  featureTitle = 'ميزة حصرية',
  featureDescription = 'هذه الميزة متاحة في الباقات الأعلى لتطوير وتحفيز حلقاتكم القرآنية.',
  requiredPlan = 'المتقدمة', // 'المتقدمة' أو 'الاحترافية'
  requiredPlanTier = 'ADVANCED',
  customMessage = null,
}) {
  if (!isOpen) return null;

  const isPro = requiredPlanTier === 'PRO' || requiredPlan === 'الاحترافية';
  const [billingHref, setBillingHref] = React.useState('/supervisor/billing');
  React.useEffect(() => {
    try {
      const u = localStorage.getItem('user');
      if (u && JSON.parse(u).role === 'TEACHER') {
        setBillingHref('/teacher/billing');
      }
    } catch (e) {}
  }, []);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-white transform transition-all overflow-hidden"
        dir="rtl"
      >
        {/* Subtle Background Glow */}
        <div 
          className={`absolute -top-24 -right-24 w-60 h-60 rounded-full blur-3xl opacity-20 pointer-events-none ${
            isPro ? 'bg-amber-500' : 'bg-emerald-500'
          }`} 
        />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 left-5 w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
          aria-label="إغلاق"
        >
          ✕
        </button>

        {/* Badge & Icon */}
        <div className="flex flex-col items-center text-center mb-6">
          <div 
            className={`w-20 h-20 rounded-3xl flex items-center justify-center text-4xl shadow-xl mb-4 border ${
              isPro 
                ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-white border-amber-300 dark:border-amber-700 shadow-amber-500/20' 
                : 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white border-emerald-300 dark:border-emerald-700 shadow-emerald-500/20'
            }`}
          >
            {isPro ? '👑' : '🔒'}
          </div>

          <div 
            className={`inline-block px-4 py-1.5 rounded-full text-xs font-black tracking-wider uppercase mb-3 ${
              isPro 
                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800' 
                : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
            }`}
          >
            ميزة متاحة في {isPro ? 'الباقة الاحترافية' : 'الباقة المتقدمة وما فوق'}
          </div>

          <h3 className="text-2xl font-black font-amiri mb-2 text-slate-900 dark:text-white">
            {featureTitle}
          </h3>

          <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed max-w-sm">
            {customMessage || featureDescription}
          </p>
        </div>

        {/* Key Plan Perks Card */}
        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 mb-6">
          <div className="text-xs font-bold text-slate-400 dark:text-slate-500 mb-2">
            مزايا باقة {requiredPlan}:
          </div>
          <ul className="space-y-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            {isPro ? (
              <>
                <li className="flex items-center gap-2">
                  <span className="text-amber-500 font-bold">✓</span>
                  <span>حلقات وطلاب غير محدودين بدون أي قيود</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-amber-500 font-bold">✓</span>
                  <span>نظام الاختبارات القرآنية المتطور (الفروع واللجان)</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-amber-500 font-bold">✓</span>
                  <span>الأيام القرآنية، شهادات خيركم، والاستبيانات</span>
                </li>
              </>
            ) : (
              <>
                <li className="flex items-center gap-2">
                  <span className="text-emerald-500 font-bold">✓</span>
                  <span>حتى 5 حلقات و150 طالباً مع حساب مشرف</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-emerald-500 font-bold">✓</span>
                  <span>تفعيل حسابات دخول الطلاب والتنافس</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-emerald-500 font-bold">✓</span>
                  <span>نظام النقاط الكامل وبطاقات NFC وتصدير Excel</span>
                </li>
              </>
            )}
          </ul>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            href={billingHref}
            onClick={onClose}
            className={`flex-1 py-3.5 px-6 rounded-2xl font-black text-center text-white transition-all shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2 ${
              isPro
                ? 'bg-gradient-to-r from-amber-500 to-orange-600 shadow-amber-500/20'
                : 'bg-gradient-to-r from-emerald-600 to-teal-600 shadow-emerald-500/20'
            }`}
          >
            <span>ترقية الباقة الآن 🚀</span>
          </Link>

          <button
            onClick={onClose}
            className="py-3.5 px-6 rounded-2xl font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-center text-sm"
          >
            لاحقاً
          </button>
        </div>
      </div>
    </div>
  );
}
