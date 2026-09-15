'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import StudentBottomNav from '../components/student/StudentBottomNav';
import Navbar from '../components/Navbar';

export default function StudentLayout({ children }) {
    const router = useRouter();
    const [authorized, setAuthorized] = useState(false);
    const [user, setUser] = useState(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) {
            router.push('/login');
            return;
        }

        const parsedUser = JSON.parse(storedUser);
        if (parsedUser.role.toLowerCase() !== 'student') {
            router.push('/login');
            return;
        }

        setUser(parsedUser);
        setAuthorized(true);
    }, [router]);

    if (!authorized) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-emerald-100 border-t-emerald-600 rounded-full animate-spin"></div>
                    <p className="text-slate-500 font-bold">جاري التحقق من الصلاحيات...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen pb-20">
            <Navbar userType="student" userName={`أهلًا ${user.name} 👋`} onLogout={() => { localStorage.removeItem('user'); router.push('/login'); }} displayId={user.displayId} />
            {children}
            <StudentBottomNav />
        </div>
    );
}
