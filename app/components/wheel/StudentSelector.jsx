'use client';

import { useState } from 'react';

export default function StudentSelector({ families, students, onStudentSelect, selectedIds, children }) {
    const [searchTerm, setSearchTerm] = useState('');

    // Filter students by search term
    const filteredStudents = students.filter(student => 
        student.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Group students by family
    const studentsByFamily = {};
    families.forEach(family => {
        studentsByFamily[family.id] = {
            ...family,
            students: filteredStudents.filter(s => s.familyId === family.id)
        };
    });

    // Unassigned students
    const unassignedStudents = filteredStudents.filter(s => !s.familyId);

    return (
        <div className="flex flex-col flex-1 overflow-hidden">
            {/* Header */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 shrink-0 space-y-4">
                <h2 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <span>👥</span> إضافة الطلاب للعجلة
                </h2>
                <input
                    type="text"
                    placeholder="ابحث عن طالب..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 dark:text-white"
                />
                
                {children && (
                    <div className="pt-2 flex flex-col gap-3">
                        {children}
                    </div>
                )}
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                {families.map(family => {
                    const familyStudents = studentsByFamily[family.id].students;
                    if (familyStudents.length === 0) return null;

                    return (
                        <div key={family.id} className="space-y-3">
                            <h3 className="font-bold text-sm text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-2">
                                {family.name}
                            </h3>
                            <div className="grid grid-cols-2 gap-2">
                                {familyStudents.map(student => {
                                    const isAdded = selectedIds.includes(student.id);
                                    return (
                                        <button
                                            key={student.id}
                                            onClick={() => onStudentSelect(student)}
                                            disabled={isAdded}
                                            className={`p-3 rounded-xl text-xs font-bold text-right transition-all border ${
                                                isAdded 
                                                ? 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 opacity-50 cursor-not-allowed'
                                                : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300 hover:shadow-md hover:-translate-y-0.5 active:scale-95'
                                            }`}
                                        >
                                            <div className="flex justify-between items-center">
                                                <span className="truncate ml-2">{student.name.split(' ').slice(0, 2).join(' ')}</span>
                                                {isAdded && <span className="text-emerald-500">✓</span>}
                                                {!isAdded && <span className="text-indigo-400 opacity-50 hover:opacity-100">+</span>}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}

                {unassignedStudents.length > 0 && (
                    <div className="space-y-3">
                        <h3 className="font-bold text-sm text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-2">
                            غير موزعين
                        </h3>
                        <div className="grid grid-cols-2 gap-2">
                            {unassignedStudents.map(student => {
                                const isAdded = selectedIds.includes(student.id);
                                return (
                                    <button
                                        key={student.id}
                                        onClick={() => onStudentSelect(student)}
                                        disabled={isAdded}
                                        className={`p-3 rounded-xl text-xs font-bold text-right transition-all border ${
                                            isAdded 
                                            ? 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 opacity-50 cursor-not-allowed'
                                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300 hover:shadow-md hover:-translate-y-0.5 active:scale-95'
                                        }`}
                                    >
                                        <div className="flex justify-between items-center">
                                            <span className="truncate ml-2">{student.name.split(' ').slice(0, 2).join(' ')}</span>
                                            {isAdded && <span className="text-emerald-500">✓</span>}
                                            {!isAdded && <span className="text-indigo-400 opacity-50 hover:opacity-100">+</span>}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {filteredStudents.length === 0 && (
                    <div className="text-center py-10 bg-slate-50 dark:bg-slate-950 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                        <p className="text-slate-400 font-bold text-sm">لم يتم العثور على طلاب</p>
                    </div>
                )}
            </div>
            
            <style jsx>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 5px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: rgba(99, 102, 241, 0.2);
                    border-radius: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: rgba(99, 102, 241, 0.4);
                }
            `}</style>
        </div>
    );
}
