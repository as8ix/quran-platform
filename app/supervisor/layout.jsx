'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function SupervisorLayout({ children }) {
    const router = useRouter();

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) {
            router.push('/login');
            return;
        }

        const user = JSON.parse(storedUser);
        const isSupervisor = user.role.toUpperCase() === 'SUPERVISOR';
        const isTeacher = user.role.toUpperCase() === 'TEACHER';
        
        // Allow teachers ONLY for points leaderboard and print pages
        const isPointsPath = window.location.pathname.includes('/test-points/');

        if (!isSupervisor && !(isTeacher && isPointsPath)) {
            router.push('/login');
            return;
        }
    }, [router]);

    // Render children immediately — the page itself already has its own auth guard.
    // This avoids the full-page spinner that was delaying render for logged-in users.
    return <>{children}</>;
}
