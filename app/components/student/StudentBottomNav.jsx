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
        <div className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-4 pt-2 pointer-events-none">
            <nav 
                aria-label="شريط التنقل السفلي"
                className="max-w-md mx-auto bg-white/80 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl border border-slate-200/50 dark:border-slate-800/80 shadow-[0_8px_30px_rgb(0,0,0,0.06)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.4)] flex items-center justify-between p-1.5 gap-1.5 pointer-events-auto transition-all"
            >
                {tabs.map((tab) => {
                    const isActive = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
                    const Icon = tab.icon;
                    
                    return (
                        <Link 
                            key={tab.name}
                            href={tab.href}
                            className={`relative flex-1 flex flex-col items-center justify-center h-14 px-1 rounded-2xl transition-all duration-300 group select-none ${
                                isActive 
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-black shadow-xs border border-emerald-200/60 dark:border-emerald-800/40' 
                                    : 'text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100/60 dark:hover:bg-slate-800/40 active:scale-95'
                            }`}
                        >
                            {/* Icon with smooth hover lift & active styling */}
                            <div className={`relative transition-transform duration-300 ease-out mb-0.5 ${
                                isActive ? 'scale-105' : 'group-hover:-translate-y-0.5 group-hover:scale-110'
                            }`}>
                                <Icon 
                                    className={`w-5 h-5 transition-colors duration-300 ${
                                        isActive 
                                            ? 'text-emerald-600 dark:text-emerald-400 stroke-[2.4]' 
                                            : 'text-slate-500 dark:text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 stroke-[1.8] group-hover:stroke-[2.2]'
                                    }`} 
                                />
                            </div>

                            {/* Label */}
                            <span className={`text-[10px] tracking-tight transition-all duration-300 leading-none ${
                                isActive 
                                    ? 'font-black text-emerald-700 dark:text-emerald-300' 
                                    : 'font-bold text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-white'
                            }`}>
                                {tab.name}
                            </span>

                            {/* Active Bottom Glow Pill Indicator */}
                            {isActive && (
                                <span className="w-4 h-0.5 bg-emerald-500 dark:bg-emerald-400 rounded-full mt-1 shadow-[0_0_8px_rgba(16,185,129,0.6)] animate-pulse" />
                            )}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
