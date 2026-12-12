'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import BillingManager from '@/app/components/BillingManager';

export default function SupervisorBillingPage() {
  const router = useRouter();

  useEffect(() => {
    try {
      const stored = localStorage.getItem('user');
      if (stored) {
        const u = JSON.parse(stored);
        if (u.role === 'TEACHER') {
          router.replace('/teacher/billing');
        }
      }
    } catch (e) {}
  }, [router]);

  return <BillingManager userType="supervisor" />;
}
