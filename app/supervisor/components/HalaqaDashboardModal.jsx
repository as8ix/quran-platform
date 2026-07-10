import React, { useState, useEffect } from 'react';

export default function HalaqaDashboardModal({ isOpen, onClose, halaqa }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [period, setPeriod] = useState('today');
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);

    const periodLabels = {
        today: 'اليوم',
        week: 'هذا الأسبوع',
        month: 'هذا الشهر'
    };

    useEffect(() => {
        if (isOpen && halaqa) {
            fetchData();
        }
    }, [isOpen, halaqa, period]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/mosques/${(typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem('user'))?.mosqueId : null) || '1'}/halaqas/${halaqa.id}/dashboard?period=${period}`);
            if (res.ok) {
                const result = await res.json();
                setData(result);
            }
        } catch (error) {
            console.error("Error fetching dashboard data:", error);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 sm:p-6" dir="rtl">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-black/80 backdrop-blur-xl transition-opacity animate-fadeIn"
                onClick={onClose}
            ></div>

            {/* Modal Content */}
            <div className="relative w-full max-w-md bg-[#0a0a0a] rounded-[2.5rem] shadow-2xl overflow-hidden border border-white/10 animate-slideUp flex flex-col max-h-[90vh]">
                
                {/* Header */}
                <div className="flex items-center justify-between p-6 pb-4 border-b border-white/5">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-blue-500/20 text-blue-500 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(59,130,246,0.3)]">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                            </svg>
                        </div>
                        <div>
                            <h2 className="text-white text-xl font-black">لوحة الأداء</h2>
                            <p className="text-slate-400 text-xs font-bold mt-0.5">{halaqa?.name}</p>
                        </div>
                    </div>
                    
                    <div className="relative z-20">
                        <button 
                            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                            className="flex items-center gap-2 bg-[#1a1a1a] hover:bg-[#222] transition-colors border border-white/5 px-3 py-2 rounded-xl text-slate-300 text-xs font-bold w-32 justify-between group"
                        >
                            <div className="flex items-center gap-2">
                                <svg className="w-4 h-4 text-indigo-400 group-hover:text-indigo-300 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                <span>{periodLabels[period]}</span>
                            </div>
                            <svg className={`w-3 h-3 text-slate-500 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>

                        {isDropdownOpen && (
                            <>
                                <div className="fixed inset-0 z-10" onClick={() => setIsDropdownOpen(false)}></div>
                                <div className="absolute left-0 mt-2 w-32 bg-[#1a1a1a] border border-white/5 rounded-xl shadow-xl overflow-hidden z-20 animate-fadeIn origin-top">
                                    {Object.entries(periodLabels).map(([key, label]) => (
                                        <button
                                            key={key}
                                            onClick={() => {
                                                setPeriod(key);
                                                setIsDropdownOpen(false);
                                            }}
                                            className={`w-full text-right px-4 py-2.5 text-xs font-bold transition-colors ${
                                                period === key 
                                                    ? 'bg-indigo-500/20 text-indigo-400' 
                                                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
                    {loading ? (
                        <div className="space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                {[1, 2, 3, 4].map(i => (
                                    <div key={i} className="h-32 bg-white/5 rounded-[2rem] animate-pulse"></div>
                                ))}
                            </div>
                            <div className="h-48 bg-white/5 rounded-[2rem] animate-pulse"></div>
                        </div>
                    ) : data ? (
                        <>
                            {/* Stats Grid */}
                            <div className="grid grid-cols-2 gap-4 mb-8">
                                {/* Active Students */}
                                <div className="bg-[#141414] rounded-[2rem] p-5 flex flex-col border border-white/5 relative overflow-hidden group">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 ${data.activeStudents.trend >= 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                                            {data.activeStudents.trend >= 0 ? '+' : ''}{data.activeStudents.trend}%
                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d={data.activeStudents.trend >= 0 ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"} />
                                            </svg>
                                        </div>
                                        <div className="w-10 h-10 bg-blue-500/10 text-blue-500 rounded-2xl flex items-center justify-center">
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                                            </svg>
                                        </div>
                                    </div>
                                    <div className="text-3xl font-black text-white mb-1">{data.activeStudents.count}</div>
                                    <div className="text-slate-400 text-xs font-bold">الطلاب النشطين</div>
                                </div>

                                {/* Attendance Rate */}
                                <div className="bg-[#141414] rounded-[2rem] p-5 flex flex-col border border-white/5 relative overflow-hidden">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 ${data.attendanceRate.trend >= 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                                            {data.attendanceRate.trend >= 0 ? '+' : ''}{data.attendanceRate.trend}%
                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d={data.attendanceRate.trend >= 0 ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"} />
                                            </svg>
                                        </div>
                                        <div className="w-10 h-10 bg-emerald-500/10 text-emerald-500 rounded-2xl flex items-center justify-center">
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                        </div>
                                    </div>
                                    <div className="text-3xl font-black text-white mb-1">{data.attendanceRate.rate}%</div>
                                    <div className="text-slate-400 text-xs font-bold">نسبة الحضور</div>
                                </div>

                                {/* Total Achievement */}
                                <div className="bg-[#141414] rounded-[2rem] p-5 flex flex-col border border-white/5 relative overflow-hidden">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="px-2 py-1"></div>
                                        <div className="w-10 h-10 bg-purple-500/10 text-purple-500 rounded-2xl flex items-center justify-center">
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                            </svg>
                                        </div>
                                    </div>
                                    <div className="text-3xl font-black text-white mb-1">{data.totalAchievement.toLocaleString()}</div>
                                    <div className="text-slate-400 text-xs font-bold">إجمالي الإنجاز</div>
                                </div>

                                {/* Learning Hours */}
                                <div className="bg-[#141414] rounded-[2rem] p-5 flex flex-col border border-white/5 relative overflow-hidden">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="px-2 py-1"></div>
                                        <div className="w-10 h-10 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center">
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                        </div>
                                    </div>
                                    <div className="text-3xl font-black text-white mb-1">{data.learningHours}h</div>
                                    <div className="text-slate-400 text-xs font-bold">ساعات التعلم</div>
                                </div>
                            </div>

                            {/* Recent Activity */}
                            <div>
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="text-white font-bold text-sm">النشاط الحديث</h3>
                                    <button className="text-blue-500 text-xs font-bold hover:text-blue-400 transition-colors">عرض الكل</button>
                                </div>

                                <div className="bg-[#141414] rounded-[2rem] p-6 border border-white/5">
                                    {data.recentActivity && data.recentActivity.length > 0 ? (
                                        <div className="flex flex-col gap-6">
                                            {data.recentActivity.map((activity, idx) => (
                                                <div key={idx} className="flex items-center gap-4 relative">
                                                    {/* Connecting Line */}
                                                    {idx !== data.recentActivity.length - 1 && (
                                                        <div className="absolute top-10 bottom-[-24px] right-5 w-px bg-white/5"></div>
                                                    )}
                                                    
                                                    <div className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center border ${activity.bgColor} ${activity.color} ${activity.borderColor}`}>
                                                        {activity.icon}
                                                    </div>
                                                    
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex justify-between items-start">
                                                            <h4 className="text-white font-bold text-sm truncate">{activity.studentName}</h4>
                                                            <span className="text-slate-500 text-[10px] font-bold shrink-0">{activity.timeAgo}</span>
                                                        </div>
                                                        <p className="text-slate-400 text-xs mt-1 truncate">{activity.description}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-center py-6 text-slate-500 text-sm font-bold">
                                            لا يوجد نشاط مسجل اليوم
                                        </div>
                                    )}
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-10 text-rose-500 font-bold">فشل جلب البيانات</div>
                    )}
                </div>
            </div>
        </div>
    );
}
