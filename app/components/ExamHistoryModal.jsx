'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { formatExamResultMessage, copyToClipboard } from '../utils/examMessage';
import MoeenExamCertificateModal from './MoeenExamCertificateModal';

export default function ExamHistoryModal({ isOpen, onClose, student, exams, onDeleteExam }) {
    const router = useRouter();
    const [deletingId, setDeletingId] = useState(null);
    const [examToDelete, setExamToDelete] = useState(null);
    const [copiedExamId, setCopiedExamId] = useState(null);
    const [selectedCertExam, setSelectedCertExam] = useState(null);
    
    if (!isOpen) return null;

    const executeDeleteExam = async (examId) => {
        setDeletingId(examId);
        try {
            const res = await fetch(`/api/quran-exams/${examId}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                toast.success('تم حذف الاختبار بنجاح 🗑️');
                setExamToDelete(null);
                if (onDeleteExam) {
                    onDeleteExam(examId);
                }
            } else {
                const data = await res.json().catch(() => ({}));
                toast.error(data.error || 'فشل حذف الاختبار');
            }
        } catch (err) {
            console.error(err);
            toast.error('خطأ في الاتصال بالخادم');
        } finally {
            setDeletingId(null);
        }
    };

    const handleCopyExamMessage = async (exam) => {
        const msg = formatExamResultMessage(exam, student?.name);
        const success = await copyToClipboard(msg);
        if (success) {
            setCopiedExamId(exam.id);
            toast.success(`تم نسخ رسالة نتيجة (${exam.branchName}) بنجاح! 📋`);
            setTimeout(() => setCopiedExamId(null), 2500);
        } else {
            toast.error('تعذر نسخ الرسالة');
        }
    };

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
        <>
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
                                <div key={exam.id} className="border border-slate-200 dark:border-slate-700/80 rounded-2xl p-5 hover:border-amber-400/60 dark:hover:border-amber-500/40 transition-all bg-white dark:bg-slate-800/60 space-y-4">
                                    {/* Top Row: Branch Name, Status, and Delete Action */}
                                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/50 pb-3">
                                        <div className="flex items-center gap-3">
                                            <h3 className="text-xl font-black text-slate-800 dark:text-white">{exam.branchName}</h3>
                                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(exam.status)}`}>
                                                {getStatusText(exam.status)}
                                            </span>
                                        </div>

                                        {/* Delete Button at the Top Left */}
                                        <button
                                            onClick={() => setExamToDelete(exam)}
                                            disabled={deletingId === exam.id}
                                            className="py-1.5 px-3 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-all border border-transparent hover:border-rose-200 dark:hover:border-rose-900 active:scale-95 disabled:opacity-50 flex items-center gap-1.5 text-xs font-bold shrink-0"
                                            title="حذف هذا الاختبار"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                            <span>حذف</span>
                                        </button>
                                    </div>

                                    {/* Bottom Row: Metadata & Main Action Button */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                                        <div className="flex flex-wrap items-center gap-3 text-xs md:text-sm text-slate-500 font-medium">
                                            <span>التاريخ: {formatDate(exam.createdAt)}</span>
                                            <span>•</span>
                                            <span>الأسئلة: {exam.questionsCount}</span>
                                            {exam.status === 'APPROVED' && (
                                                <div className="inline-flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-1 rounded-lg border border-emerald-200/60 dark:border-emerald-800/60">
                                                    <span className="text-emerald-700 dark:text-emerald-400 font-bold text-xs">النتيجة:</span>
                                                    <span className="text-emerald-600 dark:text-emerald-400 font-black text-sm">{exam.finalScore} / {exam.hifzScoreWeight + exam.tajweedAppWeight + exam.tajweedTheoWeight}</span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-2 w-full sm:w-auto">
                                            {exam.status === 'APPROVED' && (
                                                <button
                                                    onClick={() => handleCopyExamMessage(exam)}
                                                    className={`py-2 px-3 sm:px-3.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 border ${
                                                        copiedExamId === exam.id
                                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                                            : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                                    }`}
                                                    title="نسخ رسالة النتيجة لإرسالها لولي الأمر"
                                                >
                                                    {copiedExamId === exam.id ? (
                                                        <>
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" /></svg>
                                                            <span>تم النسخ!</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>
                                                            <span>نسخ الرسالة</span>
                                                        </>
                                                    )}
                                                </button>
                                             )}
                                            {/* Certificate button (مؤجل مبدئياً) */}
                                            {/* 
                                            {exam.status === 'APPROVED' && (
                                                <button
                                                    onClick={() => setSelectedCertExam({ ...exam, student })}
                                                    className="py-2 px-3 sm:px-3.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 border bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800"
                                                    title="عرض وطباعة شهادة الإتمام والاجتياز"
                                                >
                                                    <span>📜</span>
                                                    <span>الشهادة</span>
                                                </button>
                                            )}
                                            */}
                                            <button
                                                onClick={() => router.push(`/teacher/exams/${exam.id}/evaluate`)}
                                                className="flex-1 sm:flex-none px-5 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl font-bold transition-transform active:scale-95 text-xs sm:text-sm shrink-0 text-center"
                                            >
                                                {exam.status === 'APPROVED' ? 'عرض التقييم' : 'متابعة الاختبار'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Custom Confirmation Modal ON TOP OF EVERYTHING (zIndex 999999) */}
            {examToDelete && (
                <div 
                    className="fixed inset-0 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150"
                    style={{ zIndex: 999999 }}
                    dir="rtl"
                    onClick={(e) => { e.stopPropagation(); setExamToDelete(null); }}
                >
                    <div 
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center space-y-4 animate-in zoom-in-95 duration-150 relative"
                        style={{ zIndex: 1000000 }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="w-16 h-16 bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center mx-auto text-3xl shadow-inner">
                            🗑️
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-slate-900 dark:text-white">
                                تأكيد حذف الاختبار
                            </h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 font-bold mt-2 leading-relaxed">
                                هل أنت متأكد من رغبتك في حذف اختبار <span className="text-rose-600 font-black">({examToDelete.branchName})</span> نهائياً؟ سيتم مسح جميع الأسئلة والدرجات المسجلة.
                            </p>
                        </div>
                        <div className="flex gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => setExamToDelete(null)}
                                disabled={deletingId === examToDelete.id}
                                className="flex-1 py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-sm transition-colors"
                            >
                                إلغاء
                            </button>
                            <button
                                type="button"
                                onClick={() => executeDeleteExam(examToDelete.id)}
                                disabled={deletingId === examToDelete.id}
                                className="flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-sm shadow-lg shadow-rose-600/25 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {deletingId === examToDelete.id ? (
                                    <>
                                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                                        <span>جاري الحذف...</span>
                                    </>
                                ) : (
                                    <span>نعم، حذف الاختبار</span>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Certificate Modal (مؤجل مبدئياً) */}
            {/* 
            <MoeenExamCertificateModal
                isOpen={Boolean(selectedCertExam)}
                onClose={() => setSelectedCertExam(null)}
                exam={selectedCertExam}
            />
            */}
        </>
    );
}
