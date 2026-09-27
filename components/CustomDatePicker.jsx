'use client';

import React, { useState, useEffect, useRef } from 'react';

const G_MONTHS_AR = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
];

export default function CustomDatePicker({ value, onChange, placeholder = "يوم / شهر / سنة", disabled = false }) {
    const [showCalendar, setShowCalendar] = useState(false);
    const containerRef = useRef(null);

    const initialDate = value ? new Date(value) : new Date();
    const [calYear, setCalYear] = useState(initialDate.getFullYear());
    const [calMonth, setCalMonth] = useState(initialDate.getMonth());

    useEffect(() => {
        if (value) {
            const d = new Date(value);
            if (!isNaN(d.getTime())) {
                setCalYear(d.getFullYear());
                setCalMonth(d.getMonth());
            }
        }
    }, [value]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setShowCalendar(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const prevMonth = () => {
        setCalMonth(prev => prev === 0 ? 11 : prev - 1);
        setCalYear(prev => calMonth === 0 ? prev - 1 : prev);
    };

    const nextMonth = () => {
        setCalMonth(prev => prev === 11 ? 0 : prev + 1);
        setCalYear(prev => calMonth === 11 ? prev + 1 : prev);
    };

    const generateCalendarDays = (year, month) => {
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const startDayOfWeek = new Date(year, month, 1).getDay();
        const daysInPrevMonth = new Date(year, month, 0).getDate();

        const grid = [];

        for (let i = startDayOfWeek - 1; i >= 0; i--) {
            grid.push({
                day: daysInPrevMonth - i,
                month: month === 0 ? 11 : month - 1,
                year: month === 0 ? year - 1 : year,
                isCurrentMonth: false
            });
        }

        for (let i = 1; i <= daysInMonth; i++) {
            grid.push({
                day: i,
                month: month,
                year: year,
                isCurrentMonth: true
            });
        }

        const remainingSlots = 42 - grid.length;
        for (let i = 1; i <= remainingSlots; i++) {
            grid.push({
                day: i,
                month: month === 11 ? 0 : month + 1,
                year: month === 11 ? year + 1 : year,
                isCurrentMonth: false
            });
        }

        return grid;
    };

    const handleDayClick = (dayObj) => {
        if (disabled) return;
        const dateStr = `${dayObj.year}-${String(dayObj.month + 1).padStart(2, '0')}-${String(dayObj.day).padStart(2, '0')}`;
        if (onChange) onChange(dateStr);
        setShowCalendar(false);
    };

    const formatDateCompact = (dStr) => {
        if (!dStr) return '';
        const d = new Date(dStr);
        if (isNaN(d.getTime())) return dStr;
        return `${d.getDate()} ${G_MONTHS_AR[d.getMonth()]} ${d.getFullYear()}`;
    };

    return (
        <div className="relative w-full" ref={containerRef}>
            <button
                type="button"
                onClick={(e) => {
                    e.preventDefault();
                    if (!disabled) setShowCalendar(!showCalendar);
                }}
                disabled={disabled}
                className={`w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 focus:border-emerald-500 rounded-xl outline-none font-bold text-sm text-slate-800 shadow-inner transition-all flex justify-between items-center ${disabled ? 'opacity-70 cursor-not-allowed' : 'hover:bg-white cursor-pointer'}`}
                dir="rtl"
            >
                <span className={value ? "text-slate-800" : "text-slate-400"}>
                    {value ? formatDateCompact(value) : placeholder}
                </span>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-emerald-500">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
            </button>

            {showCalendar && !disabled && (
                <div className="absolute top-full right-0 sm:left-0 sm:right-auto mt-2 w-[280px] sm:w-[320px] bg-white border border-slate-100 rounded-3xl shadow-2xl p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-200 select-none" dir="rtl">
                    <div className="flex flex-col gap-3">
                        <div className="flex justify-between items-center px-1">
                            <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); prevMonth(); }}
                                className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600 transition-all cursor-pointer font-bold"
                            >
                                →
                            </button>
                            <span className="font-black text-slate-800 text-sm">
                                {G_MONTHS_AR[calMonth]} {calYear}
                            </span>
                            <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); nextMonth(); }}
                                className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600 transition-all cursor-pointer font-bold"
                            >
                                ←
                            </button>
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center">
                            {["ح", "ن", "ث", "ر", "خ", "ج", "س"].map((wd, i) => (
                                <span key={i} className="text-[10px] font-black text-slate-400 py-1">
                                    {wd}
                                </span>
                            ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1">
                            {generateCalendarDays(calYear, calMonth).map((d, idx) => {
                                const cellDateStr = `${d.year}-${String(d.month + 1).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
                                const isSelected = value === cellDateStr;

                                return (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDayClick(d); }}
                                        className={`h-9 w-9 rounded-xl flex items-center justify-center text-xs font-bold transition-all relative cursor-pointer ${
                                            !d.isCurrentMonth
                                                ? 'text-slate-300 hover:bg-slate-50/50'
                                                : 'text-slate-700 hover:bg-slate-100'
                                        } ${
                                            isSelected ? 'bg-emerald-600 text-white shadow-md shadow-emerald-100 z-10 hover:bg-emerald-700 hover:text-white' : ''
                                        }`}
                                    >
                                        {d.day}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
