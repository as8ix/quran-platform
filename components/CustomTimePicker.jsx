'use client';

import React, { useState, useEffect, useRef } from 'react';

export default function CustomTimePicker({
    value = '', // Accepts "HH:mm" (24-hour) or full ISO string
    onChange,
    placeholder = 'اختر الوقت',
    compact = false,
    fullWidth = false,
    disabled = false,
    className = ''
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [dropUp, setDropUp] = useState(false);
    const [alignLeft, setAlignLeft] = useState(true);
    const containerRef = useRef(null);

    // Parse incoming value ("HH:mm" or "YYYY-MM-DDTHH:mm") into 24-hour hour and minute
    const parseTime = (val) => {
        if (!val) {
            const now = new Date();
            return { hour24: now.getHours(), minute: now.getMinutes() };
        }
        let timeStr = val;
        if (val.includes('T')) {
            timeStr = val.split('T')[1].slice(0, 5);
        }
        const parts = timeStr.split(':');
        if (parts.length >= 2) {
            const h = parseInt(parts[0], 10);
            const m = parseInt(parts[1], 10);
            if (!isNaN(h) && !isNaN(m)) {
                return { hour24: Math.min(23, Math.max(0, h)), minute: Math.min(59, Math.max(0, m)) };
            }
        }
        const now = new Date();
        return { hour24: now.getHours(), minute: now.getMinutes() };
    };

    const initial = parseTime(value);

    // Convert 24h to 12h representation
    const to12Hour = (h24) => {
        const period = h24 >= 12 ? 'PM' : 'AM';
        let h12 = h24 % 12;
        if (h12 === 0) h12 = 12;
        return { hour12: h12, period };
    };

    const to24Hour = (h12, period) => {
        let h24 = h12 % 12;
        if (period === 'PM') h24 += 12;
        return h24;
    };

    const initial12 = to12Hour(initial.hour24);
    const [selectedHour12, setSelectedHour12] = useState(initial12.hour12);
    const [selectedMinute, setSelectedMinute] = useState(initial.minute);
    const [selectedPeriod, setSelectedPeriod] = useState(initial12.period);

    // Sync with external value changes
    useEffect(() => {
        if (value) {
            const parsed = parseTime(value);
            const p12 = to12Hour(parsed.hour24);
            setSelectedHour12(p12.hour12);
            setSelectedMinute(parsed.minute);
            setSelectedPeriod(p12.period);
        }
    }, [value]);

    // Handle outside click & escape
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };
        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            document.addEventListener('keydown', handleKeyDown);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen]);

    // Auto flip (dropUp and alignLeft) based on viewport bounds
    useEffect(() => {
        if (isOpen && containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            if (spaceBelow < 340 && rect.top > 340) {
                setDropUp(true);
            } else {
                setDropUp(false);
            }

            // In RTL, if popup extends to the left with right-0, it requires >= 310px to the left.
            // When on the left side of the screen (rect.right < 320), anchor to left-0 so it expands inward!
            if (rect.right < 320 || rect.left < 20) {
                setAlignLeft(true);
            } else if (window.innerWidth - rect.left < 320) {
                setAlignLeft(false);
            } else {
                setAlignLeft(true);
            }
        }
    }, [isOpen]);

    // Apply changes and emit 24h formatted string
    const emitChange = (h12, min, per) => {
        const h24 = to24Hour(h12, per);
        const timeStr = `${String(h24).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
        if (onChange) {
            onChange(timeStr);
        }
    };

    const handleHourSelect = (h) => {
        setSelectedHour12(h);
        emitChange(h, selectedMinute, selectedPeriod);
    };

    const handleMinuteSelect = (m) => {
        setSelectedMinute(m);
        emitChange(selectedHour12, m, selectedPeriod);
    };

    const handlePeriodSelect = (per) => {
        setSelectedPeriod(per);
        emitChange(selectedHour12, selectedMinute, per);
    };

    const handleSetNow = () => {
        const now = new Date();
        const p12 = to12Hour(now.getHours());
        setSelectedHour12(p12.hour12);
        setSelectedMinute(now.getMinutes());
        setSelectedPeriod(p12.period);
        emitChange(p12.hour12, now.getMinutes(), p12.period);
    };

    const stepMinute = (delta) => {
        let newMin = selectedMinute + delta;
        if (newMin < 0) newMin = 59;
        if (newMin > 59) newMin = 0;
        setSelectedMinute(newMin);
        emitChange(selectedHour12, newMin, selectedPeriod);
    };

    // Format for display button: "08:15 م"
    const formatDisplay = () => {
        if (!value && !selectedHour12) return null;
        const hStr = String(selectedHour12).padStart(2, '0');
        const mStr = String(selectedMinute).padStart(2, '0');
        const pStr = selectedPeriod === 'PM' ? 'م' : 'ص';
        return `${hStr}:${mStr} ${pStr}`;
    };

    const displayText = formatDisplay();

    const hours = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const commonMinutes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

    return (
        <div ref={containerRef} className={`relative ${fullWidth ? 'w-full' : 'inline-block'}`}>
            {/* Trigger Button */}
            <button
                type="button"
                onClick={() => !disabled && setIsOpen(!isOpen)}
                disabled={disabled}
                className={`flex items-center justify-between gap-2 rounded-xl transition-all cursor-pointer font-bold select-none ${
                    fullWidth ? 'w-full' : ''
                } ${
                    compact ? 'px-3 py-1.5 text-xs border-2' : 'px-4 py-2.5 text-sm border-2'
                } ${
                    isOpen
                        ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white hover:border-emerald-400 dark:hover:border-emerald-500 shadow-sm'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
            >
                <div className="flex items-center gap-2 truncate">
                    {/* Clock SVG */}
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                        stroke="currentColor"
                        className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-emerald-600 dark:text-emerald-400 shrink-0`}
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                    <span className={displayText ? 'text-slate-800 dark:text-white truncate font-black' : 'text-slate-400 truncate'}>
                        {displayText || placeholder}
                    </span>
                </div>

                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2.5}
                    stroke="currentColor"
                    className={`w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-emerald-500' : ''
                    }`}
                >
                    <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                </svg>
            </button>

            {/* Time Picker Popover */}
            {isOpen && !disabled && (
                <div
                    className={`absolute ${
                        dropUp ? 'bottom-full mb-2' : 'top-full mt-2'
                    } ${
                        alignLeft ? 'left-0' : 'right-0'
                    } w-[280px] sm:w-[300px] max-w-[calc(100vw-2rem)] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl shadow-2xl shadow-emerald-950/20 dark:shadow-black/70 p-4 z-[75] backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 select-none`}
                    dir="rtl"
                >
                    <div className="flex flex-col gap-3.5">
                        {/* Header: Digital Clock Display & Now Button */}
                        <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/80">
                            <div className="flex items-center gap-1.5 font-black text-lg text-slate-800 dark:text-emerald-400" dir="ltr">
                                <span className="bg-white dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm min-w-[34px] text-center">
                                    {String(selectedHour12).padStart(2, '0')}
                                </span>
                                <span className="text-emerald-500 animate-pulse">:</span>
                                <span className="bg-white dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm min-w-[34px] text-center">
                                    {String(selectedMinute).padStart(2, '0')}
                                </span>
                                <span className="text-xs font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 mr-1">
                                    {selectedPeriod === 'PM' ? 'مساءً' : 'صباحاً'}
                                </span>
                            </div>

                            <button
                                type="button"
                                onClick={handleSetNow}
                                className="px-2.5 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-900/40 hover:bg-emerald-200 rounded-lg transition-colors flex items-center gap-1"
                            >
                                <span>⚡</span>
                                <span>الآن</span>
                            </button>
                        </div>

                        {/* Period Segmented Toggle (صباحاً / مساءً) */}
                        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/70">
                            <button
                                type="button"
                                onClick={() => handlePeriodSelect('AM')}
                                className={`py-1.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                                    selectedPeriod === 'AM'
                                        ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-sm'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                                }`}
                            >
                                <span>☀️</span>
                                <span>صباحاً (ص)</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handlePeriodSelect('PM')}
                                className={`py-1.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                                    selectedPeriod === 'PM'
                                        ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                                }`}
                            >
                                <span>🌙</span>
                                <span>مساءً (م)</span>
                            </button>
                        </div>

                        {/* Hours Grid */}
                        <div>
                            <div className="text-[11px] font-black text-slate-400 dark:text-slate-400 mb-1.5 px-1">
                                الساعة:
                            </div>
                            <div className="grid grid-cols-6 gap-1.5">
                                {hours.map((h) => {
                                    const isSelected = selectedHour12 === h;
                                    return (
                                        <button
                                            key={h}
                                            type="button"
                                            onClick={() => handleHourSelect(h)}
                                            className={`h-8 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center ${
                                                isSelected
                                                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/30 scale-105'
                                                    : 'bg-slate-50 dark:bg-slate-700/50 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                                            }`}
                                        >
                                            {h}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Minutes Grid & Stepper */}
                        <div>
                            <div className="flex items-center justify-between text-[11px] font-black text-slate-400 dark:text-slate-400 mb-1.5 px-1">
                                <span>الدقيقة:</span>
                                <div className="flex items-center gap-1" dir="ltr">
                                    <button
                                        type="button"
                                        onClick={() => stepMinute(-1)}
                                        className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-slate-700 dark:text-white font-black text-xs flex items-center justify-center"
                                        title="-1 دقيقة"
                                    >
                                        -
                                    </button>
                                    <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-black min-w-[20px] text-center">
                                        {String(selectedMinute).padStart(2, '0')}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => stepMinute(1)}
                                        className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-slate-700 dark:text-white font-black text-xs flex items-center justify-center"
                                        title="+1 دقيقة"
                                    >
                                        +
                                    </button>
                                </div>
                            </div>
                            <div className="grid grid-cols-6 gap-1.5">
                                {commonMinutes.map((m) => {
                                    const isSelected = selectedMinute === m;
                                    return (
                                        <button
                                            key={m}
                                            type="button"
                                            onClick={() => handleMinuteSelect(m)}
                                            className={`h-8 rounded-xl text-[11px] font-black transition-all cursor-pointer flex items-center justify-center ${
                                                isSelected
                                                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/30 scale-105'
                                                    : 'bg-slate-50 dark:bg-slate-700/50 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                                            }`}
                                        >
                                            {String(m).padStart(2, '0')}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Done Button */}
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md shadow-emerald-500/25 transition-all mt-1"
                        >
                            تأكيد الوقت ✓
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
