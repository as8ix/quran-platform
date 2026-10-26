'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../../components/Navbar';
import LoadingScreen from '../../components/LoadingScreen';
import BackButton from '../../components/BackButton';
import CreateQuranExamModal from '../../components/CreateQuranExamModal';
import ExamHistoryModal from '../../components/ExamHistoryModal';

export default function ExamsPage() {
    const router = useRouter();
    const [students, setStudents] = useState([]);
    const [teacherHalaqas, setTeacherHalaqas] = useState([]);
    const [selectedHalaqaId, setSelectedHalaqaId] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [subscription, setSubscription] = useState(null);
    
    // For viewing exams
    const [exams, setExams] = useState({});

    const getFirstName = (fullName) => {
        if (!fullName) return '';
        return fullName.trim().split(/\s+/)[0];
    };

    const teacherName = user ? `أهلًا ${getFirstName(user.name)} 👋` : 'أهلًا 👋';

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        }

        fetch('/api/subscription')
            .then(res => res.json())
            .then(data => {
                if (data?.subscription) setSubscription(data.subscription);
            })
            .catch(console.error);
    }, []);

    useEffect(() => {
        const fetchStudents = async () => {
            if (!user) return;
            setLoading(true);
            try {
                // Fetch teacher's own halaqas (excluding merged ones)
                const halaqasRes = await fetch(`/api/halaqas?teacherId=${user.id}`);
                let myHalaqas = [];
                if (halaqasRes.ok) {
                    myHalaqas = await halaqasRes.json();
                    setTeacherHalaqas(myHalaqas);
                }

                // Collect IDs of halaqas owned directly by this teacher
                const myHalaqaIds = new Set(myHalaqas.map(h => h.id));
                const currentTeacherHalaqaId = myHalaqas.length > 0 ? myHalaqas[0].id : null;

                let url = `/api/students?teacherId=${user.id}&excludeMerged=true`;
                if (currentTeacherHalaqaId) {
                    url += `&halaqaId=${currentTeacherHalaqaId}`;
                }

                const response = await fetch(url);
                const data = await response.json();

                // Double protection: strictly ensure only students belonging to teacher's halaqas are present
                const directStudents = Array.isArray(data)
                    ? data.filter(s => myHalaqaIds.size === 0 || myHalaqaIds.has(s.halaqaId))
                    : [];

                setStudents(directStudents);

                // Fetch exams for these direct students
                const examsPromises = directStudents.map(s => 
                    fetch(`/api/quran-exams?studentId=${s.id}`)
                        .then(res => res.json())
                        .catch(() => [])
                );
                const examsResults = await Promise.all(examsPromises);
                
                const examsMap = {};
                directStudents.forEach((s, i) => {
                    examsMap[s.id] = Array.isArray(examsResults[i]) ? examsResults[i] : [];
                });
                setExams(examsMap);
            } catch (error) {
                console.error("Error fetching students:", error);
                toast.error("فشل تحميل قائمة الطلاب");
            } finally {
                setLoading(false);
            }
        };
        fetchStudents();
    }, [user]);

    const displayedStudents = useMemo(() => {
        return students.filter(student => {
            const matchesHalaqa = selectedHalaqaId === 'all' || student.halaqaId === parseInt(selectedHalaqaId);
            const matchesSearch = !searchQuery.trim() || student.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
            return matchesHalaqa && matchesSearch;
        });
    }, [students, selectedHalaqaId, searchQuery]);

    if (loading) return <LoadingScreen message="جاري تحميل الطلاب..." />;

    if (subscription && subscription.plan !== 'PRO') {
        return (
            <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 font-noto transition-colors duration-300 pb-20" dir="rtl">
                <Navbar userType="teacher" userName={teacherName} onLogout={() => router.push('/login')} />
                <main className="max-w-3xl mx-auto px-4 pt-32 text-center">
                    <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center text-5xl mx-auto mb-6 shadow-2xl shadow-amber-500/20">
                        👑
                    </div>
                    <span className="inline-block px-4 py-1.5 rounded-full text-xs font-black bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800 mb-4">
                        ميزة حصرية للباقة الاحترافية
                    </span>
                    <h1 className="text-3xl sm:text-4xl font-black font-amiri mb-4 text-slate-900 dark:text-white">
                        نظام الاختبارات القرآنية المتطور 🎯
                    </h1>
                    <p className="text-slate-600 dark:text-slate-400 text-base max-w-lg mx-auto mb-8 leading-relaxed">
                        نظام متكامل للمجمعات الكبرى لإدارة لجان الاختبارات القرآنية، وفروع الحفظ، واحتساب درجات التجويد العملي والنظري وحسم التنبيهات والأخطاء بدقة.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                        <button
                            onClick={() => router.push('/supervisor/billing')}
                            className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-2xl font-black shadow-lg hover:shadow-xl hover:scale-105 transition-all text-sm"
                        >
                            ترقية باقة المجمع إلى الاحترافية 🚀
                        </button>
                        <button
                            onClick={() => router.push('/teacher')}
                            className="w-full sm:w-auto px-8 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-2xl font-bold hover:bg-slate-50 transition-colors text-sm"
                        >
                            ← العودة للوحة المعلم
                        </button>
                    </div>
                </main>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 font-noto transition-colors duration-300">
            <Navbar userType="teacher" userName={teacherName} onLogout={() => router.push('/login')} />

            <main className="max-w-5xl mx-auto px-4 pt-28 pb-12">
                <BackButton 
                    href="/teacher" 
                    text="عودة للقائمة الرئيسية" 
                    className="mb-6" 
                />

                <div className="mb-8 space-y-4">
                    <div>
                        <h1 className="text-3xl md:text-4xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-3">
                            <span className="text-4xl">🎯</span>
                            اختبارات الأجزاء
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm md:text-base">
                            اختر الطالب لبدء أو استعراض اختبارات الأجزاء
                        </p>
                    </div>

                    {/* Filter and Search Bar */}
                    <div className="flex flex-col sm:flex-row gap-3 pt-2">
                        {/* Search Input */}
                        <div className="relative flex-1">
                            <input
                                type="text"
                                placeholder="بحث عن اسم الطالب..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl py-3 pr-11 pl-4 text-sm font-bold text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all shadow-sm"
                            />
                            <svg className="w-5 h-5 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>

                        {/* Multi-Halaqa selector if teacher has more than one halaqa */}
                        {teacherHalaqas.length > 1 && (
                            <div className="sm:w-60">
                                <select
                                    value={selectedHalaqaId}
                                    onChange={(e) => setSelectedHalaqaId(e.target.value)}
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl py-3 px-4 text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all shadow-sm cursor-pointer"
                                >
                                    <option value="all">جميع حلقاتك ({teacherHalaqas.length})</option>
                                    {teacherHalaqas.map(h => (
                                        <option key={h.id} value={h.id}>{h.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
                    <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center">
                        <h2 className="text-xl font-black text-slate-800 dark:text-white">قائمة الطلاب</h2>
                        <span className="bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 font-bold px-3 py-1 rounded-full text-sm">
                            {displayedStudents.length} طالب
                        </span>
                    </div>

                    {displayedStudents.length === 0 ? (
                        <div className="p-12 text-center">
                            <span className="text-5xl block mb-3">👥</span>
                            <h3 className="text-lg font-black text-slate-700 dark:text-slate-200 mb-1">
                                {searchQuery.trim() ? 'لا توجد نتائج مطابقة للبحث' : 'لا يوجد طلاب مسجلون'}
                            </h3>
                            <p className="text-sm text-slate-400">
                                {searchQuery.trim() ? 'جرب البحث باسم آخر' : 'لم يتم العثور على طلاب في الحلقة'}
                            </p>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {displayedStudents.map((student) => {
                                const studentExams = exams[student.id] || [];
                                return (
                                    <div key={student.id} className="p-4 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 bg-amber-50 dark:bg-amber-900/30 rounded-full flex items-center justify-center text-xl text-amber-600 font-black shrink-0">
                                                {student.name.charAt(0)}
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-black text-slate-800 dark:text-slate-200">{student.name}</h3>
                                                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                                                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-md">
                                                        محفوظات: {student.juzCount || 0} جزء
                                                    </p>
                                                    {student.halaqa?.name && teacherHalaqas.length > 1 && (
                                                        <span className="text-xs text-slate-500 dark:text-slate-400 font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                                                            {student.halaqa.name}
                                                        </span>
                                                    )}
                                                    {studentExams.length > 0 && (
                                                        <span className="text-xs text-amber-600 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-900/20 px-2 py-0.5 rounded-md">
                                                            {studentExams.length} اختبارات
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 mr-auto" dir="ltr">
                                            <button
                                                onClick={() => {
                                                    setSelectedStudent(student);
                                                    setShowCreateModal(true);
                                                }}
                                                className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold shadow-lg shadow-amber-200/50 dark:shadow-none transition-all active:scale-95 flex items-center gap-2 text-sm"
                                            >
                                                اختبار جديد
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                                                </svg>
                                            </button>
                                            <button
                                                onClick={() => {
                                                    setSelectedStudent(student);
                                                    setShowHistoryModal(true);
                                                }}
                                                disabled={studentExams.length === 0}
                                                className={`px-4 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 text-sm border
                                                    ${studentExams.length > 0 
                                                        ? 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-300 hover:text-amber-600 active:scale-95' 
                                                        : 'bg-slate-50 dark:bg-slate-900 text-slate-400 border-slate-100 dark:border-slate-800 cursor-not-allowed opacity-50'}
                                                `}
                                            >
                                                السجل
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </main>

            {showCreateModal && selectedStudent && user && (
                <CreateQuranExamModal
                    isOpen={showCreateModal}
                    onClose={() => {
                        setShowCreateModal(false);
                        setSelectedStudent(null);
                    }}
                    onSuccess={(newExam) => {
                        setExams(prev => ({
                            ...prev,
                            [selectedStudent.id]: [newExam, ...(prev[selectedStudent.id] || [])]
                        }));
                        setShowCreateModal(false);
                        setSelectedStudent(null);
                        router.push(`/teacher/exams/${newExam.id}/evaluate`);
                    }}
                    student={selectedStudent}
                    teacher={user}
                />
            )}

            {showHistoryModal && selectedStudent && (
                <ExamHistoryModal
                    isOpen={showHistoryModal}
                    onClose={() => {
                        setShowHistoryModal(false);
                        setSelectedStudent(null);
                    }}
                    student={selectedStudent}
                    exams={exams[selectedStudent.id] || []}
                    onDeleteExam={(deletedExamId) => {
                        setExams(prev => ({
                            ...prev,
                            [selectedStudent.id]: (prev[selectedStudent.id] || []).filter(e => e.id !== deletedExamId)
                        }));
                    }}
                />
            )}
        </div>
    );
}
