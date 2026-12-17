'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-hot-toast';
import { quranData } from '../data/quranData';
import { pageAyahMap } from '../data/pageAyahMap';
import { getExactPosition, getPageForAyah, getSurahPages, normalizeStationsForSave } from '../utils/quranUtils';
import InteractiveMushafModal from './InteractiveMushafModal';
import { db } from '../lib/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

const SURAH_ACCENTS = {
    emerald: {
        hover: 'hover:border-emerald-400 dark:hover:border-emerald-500/60',
        icon: 'text-emerald-600 dark:text-emerald-400',
        focus: 'focus:border-emerald-500',
        active: 'bg-emerald-600 text-white',
        itemHover: 'hover:bg-emerald-50 dark:hover:bg-slate-800',
        subActive: 'text-emerald-100',
    },
    indigo: {
        hover: 'hover:border-indigo-400 dark:hover:border-indigo-500/60',
        icon: 'text-indigo-600 dark:text-indigo-400',
        focus: 'focus:border-indigo-500',
        active: 'bg-indigo-600 text-white',
        itemHover: 'hover:bg-indigo-50 dark:hover:bg-slate-800',
        subActive: 'text-indigo-100',
    },
    sky: {
        hover: 'hover:border-sky-400 dark:hover:border-sky-500/60',
        icon: 'text-sky-600 dark:text-sky-400',
        focus: 'focus:border-sky-500',
        active: 'bg-sky-600 text-white',
        itemHover: 'hover:bg-sky-50 dark:hover:bg-slate-800',
        subActive: 'text-sky-100',
    },
    teal: {
        hover: 'hover:border-teal-400 dark:hover:border-teal-500/60',
        icon: 'text-teal-600 dark:text-teal-400',
        focus: 'focus:border-teal-500',
        active: 'bg-teal-600 text-white',
        itemHover: 'hover:bg-teal-50 dark:hover:bg-slate-800',
        subActive: 'text-teal-100',
    },
};

function getLocalDateStr(offsetDays = 0) {
    const d = new Date();
    if (offsetDays !== 0) d.setDate(d.getDate() + offsetDays);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function formatArabicDayLabel(dateStr) {
    if (!dateStr) return '';
    try {
        const dt = new Date(`${dateStr}T12:00:00`);
        if (isNaN(dt.getTime())) return dateStr;
        return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        }).format(dt);
    } catch {
        return dateStr;
    }
}

const G_MONTHS_AR = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

const WEEKDAYS_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

function computeDropdownPos(el, minWidth = 230) {
    if (typeof window === 'undefined') {
        return { isMobile: false, top: 0, bottom: null, right: 16, width: Math.max(260, minWidth), maxHeight: 320 };
    }
    if (window.innerWidth < 640 || !el) {
        return { isMobile: true, top: 0, bottom: null, right: 16, width: 320, maxHeight: 380 };
    }
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const dropUp = spaceBelow < 280 && spaceAbove > spaceBelow;
    const available = dropUp ? spaceAbove : spaceBelow;
    const width = Math.max(rect.width, minWidth);
    const maxRight = Math.max(16, window.innerWidth - width - 16);
    const rawRight = Math.max(16, window.innerWidth - rect.right);
    return {
        isMobile: false,
        top: dropUp ? null : Math.round(rect.bottom + 6),
        bottom: dropUp ? Math.round(window.innerHeight - rect.top + 6) : null,
        right: Math.min(rawRight, maxRight),
        width: Math.min(width, window.innerWidth - 32),
        maxHeight: Math.max(220, Math.min(360, Math.floor(available))),
    };
}

function PortalDropdownShell({ open, onClose, pos, onReposition, title, maxMobileWidthClass = 'max-w-[340px]', children }) {
    useEffect(() => {
        if (!open) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('resize', onReposition);
        window.addEventListener('scroll', onReposition, true);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('resize', onReposition);
            window.removeEventListener('scroll', onReposition, true);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, onClose, onReposition]);

    if (!open || typeof document === 'undefined') return null;

    return createPortal(
        <div
            style={{ position: 'fixed', inset: 0, zIndex: 10055 }}
            className={pos.isMobile ? 'flex items-center justify-center p-4' : ''}
            dir="rtl"
        >
            <div
                className={pos.isMobile ? 'fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]' : 'fixed inset-0'}
                onClick={onClose}
            />
            <div
                onClick={(e) => e.stopPropagation()}
                style={
                    pos.isMobile
                        ? { position: 'relative', zIndex: 1 }
                        : {
                              position: 'fixed',
                              zIndex: 1,
                              top: pos.top !== null ? `${pos.top}px` : undefined,
                              bottom: pos.bottom !== null ? `${pos.bottom}px` : undefined,
                              right: `${pos.right}px`,
                              width: `${pos.width}px`,
                              maxHeight: `${pos.maxHeight}px`,
                          }
                }
                className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col ${
                    pos.isMobile ? `w-full ${maxMobileWidthClass} max-h-[75dvh] rounded-3xl` : 'rounded-2xl'
                }`}
            >
                {pos.isMobile && title && (
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 flex items-center justify-between gap-2 shrink-0">
                        <span className="text-sm font-black text-slate-800 dark:text-slate-100">{title}</span>
                        <button
                            type="button"
                            onClick={onClose}
                            className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center"
                            aria-label="إغلاق"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                )}
                {children}
            </div>
        </div>,
        document.body
    );
}

function SurahDropdown({ value, onSelect, placeholder = 'اختر السورة...', accent = 'emerald', compact = false, className = '' }) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [pos, setPos] = useState(() => computeDropdownPos(null));
    const triggerRef = useRef(null);
    const palette = SURAH_ACCENTS[accent] || SURAH_ACCENTS.emerald;
    const selectedSurah = useMemo(
        () => (value ? quranData.find(s => s.id === Number(value)) || null : null),
        [value]
    );
    const norm = (text) => (text || '').replace(/[أإآ]/g, 'ا').trim();
    const filteredSurahs = useMemo(() => {
        const q = norm(search);
        if (!q) return quranData;
        return quranData.filter(s => norm(s.name).includes(q));
    }, [search]);

    const closeDropdown = useCallback(() => {
        setOpen(false);
        setSearch('');
    }, []);

    const handleReposition = useCallback(() => {
        setPos(computeDropdownPos(triggerRef.current));
    }, []);

    return (
        <div className={`relative ${className}`}>
            <button
                ref={triggerRef}
                type="button"
                onClick={() => {
                    if (!open) {
                        setPos(computeDropdownPos(triggerRef.current));
                        setOpen(true);
                    } else {
                        closeDropdown();
                    }
                }}
                className={`w-full flex items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 ${palette.hover} font-bold text-slate-800 dark:text-slate-100 transition-colors ${compact ? 'px-3 py-3 rounded-xl text-xs' : 'px-4 py-3.5 rounded-2xl text-sm'}`}
            >
                <span className={`truncate ${selectedSurah ? '' : 'text-slate-400 dark:text-slate-400'}`}>
                    {selectedSurah ? `سورة ${selectedSurah.name}` : placeholder}
                </span>
                <svg className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 ${palette.icon}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                </svg>
            </button>
            <PortalDropdownShell
                open={open}
                onClose={closeDropdown}
                pos={pos}
                onReposition={handleReposition}
                title={placeholder}
            >
                <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
                    <input
                        type="text"
                        placeholder="ابحث عن السورة..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className={`w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none ${palette.focus} font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400`}
                        autoFocus={!pos.isMobile}
                    />
                </div>
                <div className="overflow-y-auto py-1 flex-1 custom-scrollbar">
                    {filteredSurahs.map(s => (
                        <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                                onSelect(s);
                                closeDropdown();
                            }}
                            className={`w-full text-right px-4 py-2.5 text-xs sm:text-sm font-bold flex justify-between items-center transition-colors ${
                                Number(value) === s.id
                                    ? palette.active
                                    : `text-slate-700 dark:text-slate-200 ${palette.itemHover}`
                            }`}
                        >
                            <span>سورة {s.name}</span>
                            <span className={`text-[11px] font-medium ${Number(value) === s.id ? palette.subActive : 'text-slate-400'}`}>
                                {s.ayahs} آية
                            </span>
                        </button>
                    ))}
                    {filteredSurahs.length === 0 && (
                        <div className="py-5 text-center text-xs font-bold text-slate-400">لا توجد نتائج</div>
                    )}
                </div>
            </PortalDropdownShell>
        </div>
    );
}

function PageDropdown({ value, pages, disabled, onSelect, placeholder = 'اختر الصفحة', title = 'اختر الصفحة', className = '' }) {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState(() => computeDropdownPos(null));
    const triggerRef = useRef(null);

    const closeDropdown = useCallback(() => setOpen(false), []);
    const handleReposition = useCallback(() => {
        setPos(computeDropdownPos(triggerRef.current));
    }, []);

    return (
        <div className={`relative ${className}`}>
            <button
                ref={triggerRef}
                type="button"
                disabled={disabled}
                onClick={() => {
                    if (disabled) return;
                    if (!open) {
                        setPos(computeDropdownPos(triggerRef.current));
                        setOpen(true);
                    } else {
                        closeDropdown();
                    }
                }}
                className="w-full flex justify-between items-center px-3.5 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-500/60 rounded-xl font-bold text-xs text-slate-800 dark:text-slate-100 disabled:opacity-50 transition-colors"
            >
                <span className={value ? '' : 'text-slate-400 dark:text-slate-400'}>
                    {value ? `صفحة ${value}` : placeholder}
                </span>
                <svg className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                </svg>
            </button>
            <PortalDropdownShell
                open={open}
                onClose={closeDropdown}
                pos={pos}
                onReposition={handleReposition}
                title={title}
            >
                <div className="overflow-y-auto py-1 flex-1 custom-scrollbar">
                    {pages.map(p => (
                        <button
                            key={p}
                            type="button"
                            onClick={() => {
                                onSelect(p);
                                closeDropdown();
                            }}
                            className={`w-full text-right px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
                                Number(value) === Number(p)
                                    ? 'bg-emerald-600 text-white'
                                    : 'hover:bg-emerald-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                        >
                            صفحة {p}
                        </button>
                    ))}
                </div>
            </PortalDropdownShell>
        </div>
    );
}

