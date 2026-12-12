'use client';

import React from 'react';

export default function LockBadge({ tier = 'ADVANCED', label = null }) {
  const isPro = tier === 'PRO' || tier === 'الاحترافية';

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
        isPro
          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60'
          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60'
      }`}
    >
      <span>{isPro ? '👑' : '🔒'}</span>
      <span>{label || (isPro ? 'الباقة الاحترافية' : 'الباقة المتقدمة')}</span>
    </span>
  );
}
