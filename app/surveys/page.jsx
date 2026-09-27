'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import LoadingScreen from '../components/LoadingScreen';

export default function SurveysRootRedirect() {
    const router = useRouter();
    
    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            try {
                const user = JSON.parse(storedUser);
                if (user.role === 'SUPERVISOR' || user.role === 'ADMIN') {
                    router.push('/surveys/dashboard');
                } else {
                    router.push('/surveys/login');
                }
            } catch (e) {
                router.push('/surveys/login');
            }
        } else {
            router.push('/surveys/login');
        }
    }, [router]);
    
    return <LoadingScreen />;
}
