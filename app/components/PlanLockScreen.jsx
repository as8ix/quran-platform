'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import Navbar from './Navbar';

export default function PlanLockScreen({
  plan = 'PRO', // 'PRO' أو 'ADVANCED'
  featureTitle = 'ميزة حصرية',
  featureDescription = 'هذه الميزة متاحة في الباقات الأعلى لتطوير وإدارة الحلقات القرآنية بأعلى كفاءة.',
  backUrl = '/teacher',
  backLabel = 'العودة للوحة الرئيسية',
  userType = 'teacher',
  userName = '',
}) {
  const router = useRouter();
  const isPro = plan === 'PRO';

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 font-noto transition-colors duration-300 pb-20" dir="rtl">
      <Navbar userType={userType} userName={userName} onLogout={() => router.push('/login')} />
      <main className="max-w-3xl mx-auto px-4 pt-32 text-center animate-in fade-in duration-300">
        <div
          className={`w-24 h-24 rounded-3xl ${
            isPro
              ? 'bg-gradient-to-br from-amber-500 to-orange-600 shadow-amber-500/20'
              : 'bg-gradient-to-br from-emerald-600 to-teal-600 shadow-emerald-500/20'
          } text-white flex items-center justify-center text-5xl mx-auto mb-6 shadow-2xl`}
        >
          {isPro ? '👑' : '🔒'}
        </div>

        <span
          className={`inline-block px-4 py-1.5 rounded-full text-xs font-black ${
            isPro
              ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800'
              : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800'
          } mb-4`}
        >
          {isPro ? 'ميزة حصرية للباقة الاحترافية 👑' : 'ميزة متاحة في الباقة المتقدمة وما فوق 🚀'}
        </span>

        <h1 className="text-3xl sm:text-4xl font-black font-amiri mb-4 text-slate-900 dark:text-white">
          {featureTitle}
        </h1>

        <p className="text-slate-600 dark:text-slate-400 text-base max-w-lg mx-auto mb-8 leading-relaxed">
          {featureDescription}
        </p>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm max-w-md mx-auto mb-8 text-right">
          <div className="text-xs font-bold text-slate-400 mb-3">
            للاستفادة من هذه الميزة والمزايا الأخرى:
          </div>
          <ul className="space-y-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            {isPro ? (
              <>
                <li className="flex items-center gap-2">
                  <span className="text-amber-500 font-bold">✓</span>
                  <span>حلقات وطلاب ومعلمون غير محدودين</span>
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
                  <span>تفعيل حسابات الطلاب للتنافس ومتابعة الحفظ</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-emerald-500 font-bold">✓</span>
                  <span>نظام النقاط الكامل (يدوي وتلقائي) والتحفيز</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-emerald-500 font-bold">✓</span>
                  <span>تحضير ذكي ببطاقات NFC وتصدير بيانات Excel</span>
                </li>
              </>
            )}
          </ul>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <button
            onClick={() => router.push(userType === 'teacher' ? '/teacher/billing' : '/supervisor/billing')}
            className={`w-full sm:w-auto px-8 py-4 ${
              isPro
                ? 'bg-gradient-to-r from-amber-500 to-orange-600 shadow-amber-500/20'
                : 'bg-gradient-to-r from-emerald-600 to-teal-600 shadow-emerald-500/20'
            } text-white rounded-2xl font-black shadow-lg hover:shadow-xl hover:scale-105 transition-all text-sm`}
          >
            {isPro ? (userType === 'teacher' ? 'ترقية باقة الحلقة إلى الاحترافية 👑' : 'ترقية باقة المجمع إلى الاحترافية 👑') : (userType === 'teacher' ? 'ترقية باقة الحلقة إلى المتقدمة 🚀' : 'ترقية باقة المجمع إلى المتقدمة 🚀')}
          </button>
          <button
            onClick={() => router.push(backUrl)}
            className="w-full sm:w-auto px-8 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-2xl font-bold hover:bg-slate-50 transition-colors text-sm"
          >
            ← {backLabel}
          </button>
        </div>
      </main>
    </div>
  );
}