function TeacherDropdown({ value, teachers, onSelect, placeholder = 'اختر المعلم الذي سمّع لك...' }) {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState(() => computeDropdownPos(null));
    const triggerRef = useRef(null);

    const selectedTeacher = useMemo(
        () => (value ? teachers.find(t => Number(t.id) === Number(value)) || null : null),
        [value, teachers]
    );

    const closeDropdown = useCallback(() => setOpen(false), []);
    const handleReposition = useCallback(() => {
        setPos(computeDropdownPos(triggerRef.current));
    }, []);

    return (
        <div className="relative">
            <button
                ref={triggerRef}
                type="button"
                onClick={() => {
                    if (!open) {
                        setPos(computeDropdownPos(triggerRef.current));
                        setOpen(true);
                    } else {
                        closeDropdown();
                    }
                }}
                className="w-full flex items-center justify-between gap-2 px-4 py-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-500/60 rounded-2xl font-bold text-sm text-slate-800 dark:text-slate-100 transition-colors"
            >
                <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                    </span>
                    <span className={`truncate ${selectedTeacher ? '' : 'text-slate-400 dark:text-slate-400'}`}>
                        {selectedTeacher ? `أ. ${selectedTeacher.name}` : placeholder}
                    </span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                    {selectedTeacher?.roleLabel && (
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                            {selectedTeacher.roleLabel}
                        </span>
                    )}
                    <svg className="w-4 h-4 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                    </svg>
                </span>
            </button>
            <PortalDropdownShell
                open={open}
                onClose={closeDropdown}
                pos={pos}
                onReposition={handleReposition}
                title="اختر المعلم الذي سمّع لك"
            >
                <div className="overflow-y-auto py-1 flex-1 custom-scrollbar">
                    {teachers.map(t => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                                onSelect(t);
                                closeDropdown();
                            }}
                            className={`w-full text-right px-4 py-3 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition-colors ${
                                Number(value) === Number(t.id)
                                    ? 'bg-emerald-600 text-white'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            <span className="truncate">أ. {t.name}</span>
                            {t.roleLabel && (
                                <span className={`text-[11px] font-medium shrink-0 px-2 py-0.5 rounded-md ${
                                    Number(value) === Number(t.id)
                                        ? 'bg-white/20 text-white'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                }`}>
                                    {t.roleLabel}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </PortalDropdownShell>
        </div>
    );
}

const LISTENER_ACCENTS = {
    indigo: {
        activeBtn: 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
        hoverBtn: 'hover:border-indigo-400 dark:hover:border-indigo-500/60',
        badge: 'bg-indigo-600 text-white',
        check: 'bg-indigo-600 border-indigo-600 text-white',
        rowHover: 'hover:bg-indigo-50/70 dark:hover:bg-slate-800',
        chip: 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200/80 dark:border-indigo-500/30',
        focus: 'focus:border-indigo-500',
    },
    sky: {
        activeBtn: 'border-sky-500 bg-sky-50/80 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300',
        hoverBtn: 'hover:border-sky-400 dark:hover:border-sky-500/60',
        badge: 'bg-sky-600 text-white',
        check: 'bg-sky-600 border-sky-600 text-white',
        rowHover: 'hover:bg-sky-50/70 dark:hover:bg-slate-800',
        chip: 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200/80 dark:border-sky-500/30',
        focus: 'focus:border-sky-500',
    },
    teal: {
        activeBtn: 'border-teal-500 bg-teal-50/80 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300',
        hoverBtn: 'hover:border-teal-400 dark:hover:border-teal-500/60',
        badge: 'bg-teal-600 text-white',
        check: 'bg-teal-600 border-teal-600 text-white',
        rowHover: 'hover:bg-teal-50/70 dark:hover:bg-slate-800',
        chip: 'bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-200/80 dark:border-teal-500/30',
        focus: 'focus:border-teal-500',
    },
};

function ReviewListenersPicker({ value = [], onChange, teachers = [], students = [], accent = 'indigo' }) {
    const [openMode, setOpenMode] = useState(null); // 'TEACHER' | 'STUDENT' | null
    const [search, setSearch] = useState('');
    const [pos, setPos] = useState(() => computeDropdownPos(null));
    const teacherTriggerRef = useRef(null);
    const studentTriggerRef = useRef(null);
    const palette = LISTENER_ACCENTS[accent] || LISTENER_ACCENTS.indigo;

    const selectedTeachers = useMemo(() => value.filter(v => v.type === 'TEACHER'), [value]);
    const selectedStudents = useMemo(() => value.filter(v => v.type === 'STUDENT'), [value]);

    const norm = (text) => (text || '').replace(/[أإآ]/g, 'ا').trim().toLowerCase();

    const filteredTeachers = useMemo(() => {
        const q = norm(search);
        if (!q) return teachers;
        return teachers.filter(t => norm(t.name).includes(q));
    }, [teachers, search]);

    const filteredStudents = useMemo(() => {
        const q = norm(search);
        if (!q) return students;
        return students.filter(s => norm(s.name).includes(q));
    }, [students, search]);

    const closeDropdown = useCallback(() => {
        setOpenMode(null);
        setSearch('');
    }, []);

    const handleReposition = useCallback(() => {
        const el = openMode === 'TEACHER' ? teacherTriggerRef.current : studentTriggerRef.current;
        setPos(computeDropdownPos(el));
    }, [openMode]);

    const openPicker = (mode, triggerEl) => {
        if (openMode === mode) {
            closeDropdown();
            return;
        }
        setSearch('');
        setPos(computeDropdownPos(triggerEl));
        setOpenMode(mode);
    };

    const isSelected = (type, id) => value.some(v => v.type === type && Number(v.id) === Number(id));

    const toggleListener = (type, person) => {
        const targetId = Number(person.id);
        const exists = isSelected(type, targetId);
        if (exists) {
            onChange(value.filter(v => !(v.type === type && Number(v.id) === targetId)));
        } else {
            onChange([...value, { type, id: targetId, name: person.name }]);
        }
    };

    const clearType = (type) => {
        onChange(value.filter(v => v.type !== type));
    };

    const removeItem = (type, id) => {
        onChange(value.filter(v => !(v.type === type && Number(v.id) === Number(id))));
    };

    const activeCountInMode = openMode === 'TEACHER' ? selectedTeachers.length : selectedStudents.length;

    return (
        <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">سمّعت المراجعة مع:</span>
                <span className="text-[10px] font-semibold text-slate-400">(اختياري • يمكن اختيار أكثر من شخص)</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
                <button
                    ref={teacherTriggerRef}
                    type="button"
                    onClick={() => openPicker('TEACHER', teacherTriggerRef.current)}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all bg-white dark:bg-slate-900 ${
                        selectedTeachers.length > 0 || openMode === 'TEACHER'
                            ? palette.activeBtn
                            : `border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 ${palette.hoverBtn}`
                    }`}
                >
                    <span className="flex items-center gap-1.5 min-w-0">
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        <span className="truncate">المعلمين</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                        {selectedTeachers.length > 0 && (
                            <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black leading-none ${palette.badge}`}>
                                {selectedTeachers.length}
                            </span>
                        )}
                        <svg className={`w-3.5 h-3.5 transition-transform ${openMode === 'TEACHER' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                        </svg>
                    </span>
                </button>

                <button
                    ref={studentTriggerRef}
                    type="button"
                    onClick={() => openPicker('STUDENT', studentTriggerRef.current)}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all bg-white dark:bg-slate-900 ${
                        selectedStudents.length > 0 || openMode === 'STUDENT'
                            ? palette.activeBtn
                            : `border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 ${palette.hoverBtn}`
                    }`}
                >
                    <span className="flex items-center gap-1.5 min-w-0">
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span className="truncate">الطلاب</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                        {selectedStudents.length > 0 && (
                            <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black leading-none ${palette.badge}`}>
                                {selectedStudents.length}
                            </span>
                        )}
                        <svg className={`w-3.5 h-3.5 transition-transform ${openMode === 'STUDENT' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                        </svg>
                    </span>
                </button>
            </div>

            {value.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                    {value.map((item) => (
                        <span
                            key={`${item.type}:${item.id}`}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${palette.chip}`}
                        >
                            <span>{item.type === 'TEACHER' ? `أ. ${item.name}` : `الطالب: ${item.name}`}</span>
                            <button
                                type="button"
                                onClick={() => removeItem(item.type, item.id)}
                                className="hover:opacity-75 transition-opacity"
                                aria-label="إزالة"
                            >
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </span>
                    ))}
                </div>
            )}

            <PortalDropdownShell
                open={Boolean(openMode)}
                onClose={closeDropdown}
                pos={pos}
                onReposition={handleReposition}
                title={openMode === 'TEACHER' ? 'اختر المعلمين الذين سمّعت معهم' : 'اختر الطلاب الذين سمّعت معهم'}
            >
                {(openMode === 'STUDENT' || teachers.length > 4) && (
                    <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
                        <input
                            type="text"
                            placeholder="ابحث بالاسم..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className={`w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none ${palette.focus} font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400`}
                            autoFocus={!pos.isMobile}
                        />
                    </div>
                )}

                <div className="overflow-y-auto py-1 flex-1 custom-scrollbar">
                    {openMode === 'TEACHER' && (
                        <>
                            {filteredTeachers.map((t) => {
                                const checked = isSelected('TEACHER', t.id);
                                return (
                                    <label
                                        key={t.id}
                                        className={`w-full px-3.5 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${palette.rowHover}`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <input
                                                type="checkbox"
                                                className="sr-only"
                                                checked={checked}
                                                onChange={() => toggleListener('TEACHER', t)}
                                            />
                                            <span
                                                className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                                    checked
                                                        ? palette.check
                                                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600'
                                                }`}
                                            >
                                                {checked && (
                                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                                                    </svg>
                                                )}
                                            </span>
                                            <span className="truncate text-slate-700 dark:text-slate-200">أ. {t.name}</span>
                                        </span>
                                        {t.roleLabel && (
                                            <span className="text-[10px] font-bold shrink-0 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                                {t.roleLabel}
                                            </span>
                                        )}
                                    </label>
                                );
                            })}
                            {filteredTeachers.length === 0 && (
                                <div className="py-5 text-center text-xs font-bold text-slate-400">
                                    {teachers.length === 0 ? 'لا يوجد معلمون متاحون حالياً' : 'لا توجد نتائج مطابقة'}
                                </div>
                            )}
                        </>
                    )}

                    {openMode === 'STUDENT' && (
                        <>
                            {filteredStudents.map((s) => {
                                const checked = isSelected('STUDENT', s.id);
                                return (
                                    <label
                                        key={s.id}
                                        className={`w-full px-3.5 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${palette.rowHover}`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <input
                                                type="checkbox"
                                                className="sr-only"
                                                checked={checked}
                                                onChange={() => toggleListener('STUDENT', s)}
                                            />
                                            <span
                                                className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                                    checked
                                                        ? palette.check
                                                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600'
                                                }`}
                                            >
                                                {checked && (
                                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                                                    </svg>
                                                )}
                                            </span>
                                            <span className="truncate text-slate-700 dark:text-slate-200">{s.name}</span>
                                        </span>
                                        {!s.isSameHalaqa && s.halaqaName && (
                                            <span className="text-[10px] font-bold shrink-0 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                                {s.halaqaName}
                                            </span>
                                        )}
                                    </label>
                                );
                            })}
                            {filteredStudents.length === 0 && (
                                <div className="py-5 text-center text-xs font-bold text-slate-400">
                                    {students.length === 0 ? 'لا يوجد طلاب في الحلقة حالياً' : 'لا توجد نتائج مطابقة'}
                                </div>
                            )}
                        </>
                    )}
                </div>

                <div className="p-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 flex items-center justify-between gap-2 shrink-0">
                    {activeCountInMode > 0 ? (
                        <button
                            type="button"
                            onClick={() => clearType(openMode)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                        >
                            مسح التحديد ({activeCountInMode})
                        </button>
                    ) : (
                        <span className="text-[11px] font-medium text-slate-400 px-1">اختر من القائمة</span>
                    )}
                    <button
                        type="button"
                        onClick={closeDropdown}
                        className={`px-4 py-1.5 rounded-xl text-xs font-black transition-colors ${palette.badge}`}
                    >
                        تم
                    </button>
                </div>
            </PortalDropdownShell>
        </div>
    );
}

