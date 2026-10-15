'use client';

import { useState, useEffect } from 'react';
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
    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    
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
    }, []);

    useEffect(() => {
        const fetchStudents = async () => {
            if (!user) return;
            setLoading(true);
            try {
                let currentTeacherHalaqaId = null;
                const halaqasRes = await fetch(`/api/halaqas?teacherId=${user.id}`);
                if (halaqasRes.ok) {
                    const myHalaqas = await halaqasRes.json();
                    if (myHalaqas.length > 0) {
                        currentTeacherHalaqaId = myHalaqas[0].id;
                    }
                }

                let url = '/api/students';
                if (currentTeacherHalaqaId) {
                    url += `?halaqaId=${currentTeacherHalaqaId}`;
                }

                const response = await fetch(url);
                const data = await response.json();
                setStudents(data);

                // Fetch exams for these students
                const examsPromises = data.map(s => fetch(`/api/quran-exams?studentId=${s.id}`).then(res => res.json()));
                const examsResults = await Promise.all(examsPromises);
                
                const examsMap = {};
                data.forEach((s, i) => {
                    examsMap[s.id] = examsResults[i] || [];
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

    if (loading) return <LoadingScreen message="جاري تحميل الطلاب..." />;

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 font-noto transition-colors duration-300">
            <Navbar userType="teacher" userName={teacherName} onLogout={() => router.push('/login')} />

            <main className="max-w-5xl mx-auto px-4 pt-28 pb-12">
                <BackButton 
                    href="/teacher" 
                    text="عودة للقائمة الرئيسية" 
                    className="mb-6" 
                />

                <div className="mb-10 space-y-6">
                    <div>
                        <h1 className="text-3xl md:text-4xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-3">
                            <span className="text-4xl">🎯</span>
                            اختبارات الأجزاء
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm md:text-base">اختر الطالب لبدء أو استعراض اختبارات الأجزاء</p>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
                    <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center">
                        <h2 className="text-xl font-black text-slate-800 dark:text-white">قائمة الطلاب</h2>
                        <span className="bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 font-bold px-3 py-1 rounded-full text-sm">
                            {students.length} طالب
                        </span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {students.map((student) => {
                            const studentExams = exams[student.id] || [];
                            return (
                                <div key={student.id} className="p-4 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 bg-amber-50 dark:bg-amber-900/30 rounded-full flex items-center justify-center text-xl text-amber-600 font-black shrink-0">
                                            {student.name.charAt(0)}
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-black text-slate-800 dark:text-slate-200">{student.name}</h3>
                                            <div className="flex items-center gap-3 mt-1.5">
                                                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-md">
                                                    محفوظات: {student.juzCount} جزء
                                                </p>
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
