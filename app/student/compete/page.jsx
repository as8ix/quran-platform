'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { formatHijri } from '../../utils/dateUtils';
import Navbar from '../../components/Navbar';
export default function StudentCompetePage() {
    const router = useRouter();
    const [student, setStudent] = useState(null);
    const [points, setPoints] = useState(0);
    const [leaderboard, setLeaderboard] = useState([]);
    const [attendanceLog, setAttendanceLog] = useState([]);
    const [sessions, setSessions] = useState([]);
    const [quranicDayStats, setQuranicDayStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showStreakInfoModal, setShowStreakInfoModal] = useState(false);
    const [activeTab, setActiveTab] = useState('overview'); // overview, leaderboard

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) { router.push('/login'); return; }
        const user = JSON.parse(storedUser);
        if (user.role !== 'STUDENT') { router.push('/login'); return; }
        fetchData(user.id);
    }, []);

    const fetchData = async (id) => {
        try {
            const [studentRes, pointsRes, attendanceRes, sessionsRes, quranicRes] = await Promise.all([
                fetch(`/api/students?id=${id}&full=true`),
                fetch(`/api/auto-points?studentId=${id}&aggregate=true`),
                fetch(`/api/attendance?studentId=${id}`),
                fetch(`/api/sessions?studentId=${id}`),
                fetch(`/api/quranic-days/stats`).catch(() => null)
            ]);

            if (studentRes.ok) {
                const data = await studentRes.json();
                const myData = Array.isArray(data) ? data.find(s => s.id === id || s.id === parseInt(id)) : data;
                if (myData && !myData.error) {
                    setStudent(myData);
                    // Fetch leaderboard for the student's halaqa
                    if (myData.halaqaId) {
                        try {
                            const lbRes = await fetch(`/api/auto-points?aggregate=true&halaqaId=${myData.halaqaId}`);
                            if (lbRes.ok) {
                                const lbData = await lbRes.json();
                                setLeaderboard(lbData.sort((a, b) => b.totalPoints - a.totalPoints));
                            }
                        } catch (e) { console.error(e); }
                    }
                }
            }

            if (pointsRes.ok) {
                const pointsData = await pointsRes.json();
                // auto-points aggregate returns { id, totalPoints, ... }
                const myEntry = Array.isArray(pointsData)
                    ? pointsData.find(p => p.id === id || p.id === parseInt(id) || p.studentId === id || p.studentId === parseInt(id))
                    : null;
                setPoints(myEntry ? myEntry.totalPoints : 0);
            }

            if (attendanceRes && attendanceRes.ok) {
                setAttendanceLog(await attendanceRes.json() || []);
            }

            if (sessionsRes && sessionsRes.ok) {
                const rawSessions = await sessionsRes.json();
                setSessions([...rawSessions].sort((a, b) => new Date(b.date) - new Date(a.date)));
            }

            if (quranicRes && quranicRes.ok) {
                setQuranicDayStats(await quranicRes.json());
            }
        } catch (error) {
            console.error("Error fetching data", error);
        } finally {
            setLoading(false);
        }
    };

    // Streak calculation (same logic from page.jsx)
    const calculateStreak = () => {
        if (!attendanceLog || !sessions || !student) return 0;
        const criteria = student.halaqa?.streakCriteria || 'ATTENDANCE_AND_DAILY_TARGET';
        const attendedDates = attendanceLog.filter(a => a.status === 'PRESENT' || a.status === 'حاضر').map(a => new Date(a.date).toDateString());
        const fullSessionDates = sessions.filter(s => s.isGoalAchieved === true).map(s => new Date(s.date).toDateString());
        const anySessionDates = sessions.map(s => new Date(s.date).toDateString());
        let rawValidDates = [];
        if (criteria === 'ATTENDANCE_ONLY') rawValidDates = attendedDates;
        else if (criteria === 'DAILY_TARGET_ONLY') rawValidDates = fullSessionDates;
        else if (criteria === 'ATTENDANCE_AND_ANY_RECITATION') rawValidDates = attendedDates.filter(d => anySessionDates.includes(d));
        else rawValidDates = attendedDates.filter(d => fullSessionDates.includes(d));
        const validDates = [...new Set(rawValidDates)].sort((a, b) => new Date(b) - new Date(a));
        if (validDates.length === 0) return 0;
        let streak = 0;
        let currentDate = new Date(); currentDate.setHours(0, 0, 0, 0);
        for (let i = 0; i < 90; i++) {
            let dateStr = currentDate.toDateString();
            let dayOfWeek = currentDate.getDay();
            let isWeekend = dayOfWeek === 4 || dayOfWeek === 5 || dayOfWeek === 6;
            if (validDates.includes(dateStr)) streak++;
            else if (!isWeekend && i !== 0) break;
            currentDate.setDate(currentDate.getDate() - 1);
        }
        return streak;
    };

    const formatDays = (count) => {
        if (count === 0) return "0 يوم";
        if (count === 1) return "يوم واحد";
        if (count === 2) return "يومان";
        if (count >= 3 && count <= 10) return `${count} أيام`;
        if (count >= 11 && count <= 99) return `${count} يومًا`;
        return `${count} يوم`;
    };

    if (loading || !student) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-noto rtl" dir="rtl">
                <main className="max-w-2xl mx-auto px-4 pt-8 pb-24 space-y-6 animate-pulse">
                    <div className="h-48 bg-slate-200 dark:bg-slate-900 rounded-[2.5rem]"></div>
                    <div className="h-36 bg-slate-200 dark:bg-slate-900 rounded-[2.5rem]"></div>
                    <div className="h-64 bg-slate-200 dark:bg-slate-900 rounded-[2.5rem]"></div>
                </main>
            </div>
        );
    }

    const streak = calculateStreak();
    let streakColor, streakBg, streakLabel, streakFilterStyle, streakSizeClass;
    if (streak >= 12) {
        streakColor = "text-sky-500"; streakBg = "from-sky-500 to-blue-600"; streakLabel = "أسطورة! 3 أسابيع";
        streakFilterStyle = { filter: 'hue-rotate(210deg) saturate(1.5)' }; streakSizeClass = "w-20 h-20";
    } else if (streak >= 8) {
        streakColor = "text-red-500"; streakBg = "from-red-500 to-rose-600"; streakLabel = "مواظبة أسبوعين";
        streakFilterStyle = { filter: 'hue-rotate(330deg) saturate(1.5)' }; streakSizeClass = "w-16 h-16";
    } else if (streak >= 4) {
        streakColor = "text-amber-500"; streakBg = "from-amber-500 to-orange-600"; streakLabel = "مواظبة أسبوع";
        streakFilterStyle = { filter: 'hue-rotate(30deg) brightness(1.1)' }; streakSizeClass = "w-14 h-14";
    } else if (streak > 0) {
        streakColor = "text-amber-500"; streakBg = "from-amber-400 to-orange-500"; streakLabel = "بداية الأسبوع";
        streakFilterStyle = { filter: 'hue-rotate(30deg) brightness(1.1)' }; streakSizeClass = "w-12 h-12";
    } else {
        streakColor = "text-slate-400"; streakBg = "from-slate-400 to-slate-500"; streakLabel = "انطفأت الشعلة!";
        streakFilterStyle = { filter: 'grayscale(1) opacity(0.6)' }; streakSizeClass = "w-10 h-10";
    }

    const myRank = leaderboard.findIndex(s => s.id === student.id || s.id === parseInt(student.id)) + 1;

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-noto rtl transition-colors duration-300" dir="rtl">
            <main className="max-w-2xl mx-auto px-4 pt-32 pb-24">

                {/* Page Title */}
                <div className="flex items-center gap-4 mb-8">
                    <h1 className="text-3xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                        <span className="w-12 h-12 bg-amber-50 dark:bg-amber-900/30 rounded-2xl flex items-center justify-center text-xl shadow-inner border border-amber-100 dark:border-amber-800">⚡</span>
                        المنافسة والحماس
                    </h1>
                </div>

                {/* ═══════════════ الشعلة ═══════════════ */}
                <div
                    onClick={() => setShowStreakInfoModal(true)}
                    className="relative bg-gradient-to-br from-slate-900 to-slate-800 rounded-[2.5rem] p-8 mb-8 shadow-2xl border border-slate-700/50 overflow-hidden cursor-pointer group hover:scale-[1.01] transition-all"
                >
                    <div className="absolute top-0 left-0 w-48 h-48 bg-amber-500/10 blur-[80px] rounded-full pointer-events-none"></div>
                    <div className="relative z-10 flex items-center gap-6">
                        <div className={`${streakSizeClass} transition-all duration-500 flex-shrink-0`}>
                            <img src="/fire-animated.webp" alt="شعلة" className="w-full h-full object-contain drop-shadow-lg" style={streakFilterStyle} />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center gap-3 mb-1">
                                <h2 className={`text-3xl font-black ${streakColor}`}>{formatDays(streak)}</h2>
                                <span className="text-xs font-bold text-slate-500 bg-slate-800 px-3 py-1 rounded-full border border-slate-700">
                                    {streakLabel}
                                </span>
                            </div>
                            <p className="text-slate-400 text-sm font-bold">🔥 شعلة المواظبة على الحضور والتسميع</p>
                        </div>
                        <button className="w-8 h-8 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded-full flex items-center justify-center text-xs font-black border border-slate-700 transition-colors">
                            i
                        </button>
                    </div>


                </div>

                {/* ═══════════════ النقاط والترتيب ═══════════════ */}
                <div className="flex items-center gap-4 mb-6">
                    <div className="flex items-center gap-3">
                        <span className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center text-lg border border-indigo-200 dark:border-indigo-800">🌟</span>
                        <h2 className="text-xl font-black text-slate-800 dark:text-white">النقاط والترتيب</h2>
                    </div>
                    <div className="flex-1 h-px bg-gradient-to-l from-transparent via-indigo-200 dark:via-indigo-800 to-transparent"></div>
                </div>

                {/* Points + Rank Summary */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="premium-glass p-6 rounded-[2rem] border border-white dark:border-slate-700 text-center bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20">
                        <div className="w-14 h-14 bg-white dark:bg-indigo-900/50 rounded-full flex items-center justify-center text-2xl mb-3 mx-auto shadow-lg border border-indigo-100 dark:border-indigo-800">🌟</div>
                        <div className="text-4xl font-black text-indigo-600 dark:text-indigo-400 mb-1">{points}</div>
                        <p className="text-xs font-bold text-slate-500">مجموع نقاطك</p>
                    </div>
                    <div className="premium-glass p-6 rounded-[2rem] border border-white dark:border-slate-700 text-center bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20">
                        <div className="w-14 h-14 bg-white dark:bg-amber-900/50 rounded-full flex items-center justify-center text-2xl mb-3 mx-auto shadow-lg border border-amber-100 dark:border-amber-800">🏅</div>
                        <div className="text-4xl font-black text-amber-600 dark:text-amber-400 mb-1">{myRank > 0 ? `#${myRank}` : '—'}</div>
                        <p className="text-xs font-bold text-slate-500">ترتيبك في الحلقة</p>
                    </div>
                </div>

                {/* Award Points Banner */}
                {student.canAwardPoints && (
                    <div onClick={() => router.push('/student/points')} className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 p-4 rounded-[2rem] border border-emerald-200 dark:border-emerald-800/50 shadow-md flex items-center justify-between gap-4 mb-6 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer group">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center text-2xl shrink-0 shadow-sm">🌟</div>
                            <div className="text-right">
                                <h3 className="font-black text-emerald-800 dark:text-emerald-300 text-base">رصد نقاط للزملاء</h3>
                                <p className="text-emerald-600 dark:text-emerald-400/80 text-xs font-bold">أنت طالب مفوض</p>
                            </div>
                        </div>
                        <div className="bg-emerald-500 text-white px-4 py-2 rounded-xl font-black text-sm shrink-0 shadow-lg shadow-emerald-500/20">فتح</div>
                    </div>
                )}

                {/* Mini Leaderboard */}
                <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-6 shadow-xl border border-slate-200 dark:border-slate-800 mb-8">
                    <div className="flex justify-between items-center mb-5">
                        <h3 className="font-black text-slate-800 dark:text-white flex items-center gap-2">
                            <span>🏆</span> ترتيب الحلقة
                        </h3>
                        <span className="text-xs font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">{leaderboard.length} طالب</span>
                    </div>
                    <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar">
                        {leaderboard.length > 0 ? (() => {
                            const myIndex = leaderboard.findIndex(s => s.id === student.id || s.id === parseInt(student.id));
                            if (myIndex === -1) return null;
                            const startIndex = Math.max(0, myIndex - 2);
                            const endIndex = Math.min(leaderboard.length, myIndex + 3);
                            const displayLeaderboard = leaderboard.slice(startIndex, endIndex);
                            
                            return displayLeaderboard.map((s) => {
                                const isMe = s.id === student.id || s.id === parseInt(student.id);
                                const realIdx = leaderboard.indexOf(s);
                                const medal = realIdx === 0 ? '🥇' : realIdx === 1 ? '🥈' : realIdx === 2 ? '🥉' : `${realIdx + 1}`;
                                return (
                                    <div key={s.id} className={`flex items-center gap-3 p-3 rounded-2xl transition-all ${isMe ? 'bg-emerald-50 dark:bg-emerald-900/20 border-2 border-emerald-500 shadow-lg shadow-emerald-500/10' : 'bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50'}`}>
                                        {/* Rank badge */}
                                        <div className={`w-7 h-7 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${realIdx < 3 ? 'text-base' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                                            {medal}
                                        </div>
                                        {/* Avatar */}
                                        <div className={`w-9 h-9 rounded-full shrink-0 overflow-hidden border-2 ${isMe ? 'border-emerald-400' : 'border-slate-200 dark:border-slate-600'} shadow-sm`}>
                                            {s.avatar ? (
                                                <img src={s.avatar} alt={s.name} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                                            ) : (
                                                <div className={`w-full h-full flex items-center justify-center text-xs font-black ${isMe ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                                                    {s.name?.charAt(0) || '؟'}
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            {(() => {
                                                const sStreak = isMe ? (streak || 0) : (s.streak || 0);
                                                let sFilter = 'grayscale(1) opacity(0.35)';
                                                let sTitle = 'الشعلة منطفئة (0 يوم)';
                                                if (sStreak >= 12) {
                                                    sFilter = 'hue-rotate(210deg) saturate(1.5)';
                                                    sTitle = `شعلة أسطورية (${sStreak} يوم)`;
                                                } else if (sStreak >= 8) {
                                                    sFilter = 'hue-rotate(330deg) saturate(1.5)';
                                                    sTitle = `شعلة مميزة (${sStreak} يوم)`;
                                                } else if (sStreak >= 4) {
                                                    sFilter = 'hue-rotate(30deg) brightness(1.1)';
                                                    sTitle = `شعلة مواظبة (${sStreak} يوم)`;
                                                } else if (sStreak > 0) {
                                                    sFilter = 'hue-rotate(30deg) brightness(1.1)';
                                                    sTitle = `شعلة نشطة (${sStreak} يوم)`;
                                                }

                                                return (
                                                    <p className={`font-black text-sm truncate flex items-center gap-1.5 ${isMe ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-800 dark:text-white'}`}>
                                                        <span>{isMe ? `${s.name} (أنت)` : s.name}</span>
                                                        <span className="inline-flex items-center justify-center w-4 h-4 shrink-0" title={sTitle}>
                                                            <img 
                                                                src="/fire-animated.webp" 
                                                                alt="شعلة" 
                                                                className={`w-full h-full object-contain ${sStreak === 0 ? 'grayscale opacity-40' : 'drop-shadow-sm'}`} 
                                                                style={{ filter: sFilter }} 
                                                            />
                                                        </span>
                                                    </p>
                                                );
                                            })()}
                                        </div>
                                        <div className={`font-black text-sm ${isMe ? 'text-emerald-600 dark:text-emerald-400' : 'text-indigo-600 dark:text-indigo-400'}`}>
                                            {s.totalPoints} نقطة
                                        </div>
                                    </div>
                                );
                            });
                        })() : (
                            <div className="text-center py-8 text-slate-400">
                                <span className="text-4xl mb-3 block opacity-30">🏆</span>
                                <p className="font-bold">لا توجد نقاط بعد</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* ═══════════════ اليوم القرآني ═══════════════ */}
                {quranicDayStats && quranicDayStats.eventName && (
                    <>
                        <div className="flex items-center gap-4 mb-6">
                            <div className="flex items-center gap-3">
                                <span className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl flex items-center justify-center text-lg border border-emerald-200 dark:border-emerald-800">📅</span>
                                <h2 className="text-xl font-black text-slate-800 dark:text-white">اليوم القرآني</h2>
                            </div>
                            <div className="flex-1 h-px bg-gradient-to-l from-transparent via-emerald-200 dark:via-emerald-800 to-transparent"></div>
                        </div>

                        <div
                            onClick={() => router.push('/quranic-days')}
                            className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-[2.5rem] p-6 shadow-2xl shadow-emerald-500/20 text-white relative overflow-hidden cursor-pointer group hover:scale-[1.01] transition-all mb-8"
                        >
                            <div className="absolute top-0 right-0 w-40 h-40 bg-white/5 blur-[60px] rounded-full pointer-events-none"></div>
                            <div className="relative z-10">
                                <div className="flex justify-between items-center mb-4">
                                    <div className="flex items-center gap-3">
                                        <span className="text-3xl">📖</span>
                                        <div>
                                            <h3 className="text-xl font-black">{quranicDayStats.eventName}</h3>
                                            <p className="text-emerald-100 text-xs font-bold mt-1">اضغط للمزيد من التفاصيل</p>
                                        </div>
                                    </div>
                                    <div className="bg-white/20 px-4 py-2 rounded-xl font-black text-sm backdrop-blur-sm border border-white/10">
                                        مباشر 🟢
                                    </div>
                                </div>
                                {quranicDayStats.totalPages > 0 && (
                                    <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/10 mt-4">
                                        <div className="flex justify-between items-center">
                                            <span className="text-emerald-100 text-sm font-bold">إجمالي الصفحات</span>
                                            <span className="text-2xl font-black">{quranicDayStats.totalPages}</span>
                                        </div>
                                        {quranicDayStats.targetPages && (
                                            <div className="mt-3 bg-white/10 rounded-full h-3 overflow-hidden">
                                                <div className="bg-white h-full rounded-full transition-all duration-1000" style={{ width: `${Math.min(100, (quranicDayStats.totalPages / quranicDayStats.targetPages) * 100)}%` }}></div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </>
                )}

            </main>

            {/* Streak Info Modal */}
            {showStreakInfoModal && (
                <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-md overflow-hidden shadow-2xl relative">
                        <button onClick={() => setShowStreakInfoModal(false)} className="absolute top-4 left-4 w-10 h-10 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 rounded-full flex items-center justify-center text-lg font-black transition-colors z-10">✕</button>
                        <div className="p-8 pb-6 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-slate-800 dark:to-slate-900 border-b border-amber-100 dark:border-slate-800 text-center relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 blur-3xl rounded-full"></div>
                            <div className="w-20 h-20 mx-auto mb-4 bg-white dark:bg-slate-800 rounded-3xl flex items-center justify-center shadow-lg border border-amber-200 dark:border-slate-700 relative z-10">
                                <span className="text-4xl">🔥</span>
                            </div>
                            <h3 className="font-black text-2xl text-slate-900 dark:text-white relative z-10">شعلة المواظبة</h3>
                            <p className="text-sm font-bold text-slate-500 mt-2 relative z-10">حافظ على حضورك وتسميعك يومياً!</p>
                        </div>
                        <div className="p-6 space-y-4 max-h-[50vh] overflow-y-auto custom-scrollbar">
                            {[
                                { label: 'بداية الأسبوع', desc: 'من يوم إلى 3 أيام مواظبة.', color: 'text-amber-500', filter: { filter: 'hue-rotate(30deg) brightness(1.1)' } },
                                { label: 'مواظبة أسبوعين', desc: 'من 8 أيام مواظبة فأكثر.', color: 'text-red-500', filter: { filter: 'hue-rotate(330deg) saturate(1.5)' } },
                                { label: 'مواظبة 3 أسابيع (الأسطورة)', desc: '12 يوماً مواظبة فأكثر!', color: 'text-sky-500', filter: { filter: 'hue-rotate(210deg) saturate(1.5)' } },
                            ].map((level, idx) => (
                                <div key={idx} className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                                    <div className="w-12 h-12 shrink-0"><img src="/fire-animated.webp" alt="نار" className="w-full h-full object-contain drop-shadow-sm" style={level.filter} /></div>
                                    <div className="text-right">
                                        <h4 className={`font-black ${level.color} text-sm`}>{level.label}</h4>
                                        <p className="text-[11px] font-bold text-slate-500 leading-tight mt-1">{level.desc}</p>
                                    </div>
                                </div>
                            ))}
                            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-right">
                                <h4 className="font-black text-sm text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2 justify-end">كيف تعمل؟ 💡</h4>
                                <ul className="text-[12px] font-bold text-slate-500 space-y-3 list-disc list-inside">
                                    <li>تزيد الشعلة يومياً عند <span className="text-emerald-500">حضورك وتسميعك</span> في الحلقة.</li>
                                    <li>أيام الإجازات الأسبوعية (الخميس، الجمعة، السبت) <span className="text-sky-500">لا تقطع</span> الشعلة.</li>
                                    <li>الغياب ليوم واحد يؤدي إلى <span className="text-red-500">انطفاء الشعلة</span> والعودة للصفر!</li>
                                </ul>
                            </div>
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-800 border-t border-slate-100 dark:border-slate-700">
                            <button onClick={() => setShowStreakInfoModal(false)} className="w-full bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-900 py-3.5 rounded-xl font-black transition-all active:scale-95 shadow-lg">فهمت ذلك!</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
