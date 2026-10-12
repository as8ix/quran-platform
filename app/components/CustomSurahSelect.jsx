'use client';

import React, { useState, useEffect, useRef } from 'react';
import { quranData } from '../data/quranData';

const normalizeArabic = (text) => {
    if (!text) return '';
    return String(text)
        .replace(/[\u064B-\u0652\u0670\u0640]/g, '') // remove diacritics & tatweel
        .replace(/[إأآا]/g, 'ا')
        .replace(/[يى]/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/ؤ/g, 'و')
        .replace(/ئ/g, 'ي')
        .trim()
        .toLowerCase();
};

export default function CustomSurahSelect({
    value,
    onChange,
    surahs = quranData,
    placeholder = 'اختر السورة...',
    disabled = false,
    className = '',
    compact = true,
    fullWidth = false
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [dropUp, setDropUp] = useState(false);
    const containerRef = useRef(null);
    const searchInputRef = useRef(null);
    const selectedItemRef = useRef(null);

    const surahList = surahs && surahs.length > 0 ? surahs : quranData;
    const selectedSurah = surahList.find(s => String(s.id) === String(value));

    // Handle outside click & escape key
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
                setSearchQuery('');
            }
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
                setSearchQuery('');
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

    // Check space below / above to flip dropdown if needed
    useEffect(() => {
        if (isOpen && containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            if (spaceBelow < 280 && rect.top > 280) {
                setDropUp(true);
            } else {
                setDropUp(false);
            }
        }
    }, [isOpen]);

    // Focus search input & scroll to selected surah
    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(() => {
                if (searchInputRef.current) {
                    searchInputRef.current.focus();
                }
                if (selectedItemRef.current) {
                    selectedItemRef.current.scrollIntoView({ block: 'nearest' });
                }
            }, 60);
            return () => clearTimeout(timer);
        } else {
            setSearchQuery('');
        }
    }, [isOpen]);

    // Filter surahs
    const filteredSurahs = surahList.filter(s => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.trim();
        const normQ = normalizeArabic(q);
        const normName = normalizeArabic(s.name);
        return String(s.id).includes(q) || normName.includes(normQ);
    });

    return (
        <div
            ref={containerRef}
            className={`relative ${fullWidth ? 'w-full block' : 'inline-block'} text-right ${isOpen ? 'z-[60]' : 'z-10'}`}
            dir="rtl"
        >
            {/* Trigger Button */}
            <button
                type="button"
                onClick={(e) => {
                    e.preventDefault();
                    if (!disabled) setIsOpen(prev => !prev);
                }}
                disabled={disabled}
                className={`flex items-center justify-between gap-2.5 rounded-xl transition-all cursor-pointer select-none ${
                    fullWidth ? 'w-full' : ''
                } ${
                    compact
                        ? 'px-2.5 py-1.5 text-xs border'
                        : 'p-2.5 text-sm border-2'
                } ${
                    isOpen
                        ? 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20'
                        : compact
                            ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500 shadow-sm'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
                style={fullWidth ? undefined : { minWidth: compact ? '165px' : '190px' }}
            >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                    {selectedSurah ? (
                        <>
                            <span className="w-5 h-5 rounded-md bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-black flex items-center justify-center shrink-0">
                                {selectedSurah.id}
                            </span>
                            <span className="font-black text-slate-800 dark:text-white truncate">
                                {selectedSurah.name}
                            </span>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold shrink-0">
                                ({selectedSurah.ayahs})
                            </span>
                        </>
                    ) : (
                        <span className="text-slate-400 font-bold text-xs truncate">
                            {placeholder}
                        </span>
                    )}
                </div>

                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2.5}
                    stroke="currentColor"
                    className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                        isOpen ? (dropUp ? 'text-indigo-500' : 'rotate-180 text-indigo-500') : (dropUp ? 'rotate-180 text-slate-400' : 'text-slate-400')
                    }`}
                >
                    <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                </svg>
            </button>

            {/* Dropdown Menu */}
            {isOpen && !disabled && (
                <div
                    className={`absolute ${
                        dropUp ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                    } right-0 ${
                        fullWidth ? 'w-full min-w-[220px]' : 'w-[240px] sm:w-[260px]'
                    } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl shadow-indigo-950/20 dark:shadow-black/70 p-2 z-[70] backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150`}
                    dir="rtl"
                >
                    {/* Search box */}
                    <div className="relative mb-1.5">
                        <input
                            ref={searchInputRef}
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="🔍 ابحث برقم أو اسم السورة..."
                            className="w-full pl-7 pr-3 py-1.5 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                            onClick={(e) => e.stopPropagation()}
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setSearchQuery('');
                                    if (searchInputRef.current) searchInputRef.current.focus();
                                }}
                                className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold w-4 h-4 flex items-center justify-center rounded-full"
                            >
                                ✕
                            </button>
                        )}
                    </div>

                    {/* Surah List */}
                    <div className="max-h-56 overflow-y-auto custom-scrollbar space-y-0.5">
                        {filteredSurahs.length > 0 ? (
                            filteredSurahs.map((s) => {
                                const isSelected = String(s.id) === String(value);
                                return (
                                    <button
                                        key={s.id}
                                        type="button"
                                        ref={isSelected ? selectedItemRef : null}
                                        onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            if (onChange) onChange(String(s.id));
                                            setIsOpen(false);
                                            setSearchQuery('');
                                        }}
                                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                            isSelected
                                                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                                                : 'text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-800/80 hover:text-indigo-600 dark:hover:text-indigo-400'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span
                                                className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shrink-0 ${
                                                    isSelected
                                                        ? 'bg-white/20 text-white'
                                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                                }`}
                                            >
                                                {s.id}
                                            </span>
                                            <span className="truncate">{s.name}</span>
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span
                                                className={`text-[10px] ${
                                                    isSelected
                                                        ? 'text-white/80'
                                                        : 'text-slate-400 dark:text-slate-500 font-semibold'
                                                }`}
                                            >
                                                ({s.ayahs})
                                            </span>
                                            {isSelected && (
                                                <span className="text-white text-xs font-black mr-0.5">✓</span>
                                            )}
                                        </div>
                                    </button>
                                );
                            })
                        ) : (
                            <div className="py-4 text-center text-xs text-slate-400 font-bold">
                                لا توجد نتائج مطابقة
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
