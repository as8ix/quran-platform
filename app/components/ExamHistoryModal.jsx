'use client';
import { useRouter } from 'next/navigation';

export default function ExamHistoryModal({ isOpen, onClose, student, exams }) {
    const router = useRouter();
    
    if (!isOpen) return null;

    const getStatusText = (status) => {
        switch (status) {
            case 'DRAFT': return 'مسودة (لم يبدأ)';
            case 'IN_PROGRESS': return 'قيد التقييم';
            case 'APPROVED': return 'مكتمل ومعتمد';
            default: return status;
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'DRAFT': return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
            case 'IN_PROGRESS': return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400';
            case 'APPROVED': return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400';
            default: return 'bg-slate-100 text-slate-700';
        }
    };

    const formatDate = (dateString) => {
        try {
            return new Date(dateString).toLocaleDateString('ar-SA', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
            });
        } catch {
            return dateString;
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" dir="rtl" onClick={onClose}>
            <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                    <div>
                        <h2 className="text-2xl font-black text-slate-800 dark:text-white">سجل اختبارات الطالب</h2>
                        <p className="text-slate-500 font-bold mt-1">{student?.name}</p>
                    </div>
                    <button onClick={onClose} className="p-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors">
                        <svg className="w-6 h-6 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </div>
                
                <div className="p-6 overflow-y-auto flex-1 space-y-4 custom-scrollbar">
                    {exams?.length === 0 ? (
                        <div className="text-center py-12">
                            <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-4xl">📜</div>
                            <h3 className="text-xl font-bold text-slate-700 dark:text-slate-300">لا يوجد سجل اختبارات</h3>
                            <p className="text-slate-500 mt-2">لم يقم هذا الطالب بأي اختبار حتى الآن</p>
                        </div>
                    ) : (
                        exams?.map(exam => (
                            <div key={exam.id} className="border border-slate-200 dark:border-slate-700 rounded-2xl p-5 hover:border-amber-300 dark:hover:border-amber-700 transition-colors bg-white dark:bg-slate-800/50 flex flex-col md:flex-row gap-4 items-center justify-between">
                                <div className="flex-1 w-full">
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="text-lg font-black text-slate-800 dark:text-white">{exam.branchName}</h3>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(exam.status)}`}>
                                            {getStatusText(exam.status)}
                                        </span>
                                    </div>
                                    <div className="text-sm text-slate-500 font-medium flex gap-4 mt-2">
                                        <span>التاريخ: {formatDate(exam.createdAt)}</span>
                                        <span>الأسئلة: {exam.questionsCount}</span>
                                    </div>
                                    
                                    {exam.status === 'APPROVED' && (
                                        <div className="mt-3 inline-flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-1.5 rounded-lg border border-emerald-100 dark:border-emerald-800">
                                            <span className="text-emerald-700 dark:text-emerald-400 font-bold text-sm">النتيجة:</span>
                                            <span className="text-emerald-600 dark:text-emerald-500 font-black">{exam.finalScore} / {exam.hifzScoreWeight + exam.tajweedAppWeight + exam.tajweedTheoWeight}</span>
                                        </div>
                                    )}
                                </div>
                                <button
                                    onClick={() => router.push(`/teacher/exams/${exam.id}/evaluate`)}
                                    className="w-full md:w-auto px-6 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl font-bold transition-transform active:scale-95 shrink-0 text-sm"
                                >
                                    {exam.status === 'APPROVED' ? 'عرض التقييم' : 'متابعة الاختبار'}
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
