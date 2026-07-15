'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useTheme } from '../../components/ThemeProvider';
import LoadingScreen from '../../components/LoadingScreen';

// Wheel Components
import StudentSelector from '../../components/wheel/StudentSelector';
import WheelOfNames from '../../components/wheel/WheelOfNames';
import { PurposeModal, WinnerModal } from '../../components/wheel/WheelModals';
import Navbar from '../../components/Navbar';
import BackButton from '../../components/BackButton';

export default function WheelPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const halaqaId = searchParams.get('halaqaId');

    const { isDarkMode, toggleDarkMode } = useTheme();

    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);
    const [halaqaName, setHalaqaName] = useState('');

    // My halaqa data
    const [students, setStudents] = useState([]);
    const [families, setFamilies] = useState([]);

    // Merged halaqa support
    const [mergedHalaqas, setMergedHalaqas] = useState([]);
    const [studentScope, setStudentScope] = useState('my'); // 'my' | <halaqa_id>
    const [mergedStudentsMap, setMergedStudentsMap] = useState({}); // halaqaId -> { students, families }

    // Wheel state
    const [purpose, setPurpose] = useState(null);
    const [selectedStudentIds, setSelectedStudentIds] = useState([]);
    const [winner, setWinner] = useState(null);
    const [eligibleStudents, setEligibleStudents] = useState({ attendance: [], goal: [] });

    useEffect(() => {
        const userStr = localStorage.getItem('user');
        if (!userStr) { router.push('/login'); return; }

        const userData = JSON.parse(userStr);
        if (userData.role !== 'TEACHER' && userData.role !== 'SUPERVISOR') {
            router.push('/login');
            return;
        }
        setUser(userData);

        if (!halaqaId) {
            toast.error('لم يتم تحديد الحلقة');
            router.push('/teacher');
            return;
        }

        fetchData(halaqaId);
    }, []);

    const fetchData = async (hId) => {
        try {
            const [stRes, famRes, mergedRes] = await Promise.all([
                fetch(`/api/students?halaqaId=${hId}&t=${Date.now()}`),
                fetch(`/api/families?halaqaId=${hId}&t=${Date.now()}`),
                fetch(`/api/halaqas/${hId}/merged-students`, { cache: 'no-store' })
            ]);

            let mergedList = [];
            if (stRes.ok && famRes.ok) {
                const studentsData = await stRes.json();
                const familiesData = await famRes.json();
                setStudents(studentsData);
                setFamilies(familiesData);

                // Initialize with all primary students, but this might get overridden by purpose selection
                setSelectedStudentIds(studentsData.map(s => s.id));
            } else {
                toast.error('خطأ في تحميل البيانات');
            }

            // Handle merged halaqas
            if (mergedRes.ok) {
                const mergedData = await mergedRes.json();
                if (mergedData.mergedHalaqas?.length > 0) {
                    mergedList = mergedData.mergedHalaqas;
                } else if (mergedData.mergedHalaqaName) {
                    mergedList = [{ id: mergedData.mergedHalaqaId, name: mergedData.mergedHalaqaName }];
                }
                setMergedHalaqas(mergedList);

                // Pre-fetch merged halaqa students/families
                for (const mh of mergedList) {
                    fetchMergedHalaqaData(mh.id);
                }
            }

            // Fetch wheel eligibility (attendance and goals)
            const mergedIdsParam = mergedList.map(m => m.id).join(',');
            const eligRes = await fetch(`/api/wheel-eligibility?halaqaId=${hId}&mergedIds=${mergedIdsParam}`);
            if (eligRes.ok) {
                const eligData = await eligRes.json();
                setEligibleStudents({
                    attendance: eligData.attendanceEligibleIds || [],
                    goal: eligData.goalEligibleIds || []
                });
            }

        } catch (error) {
            toast.error('حدث خطأ أثناء الاتصال بالسيرفر');
        } finally {
            setLoading(false);
        }
    };

    const fetchMergedHalaqaData = async (mhId) => {
        try {
            const [stRes, famRes] = await Promise.all([
                fetch(`/api/students?halaqaId=${mhId}&t=${Date.now()}`),
                fetch(`/api/families?halaqaId=${mhId}&t=${Date.now()}`)
            ]);
            if (stRes.ok && famRes.ok) {
                const studentsData = await stRes.json();
                const familiesData = await famRes.json();
                setMergedStudentsMap(prev => ({
                    ...prev,
                    [mhId]: { students: studentsData, families: familiesData }
                }));
            }
        } catch (err) {
            console.error('Error fetching merged data', err);
        }
    };

    const handlePurposeSelect = async (selectedPurpose) => {
        let type = selectedPurpose;
        let selectedDate = null;
        if (typeof selectedPurpose === 'object') {
            type = selectedPurpose.type;
            selectedDate = selectedPurpose.date;
        }

        setPurpose(type);
        
        let currentEligible = eligibleStudents;

        if (selectedDate && type === 'attendance') {
            try {
                const mergedIdsParam = Object.keys(mergedStudentsMap).join(',');
                const eligRes = await fetch(`/api/wheel-eligibility?halaqaId=${halaqaId}&mergedIds=${mergedIdsParam}&date=${selectedDate}`);
                if (eligRes.ok) {
                    const eligData = await eligRes.json();
                    currentEligible = {
                        ...currentEligible,
                        attendance: eligData.attendanceEligibleIds || []
                    };
                }
            } catch (err) {
                console.error('Failed to fetch custom date eligibility', err);
            }
        }
        
        if (type === 'attendance') {
            if (currentEligible.attendance.length > 0) {
                setSelectedStudentIds(currentEligible.attendance);
                toast.success(`تم إضافة ${currentEligible.attendance.length} طالب حاضر تلقائياً! 🎓`, { duration: 4000 });
            } else {
                setSelectedStudentIds([]);
                toast.error(selectedDate ? 'لم يتم تحضير أي طالب في هذا التاريخ!' : 'لم يتم تحضير أي طالب اليوم!', { duration: 3000 });
            }
        } else if (type === 'goal') {
            if (currentEligible.goal.length > 0) {
                setSelectedStudentIds(currentEligible.goal);
                toast.success(`تم إضافة ${currentEligible.goal.length} طالب منجز للورد اليوم تلقائياً! 🌟`, { duration: 4000 });
            } else {
                setSelectedStudentIds([]);
                toast.error('لم ينجز أي طالب الورد اليوم!', { duration: 3000 });
            }
        } else {
            // For 'other' purpose, we already selected all primary students by default
        }
    };

    // Derive current scope's students & families
    const scopeStudents = studentScope === 'my' ? students : (mergedStudentsMap[studentScope]?.students || []);
    const scopeFamilies = studentScope === 'my' ? families : (mergedStudentsMap[studentScope]?.families || []);

    const handleStudentSelect = (student) => {
        if (!selectedStudentIds.includes(student.id)) {
            setSelectedStudentIds(prev => [...prev, student.id]);
        }
    };

    const handleRemoveStudent = (studentId) => {
        setSelectedStudentIds(prev => prev.filter(id => id !== studentId));
    };

    const handleWin = (winningStudent) => {
        setWinner(winningStudent);
    };

    const handleKeepWinner = () => setWinner(null);

    const handleRemoveWinner = () => {
        if (winner) handleRemoveStudent(winner.id);
        setWinner(null);
    };

    if (loading) return <LoadingScreen />;

    // ALL students across all scopes (my + merged) — deduplicated by ID
    const allStudents = Array.from(
        new Map(
            [...students, ...Object.values(mergedStudentsMap).flatMap(d => d.students)]
                .map(s => [s.id, s])
        ).values()
    );

    // Students currently in the wheel
    const wheelStudents = allStudents.filter(s => selectedStudentIds.includes(s.id));

    const purposeLabel = purpose === 'attendance' ? '📝 تسجيل الحضور'
        : purpose === 'goal' ? '🎯 إنجاز الهدف'
        : '✨ اختيار عشوائي';

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 rtl font-noto relative overflow-hidden" dir="rtl">
            {/* Purpose Modal on load */}
            {!purpose && <PurposeModal onSelect={handlePurposeSelect} />}

            {/* Winner Modal */}
            {winner && <WinnerModal winner={winner} onKeep={handleKeepWinner} onRemove={handleRemoveWinner} />}

            {/* Background blur decorative shapes */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden opacity-20 dark:opacity-30">
                <div className="absolute top-[10%] right-[10%] w-[40%] h-[40%] bg-indigo-500 rounded-full blur-[150px]"></div>
                <div className="absolute bottom-[10%] left-[10%] w-[40%] h-[40%] bg-emerald-500 rounded-full blur-[150px]"></div>
            </div>

            <Navbar userType={user?.role === 'SUPERVISOR' ? 'supervisor' : 'teacher'} userName={user?.name} />

            <main className="max-w-7xl mx-auto px-4 pt-28 pb-12 relative z-10">
                <BackButton 
                    href="/teacher" 
                    text="العودة للرئيسية" 
                    className="mb-8" 
                />
                
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                            <span>🎡</span> عجلة الأسماء
                        </h1>
                        <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mt-1">{purposeLabel}</p>
                    </div>
                    {purpose && (
                        <button
                            onClick={() => setPurpose(null)}
                            className="px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm self-start sm:self-auto flex items-center gap-2"
                        >
                            تغيير الإعدادات ⚙️
                        </button>
                    )}
                </div>

                <div className="flex flex-col lg:flex-row gap-8 items-start">

                    {/* Left: Wheel */}
                    <div className="w-full lg:w-2/3 xl:w-3/4 flex flex-col items-center">
                        <div className="w-full bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-xl p-8 lg:p-12">
                            <WheelOfNames students={wheelStudents} onWin={handleWin} />

                            {/* Wheel chips */}
                            <div className="mt-12">
                                <div className="flex items-center justify-between mb-4 border-b border-slate-100 dark:border-slate-800 pb-2">
                                    <h3 className="font-bold text-slate-600 dark:text-slate-300 text-sm">
                                        الطلاب في العجلة ({wheelStudents.length})
                                    </h3>
                                    {wheelStudents.length > 0 && (
                                        <button
                                            onClick={() => setSelectedStudentIds([])}
                                            className="text-xs font-bold text-rose-500 hover:text-rose-600 px-3 py-1 bg-rose-50 dark:bg-rose-500/10 rounded-lg transition-colors"
                                        >
                                            إفراغ العجلة
                                        </button>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-2 max-h-[150px] overflow-y-auto custom-scrollbar pr-2">
                                    {wheelStudents.map(student => (
                                        <div key={student.id} className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                                {student.name.split(' ').slice(0, 2).join(' ')}
                                            </span>
                                            <button
                                                onClick={() => handleRemoveStudent(student.id)}
                                                className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 hover:bg-rose-500 hover:text-white text-slate-500 dark:text-slate-400 flex items-center justify-center text-[10px] font-bold transition-colors"
                                            >✕</button>
                                        </div>
                                    ))}
                                    {wheelStudents.length === 0 && (
                                        <p className="text-xs text-slate-400 font-bold py-2 w-full text-center">لا يوجد طلاب في العجلة حالياً</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right: Student Selector */}
                    <div className="w-full lg:w-1/3 xl:w-1/4 lg:sticky lg:top-28">
                        <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-xl flex flex-col max-h-[700px] overflow-hidden">

                            {/* Student selector (uses current scope) */}
                            {studentScope !== 'my' && !mergedStudentsMap[studentScope] ? (
                                <div className="flex-1 flex flex-col items-center justify-center p-8 gap-3">
                                    <div className="w-8 h-8 border-3 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
                                    <p className="text-sm font-bold text-slate-400">جاري تحميل بيانات الحلقة...</p>
                                </div>
                            ) : (
                                <StudentSelector
                                    families={scopeFamilies}
                                    students={scopeStudents}
                                    onStudentSelect={handleStudentSelect}
                                    selectedIds={selectedStudentIds}
                                >
                                    {/* Merged scope tabs */}
                                    {mergedHalaqas.length > 0 && (
                                        <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs overflow-x-auto gap-1">
                                            <button
                                                onClick={() => setStudentScope('my')}
                                                className={`flex-1 px-3 py-2 rounded-lg font-black transition-all whitespace-nowrap ${studentScope === 'my' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 dark:text-slate-500'}`}
                                            >👥 طلابي</button>
                                            {mergedHalaqas.map(h => {
                                                const cleanName = h.name.replace(/^حلقة\s*:?\s*/, '');
                                                return (
                                                    <button
                                                        key={h.id}
                                                        onClick={() => setStudentScope(h.id)}
                                                        className={`flex-1 px-3 py-2 rounded-lg font-black transition-all whitespace-nowrap ${studentScope === h.id ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 dark:text-slate-500'}`}
                                                    >
                                                        👥 {cleanName}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                    
                                    {/* Add all from this scope shortcut */}
                                    {scopeStudents.length > 0 && (
                                        <button
                                            onClick={() => {
                                                const newIds = scopeStudents.map(s => s.id).filter(id => !selectedStudentIds.includes(id));
                                                setSelectedStudentIds(prev => [...prev, ...newIds]);
                                            }}
                                            className="w-full py-2.5 text-xs font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800 rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-900/30 transition-colors shadow-sm"
                                        >
                                            + إضافة جميع الطلاب للعجلة
                                        </button>
                                    )}
                                </StudentSelector>
                            )}
                        </div>
                    </div>
                </div>
            </main>

            <style jsx global>{`
                .custom-scrollbar::-webkit-scrollbar { width: 5px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.2); border-radius: 10px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(99,102,241,0.4); }
            `}</style>
        </div>
    );
}
