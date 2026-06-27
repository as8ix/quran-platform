'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';

function PointsReportsContent() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(false);
    const [pointsLog, setPointsLog] = useState([]);
    
    // Filters
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() - 7); // Default to last 7 days
        return d.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });
    const [selectedCategory, setSelectedCategory] = useState('ALL');
    const [selectedScope, setSelectedScope] = useState('all');

    // Halaqas info
    const [myHalaqas, setMyHalaqas] = useState([]);

    const CATEGORIES = [
        { id: 'ALL', name: 'الكل', icon: '📋' },
        { id: 'ATTENDANCE', name: 'حضور', icon: '⏰' },
        { id: 'QURAN', name: 'قرآن', icon: '📖' },
        { id: 'SPORTS', name: 'رياضي', icon: '⚽' },
        { id: 'CULTURAL', name: 'ثقافي', icon: '💡' },
        { id: 'SOCIAL', name: 'اجتماعي', icon: '🤝' },
        { id: 'BEHAVIOR', name: 'سلوك', icon: '⭐' },
        { id: 'MEDIA', name: 'إعلامي', icon: '📢' },
    ];

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const parsed = JSON.parse(storedUser);
            if (parsed.role !== 'TEACHER' && parsed.role !== 'SUPERVISOR') {
                router.push('/login');
            }
            setUser(parsed);
        } else {
            router.push('/login');
        }
    }, [router]);

    useEffect(() => {
        if (!user) return;
        const fetchHalaqaInfo = async () => {
            try {
                const res = await fetch(`/api/halaqas?teacherId=${user.id}`);
                if (res.ok) {
                    const halaqas = await res.json();
                    setMyHalaqas(halaqas);
                }
            } catch (e) {
                console.error(e);
            }
        };
        fetchHalaqaInfo();
    }, [user]);

    useEffect(() => {
        if (user && startDate && endDate) fetchReport();
    }, [user, startDate, endDate, selectedCategory]);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                teacherId: user.id,
                startDate,
                endDate,
                category: selectedCategory
            });
            const res = await fetch(`/api/points?${params.toString()}`);
            if (res.ok) {
                const data = await res.json();
                setPointsLog(data);
            } else {
                toast.error('حدث خطأ أثناء جلب التقرير');
            }
        } catch (error) {
            toast.error('حدث خطأ في الاتصال');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString) => {
        const d = new Date(dateString);
        return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
    };

    const totalPointsAwarded = pointsLog.reduce((sum, p) => sum + p.amount, 0);
    const positivePoints = pointsLog.filter(p => p.amount > 0).reduce((sum, p) => sum + p.amount, 0);
    const negativePoints = pointsLog.filter(p => p.amount < 0).reduce((sum, p) => sum + Math.abs(p.amount), 0);

    const getCategoryDetails = (catId) => {
        return CATEGORIES.find(c => c.id === catId) || { name: 'أخرى', icon: '📌' };
    };

    // Filter by scope locally
    const filteredPointsLog = pointsLog.filter(p => {
        if (selectedScope === 'all') return true;
        return p.student?.halaqa?.id === parseInt(selectedScope);
    });

    const displayTotal = filteredPointsLog.reduce((sum, p) => sum + p.amount, 0);

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 rtl font-noto pb-20" dir="rtl">
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-8 rounded-b-[3rem] shadow-xl relative overflow-hidden mb-8">
                <div className="absolute inset-0 bg-[url('/pattern.png')] opacity-10 mix-blend-overlay"></div>
                <div className="max-w-4xl mx-auto relative z-10">
                    <div className="flex justify-between items-center mb-6">
                        <button onClick={() => router.back()} className="w-10 h-10 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-2xl flex items-center justify-center transition-all">
                            <span className="text-xl">➔</span>
                        </button>
                        <h1 className="text-2xl font-bold flex-1 text-center">تقارير النقاط</h1>
                        <div className="w-10"></div>
                    </div>
                    <p className="text-center text-emerald-100 mb-8 opacity-90">تابع توزيع النقاط على الطلاب والمجموعات بدقة</p>
                    
                    {/* Summary Cards */}
                    <div className="grid grid-cols-3 gap-4 text-center">
                        <div className="bg-white/20 backdrop-blur-md rounded-2xl p-4 border border-white/20">
                            <div className="text-sm text-emerald-100 mb-1">إجمالي النقاط</div>
                            <div className="text-2xl font-black">{displayTotal}</div>
                        </div>
                        <div className="bg-emerald-500/40 backdrop-blur-md rounded-2xl p-4 border border-emerald-400/30">
                            <div className="text-sm text-emerald-100 mb-1">نقاط إيجابية</div>
                            <div className="text-2xl font-black text-emerald-50">+{positivePoints}</div>
                        </div>
                        <div className="bg-rose-500/40 backdrop-blur-md rounded-2xl p-4 border border-rose-400/30">
                            <div className="text-sm text-emerald-100 mb-1">نقاط مخصومة</div>
                            <div className="text-2xl font-black text-rose-100">-{negativePoints}</div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-4xl mx-auto px-4 space-y-6">
                
                {/* Filters */}
                <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 shadow-sm border border-slate-100 dark:border-slate-800 space-y-6">
                    <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
                        <span>🔍</span> تصفية التقرير
                    </h2>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">من تاريخ</label>
                            <input 
                                type="date" 
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-slate-700 dark:text-white focus:ring-2 focus:ring-emerald-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">إلى تاريخ</label>
                            <input 
                                type="date" 
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-slate-700 dark:text-white focus:ring-2 focus:ring-emerald-500"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">التصنيف</label>
                            <div className="flex flex-wrap gap-2">
                                {CATEGORIES.map(cat => (
                                    <button
                                        key={cat.id}
                                        onClick={() => setSelectedCategory(cat.id)}
                                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                                            selectedCategory === cat.id 
                                            ? 'bg-emerald-500 text-white' 
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                        }`}
                                    >
                                        {cat.icon} {cat.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">الحلقة</label>
                            <select 
                                value={selectedScope}
                                onChange={(e) => setSelectedScope(e.target.value)}
                                className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-slate-700 dark:text-white focus:ring-2 focus:ring-emerald-500"
                            >
                                <option value="all">جميع حلقاتي</option>
                                {myHalaqas.map(h => (
                                    <option key={h.id} value={h.id}>{h.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                {/* Results Table */}
                <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
                    <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-6 flex items-center gap-2">
                        <span>📊</span> سجل النقاط المفصل
                    </h2>
                    
                    {loading ? (
                        <div className="py-12 flex justify-center">
                            <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                        </div>
                    ) : filteredPointsLog.length === 0 ? (
                        <div className="py-12 text-center text-slate-500">
                            <div className="text-4xl mb-3">📭</div>
                            لا توجد نقاط مسجلة في هذه الفترة
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-right text-sm">
                                <thead>
                                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                                        <th className="pb-3 px-2 font-medium">الطالب</th>
                                        <th className="pb-3 px-2 font-medium">التصنيف</th>
                                        <th className="pb-3 px-2 font-medium">السبب</th>
                                        <th className="pb-3 px-2 font-medium text-center">النقاط</th>
                                        <th className="pb-3 px-2 font-medium">التاريخ</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredPointsLog.map(point => {
                                        const catDetails = getCategoryDetails(point.category);
                                        return (
                                            <tr key={point.id} className="border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                                <td className="py-3 px-2">
                                                    <div className="font-bold text-slate-800 dark:text-slate-200">{point.student?.name}</div>
                                                    <div className="text-xs text-slate-400">{point.student?.halaqa?.name}</div>
                                                </td>
                                                <td className="py-3 px-2">
                                                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300">
                                                        <span>{catDetails.icon}</span> {catDetails.name}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-2 text-slate-600 dark:text-slate-400 max-w-[200px] truncate" title={point.reason}>
                                                    {point.reason}
                                                </td>
                                                <td className="py-3 px-2 text-center">
                                                    <span className={`inline-flex items-center justify-center min-w-[2.5rem] px-2 py-1 rounded-lg font-bold text-sm ${point.amount > 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'}`}>
                                                        {point.amount > 0 ? '+' : ''}{point.amount}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-2 text-slate-500 text-xs" dir="ltr">
                                                    {formatDate(point.createdAt)}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}

export default function PointsReports() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-slate-50 dark:bg-slate-950" />}>
            <PointsReportsContent />
        </Suspense>
    );
}