function DayPickerDropdown({ value, todayStr, yesterdayStr, onSelect }) {
    const [open, setOpen] = useState(false);
    const [calYear, setCalYear] = useState(() => Number((value || todayStr).split('-')[0]) || new Date().getFullYear());
    const [calMonth, setCalMonth] = useState(() => (Number((value || todayStr).split('-')[1]) || (new Date().getMonth() + 1)) - 1);
    const [pos, setPos] = useState(() => computeDropdownPos(null, 330));
    const triggerRef = useRef(null);

    const todayParts = useMemo(() => {
        const [y, m] = todayStr.split('-').map(Number);
        return { y, m: m - 1 };
    }, [todayStr]);

    const isViewingCurrentMonth = calYear > todayParts.y || (calYear === todayParts.y && calMonth >= todayParts.m);

    const closeDropdown = useCallback(() => setOpen(false), []);
    const handleReposition = useCallback(() => {
        setPos(computeDropdownPos(triggerRef.current, 330));
    }, []);

    const calendarCells = useMemo(() => {
        const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
        const startDayOfWeek = new Date(calYear, calMonth, 1).getDay();
        const daysInPrevMonth = new Date(calYear, calMonth, 0).getDate();
        const grid = [];

        for (let i = startDayOfWeek - 1; i >= 0; i--) {
            const m = calMonth === 0 ? 11 : calMonth - 1;
            const y = calMonth === 0 ? calYear - 1 : calYear;
            const d = daysInPrevMonth - i;
            grid.push({ day: d, month: m, year: y, isCurrentMonth: false });
        }
        for (let i = 1; i <= daysInMonth; i++) {
            grid.push({ day: i, month: calMonth, year: calYear, isCurrentMonth: true });
        }
        const remaining = 42 - grid.length;
        for (let i = 1; i <= remaining; i++) {
            const m = calMonth === 11 ? 0 : calMonth + 1;
            const y = calMonth === 11 ? calYear + 1 : calYear;
            grid.push({ day: i, month: m, year: y, isCurrentMonth: false });
        }
        return grid;
    }, [calYear, calMonth]);

    const hijriMonthSubtitle = useMemo(() => {
        try {
            return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
                month: 'long',
                year: 'numeric'
            }).format(new Date(calYear, calMonth, 15));
        } catch {
            return '';
        }
    }, [calYear, calMonth]);

    const prevMonth = () => {
        if (calMonth === 0) {
            setCalMonth(11);
            setCalYear(y => y - 1);
        } else {
            setCalMonth(m => m - 1);
        }
    };

    const nextMonth = () => {
        if (isViewingCurrentMonth) return;
        if (calMonth === 11) {
            setCalMonth(0);
            setCalYear(y => y + 1);
        } else {
            setCalMonth(m => m + 1);
        }
    };

    const compactDisplay = useMemo(() => {
        try {
            const dt = new Date(`${value}T12:00:00`);
            return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
                day: 'numeric',
                month: 'long'
            }).format(dt);
        } catch {
            return value;
        }
    }, [value]);

    return (
        <div className="relative flex-1 min-w-[165px]">
            <button
                ref={triggerRef}
                type="button"
                onClick={() => {
                    if (!open) {
                        const base = value || todayStr;
                        const [y, m] = base.split('-').map(Number);
                        if (y && m) {
                            setCalYear(y);
                            setCalMonth(m - 1);
                        }
                        setPos(computeDropdownPos(triggerRef.current, 330));
                        setOpen(true);
                    } else {
                        closeDropdown();
                    }
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-500/60 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 transition-colors"
            >
                <span className="flex items-center gap-2 min-w-0">
                    <svg className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.1" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <span className="truncate">{compactDisplay}</span>
                    <span className="text-[10px] font-medium text-slate-400 tabular-nums shrink-0" dir="ltr">({value})</span>
                </span>
                <svg className={`w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                </svg>
            </button>

            <PortalDropdownShell
                open={open}
                onClose={closeDropdown}
                pos={pos}
                onReposition={handleReposition}
                title="اختر يوم التسميع"
                maxMobileWidthClass="max-w-[360px]"
            >
                <div className="p-3.5 space-y-3 select-none overflow-y-auto flex-1">
                    {/* Month navigation header */}
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={prevMonth}
                            className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors"
                            title="الشهر السابق"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                            </svg>
                        </button>
                        <div className="text-center">
                            <div className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100">
                                {G_MONTHS_AR[calMonth]} {calYear}
                            </div>
                            {hijriMonthSubtitle && (
                                <div className="text-[10px] font-bold text-slate-400">{hijriMonthSubtitle}</div>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={nextMonth}
                            disabled={isViewingCurrentMonth}
                            className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors"
                            title="الشهر التالي"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
                            </svg>
                        </button>
                    </div>

                    {/* Full Arabic weekday names */}
                    <div className="grid grid-cols-7 gap-1 text-center border-b border-slate-100 dark:border-slate-800 pb-1.5">
                        {WEEKDAYS_AR.map((wd) => (
                            <span key={wd} className="text-[10px] font-black text-slate-500 dark:text-slate-400 py-0.5 leading-tight">
                                {wd}
                            </span>
                        ))}
                    </div>

                    {/* Days grid */}
                    <div className="grid grid-cols-7 gap-1">
                        {calendarCells.map((cell, idx) => {
                            const cellDateStr = `${cell.year}-${String(cell.month + 1).padStart(2, '0')}-${String(cell.day).padStart(2, '0')}`;
                            const isFuture = cellDateStr > todayStr;
                            const isSelected = value === cellDateStr;
                            const isToday = todayStr === cellDateStr;

                            return (
                                <button
                                    key={idx}
                                    type="button"
                                    disabled={isFuture}
                                    onClick={() => {
                                        onSelect(cellDateStr);
                                        closeDropdown();
                                    }}
                                    className={`h-8 sm:h-9 w-full rounded-xl flex items-center justify-center text-xs font-bold transition-all tabular-nums ${
                                        isFuture
                                            ? 'opacity-30 cursor-not-allowed text-slate-400'
                                            : isSelected
                                                ? 'bg-emerald-600 text-white shadow-sm'
                                                : cell.isCurrentMonth
                                                    ? 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800'
                                                    : 'text-slate-400/70 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                    } ${isToday && !isSelected ? 'ring-1 ring-emerald-500 text-emerald-700 dark:text-emerald-400' : ''}`}
                                >
                                    {cell.day}
                                </button>
                            );
                        })}
                    </div>

                    {/* Quick shortcuts */}
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => {
                                onSelect(todayStr);
                                closeDropdown();
                            }}
                            className={`flex-1 py-1.5 rounded-xl text-xs font-black transition-colors ${
                                value === todayStr
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-700'
                            }`}
                        >
                            اليوم
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onSelect(yesterdayStr);
                                closeDropdown();
                            }}
                            className={`flex-1 py-1.5 rounded-xl text-xs font-black transition-colors ${
                                value === yesterdayStr
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-slate-700'
                            }`}
                        >
                            أمس
                        </button>
                    </div>
                </div>
            </PortalDropdownShell>
        </div>
    );
}

export default function StudentSelfRecordModal(props) {
    if (!props.isOpen) return null;
    return <StudentSelfRecordModalInner key={props.student?.id || 'modal'} {...props} />;
}

