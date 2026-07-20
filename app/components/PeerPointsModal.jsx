import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';

export default function PeerPointsModal({ isOpen, onClose, halaqaId, studentId }) {
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pointsData, setPointsData] = useState({ amount: 5, reason: 'مشاركة فعالة', category: 'PARTICIPATION' });
    const [submitting, setSubmitting] = useState(false);

    const categories = [
        { id: 'ATTENDANCE', label: 'حضور', defaultAmount: 5, defaultReason: 'حضور مبكر' },
        { id: 'QURAN', label: 'قرآن', defaultAmount: 5, defaultReason: 'حفظ وتسميع' },
        { id: 'SPORTS', label: 'رياضة', defaultAmount: 5, defaultReason: 'مشاركة رياضية' },
        { id: 'CULTURAL', label: 'ثقافي', defaultAmount: 5, defaultReason: 'مشاركة ثقافية' },
        { id: 'SOCIAL', label: 'اجتماعي', defaultAmount: 5, defaultReason: 'مبادرة اجتماعية' },
        { id: 'BEHAVIOR', label: 'سلوك', defaultAmount: 5, defaultReason: 'سلوك' },
        { id: 'MEDIA', label: 'إعلامي', defaultAmount: 5, defaultReason: 'مشاركة إعلامية' },
    ];

    useEffect(() => {
        if (!isOpen) return;
        const fetchStudents = async () => {
            setLoading(true);
            try {
                const res = await fetch(`/api/students?halaqaId=${halaqaId}`);
                if (res.ok) {
                    let data = await res.json();
                    // Filter out the calling student so they can't award points to themselves
                    data = data.filter(s => s.id !== parseInt(studentId));
                    setStudents(data);
                }
            } catch (err) {
                console.error(err);
            }
            setLoading(false);
        };
        fetchStudents();
    }, [isOpen, halaqaId, studentId]);

    const handleAward = async (targetStudentId, targetName) => {
        setSubmitting(true);
        try {
            const res = await fetch('/api/points', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    studentId: targetStudentId,
                    ...pointsData
                })
            });
            if (res.ok) {
                toast.success(`تم منح ${pointsData.amount} نقطة لـ ${targetName}`);
            } else {
                const data = await res.json();
                toast.error(data.error || 'حدث خطأ');
            }
        } catch (error) {
            toast.error('حدث خطأ في الاتصال');
        }
        setSubmitting(false);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn" onClick={onClose} dir="rtl">
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-lg shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>

                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
                    <h3 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                        <span className="text-2xl">🌟</span> رصد النقاط لزملائي
                    </h3>
                    <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">✕</button>
                </div>

                <div className="p-6 overflow-y-auto space-y-6">
                    {/* Points Config */}
                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl space-y-4 border border-slate-100 dark:border-slate-800">
                        <div>
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">الفئة:</label>
                            <div className="flex flex-wrap gap-2">
                                {categories.map(c => (
                                    <button
                                        key={c.id}
                                        onClick={() => setPointsData({ amount: c.defaultAmount, reason: c.defaultReason, category: c.id })}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border-2 ${pointsData.category === c.id ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:border-emerald-300'}`}
                                    >
                                        {c.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">عدد النقاط:</label>
                                <input
                                    type="number"
                                    min="1"
                                    value={pointsData.amount}
                                    onChange={e => setPointsData({ ...pointsData, amount: parseInt(e.target.value) || 1 })}
                                    className="w-full bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-center font-black focus:border-emerald-500 focus:ring-0 transition-colors"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">السبب:</label>
                                <input
                                    type="text"
                                    value={pointsData.reason}
                                    onChange={e => setPointsData({ ...pointsData, reason: e.target.value })}
                                    className="w-full bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-sm focus:border-emerald-500 focus:ring-0 transition-colors"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Students List */}
                    <div>
                        <h4 className="font-bold text-slate-800 dark:text-white mb-4">طلاب الحلقة ({students.length})</h4>
                        {loading ? (
                            <div className="text-center p-4 text-slate-500 text-sm">جاري التحميل...</div>
                        ) : students.length === 0 ? (
                            <div className="text-center p-4 text-slate-500 text-sm">لا يوجد طلاب آخرين في هذه الحلقة.</div>
                        ) : (
                            <div className="space-y-2">
                                {students.map(s => (
                                    <div key={s.id} className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm hover:border-emerald-200 dark:hover:border-emerald-900/50 transition-colors">
                                        <span className="font-bold text-sm text-slate-800 dark:text-white">{s.name}</span>
                                        <button
                                            disabled={submitting}
                                            onClick={() => handleAward(s.id, s.name)}
                                            className="px-4 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-700 dark:bg-emerald-900/30 dark:hover:bg-emerald-900/50 dark:text-emerald-400 rounded-lg text-xs font-bold transition-colors disabled:opacity-50"
                                        >
                                            إضافة نقاط +
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </div>
    );
}
