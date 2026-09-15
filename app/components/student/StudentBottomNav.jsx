'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FiBookOpen, FiAward, FiUser, FiZap } from 'react-icons/fi';

export default function StudentBottomNav() {
    const pathname = usePathname();

    const tabs = [
        {
            name: 'الرئيسية',
            href: '/student',
            icon: FiBookOpen,
            exact: true
        },
        {
            name: 'تقدمي',
            href: '/student/progress',
            icon: FiAward,
            exact: false
        },
        {
            name: 'المنافسة',
            href: '/student/compete',
            icon: FiZap,
            exact: false
        },
        {
            name: 'حسابي',
            href: '/student/profile',
            icon: FiUser,
            exact: false
        }
    ];

    return (
        <div className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-3 pt-1 pointer-events-none">
            <div className="max-w-md mx-auto bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-full border border-slate-200/50 dark:border-slate-700/50 shadow-2xl shadow-slate-200/50 dark:shadow-none flex items-center justify-around p-1.5 pointer-events-auto">
                {tabs.map((tab) => {
                    const isActive = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
                    
                    return (
                        <Link 
                            key={tab.name}
                            href={tab.href}
                            className={`flex flex-col items-center justify-center w-14 h-12 rounded-full transition-all duration-300 ${
                                isActive 
                                    ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' 
                                    : 'text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400'
                            }`}
                        >
                            <tab.icon className={`w-5 h-5 mb-0.5 ${isActive ? 'animate-bounce-subtle' : ''}`} strokeWidth={isActive ? 2.5 : 2} />
                            <span className={`text-[9px] font-bold ${isActive ? 'opacity-100' : 'opacity-70'}`}>
                                {tab.name}
                            </span>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