function StudentSelfRecordModalInner({ isOpen, onClose, student, teacherId, halaqaTeachers = [], reviewTeachers = [], halaqaStudents = [], onSuccess }) {
    const isHifzUnavailable = Boolean(student?.isHifzLocked) || (student?.juzCount >= 30);
    const effectiveReviewTeachers = reviewTeachers.length > 0 ? reviewTeachers : halaqaTeachers;

    const todayStr = useMemo(() => getLocalDateStr(0), []);
    const yesterdayStr = useMemo(() => getLocalDateStr(-1), []);
    const [selectedDate, setSelectedDate] = useState(() => getLocalDateStr(0));

    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prevOverflow;
        };
    }, []);

    // المعلم الذي سمّع للطالب
    const [selectedTeacherId, setSelectedTeacherId] = useState(() => (halaqaTeachers.length === 1 ? halaqaTeachers[0].id : ''));
    const effectiveSelectedTeacher = useMemo(() => {
        if (selectedTeacherId) {
            return halaqaTeachers.find(t => Number(t.id) === Number(selectedTeacherId)) || null;
        }
        if (halaqaTeachers.length === 1) return halaqaTeachers[0];
        return null;
    }, [selectedTeacherId, halaqaTeachers]);

    // نوع الجلسة
    const [sessionType, setSessionType] = useState(() => (isHifzUnavailable ? 'MURAJAAH' : null)); // 'HIFZ' | 'MURAJAAH' | 'BOTH'

    // الحفظ الجديد (يبدأ فارغاً تماماً)
    const [hifzSurahId, setHifzSurahId] = useState('');
    const [hifzFromPage, setHifzFromPage] = useState('');
    const [hifzToPage, setHifzToPage] = useState('');
    const [hifzFromAyah, setHifzFromAyah] = useState('');
    const [hifzToAyah, setHifzToAyah] = useState('');
    const [hifzErrors, setHifzErrors] = useState(0);
    const [hifzAlerts, setHifzAlerts] = useState(0);
    const [hifzCleanOverride, setHifzCleanOverride] = useState(null);

    // المراجعة (تبدأ فارغة تماماً)
    const [murajaahType, setMurajaahType] = useState('MAJOR'); // 'MAJOR' | 'MINOR' | 'BOTH'
    const [mFromSurah, setMFromSurah] = useState('');
    const [mFromAyah, setMFromAyah] = useState('');
    const [mToSurah, setMToSurah] = useState('');
    const [mToAyah, setMToAyah] = useState('');
    const [errorsCount, setErrorsCount] = useState(0);
    const [alertsCount, setAlertsCount] = useState(0);
    const [majorCleanOverride, setMajorCleanOverride] = useState(null);
    const [majorReviewListeners, setMajorReviewListeners] = useState([]);

    // المراجعة الصغرى (تبدأ فارغة تماماً)
    const [minorMFromSurah, setMinorMFromSurah] = useState('');
    const [minorMFromAyah, setMinorMFromAyah] = useState('');
    const [minorMToSurah, setMinorMToSurah] = useState('');
    const [minorMToAyah, setMinorMToAyah] = useState('');
    const [minorErrors, setMinorErrors] = useState(0);
    const [minorAlerts, setMinorAlerts] = useState(0);
    const [minorCleanOverride, setMinorCleanOverride] = useState(null);
    const [minorReviewListeners, setMinorReviewListeners] = useState([]);

    // الجلسات / المحطات الإضافية
    const [extraStations, setExtraStations] = useState([]);

    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);

    // المصحف التفاعلي
    const [showMushafModal, setShowMushafModal] = useState(false);
    const [mushafMode, setMushafMode] = useState('HIFZ');
    const pendingMushafMistakesRef = useRef({});

    const currentHifzSurah = useMemo(() => {
        if (!hifzSurahId) return null;
        return quranData.find(s => s.id === Number(hifzSurahId)) || null;
    }, [hifzSurahId]);

    const hifzAllowedPages = useMemo(() => {
        if (!hifzSurahId) return [];
        return getSurahPages(Number(hifzSurahId));
    }, [hifzSurahId]);

    // حساب عدد صفحات الحفظ المنجزة
    const hifzDonePages = useMemo(() => {
        if (!currentHifzSurah || !hifzFromPage || !hifzToPage || !hifzFromAyah || !hifzToAyah) return 0;
        const startSId = currentHifzSurah.id;
        const a1 = parseInt(hifzFromAyah);
        const a2 = parseInt(hifzToAyah);
        const p1 = parseInt(hifzFromPage);
        const p2 = parseInt(hifzToPage);
        if (isNaN(a1) || isNaN(a2) || isNaN(p1) || isNaN(p2)) return 0;

        const startA = Math.min(a1, a2);
        const endA = Math.max(a1, a2);
        const startP = Math.min(p1, p2);
        const endP = Math.max(p1, p2);

        let total = 0;
        for (let p = startP; p <= endP; p++) {
            const pageDataObj = pageAyahMap[p];
            if (!pageDataObj || !pageDataObj[String(startSId)]) continue;
            const sData = pageDataObj[String(startSId)];
            const sStart = Number((typeof sData === 'object') ? sData.start : sData);
            const sEnd = Number((typeof sData === 'object') ? sData.end : sData);
            const sWeight = (typeof sData === 'object' && sData.weight) ? sData.weight : (sEnd - sStart + 1);

            const baseWeight = (p >= 582) ? 15 : (pageDataObj.totalWeight || Object.values(pageDataObj).reduce((sum, d) => {
                if (typeof d === 'object' && d !== null && 'start' in d && 'end' in d) {
                    return sum + (Number(d.end) - Number(d.start) + 1);
                }
                return sum;
            }, 0) || (sEnd - sStart + 1));

            const actualFrom = Math.max(startA, sStart);
            const actualTo = Math.min(endA, sEnd);
            if (actualFrom <= actualTo) {
                const recitedCount = actualTo - actualFrom + 1;
                const totalInS = sEnd - sStart + 1;
                total += (recitedCount / totalInS) * (sWeight / baseWeight);
            }
        }
        return Number(total.toFixed(1));
    }, [currentHifzSurah, hifzFromPage, hifzToPage, hifzFromAyah, hifzToAyah]);

    const majorPagesCount = useMemo(() => {
        if (!mFromSurah || !mToSurah || mFromAyah === '' || mToAyah === '') return 0;
        const startPos = getExactPosition(Number(mFromSurah), Number(mFromAyah), false);
        const endPos = getExactPosition(Number(mToSurah), Number(mToAyah), true);
        if (startPos === null || endPos === null) return 0;
        let val = Math.abs((endPos || 0) - (startPos || 0));
        if (isNaN(val)) val = 0;
        if (val === 0 && (Number(mFromSurah) !== Number(mToSurah) || Number(mFromAyah) !== Number(mToAyah))) val = 0.5;
        return Math.ceil(val * 2) / 2;
    }, [mFromSurah, mFromAyah, mToSurah, mToAyah]);

    const minorPagesCount = useMemo(() => {
        if (!minorMFromSurah || !minorMToSurah || minorMFromAyah === '' || minorMToAyah === '') return 0;
        const startPos = getExactPosition(Number(minorMFromSurah), Number(minorMFromAyah), false);
        const endPos = getExactPosition(Number(minorMToSurah), Number(minorMToAyah), true);
        if (startPos === null || endPos === null) return 0;
        let val = Math.abs((endPos || 0) - (startPos || 0));
        if (isNaN(val)) val = 0;
        if (val === 0 && (Number(minorMFromSurah) !== Number(minorMToSurah) || Number(minorMFromAyah) !== Number(minorMToAyah))) val = 0.5;
        return Math.ceil(val * 2) / 2;
    }, [minorMFromSurah, minorMFromAyah, minorMToSurah, minorMToAyah]);

    const computeStationPages = (st) => {
        if (!st?.fromSurah || !st?.toSurah || st.fromAyah === '' || st.toAyah === '') return 0;
        const startPos = getExactPosition(Number(st.fromSurah), Number(st.fromAyah), false);
        const endPos = getExactPosition(Number(st.toSurah), Number(st.toAyah), true);
        if (startPos === null || endPos === null) return 0;
        let val = Math.abs((endPos || 0) - (startPos || 0));
        if (isNaN(val)) val = 0;
        if (val === 0 && (Number(st.fromSurah) !== Number(st.toSurah) || Number(st.fromAyah) !== Number(st.toAyah))) val = 0.5;
        return Math.ceil(val * 2) / 2;
    };

    // حساب الصفحات النقية تلقائياً (مع إمكانية التعديل اليدوي أو من المصحف)
    const hifzCleanPages = hifzCleanOverride !== null
        ? hifzCleanOverride
        : Math.max(0, Number((hifzDonePages - (Number(hifzErrors) || 0) - (Number(hifzAlerts) || 0)).toFixed(1)));

    const cleanPagesCount = majorCleanOverride !== null
        ? majorCleanOverride
        : Math.max(0, Number((majorPagesCount - (Number(errorsCount) || 0) - (Number(alertsCount) || 0)).toFixed(1)));

    const minorCleanPages = minorCleanOverride !== null
        ? minorCleanOverride
        : Math.max(0, Number((minorPagesCount - (Number(minorErrors) || 0) - (Number(minorAlerts) || 0)).toFixed(1)));

    const recalcStation = (st) => {
        const pages = computeStationPages(st);
        const clean = Math.max(0, Number((pages - (Number(st.errors) || 0) - (Number(st.alerts) || 0)).toFixed(1)));
        return { ...st, cleanPages: clean };
    };

    const openMushafForMode = (targetMode) => {
        if (targetMode === 'HIFZ') {
            if (!hifzSurahId) {
                toast.error('يرجى اختيار سورة الحفظ أولاً');
                return;
            }
        } else if (targetMode === 'MURAJAAH') {
            if (!mFromSurah) {
                toast.error('يرجى اختيار سورة بداية المراجعة الكبرى أولاً');
                return;
            }
        } else if (targetMode === 'MINOR_MURAJAAH') {
            if (!minorMFromSurah) {
                toast.error('يرجى اختيار سورة بداية المراجعة الصغرى أولاً');
                return;
            }
        } else if (targetMode.startsWith('STATION_')) {
            const stId = Number(targetMode.replace('STATION_', ''));
            const st = extraStations.find(s => s.id === stId);
            if (!st?.fromSurah) {
                toast.error('يرجى اختيار سورة البداية للجلسة الإضافية أولاً');
                return;
            }
        }
        setMushafMode(targetMode);
        setShowMushafModal(true);
    };

    const handleMushafConfirm = (data, options = {}) => {
        if (data.mistakesPayload) {
            pendingMushafMistakesRef.current[data.mode] = data.mistakesPayload;
        }
        if (data.mode === 'HIFZ') {
            setHifzErrors(data.errorsCount || 0);
            setHifzAlerts(data.alertsCount || 0);
            setHifzCleanOverride(data.cleanPagesCount || 0);
            if (data.newFromAyah) setHifzFromAyah(data.newFromAyah);
            if (data.newToAyah) setHifzToAyah(data.newToAyah);
            if (data.newFromPage) setHifzFromPage(data.newFromPage);
            else if (data.newFromSurah && data.newFromAyah) {
                const p = getPageForAyah(data.newFromSurah, data.newFromAyah);
                if (p) setHifzFromPage(p);
            }
            if (data.newToPage) setHifzToPage(data.newToPage);
            else if (data.newToSurah && data.newToAyah) {
                const p = getPageForAyah(data.newToSurah, data.newToAyah);
                if (p) setHifzToPage(p);
            }
        } else if (data.mode === 'MURAJAAH') {
            setErrorsCount(data.errorsCount || 0);
            setAlertsCount(data.alertsCount || 0);
            setMajorCleanOverride(data.cleanPagesCount || 0);
            if (data.newFromSurah) setMFromSurah(Number(data.newFromSurah));
            if (data.newFromAyah) setMFromAyah(Number(data.newFromAyah));
            if (data.newToSurah) setMToSurah(Number(data.newToSurah));
            if (data.newToAyah) setMToAyah(Number(data.newToAyah));
        } else if (data.mode === 'MINOR_MURAJAAH') {
            setMinorErrors(data.errorsCount || 0);
            setMinorAlerts(data.alertsCount || 0);
            setMinorCleanOverride(data.cleanPagesCount || 0);
            if (data.newFromSurah) setMinorMFromSurah(Number(data.newFromSurah));
            if (data.newFromAyah) setMinorMFromAyah(Number(data.newFromAyah));
            if (data.newToSurah) setMinorMToSurah(Number(data.newToSurah));
            if (data.newToAyah) setMinorMToAyah(Number(data.newToAyah));
        } else if (data.mode?.startsWith('STATION_')) {
            const stId = Number(data.mode.replace('STATION_', ''));
            setExtraStations(prev => prev.map(st => {
                if (st.id !== stId) return st;
                return {
                    ...st,
                    errors: data.errorsCount || 0,
                    alerts: data.alertsCount || 0,
                    cleanPages: data.cleanPagesCount || 0,
                    ...(data.newFromSurah ? { fromSurah: Number(data.newFromSurah) } : {}),
                    ...(data.newFromAyah ? { fromAyah: Number(data.newFromAyah) } : {}),
                    ...(data.newToSurah ? { toSurah: Number(data.newToSurah) } : {}),
                    ...(data.newToAyah ? { toAyah: Number(data.newToAyah) } : {})
                };
            }));
        }
        if (!options?.keepOpen) {
            setShowMushafModal(false);
        }
    };

    const getMushafAssignedRange = () => {
        if (mushafMode === 'HIFZ') {
            const sObj = currentHifzSurah || quranData[113];
            const sPages = getSurahPages(sObj.id);
            const fA = parseInt(hifzFromAyah) || 1;
            const tA = parseInt(hifzToAyah) || sObj.ayahs;
            const fP = parseInt(hifzFromPage) || getPageForAyah(sObj.id, fA) || sPages[0] || 1;
            const tP = parseInt(hifzToPage) || getPageForAyah(sObj.id, tA) || sPages[sPages.length - 1] || fP;
            return { fromSurah: sObj.id, toSurah: sObj.id, fromAyah: fA, toAyah: tA, fromPage: fP, toPage: tP };
        }
        if (mushafMode === 'MURAJAAH') {
            const fS = Number(mFromSurah) || 1;
            const tS = Number(mToSurah) || fS;
            const fSObj = quranData.find(s => s.id === fS);
            const tSObj = quranData.find(s => s.id === tS);
            const fA = Number(mFromAyah) || 1;
            const tA = Number(mToAyah) || tSObj?.ayahs || fSObj?.ayahs || 1;
            return {
                fromSurah: fS,
                toSurah: tS,
                fromAyah: fA,
                toAyah: tA,
                fromPage: getPageForAyah(fS, fA) || 1,
                toPage: getPageForAyah(tS, tA) || 1
            };
        }
        if (mushafMode === 'MINOR_MURAJAAH') {
            const fS = Number(minorMFromSurah) || 1;
            const tS = Number(minorMToSurah) || fS;
            const fSObj = quranData.find(s => s.id === fS);
            const tSObj = quranData.find(s => s.id === tS);
            const fA = Number(minorMFromAyah) || 1;
            const tA = Number(minorMToAyah) || tSObj?.ayahs || fSObj?.ayahs || 1;
            return {
                fromSurah: fS,
                toSurah: tS,
                fromAyah: fA,
                toAyah: tA,
                fromPage: getPageForAyah(fS, fA) || 1,
                toPage: getPageForAyah(tS, tA) || 1
            };
        }
        if (mushafMode?.startsWith('STATION_')) {
            const stId = Number(mushafMode.replace('STATION_', ''));
            const st = extraStations.find(s => s.id === stId);
            const fS = Number(st?.fromSurah) || 1;
            const tS = Number(st?.toSurah) || fS;
            const tSObj = quranData.find(s => s.id === tS);
            const fA = Number(st?.fromAyah) || 1;
            const tA = Number(st?.toAyah) || tSObj?.ayahs || 1;
            return {
                fromSurah: fS,
                toSurah: tS,
                fromAyah: fA,
                toAyah: tA,
                fromPage: getPageForAyah(fS, fA) || 1,
                toPage: getPageForAyah(tS, tA) || 1
            };
        }
        return null;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!sessionType) {
            toast.error('يرجى اختيار نوع التسميع أولاً');
            return;
        }

        const includesHifz = (sessionType === 'HIFZ' || sessionType === 'BOTH') && !isHifzUnavailable;
        const includesReview = sessionType === 'MURAJAAH' || sessionType === 'BOTH';

        if (includesHifz) {
            if (halaqaTeachers.length > 0 && !effectiveSelectedTeacher) {
                toast.error('يرجى تحديد المعلم الذي سمّع لك الحفظ');
                return;
            }
            if (!currentHifzSurah) {
                toast.error('يرجى اختيار سورة الحفظ');
                return;
            }
            if (!hifzFromAyah || !hifzToAyah) {
                toast.error('يرجى تحديد الآية من وإلى في قسم الحفظ');
                return;
            }
        }

        const hasMajorData = includesReview && (murajaahType === 'MAJOR' || murajaahType === 'BOTH') && mFromSurah && mToSurah && mFromAyah !== '' && mToAyah !== '';
        const hasMinorData = includesReview && (murajaahType === 'MINOR' || murajaahType === 'BOTH') && minorMFromSurah && minorMToSurah && minorMFromAyah !== '' && minorMToAyah !== '';
        const validStations = includesReview
            ? extraStations.filter(st => st.fromSurah && st.toSurah && st.fromAyah !== '' && st.toAyah !== '')
            : [];

        if (includesReview) {
            if ((murajaahType === 'MAJOR' || murajaahType === 'BOTH') && mFromSurah && (!mToSurah || !mFromAyah || !mToAyah)) {
                toast.error('يرجى إكمال بيانات المراجعة الكبرى');
                return;
            }
            if ((murajaahType === 'MINOR' || murajaahType === 'BOTH') && minorMFromSurah && (!minorMToSurah || !minorMFromAyah || !minorMToAyah)) {
                toast.error('يرجى إكمال بيانات المراجعة الصغرى');
                return;
            }
            if (extraStations.length > validStations.length) {
                toast.error('يرجى إكمال بيانات الجلسة الإضافية أو إزالتها');
                return;
            }
            if (!includesHifz && !hasMajorData && !hasMinorData && validStations.length === 0) {
                toast.error('يرجى إدخال تفاصيل المراجعة أو إضافة جلسة واحدة على الأقل');
                return;
            }
        }

        setSaving(true);
        try {
            const fromSurahName = quranData.find(s => s.id === Number(mFromSurah))?.name || null;
            const toSurahName = quranData.find(s => s.id === Number(mToSurah))?.name || null;
            const minorFromSurahName = quranData.find(s => s.id === Number(minorMFromSurah))?.name || null;
            const minorToSurahName = quranData.find(s => s.id === Number(minorMToSurah))?.name || null;

            const hPages = includesHifz ? hifzDonePages : 0;
            const majPages = hasMajorData ? majorPagesCount : 0;
            const minPages = hasMinorData ? minorPagesCount : 0;
            const stPages = validStations.reduce((sum, st) => sum + computeStationPages(st), 0);
            const totalPages = Number((hPages + majPages + minPages + stPages).toFixed(1));

            const fP = includesHifz ? (parseInt(hifzFromPage) || getPageForAyah(currentHifzSurah.id, parseInt(hifzFromAyah))) : null;
            const tP = includesHifz ? (parseInt(hifzToPage) || getPageForAyah(currentHifzSurah.id, parseInt(hifzToAyah))) : null;
            const surahPages = includesHifz ? getSurahPages(currentHifzSurah.id) : [];
            const isFinishedSurah = includesHifz && parseInt(hifzToAyah) === currentHifzSurah.ayahs && parseInt(tP) === surahPages[surahPages.length - 1];

            const normalizedStations = normalizeStationsForSave(validStations) || [];

            const payload = {
                hifzSurah: includesHifz ? currentHifzSurah.name : null,
                hifzFromPage: fP,
                hifzToPage: tP,
                hifzFromAyah: includesHifz ? parseInt(hifzFromAyah) : null,
                hifzToAyah: includesHifz ? parseInt(hifzToAyah) : null,
                hifzErrors: includesHifz ? (parseInt(hifzErrors) || 0) : 0,
                hifzAlerts: includesHifz ? (parseInt(hifzAlerts) || 0) : 0,
                hifzCleanPages: includesHifz ? (parseFloat(hifzCleanPages) || 0) : 0,
                isFinishedSurah,

                murajaahFromSurah: hasMajorData ? fromSurahName : null,
                murajaahFromAyah: hasMajorData ? parseInt(mFromAyah) : null,
                murajaahToSurah: hasMajorData ? toSurahName : null,
                murajaahToAyah: hasMajorData ? parseInt(mToAyah) : null,
                errorsCount: hasMajorData ? (parseInt(errorsCount) || 0) : 0,
                alertsCount: hasMajorData ? (parseInt(alertsCount) || 0) : 0,
                cleanPagesCount: hasMajorData ? (parseFloat(cleanPagesCount) || 0) : 0,

                minorMurajaahFromSurah: hasMinorData ? minorFromSurahName : null,
                minorMurajaahFromAyah: hasMinorData ? parseInt(minorMFromAyah) : null,
                minorMurajaahToSurah: hasMinorData ? minorToSurahName : null,
                minorMurajaahToAyah: hasMinorData ? parseInt(minorMToAyah) : null,
                minorErrorsCount: hasMinorData ? (parseInt(minorErrors) || 0) : 0,
                minorAlertsCount: hasMinorData ? (parseInt(minorAlerts) || 0) : 0,
                minorCleanPagesCount: hasMinorData ? (parseFloat(minorCleanPages) || 0) : 0,

                stations: normalizedStations,
                pagesCount: totalPages,
                resultString: `${totalPages.toFixed(1)} صفحة`,
                notes: notes.trim() || null,
                sessionDateOnly: selectedDate,
                sessionDate: selectedDate === todayStr ? new Date().toISOString() : new Date(`${selectedDate}T12:00:00+03:00`).toISOString(),
                recitedToTeacherId: includesHifz && effectiveSelectedTeacher ? Number(effectiveSelectedTeacher.id) : null,
                recitedToTeacherName: includesHifz && effectiveSelectedTeacher ? effectiveSelectedTeacher.name : null,
                majorReviewListeners: hasMajorData ? majorReviewListeners : [],
                minorReviewListeners: hasMinorData ? minorReviewListeners : []
            };

            const res = await fetch('/api/self-recording', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'SUBMIT_SESSION',
                    studentId: student.id,
                    payload,
                    mistakesPayload: pendingMushafMistakesRef.current
                })
            });

            const data = await res.json();
            if (res.ok && data.success) {
                const tKey = data.triggerKey || (student?.halaqaId ? `halaqa_${student.halaqaId}` : null);
                if (tKey) {
                    setDoc(doc(db, 'self_recording_triggers', tKey), {
                        updatedAt: serverTimestamp(),
                        event: 'SUBMIT',
                        studentId: Number(student.id)
                    }).catch(() => {});
                }
                toast.success('تم إرسال الجلسة بنجاح وهي بانتظار اعتماد المعلم');
                onSuccess?.();
                onClose();
            } else {
                toast.error(data.error || 'تعذر إرسال الجلسة');
            }
        } catch (err) {
            console.error(err);
            toast.error('حدث خطأ أثناء الاتصال بالخادم');
        } finally {
            setSaving(false);
        }
    };

    const assignedRangeForMushaf = getMushafAssignedRange();
    const isHifzSelected = !isHifzUnavailable && (sessionType === 'HIFZ' || sessionType === 'BOTH');

    if (typeof document === 'undefined') return null;

    return createPortal(
        <>
            <div
                style={{ position: 'fixed', inset: 0, zIndex: 10050 }}
                className={`flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/75 backdrop-blur-md ${showMushafModal ? 'hidden' : ''}`}
                dir="rtl"
            >
                <div className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-3xl sm:rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-700/80 flex flex-col max-h-[calc(100dvh-1.25rem)] sm:max-h-[90vh] overflow-hidden relative">
                    {/* Header */}
                    <div className="p-4 sm:p-6 border-b border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                </svg>
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-lg sm:text-2xl font-black text-slate-800 dark:text-slate-100 truncate">
                                    {selectedDate === todayStr ? 'تسجيل تسميع اليوم' : 'تسجيل تسميع ليوم سابق'}
                                </h2>
                                <p className="text-[11px] sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                    سجّل ما أتممته ليتم رفعه لاعتماد المعلم
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors shrink-0"
                            title="إغلاق"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>

                    {/* Form with scrollable body + pinned footer */}
                    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 custom-scrollbar">
                            {/* Notice */}
                            <div className="p-3 sm:p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 flex items-center gap-3 text-amber-800 dark:text-amber-200 text-xs sm:text-sm font-semibold">
                                <svg className="w-5 h-5 shrink-0 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span>لن يُعتمد التسميع في سجلك ونقاطك إلا بعد مراجعته واعتماده من المعلم، ولا يمكن تعديل الطلب بعد إرساله.</span>
                            </div>

                        {/* Step 0: Select Day (Date only, no time) */}
                        <div className="p-4 sm:p-5 bg-slate-50/80 dark:bg-slate-800/45 rounded-3xl border border-slate-200/90 dark:border-slate-700/80 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <svg className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                    <span className="text-sm font-black text-slate-700 dark:text-slate-200">يوم التسميع</span>
                                </div>
                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                                    selectedDate === todayStr
                                        ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                }`}>
                                    {selectedDate === todayStr ? 'اليوم' : 'يوم سابق'}
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedDate(todayStr)}
                                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                                        selectedDate === todayStr
                                            ? 'bg-emerald-600 text-white shadow-sm'
                                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                                    }`}
                                >
                                    اليوم
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedDate(yesterdayStr)}
                                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                                        selectedDate === yesterdayStr
                                            ? 'bg-amber-500 text-white shadow-sm'
                                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-amber-400'
                                    }`}
                                >
                                    أمس
                                </button>
                                <DayPickerDropdown
                                    value={selectedDate}
                                    todayStr={todayStr}
                                    yesterdayStr={yesterdayStr}
                                    onSelect={setSelectedDate}
                                />
                            </div>

                            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                {formatArabicDayLabel(selectedDate)}
                            </div>
                        </div>

                        {/* Step 1: Select Session Type */}
                        <div>
                            <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-3">اختر نوع التسميع:</label>
                            <div className={`grid ${isHifzUnavailable ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'} gap-3`}>
                                {!isHifzUnavailable && (
                                    <button
                                        type="button"
                                        onClick={() => setSessionType('HIFZ')}
                                        className={`p-4 rounded-2xl text-right transition-all flex items-center gap-3 relative ${
                                            sessionType === 'HIFZ'
                                                ? 'border-2 border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/15 shadow-sm'
                                                : 'border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 hover:border-emerald-300 dark:hover:border-emerald-500/40'
                                        }`}
                                    >
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${sessionType === 'HIFZ' ? 'bg-emerald-600 text-white' : 'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'}`}>
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                            </svg>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="font-black text-slate-800 dark:text-slate-100 text-sm">حفظ جديد</div>
                                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">تسجيل مقاطع الحفظ</div>
                                        </div>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={() => setSessionType('MURAJAAH')}
                                    className={`p-4 rounded-2xl text-right transition-all flex items-center gap-3 relative ${
                                        sessionType === 'MURAJAAH'
                                            ? 'border-2 border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 shadow-sm'
                                            : 'border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 hover:border-indigo-300 dark:hover:border-indigo-500/40'
                                    }`}
                                >
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${sessionType === 'MURAJAAH' ? 'bg-indigo-600 text-white' : 'bg-indigo-500/10 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'}`}>
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                        </svg>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="font-black text-slate-800 dark:text-slate-100 text-sm">مراجعة وجلسات</div>
                                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">كبرى وصغرى ومحطات</div>
                                    </div>
                                </button>

                                {!isHifzUnavailable && (
                                    <button
                                        type="button"
                                        onClick={() => setSessionType('BOTH')}
                                        className={`p-4 rounded-2xl text-right transition-all flex items-center gap-3 relative ${
                                            sessionType === 'BOTH'
                                                ? 'border-2 border-teal-500 bg-teal-50/70 dark:bg-teal-500/15 shadow-sm'
                                                : 'border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 hover:border-teal-300 dark:hover:border-teal-500/40'
                                        }`}
                                    >
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${sessionType === 'BOTH' ? 'bg-teal-600 text-white' : 'bg-teal-500/10 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400'}`}>
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="font-black text-slate-800 dark:text-slate-100 text-sm">حفظ ومراجعة معاً</div>
                                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">الحفظ مع المراجعة والجلسات</div>
                                        </div>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Section 2: HIFZ */}
                        {(sessionType === 'HIFZ' || sessionType === 'BOTH') && !isHifzUnavailable && (
                            <div className="p-5 sm:p-6 bg-slate-50/70 dark:bg-slate-800/40 rounded-3xl border border-slate-200/90 dark:border-slate-700/80 space-y-5">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                                        <h3 className="text-lg font-black text-emerald-700 dark:text-emerald-400">الحفظ الجديد</h3>
                                    </div>
                                    {Boolean(currentHifzSurah && hifzFromAyah !== '' && hifzToAyah !== '') && (
                                        <button
                                            type="button"
                                            onClick={() => openMushafForMode('HIFZ')}
                                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-sm transition-all active:scale-95"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                            </svg>
                                            <span>المصحف التفاعلي</span>
                                        </button>
                                    )}
                                </div>

                                {/* Hifz Teacher Picker */}
                                {halaqaTeachers.length > 0 && (
                                    <div>
                                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                                            المعلم الذي سمّع لك الحفظ
                                        </label>
                                        <TeacherDropdown
                                            value={effectiveSelectedTeacher?.id || ''}
                                            teachers={halaqaTeachers}
                                            onSelect={(t) => setSelectedTeacherId(t.id)}
                                        />
                                    </div>
                                )}

                                {/* Surah Picker */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">السورة</label>
                                    <SurahDropdown
                                        value={hifzSurahId}
                                        accent="emerald"
                                        placeholder="اختر السورة..."
                                        onSelect={(s) => {
                                            const pages = getSurahPages(s.id);
                                            setHifzSurahId(s.id);
                                            setHifzFromPage(pages[0] || '');
                                            setHifzToPage(pages[pages.length - 1] || '');
                                            setHifzFromAyah(1);
                                            setHifzToAyah(s.ayahs);
                                            setHifzCleanOverride(null);
                                        }}
                                    />
                                </div>

                                {/* Pages & Ayahs */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">من الصفحة / من الآية</label>
                                        <div className="flex gap-2">
                                            <PageDropdown
                                                value={hifzFromPage}
                                                pages={hifzAllowedPages}
                                                disabled={!currentHifzSurah}
                                                className="w-3/5"
                                                title="اختر صفحة البداية"
                                                onSelect={(p) => {
                                                    setHifzFromPage(p);
                                                    setHifzCleanOverride(null);
                                                    if (pageAyahMap?.[p] && currentHifzSurah) {
                                                        const pd = pageAyahMap[p][currentHifzSurah.id];
                                                        const startA = typeof pd === 'object' ? pd.start : 1;
                                                        if (startA) setHifzFromAyah(startA);
                                                    }
                                                }}
                                            />
                                            <input
                                                type="number"
                                                disabled={!currentHifzSurah}
                                                min="1"
                                                max={currentHifzSurah?.ayahs || 286}
                                                value={hifzFromAyah}
                                                placeholder="من آية"
                                                onChange={(e) => {
                                                    setHifzCleanOverride(null);
                                                    const val = e.target.value;
                                                    if (val === '') { setHifzFromAyah(''); return; }
                                                    const parsed = parseInt(val);
                                                    const max = currentHifzSurah?.ayahs || 286;
                                                    const clamped = Math.max(1, Math.min(max, isNaN(parsed) ? 1 : parsed));
                                                    setHifzFromAyah(clamped);
                                                    if (currentHifzSurah) {
                                                        const autoP = getPageForAyah(currentHifzSurah.id, clamped);
                                                        if (autoP) setHifzFromPage(autoP);
                                                    }
                                                }}
                                                className="w-2/5 px-3 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-xs text-center outline-none focus:border-emerald-500 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 disabled:opacity-50"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">إلى الصفحة / إلى الآية</label>
                                        <div className="flex gap-2">
                                            <PageDropdown
                                                value={hifzToPage}
                                                pages={hifzAllowedPages}
                                                disabled={!currentHifzSurah}
                                                className="w-3/5"
                                                title="اختر صفحة النهاية"
                                                onSelect={(p) => {
                                                    setHifzToPage(p);
                                                    setHifzCleanOverride(null);
                                                    if (pageAyahMap?.[p] && currentHifzSurah) {
                                                        const pd = pageAyahMap[p][currentHifzSurah.id];
                                                        const endA = typeof pd === 'object' ? pd.end : pd;
                                                        if (endA) setHifzToAyah(endA);
                                                    }
                                                }}
                                            />
                                            <input
                                                type="number"
                                                disabled={!currentHifzSurah}
                                                min="1"
                                                max={currentHifzSurah?.ayahs || 286}
                                                value={hifzToAyah}
                                                placeholder="إلى آية"
                                                onChange={(e) => {
                                                    setHifzCleanOverride(null);
                                                    const val = e.target.value;
                                                    if (val === '') { setHifzToAyah(''); return; }
                                                    const parsed = parseInt(val);
                                                    const max = currentHifzSurah?.ayahs || 286;
                                                    const clamped = Math.max(1, Math.min(max, isNaN(parsed) ? 1 : parsed));
                                                    setHifzToAyah(clamped);
                                                    if (currentHifzSurah) {
                                                        const autoP = getPageForAyah(currentHifzSurah.id, clamped);
                                                        if (autoP) setHifzToPage(autoP);
                                                    }
                                                }}
                                                className="w-2/5 px-3 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-xs text-center outline-none focus:border-emerald-500 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 disabled:opacity-50"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Quality metrics */}
                                <div className="grid grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-bold text-rose-600 dark:text-rose-400 mb-1.5 text-center">الأخطاء</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={hifzErrors === 0 ? '' : hifzErrors}
                                            placeholder="0"
                                            onChange={e => { setHifzCleanOverride(null); setHifzErrors(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value) || 0)); }}
                                            className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-center text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-rose-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-amber-600 dark:text-amber-400 mb-1.5 text-center">التنبيهات</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={hifzAlerts === 0 ? '' : hifzAlerts}
                                            placeholder="0"
                                            onChange={e => { setHifzCleanOverride(null); setHifzAlerts(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value) || 0)); }}
                                            className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-center text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mb-1.5 text-center">صفحات نقية</label>
                                        <input
                                            type="number"
                                            step="0.1"
                                            min="0"
                                            value={hifzCleanPages === 0 ? '' : hifzCleanPages}
                                            placeholder="0"
                                            onChange={e => setHifzCleanOverride(e.target.value === '' ? 0 : Math.max(0, parseFloat(e.target.value) || 0))}
                                            className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-center text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
                                        />
                                    </div>
                                </div>

                                {hifzDonePages > 0 && (
                                    <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-500/10 px-4 py-2.5 rounded-xl border border-emerald-200/70 dark:border-emerald-500/25 flex justify-between">
                                        <span>إجمالي الحفظ المحدد:</span>
                                        <span>{hifzDonePages} صفحة</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Section 3: MURAJAAH & EXTRA SESSIONS */}
                        {(sessionType === 'MURAJAAH' || sessionType === 'BOTH') && (
                            <div className="p-5 sm:p-6 bg-slate-50/70 dark:bg-slate-800/40 rounded-3xl border border-slate-200/90 dark:border-slate-700/80 space-y-5">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
                                        <h3 className="text-lg font-black text-indigo-700 dark:text-indigo-400">المراجعة والجلسات</h3>
                                    </div>
                                    <div className="flex bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-1 gap-1">
                                        {[
                                            { id: 'MAJOR', label: 'كبرى' },
                                            { id: 'MINOR', label: 'صغرى' },
                                            { id: 'BOTH', label: 'الاثنتان' }
                                        ].map(opt => (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => setMurajaahType(opt.id)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                                    murajaahType === opt.id
                                                        ? 'bg-indigo-600 text-white shadow-sm'
                                                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                                }`}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Major Murajaah */}
                                {(murajaahType === 'MAJOR' || murajaahType === 'BOTH') && (
                                    <div className="p-4 sm:p-5 bg-white dark:bg-slate-800/70 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 space-y-4">
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className="text-sm font-black text-indigo-700 dark:text-indigo-400">المراجعة الكبرى</h4>
                                            {Boolean(mFromSurah && mFromAyah !== '' && mToSurah && mToAyah !== '') && (
                                                <button
                                                    type="button"
                                                    onClick={() => openMushafForMode('MURAJAAH')}
                                                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[11px] font-black flex items-center gap-1.5 shadow-sm transition-all"
                                                >
                                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                                    </svg>
                                                    <span>المصحف التفاعلي</span>
                                                </button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div className="flex gap-2">
                                                <SurahDropdown
                                                    value={mFromSurah}
                                                    accent="indigo"
                                                    compact
                                                    className="w-2/3"
                                                    placeholder="من سورة..."
                                                    onSelect={(s) => {
                                                        setMajorCleanOverride(null);
                                                        setMFromSurah(s.id);
                                                        setMFromAyah(1);
                                                    }}
                                                />
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max={quranData.find(s => s.id === Number(mFromSurah))?.ayahs || 286}
                                                    value={mFromAyah}
                                                    placeholder="آية"
                                                    onChange={e => {
                                                        setMajorCleanOverride(null);
                                                        const v = e.target.value;
                                                        if (v === '') setMFromAyah('');
                                                        else {
                                                            const p = parseInt(v);
                                                            const max = quranData.find(s => s.id === Number(mFromSurah))?.ayahs || 286;
                                                            setMFromAyah(Math.max(1, Math.min(max, isNaN(p) ? 1 : p)));
                                                        }
                                                    }}
                                                    className="w-1/3 px-3 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-xs text-center text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-indigo-500"
                                                />
                                            </div>
                                            <div className="flex gap-2">
                                                <SurahDropdown
                                                    value={mToSurah}
                                                    accent="indigo"
                                                    compact
                                                    className="w-2/3"
                                                    placeholder="إلى سورة..."
                                                    onSelect={(s) => {
                                                        setMajorCleanOverride(null);
                                                        setMToSurah(s.id);
                                                        setMToAyah(s.ayahs);
                                                    }}
                                                />
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max={quranData.find(s => s.id === Number(mToSurah))?.ayahs || 286}
                                                    value={mToAyah}
                                                    placeholder="آية"
                                                    onChange={e => {
                                                        setMajorCleanOverride(null);
                                                        const v = e.target.value;
                                                        if (v === '') setMToAyah('');
                                                        else {
                                                            const p = parseInt(v);
                                                            const max = quranData.find(s => s.id === Number(mToSurah))?.ayahs || 286;
                                                            setMToAyah(Math.max(1, Math.min(max, isNaN(p) ? 1 : p)));
                                                        }
                                                    }}
                                                    className="w-1/3 px-3 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-xs text-center text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-indigo-500"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2.5">
                                            <div>
                                                <label className="block text-[10px] font-bold text-rose-600 dark:text-rose-400 mb-1 text-center">أخطاء</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={errorsCount === 0 ? '' : errorsCount}
                                                    placeholder="0"
                                                    onChange={e => { setMajorCleanOverride(null); setErrorsCount(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value) || 0)); }}
                                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-center text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-rose-500"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-bold text-amber-600 dark:text-amber-400 mb-1 text-center">تنبيهات</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={alertsCount === 0 ? '' : alertsCount}
                                                    placeholder="0"
                                                    onChange={e => { setMajorCleanOverride(null); setAlertsCount(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value) || 0)); }}
                                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-center text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mb-1 text-center">نقية ({majorPagesCount} ص)</label>
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    min="0"
                                                    value={cleanPagesCount === 0 ? '' : cleanPagesCount}
                                                    placeholder="0"
                                                    onChange={e => setMajorCleanOverride(e.target.value === '' ? 0 : Math.max(0, parseFloat(e.target.value) || 0))}
                                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-center text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
                                                />
                                            </div>
                                        </div>

                                        <ReviewListenersPicker
                                            value={majorReviewListeners}
                                            onChange={setMajorReviewListeners}
                                            teachers={effectiveReviewTeachers}
                                            students={halaqaStudents}
                                            accent="indigo"
                                        />
                                    </div>
                                )}

                                {/* Minor Murajaah */}
                                {(murajaahType === 'MINOR' || murajaahType === 'BOTH') && (
                                    <div className="p-4 sm:p-5 bg-white dark:bg-slate-800/70 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 space-y-4">
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className="text-sm font-black text-sky-700 dark:text-sky-400">المراجعة الصغرى</h4>
                                            {Boolean(minorMFromSurah && minorMFromAyah !== '' && minorMToSurah && minorMToAyah !== '') && (
                                                <button
                                                    type="button"
                                                    onClick={() => openMushafForMode('MINOR_MURAJAAH')}
                                                    className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-[11px] font-black flex items-center gap-1.5 shadow-sm transition-all"
                                                >
                                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                                    </svg>
                                                    <span>المصحف التفاعلي</span>
                                                </button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div className="flex gap-2">
                                                <SurahDropdown
                                                    value={minorMFromSurah}
                                                    accent="sky"
                                                    compact
                                                    className="w-2/3"
                                                    placeholder="من سورة..."
                                                    onSelect={(s) => {
                                                        setMinorCleanOverride(null);
                                                        setMinorMFromSurah(s.id);
                                                        setMinorMFromAyah(1);
                                                    }}
                                                />
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max={quranData.find(s => s.id === Number(minorMFromSurah))?.ayahs || 286}
                                                    value={minorMFromAyah}
                                                    placeholder="آية"
                                                    onChange={e => {
                                                        setMinorCleanOverride(null);
                                                        const v = e.target.value;
                                                        if (v === '') setMinorMFromAyah('');
                                                        else {
                                                            const p = parseInt(v);
                                                            const max = quranData.find(s => s.id === Number(minorMFromSurah))?.ayahs || 286;
                                                            setMinorMFromAyah(Math.max(1, Math.min(max, isNaN(p) ? 1 : p)));
                                                        }
                                                    }}
                                                    className="w-1/3 px-3 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-xs text-center text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-sky-500"
                                                />
                                            </div>
                                            <div className="flex gap-2">
                                                <SurahDropdown
                                                    value={minorMToSurah}
                                                    accent="sky"
                                                    compact
                                                    className="w-2/3"
                                                    placeholder="إلى سورة..."
                                                    onSelect={(s) => {
                                                        setMinorCleanOverride(null);
                                                        setMinorMToSurah(s.id);
                                                        setMinorMToAyah(s.ayahs);
                                                    }}
                                                />
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max={quranData.find(s => s.id === Number(minorMToSurah))?.ayahs || 286}
                                                    value={minorMToAyah}
                                                    placeholder="آية"
                                                    onChange={e => {
                                                        setMinorCleanOverride(null);
                                                        const v = e.target.value;
                                                        if (v === '') setMinorMToAyah('');
                                                        else {
                                                            const p = parseInt(v);
                                                            const max = quranData.find(s => s.id === Number(minorMToSurah))?.ayahs || 286;
                                                            setMinorMToAyah(Math.max(1, Math.min(max, isNaN(p) ? 1 : p)));
                                                        }
                                                    }}
                                                    className="w-1/3 px-3 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-xs text-center text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-sky-500"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2.5">
                                            <div>
                                                <label className="block text-[10px] font-bold text-rose-600 dark:text-rose-400 mb-1 text-center">أخطاء</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={minorErrors === 0 ? '' : minorErrors}
                                                    placeholder="0"
                                                    onChange={e => { setMinorCleanOverride(null); setMinorErrors(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value) || 0)); }}
                                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-center text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-rose-500"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-bold text-amber-600 dark:text-amber-400 mb-1 text-center">تنبيهات</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={minorAlerts === 0 ? '' : minorAlerts}
                                                    placeholder="0"
                                                    onChange={e => { setMinorCleanOverride(null); setMinorAlerts(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value) || 0)); }}
                                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-center text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mb-1 text-center">نقية ({minorPagesCount} ص)</label>
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    min="0"
                                                    value={minorCleanPages === 0 ? '' : minorCleanPages}
                                                    placeholder="0"
                                                    onChange={e => setMinorCleanOverride(e.target.value === '' ? 0 : Math.max(0, parseFloat(e.target.value) || 0))}
                                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-center text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
                                                />
                                            </div>
                                        </div>

                                        <ReviewListenersPicker
                                            value={minorReviewListeners}
                                            onChange={setMinorReviewListeners}
                                            teachers={effectiveReviewTeachers}
                                            students={halaqaStudents}
                                            accent="sky"
                                        />
                                    </div>
                                )}

                                {/* Extra Stations (الجلسات الإضافية) */}
                                <div className="space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <span className="text-xs font-black text-slate-600 dark:text-slate-300 block">المحطات الإضافية</span>
                                            <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">تُحتسب ضمن أوجه المراجعة الكبرى</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {extraStations.length > 0 && (
                                                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/70 dark:border-indigo-500/30 text-[10px] font-black text-indigo-700 dark:text-indigo-300">
                                                    إجمالي الكبرى: {Number((
                                                        ((murajaahType === 'MAJOR' || murajaahType === 'BOTH') && mFromSurah && mToSurah && mFromAyah !== '' && mToAyah !== '' ? majorPagesCount : 0) +
                                                        extraStations.reduce((sum, st) => sum + computeStationPages(st), 0)
                                                    ).toFixed(1))} ص
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => setExtraStations(prev => [
                                                    ...prev,
                                                    { id: Date.now(), fromSurah: '', fromAyah: '', toSurah: '', toAyah: '', errors: 0, alerts: 0, cleanPages: 0, reviewListeners: [] }
                                                ])}
                                                className="px-3.5 py-2 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 border border-indigo-200/80 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all"
                                            >
                                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                                                </svg>
                                                <span>إضافة محطة</span>
                                            </button>
                                        </div>
                                    </div>

                                    {extraStations.map((st, idx) => (
                                        <div key={st.id} className="p-4 bg-white dark:bg-slate-800/70 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 space-y-3 relative">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-black text-teal-700 dark:text-teal-400">جلسة {idx + 1} ({computeStationPages(st)} ص)</span>
                                                <div className="flex items-center gap-2">
                                                    {Boolean(st.fromSurah && st.fromAyah !== '' && st.toSurah && st.toAyah !== '') && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openMushafForMode(`STATION_${st.id}`)}
                                                            className="px-2.5 py-1 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-[10px] font-black flex items-center gap-1 shadow-sm"
                                                        >
                                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                                            </svg>
                                                            <span>المصحف</span>
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => setExtraStations(prev => prev.filter(s => s.id !== st.id))}
                                                        className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center hover:bg-rose-100 dark:hover:bg-rose-500/25 transition-colors"
                                                        title="إزالة"
                                                    >
                                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                                <div className="flex gap-2">
                                                    <SurahDropdown
                                                        value={st.fromSurah}
                                                        accent="teal"
                                                        compact
                                                        className="w-2/3"
                                                        placeholder="من سورة..."
                                                        onSelect={(s) => setExtraStations(prev => prev.map(item => item.id === st.id ? recalcStation({ ...item, fromSurah: s.id, fromAyah: 1 }) : item))}
                                                    />
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        max={quranData.find(s => s.id === Number(st.fromSurah))?.ayahs || 286}
                                                        value={st.fromAyah}
                                                        placeholder="آية"
                                                        onChange={e => setExtraStations(prev => prev.map(s => {
                                                            if (s.id !== st.id) return s;
                                                            if (e.target.value === '') return recalcStation({ ...s, fromAyah: '' });
                                                            const p = parseInt(e.target.value);
                                                            const max = quranData.find(x => x.id === Number(s.fromSurah))?.ayahs || 286;
                                                            return recalcStation({ ...s, fromAyah: Math.max(1, Math.min(max, isNaN(p) ? 1 : p)) });
                                                        }))}
                                                        className="w-1/3 px-2 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-center text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                                                    />
                                                </div>
                                                <div className="flex gap-2">
                                                    <SurahDropdown
                                                        value={st.toSurah}
                                                        accent="teal"
                                                        compact
                                                        className="w-2/3"
                                                        placeholder="إلى سورة..."
                                                        onSelect={(s) => setExtraStations(prev => prev.map(item => item.id === st.id ? recalcStation({ ...item, toSurah: s.id, toAyah: s.ayahs }) : item))}
                                                    />
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        max={quranData.find(s => s.id === Number(st.toSurah))?.ayahs || 286}
                                                        value={st.toAyah}
                                                        placeholder="آية"
                                                        onChange={e => setExtraStations(prev => prev.map(s => {
                                                            if (s.id !== st.id) return s;
                                                            if (e.target.value === '') return recalcStation({ ...s, toAyah: '' });
                                                            const p = parseInt(e.target.value);
                                                            const max = quranData.find(x => x.id === Number(s.toSurah))?.ayahs || 286;
                                                            return recalcStation({ ...s, toAyah: Math.max(1, Math.min(max, isNaN(p) ? 1 : p)) });
                                                        }))}
                                                        className="w-1/3 px-2 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-center text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                                                    />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-3 gap-2">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    placeholder="أخطاء"
                                                    value={st.errors === 0 ? '' : st.errors}
                                                    onChange={e => setExtraStations(prev => prev.map(s => s.id === st.id ? recalcStation({ ...s, errors: e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value) || 0) }) : s))}
                                                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-center text-slate-800 dark:text-slate-100 placeholder:text-rose-400/70"
                                                />
                                                <input
                                                    type="number"
                                                    min="0"
                                                    placeholder="تنبيهات"
                                                    value={st.alerts === 0 ? '' : st.alerts}
                                                    onChange={e => setExtraStations(prev => prev.map(s => s.id === st.id ? recalcStation({ ...s, alerts: e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value) || 0) }) : s))}
                                                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-center text-slate-800 dark:text-slate-100 placeholder:text-amber-400/70"
                                                />
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    min="0"
                                                    placeholder="نقية"
                                                    value={st.cleanPages === 0 ? '' : st.cleanPages}
                                                    onChange={e => setExtraStations(prev => prev.map(s => s.id === st.id ? { ...s, cleanPages: e.target.value === '' ? 0 : Math.max(0, parseFloat(e.target.value) || 0) } : s))}
                                                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-center text-slate-800 dark:text-slate-100 placeholder:text-emerald-400/70"
                                                />
                                            </div>

                                            <ReviewListenersPicker
                                                value={st.reviewListeners || []}
                                                onChange={(nextListeners) => setExtraStations(prev => prev.map(s => s.id === st.id ? { ...s, reviewListeners: nextListeners } : s))}
                                                teachers={effectiveReviewTeachers}
                                                students={halaqaStudents}
                                                accent="teal"
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Notes */}
                        {sessionType && (
                            <div>
                                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">ملاحظات (اختياري)</label>
                                <textarea
                                    rows={2}
                                    value={notes}
                                    onChange={e => setNotes(e.target.value)}
                                    placeholder="أضف أي ملاحظات للمعلم حول تسميعك اليوم..."
                                    className="w-full px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-medium outline-none focus:border-emerald-500 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                                />
                            </div>
                        )}

                        </div>

                        {/* Pinned Submit Footer */}
                        <div className="shrink-0 p-3.5 sm:px-6 sm:py-4 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-700/80 flex gap-2.5 sm:gap-3">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={saving}
                                className="px-5 sm:px-6 py-3.5 sm:py-4 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-black hover:bg-slate-200 dark:hover:bg-slate-700 transition-all text-sm shrink-0"
                            >
                                إلغاء
                            </button>
                            <button
                                type="submit"
                                disabled={saving || !sessionType || (isHifzSelected && halaqaTeachers.length > 0 && !effectiveSelectedTeacher)}
                                className="flex-1 py-3.5 sm:py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-not-allowed text-white font-black text-sm sm:text-base shadow-sm transition-all flex items-center justify-center gap-2"
                            >
                                {saving ? (
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                ) : (
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                                    </svg>
                                )}
                                <span>{saving ? 'جاري الإرسال...' : 'إرسال للمعلم للاعتماد'}</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            {/* Interactive Mushaf Modal */}
            {showMushafModal && assignedRangeForMushaf && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 10060 }}>
                    <InteractiveMushafModal
                        isOpen={showMushafModal}
                        onClose={() => setShowMushafModal(false)}
                        sessionActive={isOpen}
                        mode={mushafMode}
                        extraStations={extraStations.filter(s => s.fromSurah)}
                        hasMurajaah={sessionType === 'MURAJAAH' || sessionType === 'BOTH'}
                        hasHifz={!isHifzUnavailable && (sessionType === 'HIFZ' || sessionType === 'BOTH')}
                        onConfirmSession={handleMushafConfirm}
                        onRangeChange={(range) => {
                            if (range.mode === 'HIFZ') {
                                setHifzCleanOverride(null);
                                if (range.toAyah !== undefined) setHifzToAyah(range.toAyah);
                                if (range.toPage !== undefined) setHifzToPage(range.toPage);
                                if (range.fromAyah !== undefined) setHifzFromAyah(range.fromAyah);
                                if (range.fromPage !== undefined) setHifzFromPage(range.fromPage);
                            } else if (range.mode === 'MURAJAAH') {
                                setMajorCleanOverride(null);
                                if (range.toAyah !== undefined) setMToAyah(Number(range.toAyah));
                                if (range.toSurah !== undefined) setMToSurah(Number(range.toSurah));
                                if (range.fromAyah !== undefined) setMFromAyah(Number(range.fromAyah));
                                if (range.fromSurah !== undefined) setMFromSurah(Number(range.fromSurah));
                            } else if (range.mode === 'MINOR_MURAJAAH') {
                                setMinorCleanOverride(null);
                                if (range.toAyah !== undefined) setMinorMToAyah(Number(range.toAyah));
                                if (range.toSurah !== undefined) setMinorMToSurah(Number(range.toSurah));
                                if (range.fromAyah !== undefined) setMinorMFromAyah(Number(range.fromAyah));
                                if (range.fromSurah !== undefined) setMinorMFromSurah(Number(range.fromSurah));
                            } else if (range.mode?.startsWith('STATION_')) {
                                const stId = Number(range.mode.replace('STATION_', ''));
                                setExtraStations(prev => prev.map(st => st.id === stId ? recalcStation({
                                    ...st,
                                    ...(range.fromSurah !== undefined ? { fromSurah: Number(range.fromSurah) } : {}),
                                    ...(range.fromAyah !== undefined ? { fromAyah: Number(range.fromAyah) } : {}),
                                    ...(range.toSurah !== undefined ? { toSurah: Number(range.toSurah) } : {}),
                                    ...(range.toAyah !== undefined ? { toAyah: Number(range.toAyah) } : {})
                                }) : st));
                            }
                        }}
                        initialPage={assignedRangeForMushaf.fromPage || 1}
                        assignedRange={assignedRangeForMushaf}
                        assignedStartPage={assignedRangeForMushaf.fromPage || 1}
                        studentId={student?.id}
                        teacherId={effectiveSelectedTeacher?.id || teacherId || student?.halaqa?.teacherId || 1}
                        studentName={student?.name}
                    />
                </div>
            )}
        </>,
        document.body
    );
}
