import { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';

export default function CreateQuranExamModal({ isOpen, onClose, onSuccess, student, teacher }) {
    const [branches, setBranches] = useState([]);
    const [loadingBranches, setLoadingBranches] = useState(true);
    const [selectedBranchId, setSelectedBranchId] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        const fetchBranches = async () => {
            try {
                const res = await fetch('/api/quran-exam-branches');
                if (res.ok) {
                    const data = await res.json();
                    setBranches(data);
                } else {
                    toast.error('فشل تحميل الفروع');
                }
            } catch (err) {
                console.error(err);
                toast.error('حدث خطأ أثناء تحميل الفروع');
            } finally {
                setLoadingBranches(false);
            }
        };
        fetchBranches();
    }, [isOpen]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedBranchId) {
            toast.error('يرجى اختيار الفرع');
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await fetch('/api/quran-exams', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    studentId: student.id,
                    examinerId: teacher.id,
                    branchId: parseInt(selectedBranchId),
                }),
            });

            if (res.ok) {
                const newExam = await res.json();
                toast.success('تم إنشاء الاختبار بنجاح');
                onSuccess(newExam);
            } else {
                const data = await res.json();
                toast.error(data.error || 'فشل إنشاء الاختبار');
            }
        } catch (error) {
            console.error(error);
            toast.error('حدث خطأ أثناء الاتصال بالخادم');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm rtl font-noto" dir="rtl">
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 dark:border-slate-800 animate-in fade-in zoom-in duration-300">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center">
                    <div>
                        <h2 className="text-xl font-black text-slate-800 dark:text-white">
                            إنشاء اختبار جديد
                        </h2>
                        <p className="text-sm font-bold text-slate-500 mt-1">الطالب: {student?.name}</p>
                    </div>
                    <button onClick={onClose} disabled={isSubmitting} className="p-2 bg-white dark:bg-slate-800 text-slate-400 hover:text-rose-500 rounded-full hover:bg-rose-50 transition-colors shadow-sm disabled:opacity-50">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </div>
                <div className="p-6">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div>
                            <label className="block text-sm font-black text-slate-700 dark:text-slate-300 mb-2">
                                فرع الاختبار
                            </label>
                            {loadingBranches ? (
                                <div className="text-sm text-slate-500">جاري تحميل الفروع...</div>
                            ) : (
                                <select
                                    value={selectedBranchId}
                                    onChange={(e) => setSelectedBranchId(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white font-bold focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-colors"
                                >
                                    <option value="">-- اختر الفرع --</option>
                                    {branches.map(b => (
                                        <option key={b.id} value={b.id}>{b.name} ({b.questionsCount} أسئلة)</option>
                                    ))}
                                </select>
                            )}
                        </div>

                        <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={isSubmitting}
                                className="flex-1 px-4 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold transition-colors disabled:opacity-50"
                            >
                                إلغاء
                            </button>
                            <button
                                type="submit"
                                disabled={isSubmitting || !selectedBranchId}
                                className="flex-1 px-4 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold shadow-lg shadow-amber-200/50 dark:shadow-none transition-all active:scale-95 disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center gap-2"
                            >
                                {isSubmitting ? (
                                    <>
                                        <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg>
                                        جاري الإنشاء...
                                    </>
                                ) : (
                                    <>إنشاء ومتابعة</>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
