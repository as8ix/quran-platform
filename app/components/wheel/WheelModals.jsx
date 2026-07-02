'use client';

import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { useEffect, useState } from 'react';

// Winner Modal
export function WinnerModal({ winner, onKeep, onRemove }) {
    const { width, height } = useWindowSize();
    const [showConfetti, setShowConfetti] = useState(true);

    useEffect(() => {
        // Stop confetti after 5 seconds to reduce CPU load
        const timer = setTimeout(() => setShowConfetti(false), 5000);
        return () => clearTimeout(timer);
    }, []);

    if (!winner) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
            {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={500} />}
            
            <div className="w-full max-w-md p-8 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-2xl animate-scale-up text-center relative z-10">
                <div className="w-24 h-24 bg-gradient-to-tr from-amber-400 to-yellow-300 rounded-full flex items-center justify-center text-5xl mx-auto mb-6 shadow-xl border-4 border-white dark:border-slate-800 animate-bounce">
                    🏆
                </div>
                
                <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-widest">الفائز هو</h2>
                <h1 className="text-3xl font-black text-slate-800 dark:text-white mb-8 bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">
                    {winner.name}
                </h1>

                <p className="text-sm text-slate-600 dark:text-slate-300 mb-8">
                    هل تريد إبقاء الطالب في العجلة للسحوبات القادمة أم إزالته؟
                </p>

                <div className="flex gap-3">
                    <button
                        onClick={onRemove}
                        className="flex-1 py-4 px-4 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-2xl font-black hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-all active:scale-95 text-sm border border-rose-200 dark:border-rose-500/20"
                    >
                        إزالة من العجلة ✕
                    </button>
                    <button
                        onClick={onKeep}
                        className="flex-1 py-4 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black shadow-lg shadow-indigo-200 dark:shadow-none transition-all active:scale-95 text-sm"
                    >
                        إبقاء في العجلة ✓
                    </button>
                </div>
            </div>

            <style jsx>{`
                @keyframes scaleUp {
                    from { transform: scale(0.8); opacity: 0; }
                    to { transform: scale(1); opacity: 1; }
                }
                .animate-scale-up {
                    animation: scaleUp 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
                }
                .animate-fade-in {
                    animation: fadeIn 0.2s ease-out forwards;
                }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
            `}</style>
        </div>
    );
}

// Purpose Selection Modal
export function PurposeModal({ onSelect }) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
            <div className="w-full max-w-md p-8 bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-2xl animate-scale-up text-center">
                <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center text-3xl mx-auto mb-6">
                    🎯
                </div>
                
                <h3 className="text-xl font-black text-slate-800 dark:text-white mb-2">
                    عجلة الأسماء
                </h3>
                <p className="text-slate-500 dark:text-slate-400 font-bold text-sm mb-6">
                    ما هو الغرض من استخدام العجلة اليوم؟
                </p>

                <div className="flex flex-col gap-3">
                    <button
                        onClick={() => onSelect('attendance')}
                        className="w-full p-4 flex items-center justify-between bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-500 rounded-2xl transition-all active:scale-95 group"
                    >
                        <div className="flex items-center gap-3">
                            <span className="text-2xl">📝</span>
                            <span className="font-bold text-slate-700 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">تسجيل الحضور</span>
                        </div>
                        <span className="text-slate-300 dark:text-slate-600 group-hover:text-indigo-400">←</span>
                    </button>

                    <button
                        onClick={() => onSelect('goal')}
                        className="w-full p-4 flex items-center justify-between bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 rounded-2xl transition-all active:scale-95 group"
                    >
                        <div className="flex items-center gap-3">
                            <span className="text-2xl">🎯</span>
                            <span className="font-bold text-slate-700 dark:text-slate-200 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">إنجاز هدف اليوم (سحب)</span>
                        </div>
                        <span className="text-slate-300 dark:text-slate-600 group-hover:text-emerald-400">←</span>
                    </button>

                    <button
                        onClick={() => onSelect('other')}
                        className="w-full p-4 flex items-center justify-between bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 hover:border-purple-500 dark:hover:border-purple-500 rounded-2xl transition-all active:scale-95 group"
                    >
                        <div className="flex items-center gap-3">
                            <span className="text-2xl">✨</span>
                            <span className="font-bold text-slate-700 dark:text-slate-200 group-hover:text-purple-600 dark:group-hover:text-purple-400">أخرى (عامة)</span>
                        </div>
                        <span className="text-slate-300 dark:text-slate-600 group-hover:text-purple-400">←</span>
                    </button>
                </div>
            </div>
            <style jsx>{`
                @keyframes scaleUp {
                    from { transform: scale(0.95); opacity: 0; }
                    to { transform: scale(1); opacity: 1; }
                }
                .animate-scale-up {
                    animation: scaleUp 0.2s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
                }
                .animate-fade-in {
                    animation: fadeIn 0.2s ease-out forwards;
                }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
            `}</style>
        </div>
    );
}
