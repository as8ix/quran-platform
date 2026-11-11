'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Btn from '../../../components/Btn';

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
    const [filterLevel, setFilterLevel] = useState('student'); // 'student' | 'family'
    const [selectedStudentId, setSelectedStudentId] = useState('all');
    const [selectedFamilyId, setSelectedFamilyId] = useState('all');
    const [selectedPointIds, setSelectedPointIds] = useState([]);

    // UI State
    const [activeTab, setActiveTab] = useState('log'); // 'log' | 'students' | 'families'

    // حالات حذف / تصفير النقاط نهائياً من قاعدة البيانات
    const [showResetModal, setShowResetModal] = useState(false);
    const [isResetting, setIsResetting] = useState(false);
    const [resetHalaqaScope, setResetHalaqaScope] = useState('all');
    const [resetMode, setResetMode] = useState('all'); // 'all' | 'from_date' | 'after_date' | 'before_date'
    const [resetDateTime, setResetDateTime] = useState(() => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T00:00`;
    });
    const [resetEndDateTime, setResetEndDateTime] = useState(() => {
        const d = new Date();
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T23:59`;
    });

    // Halaqas info
    const [myHalaqas, setMyHalaqas] = useState([]);
    // All students from teacher's halaqas (for dropdown, independent of pointsLog)
    const [allStudents, setAllStudents] = useState([]);
    const [allFamilies, setAllFamilies] = useState([]);

    const CATEGORIES = [
        { id: 'ALL', name: 'الكل', icon: '📋' },
        { id: 'ATTENDANCE', name: 'حضور', icon: '⏰' },
        { id: 'QURAN', name: 'قرآن', icon: '📖' },
        { id: 'SPORTS', name: 'رياضي', icon: '⚽' },
        { id: 'CULTURAL', name: 'ثقافي', icon: '💡' },
        { id: 'SOCIAL', name: 'اجتماعي', icon: '🤝' },
        { id: 'BEHAVIOR', name: 'سلوك', icon: '⭐' },
        { id: 'MEDIA', name: 'إعلامي', icon: '📸' },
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
                    
                    // Fetch all students from teacher's halaqas (includes merged)
                    const studentRes = await fetch(`/api/students?teacherId=${user.id}`);
                    if (studentRes.ok) {
                        const students = await studentRes.json();
                        setAllStudents(students);
                    }
                    
                    // Fetch all families from teacher's halaqas (includes merged)
                    const familyRes = await fetch(`/api/families?teacherId=${user.id}`);
                    if (familyRes.ok) {
                        const families = await familyRes.json();
                        setAllFamilies(families);
                    }
                }
            } catch (e) {
                console.error(e);
            }
        };
        fetchHalaqaInfo();
    }, [user]);

    useEffect(() => {
        if (user && startDate && endDate) {
            fetchReport();
            setSelectedPointIds([]); // Reset selection on fetch
        }
    }, [user, startDate, endDate, selectedCategory, selectedStudentId]);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                teacherId: user.id,
                startDate,
                endDate,
                category: selectedCategory
            });
            if (selectedStudentId !== 'all') {
                params.append('studentId', selectedStudentId);
            }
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

    const handleDeletePoint = async (pointId) => {
        if (!confirm('هل أنت متأكد من حذف هذه النقاط؟')) return;
        
        try {
            const res = await fetch(`/api/points?pointId=${pointId}`, { method: 'DELETE' });
            if (res.ok) {
                toast.success('تم حذف النقاط بنجاح');
                setPointsLog(prev => prev.filter(p => p.id !== pointId));
                setSelectedPointIds(prev => prev.filter(id => id !== pointId));
                fetchReport();
            } else {
                toast.error('حدث خطأ أثناء حذف النقاط');
            }
        } catch (error) {
            toast.error('حدث خطأ في الاتصال');
        }
    };

    const handleMultiDelete = async () => {
        if (selectedPointIds.length === 0) return;
        if (!confirm(`هل أنت متأكد من حذف ${selectedPointIds.length} من النقاط؟`)) return;

        try {
            const res = await fetch(`/api/points?pointIds=${selectedPointIds.join(',')}`, { method: 'DELETE' });
            if (res.ok) {
                toast.success('تم حذف النقاط بنجاح');
                setPointsLog(prev => prev.filter(p => !selectedPointIds.includes(p.id)));
                setSelectedPointIds([]);
                fetchReport();
            } else {
                toast.error('حدث خطأ أثناء حذف النقاط');
            }
        } catch (error) {
            toast.error('حدث خطأ في الاتصال');
        }
    };

    const handleResetPoints = async () => {
        if (!user?.id) return;

        let confirmMsg = '';
        let queryParams = new URLSearchParams();

        if (resetHalaqaScope === 'all') {
            queryParams.set('teacherId', String(user.id));
        } else {
            queryParams.set('halaqaId', String(resetHalaqaScope));
        }

        const scopeLabel = resetHalaqaScope === 'all'
            ? (combinedHalaqas.length > 1 ? 'جميع حلقاتك' : (combinedHalaqas[0]?.name || 'حلقتك'))
            : (combinedHalaqas.find(h => String(h.id) === String(resetHalaqaScope))?.name || 'الحلقة المحددة');

        if (resetMode === 'all') {
            confirmMsg = `تأكيد تصفير النقاط:\nهل أنت متأكد من تصفير جميع نقاط الطلاب والمجموعات في (${scopeLabel})؟\n\nلا يمكن التراجع عن هذا الإجراء.`;
        } else if (resetMode === 'after_date') {
            if (!resetDateTime) {
                toast.error('يرجى تحديد التاريخ والوقت');
                return;
            }
            queryParams.set('fromDate', new Date(resetDateTime).toISOString());
            const formatted = new Date(resetDateTime).toLocaleString('ar-SA');
            confirmMsg = `تأكيد حذف النقاط:\nسيتم حذف النقاط المسجلة منذ (${formatted}) وحتى الآن في (${scopeLabel}).\n\nهل ترغب بالمتابعة؟`;
        } else if (resetMode === 'from_date') {
            if (!resetDateTime || !resetEndDateTime) {
                toast.error('يرجى تحديد تاريخ البداية وتاريخ النهاية');
                return;
            }
            const startObj = new Date(resetDateTime);
            const endObj = new Date(resetEndDateTime);
            if (startObj > endObj) {
                toast.error('تاريخ البداية يجب أن يكون قبل تاريخ النهاية');
                return;
            }
            queryParams.set('fromDate', startObj.toISOString());
            queryParams.set('toDate', endObj.toISOString());
            const formattedStart = startObj.toLocaleString('ar-SA');
            const formattedEnd = endObj.toLocaleString('ar-SA');
            confirmMsg = `تأكيد حذف النقاط:\nسيتم حذف النقاط المسجلة خلال الفترة من (${formattedStart}) إلى (${formattedEnd}) في (${scopeLabel}).\n\nهل ترغب بالمتابعة؟`;
        }

        if (!confirm(confirmMsg)) return;

        setIsResetting(true);
        try {
            const res = await fetch(`/api/points?${queryParams.toString()}`, { method: 'DELETE' });
            const data = await res.json();
            if (res.ok) {
                const deletedCount = data?.count ?? data?.deleted ?? 0;
                toast.success(`تم حذف ${deletedCount} سجل نقاط بنجاح`);
                setShowResetModal(false);
                try {
                    localStorage.removeItem(`teacher_points_${user.id}`);
                    localStorage.removeItem(`teacher_leaderboard_student_${user.id}`);
                    localStorage.removeItem(`teacher_leaderboard_family_${user.id}`);
                } catch (e) {}
                fetchReport();
            } else {
                toast.error(data?.error || 'حدث خطأ أثناء حذف النقاط');
            }
        } catch (error) {
            console.error(error);
            toast.error('حدث خطأ في الاتصال بالخادم');
        } finally {
            setIsResetting(false);
        }
    };

    const togglePointSelection = (id) => {
        setSelectedPointIds(prev => 
            prev.includes(id) ? prev.filter(pId => pId !== id) : [...prev, id]
        );
    };

    const toggleAllPoints = () => {
        if (selectedPointIds.length === filteredPointsLog.length && filteredPointsLog.length > 0) {
            setSelectedPointIds([]);
        } else {
            setSelectedPointIds(filteredPointsLog.map(p => p.id));
        }
    };

    const DAY_NAMES = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

    const formatDate = (dateString) => {
        const d = new Date(dateString);
        const dayName = DAY_NAMES[d.getDay()];
        const hijriDate = d.toLocaleDateString('ar-SA-u-ca-islamic-umalqura-nu-latn', {
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
        });
        const time = d.toLocaleTimeString('ar-SA-u-nu-latn', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        });
        return { dayName, dateStr: `${hijriDate} ، ${time}` };
    };

    const getCategoryDetails = (catId) => {
        return CATEGORIES.find(c => c.id === catId) || { name: 'أخرى', icon: '📌' };
    };

    // Get student IDs belonging to the selected family (for family filter)
    const selectedFamilyStudentIds = selectedFamilyId !== 'all' 
        ? allFamilies.find(f => f.id === parseInt(selectedFamilyId))?.students?.map(s => s.id) || []
        : [];

    // Filter by scope, level, student, and family locally
    const filteredPointsLog = pointsLog.filter(p => {
        if (selectedScope !== 'all') {
            const scopeId = parseInt(selectedScope);
            if (!((p.student?.halaqa?.id === scopeId) || (p.family?.halaqaId === scopeId))) return false;
        }

        if (filterLevel === 'student') {
            if (!p.student) return false;
            if (selectedStudentId !== 'all') {
                if (p.student.id !== parseInt(selectedStudentId)) return false;
            }
        } else if (filterLevel === 'family') {
            if (selectedFamilyId !== 'all') {
                // Show both family-level points AND individual student points for family members
                const isFamilyPoint = p.family && p.family.id === parseInt(selectedFamilyId);
                const isStudentInFamily = p.student && selectedFamilyStudentIds.includes(p.student.id);
                if (!isFamilyPoint && !isStudentInFamily) return false;
            } else {
                // Show all family points + student points that belong to any family
                if (!p.family && !(p.student?.family)) return false;
            }
        }

        return true;
    });

    // Build student dropdown from allStudents (fetched from API, independent of pointsLog)
    const uniqueStudents = allStudents.filter(s => {
        if (selectedScope !== 'all') {
            const scopeId = parseInt(selectedScope);
            if (s.halaqaId !== scopeId) return false;
        }
        return true;
    }).sort((a, b) => a.name.localeCompare(b.name, 'ar'));

    // Build family dropdown from allFamilies (fetched from API, independent of pointsLog)
    const uniqueFamilies = allFamilies.filter(f => {
        if (selectedScope !== 'all') {
            const scopeId = parseInt(selectedScope);
            if (f.halaqaId !== scopeId) return false;
        }
        return true;
    }).sort((a, b) => a.name.localeCompare(b.name, 'ar'));

    // Build halaqas dropdown from myHalaqas including all merged partners
    const allHalaqasMap = new Map();
    myHalaqas.forEach(h => {
        allHalaqasMap.set(h.id, h);
        // Add merged parent
        if (h.mergedWith) allHalaqasMap.set(h.mergedWith.id, h.mergedWith);
        // Add merged partners (children)
        if (h.mergedPartners) h.mergedPartners.forEach(p => allHalaqasMap.set(p.id, p));
    });
    const combinedHalaqas = Array.from(allHalaqasMap.values()).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));

    // Helper to get halaqa name by ID
    const getHalaqaName = (halaqaId) => allHalaqasMap.get(halaqaId)?.name || '';

    // Reset student filter if scope changes
    useEffect(() => {
        setSelectedStudentId('all');
    }, [selectedScope]);

    const displayTotal = filteredPointsLog.reduce((sum, p) => sum + p.amount, 0);
    const positivePoints = filteredPointsLog.filter(p => p.amount > 0).reduce((sum, p) => sum + p.amount, 0);
    const negativePoints = filteredPointsLog.filter(p => p.amount < 0).reduce((sum, p) => sum + Math.abs(p.amount), 0);

    // Compute Leaderboards
    const studentTotals = {};
    const familyTotals = {};

    filteredPointsLog.forEach(p => {
        // Students Leaderboard
        if (p.student) {
            if (!studentTotals[p.student.id]) {
                studentTotals[p.student.id] = { id: p.student.id, name: p.student.name, halaqa: p.student.halaqa?.name, total: 0 };
            }
            studentTotals[p.student.id].total += p.amount;
        }

        // Families Leaderboard
        let famId, famName, famHalaqa;
        if (p.family) {
            famId = p.family.id;
            famName = p.family.name;
        } else if (p.student && p.student.family) {
            famId = p.student.family.id;
            famName = p.student.family.name;
            famHalaqa = p.student.halaqa?.name;
        }

        if (famId) {
            if (!familyTotals[famId]) {
                familyTotals[famId] = { id: famId, name: famName, halaqa: famHalaqa, total: 0, studentPoints: 0, familyPoints: 0 };
            }
            familyTotals[famId].total += p.amount;
            if (p.family) familyTotals[famId].familyPoints += p.amount;
            else familyTotals[famId].studentPoints += p.amount;
        }
    });

    const studentsLeaderboard = Object.values(studentTotals).sort((a,b) => b.total - a.total);
    const familiesLeaderboard = Object.values(familyTotals).sort((a,b) => b.total - a.total);

    return (
        <div className="min-h-screen bg-slate-50 rtl font-noto pb-20" dir="rtl">
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-8 rounded-b-[3rem] shadow-xl relative overflow-hidden mb-8">
                <div className="absolute inset-0 opacity-10 mix-blend-overlay" style={{backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.3) 1px, transparent 0)", backgroundSize: "24px 24px"}}></div>
                <div className="max-w-4xl mx-auto relative z-10">
                    <div className="flex justify-between items-center mb-6">
                        <button onClick={() => router.back()} className="w-10 h-10 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-2xl flex items-center justify-center transition-all print:hidden">
                            <span className="text-xl">➔</span>
                        </button>
                        <h1 className="text-2xl font-bold flex-1 text-center">تقارير النقاط</h1>
                        <button onClick={() => window.print()} className="w-10 h-10 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-2xl flex items-center justify-center transition-all print:hidden" title="طباعة التقرير">
                            <span className="text-xl">🖨️</span>
                        </button>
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
                <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 space-y-6 print:hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                            </svg>
                            <span>تصفية التقرير</span>
                        </h2>
                        <button
                            type="button"
                            onClick={() => setShowResetModal(true)}
                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-200 transition-all active:scale-95"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            <span>حذف / تصفير النقاط</span>
                        </button>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">من تاريخ</label>
                            <input 
                                type="date" 
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="w-full bg-slate-50 border-none rounded-xl p-3 text-slate-700 focus:ring-2 focus:ring-emerald-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">إلى تاريخ</label>
                            <input 
                                type="date" 
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="w-full bg-slate-50 border-none rounded-xl p-3 text-slate-700 focus:ring-2 focus:ring-emerald-500"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">التصنيف</label>
                            <div className="flex flex-wrap gap-2">
                                {CATEGORIES.map(cat => (
                                    <button
                                        key={cat.id}
                                        onClick={() => setSelectedCategory(cat.id)}
                                        className={"px-3 py-1.5 rounded-lg text-sm font-medium transition-colors " + (
                                            selectedCategory === cat.id 
                                            ? "bg-emerald-500 text-white" 
                                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                        )}
                                    >
                                        {cat.icon} {cat.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-2">الحلقة</label>
                            <select 
                                value={selectedScope}
                                onChange={(e) => setSelectedScope(e.target.value)}
                                className="w-full bg-slate-50 border-none rounded-xl p-3 text-slate-700 focus:ring-2 focus:ring-emerald-500"
                            >
                                <option value="all">جميع حلقاتي</option>
                                {combinedHalaqas.map(h => (
                                    <option key={h.id} value={h.id}>{h.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-500 mb-3">مستوى التصفية</label>
                            <div className="flex gap-4">
                                <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                                    <input 
                                        type="radio" 
                                        name="filterLevel"
                                        value="student"
                                        checked={filterLevel === 'student'}
                                        onChange={() => { setFilterLevel('student'); setSelectedFamilyId('all'); }}
                                        className="w-4 h-4 text-emerald-500 focus:ring-emerald-500"
                                    />
                                    <span className="text-sm font-bold">فردي (طلاب)</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                                    <input 
                                        type="radio" 
                                        name="filterLevel"
                                        value="family"
                                        checked={filterLevel === 'family'}
                                        onChange={() => { setFilterLevel('family'); setSelectedStudentId('all'); }}
                                        className="w-4 h-4 text-emerald-500 focus:ring-emerald-500"
                                    />
                                    <span className="text-sm font-bold">مجموعات (أسر)</span>
                                </label>
                            </div>
                        </div>

                        <div>
                            {filterLevel === 'student' ? (
                                <>
                                    <label className="block text-sm font-medium text-slate-500 mb-2">الطالب</label>
                                    <select 
                                        value={selectedStudentId}
                                        onChange={(e) => setSelectedStudentId(e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-xl p-3 text-slate-700 focus:ring-2 focus:ring-emerald-500"
                                    >
                                        <option value="all">جميع الطلاب</option>
                                        {uniqueStudents.map(s => (
                                            <option key={s.id} value={s.id}>{s.name} {s.halaqa ? `(${s.halaqa.name})` : ''}</option>
                                        ))}
                                    </select>
                                </>
                            ) : (
                                <>
                                    <label className="block text-sm font-medium text-slate-500 mb-2">المجموعة (الأسرة)</label>
                                    <select 
                                        value={selectedFamilyId}
                                        onChange={(e) => setSelectedFamilyId(e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-xl p-3 text-slate-700 focus:ring-2 focus:ring-emerald-500"
                                    >
                                        <option value="all">جميع المجموعات</option>
                                        {uniqueFamilies.map(f => {
                                            const halaqaName = getHalaqaName(f.halaqaId);
                                            return (
                                                <option key={f.id} value={f.id}>{f.name}{halaqaName ? ` (${halaqaName})` : ''}</option>
                                            );
                                        })}
                                    </select>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex bg-slate-200/50 p-1.5 rounded-2xl print:hidden">
                    <button 
                        onClick={() => setActiveTab('log')}
                        className={"flex-1 py-3 text-sm font-bold rounded-xl transition-all " + (activeTab === 'log' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700:text-slate-300')}
                    >
                        📝 سجل العمليات
                    </button>
                    <button 
                        onClick={() => setActiveTab('students')}
                        className={"flex-1 py-3 text-sm font-bold rounded-xl transition-all " + (activeTab === 'students' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700:text-slate-300')}
                    >
                        👤 صدارة الطلاب
                    </button>
                    <button 
                        onClick={() => setActiveTab('families')}
                        className={"flex-1 py-3 text-sm font-bold rounded-xl transition-all " + (activeTab === 'families' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700:text-slate-300')}
                    >
                        👥 صدارة الأسر
                    </button>
                </div>

                {/* Results Container */}
                <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 overflow-hidden print:shadow-none print:border-none print:p-0">
                    {loading ? (
                        <div className="py-12 flex justify-center">
                            <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                        </div>
                    ) : filteredPointsLog.length === 0 ? (
                        <div className="py-12 text-center text-slate-500">
                            <div className="text-4xl mb-3">📭</div>
                            لا توجد بيانات مسجلة في هذه الفترة
                        </div>
                    ) : (
                        <>
                            {activeTab === 'log' && (
                                <div className="space-y-4">
                                    {selectedPointIds.length > 0 && (
                                        <div className="flex justify-end print:hidden">
                                            <Btn 
                                                onClick={handleMultiDelete}
                                                className="bg-rose-500 hover:bg-rose-600 text-white px-4 py-2 rounded-xl text-sm font-bold shadow-sm transition-colors flex items-center gap-2"
                                            >
                                                <span>🗑️</span> حذف السجلات المحددة ({selectedPointIds.length})
                                            </Btn>
                                        </div>
                                    )}
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-right text-sm">
                                            <thead>
                                                <tr className="border-b border-slate-100 text-slate-500">
                                                    <th className="pb-3 px-2 font-medium text-center">اليوم</th>
                                                    <th className="pb-3 px-2 font-medium print:hidden w-10 text-center">
                                                        <input 
                                                            type="checkbox" 
                                                            className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-500"
                                                            checked={filteredPointsLog.length > 0 && selectedPointIds.length === filteredPointsLog.length}
                                                            onChange={toggleAllPoints}
                                                        />
                                                    </th>
                                                    <th className="pb-3 px-2 font-medium">الاسم</th>
                                                    <th className="pb-3 px-2 font-medium">التصنيف</th>
                                                    <th className="pb-3 px-2 font-medium">السبب</th>
                                                    <th className="pb-3 px-2 font-medium text-center">النقاط</th>
                                                    <th className="pb-3 px-2 font-medium text-center">الراصد</th>
                                                    <th className="pb-3 px-2 font-medium">التاريخ</th>
                                                    <th className="pb-3 px-2 font-medium text-center print:hidden">إجراء</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                            {filteredPointsLog.map(point => {
                                                const catDetails = getCategoryDetails(point.category);
                                                const isFamilyPoint = !!point.family;
                                                const entityName = point.student ? point.student.name : (point.family ? point.family.name : 'غير معروف');
                                                const halaqaName = point.student?.halaqa?.name || point.family?.halaqa?.name;

                                                return (
                                                    <tr key={point.id} className="border-b border-slate-50 hover:bg-slate-50:bg-slate-800/50 transition-colors">
                                                        <td className="py-3 px-2 text-center">
                                                            <span className="text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100 px-2 py-0.5 rounded-md">
                                                                {formatDate(point.createdAt).dayName}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-2 text-center print:hidden">
                                                            <input 
                                                                type="checkbox" 
                                                                className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-500"
                                                                checked={selectedPointIds.includes(point.id)}
                                                                onChange={() => togglePointSelection(point.id)}
                                                            />
                                                        </td>
                                                        <td className="py-3 px-2">
                                                            <div className="font-bold text-slate-800">
                                                                {isFamilyPoint && <span className="text-xs bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded-md ml-1 inline-block align-middle">مجموعة</span>}
                                                                {entityName}
                                                            </div>
                                                            {halaqaName && <div className="text-xs text-slate-400 mt-0.5">{halaqaName}</div>}
                                                        </td>
                                                        <td className="py-3 px-2">
                                                            <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 rounded-lg text-xs font-medium text-slate-600">
                                                                <span>{catDetails.icon}</span> {catDetails.name}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-2 text-slate-600 max-w-[200px] truncate" title={point.reason}>
                                                            {point.reason}
                                                        </td>
                                                        <td className="py-3 px-2 text-center">
                                                            <span className={"inline-flex items-center justify-center min-w-[2.5rem] px-2 py-1 rounded-lg font-bold text-sm " + (point.amount > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700')}>
                                                                {point.amount > 0 ? '+' : ''}{point.amount}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-2 text-center text-slate-500 font-medium truncate max-w-[100px]" title={point.teacher?.name || point.observerStudent?.name || 'النظام'}>
                                                            {point.teacher ? point.teacher.name.split(' ')[0] : (point.observerStudent ? point.observerStudent.name.split(' ')[0] : 'النظام')}
                                                        </td>
                                                        <td className="py-3 px-2 text-slate-500 text-xs whitespace-nowrap">
                                                            {formatDate(point.createdAt).dateStr}
                                                        </td>
                                                        <td className="py-3 px-2 text-center print:hidden">
                                                            <Btn 
                                                                onClick={() => handleDeletePoint(point.id)}
                                                                className="text-rose-500 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 p-1.5 rounded-lg transition-colors inline-flex justify-center items-center"
                                                                title="حذف هذه النقاط"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                                                            </Btn>
                                                        </td>
                                                    </tr>
                                                )
                                            })}
                                        </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'students' && (
                                <div className="space-y-3">
                                    {studentsLeaderboard.length === 0 ? (
                                        <div className="text-center py-8 text-slate-400">لا يوجد طلاب ضمن هذه التصفية</div>
                                    ) : (
                                        studentsLeaderboard.map((student, idx) => (
                                            <div key={student.id} className="flex items-center p-4 bg-slate-50 rounded-2xl border border-slate-100 transition-all hover:border-emerald-200:border-emerald-900/50">
                                                <div className={"w-8 h-8 rounded-full flex items-center justify-center font-black text-sm shrink-0 ml-4 " + (idx === 0 ? 'bg-amber-100 text-amber-600' : idx === 1 ? 'bg-slate-200 text-slate-600' : idx === 2 ? 'bg-orange-100 text-orange-600' : 'bg-slate-100 text-slate-400')}>
                                                    {idx + 1}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="font-bold text-slate-800 truncate">{student.name}</div>
                                                    {student.halaqa && <div className="text-xs text-slate-400">{student.halaqa}</div>}
                                                </div>
                                                <div className={"text-lg font-black shrink-0 " + (student.total >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
                                                    {student.total > 0 ? '+' : ''}{student.total}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            {activeTab === 'families' && (
                                <div className="space-y-3">
                                    {familiesLeaderboard.length === 0 ? (
                                        <div className="text-center py-8 text-slate-400">لا توجد أسر ضمن هذه التصفية</div>
                                    ) : (
                                        familiesLeaderboard.map((fam, idx) => (
                                            <div key={fam.id} className="flex items-center p-4 bg-slate-50 rounded-2xl border border-slate-100 transition-all hover:border-indigo-200:border-indigo-900/50">
                                                <div className={"w-8 h-8 rounded-full flex items-center justify-center font-black text-sm shrink-0 ml-4 " + (idx === 0 ? 'bg-amber-100 text-amber-600' : idx === 1 ? 'bg-slate-200 text-slate-600' : idx === 2 ? 'bg-orange-100 text-orange-600' : 'bg-slate-100 text-slate-400')}>
                                                    {idx + 1}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="font-bold text-slate-800 truncate">{fam.name}</div>
                                                    {fam.halaqa && <div className="text-xs text-slate-400">{fam.halaqa}</div>}
                                                    
                                                    {/* Break down of points */}
                                                    <div className="flex gap-3 mt-1.5">
                                                        <div className="text-[10px] text-slate-500 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                                                            نقاط الأفراد: <span className="font-bold text-slate-700">{fam.studentPoints > 0 ? '+' : ''}{fam.studentPoints}</span>
                                                        </div>
                                                        <div className="text-[10px] text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                                                            نقاط المجموعة: <span className="font-bold text-indigo-700">{fam.familyPoints > 0 ? '+' : ''}{fam.familyPoints}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className={"text-lg font-black shrink-0 " + (fam.total >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
                                                    {fam.total > 0 ? '+' : ''}{fam.total}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>

            </div>

            {/* Modal: حذف / تصفير النقاط نهائياً من قاعدة البيانات */}
            {showResetModal && (
                <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[2rem] p-6 sm:p-8 shadow-2xl relative border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto custom-scrollbar">
                        <button
                            onClick={() => !isResetting && setShowResetModal(false)}
                            className="absolute top-6 left-6 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                        </button>

                        <div className="text-center mb-6">
                            <div className="w-16 h-16 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-3">
                                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                            </div>
                            <h2 className="text-2xl font-black text-slate-800 dark:text-white">حذف وتصفير النقاط</h2>
                            <p className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 mt-1.5">
                                حدد طريقة الحذف المطلوبة؛ علماً بأنه لا يمكن استرجاع النقاط بعد الحذف
                            </p>
                        </div>

                        {combinedHalaqas.length > 1 && (
                            <div className="mb-5">
                                <label className="block text-xs font-black text-slate-500 dark:text-slate-400 mb-2">نطاق الحلقة:</label>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setResetHalaqaScope('all')}
                                        className={`px-4 py-2 rounded-xl text-xs font-black border-2 transition-all ${
                                            resetHalaqaScope === 'all'
                                                ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                        }`}
                                    >
                                        جميع الحلقات ({combinedHalaqas.length})
                                    </button>
                                    {combinedHalaqas.map(h => (
                                        <button
                                            key={h.id}
                                            type="button"
                                            onClick={() => setResetHalaqaScope(String(h.id))}
                                            className={`px-4 py-2 rounded-xl text-xs font-black border-2 transition-all inline-flex items-center gap-1.5 ${
                                                String(resetHalaqaScope) === String(h.id)
                                                    ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                                                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                            }`}
                                        >
                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                            </svg>
                                            <span>{h.name}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="space-y-3 mb-6">
                            <label className="block text-xs font-black text-slate-500 dark:text-slate-400 mb-1">خيارات الحذف:</label>

                            <button
                                type="button"
                                onClick={() => setResetMode('all')}
                                className={`w-full text-right p-4 rounded-2xl border-2 transition-all flex items-start gap-3.5 ${
                                    resetMode === 'all'
                                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-rose-300'
                                }`}
                            >
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${resetMode === 'all' ? 'bg-rose-600 text-white' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <div className="font-black text-slate-800 dark:text-white text-sm sm:text-base">تصفير جميع النقاط</div>
                                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                                        حذف كافة نقاط الطلاب والمجموعات وبدء الرصد من الصفر.
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => setResetMode('after_date')}
                                className={`w-full text-right p-4 rounded-2xl border-2 transition-all flex items-start gap-3.5 ${
                                    resetMode === 'after_date'
                                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-rose-300'
                                }`}
                            >
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${resetMode === 'after_date' ? 'bg-rose-600 text-white' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <div className="font-black text-slate-800 dark:text-white text-sm sm:text-base">حذف النقاط منذ تاريخ محدد</div>
                                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                                        حذف جميع النقاط المسجلة بدءاً من التاريخ المحدد وحتى الآن.
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => setResetMode('from_date')}
                                className={`w-full text-right p-4 rounded-2xl border-2 transition-all flex items-start gap-3.5 ${
                                    resetMode === 'from_date'
                                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-rose-300'
                                }`}
                            >
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${resetMode === 'from_date' ? 'bg-rose-600 text-white' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <div className="font-black text-slate-800 dark:text-white text-sm sm:text-base">حذف النقاط خلال فترة محددة</div>
                                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                                        حذف النقاط المسجلة بين تاريخ البداية وتاريخ النهاية.
                                    </p>
                                </div>
                            </button>
                        </div>

                        {resetMode !== 'all' && (
                            <div className="mb-6 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4">
                                <div>
                                    <label className="block text-xs font-black text-slate-600 dark:text-slate-300 mb-1.5">
                                        {resetMode === 'after_date' ? 'بداية الحذف من تاريخ ووقت:' : 'من تاريخ ووقت:'}
                                    </label>
                                    <input
                                        type="datetime-local"
                                        dir="ltr"
                                        value={resetDateTime}
                                        onChange={e => setResetDateTime(e.target.value)}
                                        className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 font-bold text-slate-800 dark:text-white outline-none focus:border-rose-500"
                                    />
                                </div>

                                {resetMode === 'from_date' && (
                                    <div>
                                        <label className="block text-xs font-black text-slate-600 dark:text-slate-300 mb-1.5">
                                            إلى تاريخ ووقت:
                                        </label>
                                        <input
                                            type="datetime-local"
                                            dir="ltr"
                                            value={resetEndDateTime}
                                            onChange={e => setResetEndDateTime(e.target.value)}
                                            className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 font-bold text-slate-800 dark:text-white outline-none focus:border-rose-500"
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={handleResetPoints}
                                disabled={isResetting}
                                className="flex-1 py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:bg-rose-400 text-white font-black text-base shadow-lg shadow-rose-200 dark:shadow-none transition-all active:scale-95 flex items-center justify-center gap-2"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                                <span>
                                    {isResetting
                                        ? 'جاري التنفيذ...'
                                        : resetMode === 'all'
                                            ? 'تصفير جميع النقاط'
                                            : 'حذف النقاط المحددة'}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowResetModal(false)}
                                disabled={isResetting}
                                className="px-6 py-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function PointsReports() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
            <PointsReportsContent />
        </Suspense>
    );
}
