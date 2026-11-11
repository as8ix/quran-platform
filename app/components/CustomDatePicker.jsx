'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const G_MONTHS_AR = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

export default function CustomDatePicker({
    value,
    onChange,
    placeholder = 'اختر التاريخ',
    compact = false,
    fullWidth = false,
    disabled = false,
    clearable = false,
    className = ''
}) {
    const [showCalendar, setShowCalendar] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [coords, setCoords] = useState({ top: 0, right: 0, dropUp: false });
    const containerRef = useRef(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    // Parse value to ensure YYYY-MM-DD
    const parseDateValue = (v) => {
        if (!v) return null;
        try {
            const d = new Date(v);
            if (isNaN(d.getTime())) return null;
            return {
                year: d.getFullYear(),
                month: d.getMonth(),
                day: d.getDate(),
                dateStr: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
            };
        } catch {
            return null;
        }
    };

    const parsed = parseDateValue(value);
    const [calYear, setCalYear] = useState(() => parsed?.year || new Date().getFullYear());
    const [calMonth, setCalMonth] = useState(() => parsed?.month ?? new Date().getMonth());

    useEffect(() => {
        if (value) {
            const p = parseDateValue(value);
            if (p) {
                setCalYear(p.year);
                setCalMonth(p.month);
            }
        }
    }, [value]);

    const updatePosition = () => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const shouldDropUp = spaceBelow < 340 && rect.top > 340;
        setCoords({
            top: shouldDropUp ? rect.top - 8 : rect.bottom + 8,
            right: window.innerWidth - rect.right,
            dropUp: shouldDropUp
        });
    };

    useEffect(() => {
        if (showCalendar) {
            updatePosition();
            window.addEventListener('resize', updatePosition);
            window.addEventListener('scroll', updatePosition, true);
        }
        return () => {
            window.removeEventListener('resize', updatePosition);
            window.removeEventListener('scroll', updatePosition, true);
        };
    }, [showCalendar]);

    // Handle outside click & escape key
    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setShowCalendar(false);
            }
        };
        if (showCalendar) {
            document.addEventListener('keydown', handleKeyDown);
        }
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [showCalendar]);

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
                month,
                year,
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

    const formatDisplayDate = (val) => {
        if (!val) return '';
        try {
            const parts = String(val).split('T')[0].split('-');
            if (parts.length === 3) {
                const [y, m, d] = parts;
                const mIdx = parseInt(m, 10) - 1;
                return `${parseInt(d, 10)} ${G_MONTHS_AR[mIdx] || m} ${y}`;
            }
            const d = new Date(val);
            if (!isNaN(d.getTime())) {
                return `${d.getDate()} ${G_MONTHS_AR[d.getMonth()]} ${d.getFullYear()}`;
            }
            return String(val);
        } catch {
            return String(val);
        }
    };

    const formattedDate = formatDisplayDate(value);

    return (
        <div
            ref={containerRef}
            className={`relative ${fullWidth ? 'w-full block' : 'inline-block'} text-right`}
            dir="rtl"
        >
            {/* Trigger Button */}
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    onClick={(e) => {
                        e.preventDefault();
                        if (!disabled) setShowCalendar(!showCalendar);
                    }}
                    disabled={disabled}
                    className={`flex items-center justify-between gap-2 rounded-xl transition-all cursor-pointer font-bold select-none ${
                        fullWidth ? 'w-full' : ''
                    } ${
                        compact
                            ? 'px-3 py-1.5 text-xs border-2'
                            : 'px-4 py-2.5 text-sm border-2'
                    } ${
                        showCalendar
                            ? 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white hover:border-indigo-400 dark:hover:border-indigo-500 shadow-sm'
                    } ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
                >
                    <div className="flex items-center gap-2 truncate">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2}
                            stroke="currentColor"
                            className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-indigo-500 dark:text-indigo-400 shrink-0`}
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                        </svg>
                        <span className={formattedDate ? 'text-slate-800 dark:text-white truncate font-bold' : 'text-slate-400 truncate'}>
                            {formattedDate || placeholder}
                        </span>
                    </div>

                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2.5}
                        stroke="currentColor"
                        className={`w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform duration-200 ${
                            showCalendar ? 'rotate-180 text-indigo-500' : ''
                        }`}
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                    </svg>
                </button>

                {clearable && value && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (onChange) onChange('');
                        }}
                        className="p-1 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors"
                        title="مسح التاريخ"
                    >
                        ✕
                    </button>
                )}
            </div>

            {/* Portal-rendered Calendar: Immune to overflow:hidden and clipping */}
            {mounted && showCalendar && !disabled && createPortal(
                <div className="fixed inset-0 z-[999999] flex items-center justify-center pointer-events-none" dir="rtl">
                    {/* Backdrop for closing & mobile focus */}
                    <div
                        className="fixed inset-0 bg-black/50 sm:bg-black/10 backdrop-blur-sm sm:backdrop-blur-none pointer-events-auto transition-opacity"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setShowCalendar(false);
                        }}
                    />

                    {/* Popover Card */}
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={
                            typeof window !== 'undefined' && window.innerWidth >= 640
                                ? {
                                      position: 'fixed',
                                      top: coords.dropUp ? undefined : `${coords.top}px`,
                                      bottom: coords.dropUp ? `${window.innerHeight - coords.top}px` : undefined,
                                      right: `${Math.max(16, coords.right)}px`,
                                      pointerEvents: 'auto'
                                  }
                                : {
                                      position: 'fixed',
                                      top: '50%',
                                      left: '50%',
                                      transform: 'translate(-50%, -50%)',
                                      width: 'calc(100vw - 2rem)',
                                      maxWidth: '340px',
                                      pointerEvents: 'auto'
                                  }
                        }
                        className="sm:w-[310px] max-w-[340px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl shadow-2xl shadow-indigo-950/40 dark:shadow-black/80 p-4 select-none animate-in fade-in zoom-in-95 duration-150"
                    >
                        <div className="flex flex-col gap-3">
                            {/* Month navigation */}
                            <div className="flex justify-between items-center px-1">
                                <button
                                    type="button"
                                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); prevMonth(); }}
                                    className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-600 flex items-center justify-center text-slate-600 dark:text-white transition-all cursor-pointer font-bold text-xs"
                                >
                                    →
                                </button>
                                <span className="font-black text-slate-800 dark:text-white text-sm">
                                    {G_MONTHS_AR[calMonth]} {calYear}
                                </span>
                                <button
                                    type="button"
                                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); nextMonth(); }}
                                    className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-600 flex items-center justify-center text-slate-600 dark:text-white transition-all cursor-pointer font-bold text-xs"
                                >
                                    ←
                                </button>
                            </div>

                            {/* Weekday headers */}
                            <div className="grid grid-cols-7 gap-1 text-center">
                                {['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'].map((wd, i) => (
                                    <span key={i} className="text-[10px] font-black text-slate-400 py-1">
                                        {wd}
                                    </span>
                                ))}
                            </div>

                            {/* Days Grid */}
                            <div className="grid grid-cols-7 gap-1">
                                {generateCalendarDays(calYear, calMonth).map((d, idx) => {
                                    const cellDateStr = `${d.year}-${String(d.month + 1).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
                                    const isSelected = parsed && parsed.dateStr === cellDateStr;

                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                handleDayClick(d);
                                            }}
                                            className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center text-xs font-bold transition-all relative cursor-pointer ${
                                                !d.isCurrentMonth
                                                    ? 'text-slate-300 dark:text-slate-600 hover:bg-slate-50/50 dark:hover:bg-slate-700/30'
                                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                                            } ${
                                                isSelected
                                                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/30 z-10 hover:bg-emerald-700 hover:text-white !font-black'
                                                    : ''
                                            }`}
                                        >
                                            {d.day}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
