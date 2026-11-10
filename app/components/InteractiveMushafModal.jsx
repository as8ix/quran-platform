'use client';

import { useState, useEffect, useRef } from 'react';
import { getSurahPages, getPageForAyah, getExactPosition } from '../utils/quranUtils';
import { quranData } from '../data/quranData';

const SURAH_NAMES = quranData.map(s => s.name);

// Range Helper Functions
function getNormalizedRange(range) {
    if (!range || !range.fromSurah) return null;
    let fS = Number(range.fromSurah);
    let fA = Number(range.fromAyah || 1);
    let tS = Number(range.toSurah || range.fromSurah);
    let tA = Number(range.toAyah || 999);

    const fromP = Number(range.fromPage) || getPageForAyah(fS, fA) || 1;
    const toP = Number(range.toPage) || getPageForAyah(tS, tA) || fromP;

    if (fS > tS || (fS === tS && fA > tA)) {
        return {
            fromSurah: tS,
            fromAyah: tA,
            toSurah: fS,
            toAyah: fA,
            fromPage: toP,
            toPage: fromP
        };
    }
    return {
        fromSurah: fS,
        fromAyah: fA,
        toSurah: tS,
        toAyah: tA,
        fromPage: fromP,
        toPage: toP
    };
}

function isWordInRange(word, normRange, hifzNormRange = null) {
    const wS = Number(word.surah);
    const wA = Number(word.ayah);
    if (!wS) return true;

    // Primary filter: today's session range (hifz or murajaah)
    if (normRange) {
        const { fromSurah, fromAyah, toSurah, toAyah } = normRange;
        if (wS < fromSurah || wS > toSurah) return false;
        if (wS === fromSurah && wA < fromAyah) return false;
        if (wS === toSurah && wA > toAyah) return false;
    }

    // Secondary filter: student's total memorized content ceiling
    if (hifzNormRange) {
        const { fromSurah: hFS, fromAyah: hFA, toSurah: hTS, toAyah: hTA } = hifzNormRange;
        if (wS < hFS || wS > hTS) return false;
        if (wS === hFS && wA < hFA) return false;
        if (wS === hTS && wA > hTA) return false;
    }

    return true;
}

function isMarkInRange(markObj, normRange, hifzNormRange = null) {
    if (!markObj || !markObj.word) return false;
    if (normRange && normRange.fromPage && normRange.toPage && markObj.pageNum) {
        if (markObj.pageNum < normRange.fromPage || markObj.pageNum > normRange.toPage) {
            return false;
        }
    }
    return isWordInRange(markObj.word, normRange, hifzNormRange);
}

function isSurahHeaderInRange(surahNum, normRange, hifzNormRange = null) {
    if (!surahNum) return true;
    const sNum = Number(surahNum);

    if (normRange) {
        const { fromSurah, toSurah } = normRange;
        if (sNum < fromSurah || sNum > toSurah) return false;
    }

    if (hifzNormRange) {
        const { fromSurah: hFS, toSurah: hTS } = hifzNormRange;
        if (sNum < hFS || sNum > hTS) return false;
    }

    return true;
}

function getRangeLabel(normRange) {
    if (!normRange) return '';
    const { fromSurah, fromAyah, toSurah, toAyah } = normRange;
    const fromName = SURAH_NAMES[fromSurah - 1] || `سورة ${fromSurah}`;
    if (fromSurah === toSurah) {
        return `سورة ${fromName} (${fromAyah} - ${toAyah})`;
    }
    const toName = SURAH_NAMES[toSurah - 1] || `سورة ${toSurah}`;
    return `سورة ${fromName} (${fromAyah}) إلى سورة ${toName} (${toAyah})`;
}

// Standalone Subcomponent for Single 15-Line Mushaf Page View
function SinglePageView({ pageData, pageNum, wordMarks, savedMistakes = [], handleWordClick, handleEndSymbolClick, dynamicRange, hifzLimitRange = null, mode = 'HIFZ', isDarkMode = false }) {
    if (!pageData) return <div className="flex-1" />;
    const fontName = `QPC-V2-P${pageNum}`;
    const normRange = dynamicRange;
    const hifzNormRange = getNormalizedRange(hifzLimitRange);

    let hasAssigned = false;
    if (normRange && pageData.lines) {
        for (const line of pageData.lines) {
            if (line.words) {
                for (const word of line.words) {
                    if (isWordInRange(word, normRange, null)) {
                        hasAssigned = true;
                        break;
                    }
                }
            }
            if (hasAssigned) break;
        }
    }

    const pageBgColor = hasAssigned
        ? (mode === 'HIFZ' ? (isDarkMode ? 'bg-[#0B2C24]/80' : 'bg-emerald-100') : mode === 'MURAJAAH' ? (isDarkMode ? 'bg-[#1A1F36]/80' : 'bg-indigo-100') : mode === 'MINOR_MURAJAAH' ? (isDarkMode ? 'bg-[#152336]/80' : 'bg-blue-100') : mode?.startsWith('STATION_') ? (isDarkMode ? 'bg-[#1e1b4b]/80' : 'bg-indigo-50') : '')
        : '';

    return (
        <div className={`flex-1 flex flex-col justify-between py-0.5 my-auto max-h-full max-w-3xl mx-auto w-full px-2 py-1 sm:px-4 md:px-8 select-none lg:[zoom:0.65] xl:[zoom:0.65] ${pageBgColor}`}>
            {/* Page Top Header (Ayah App Style: Surah Name & Juz Number) */}
            <div className={`flex justify-between items-center text-[11px] sm:text-xs font-bold pb-1 mb-0.5 shrink-0 border-b ${isDarkMode ? 'text-[#a38d68] border-[#2A2A2A]' : 'text-[#8c7853] border-[#f4efe4]'}`}>
                <div>سورة {pageData.surahNames?.join(' - ') || ''}</div>
                <div>الجزء {pageData.juz || 1}</div>
            </div>

            {/* 15 Lines Page Content (Fills 100% vertical screen height) */}
            <div className="flex-1 flex flex-col justify-between py-0 h-full min-h-0 space-y-0">
                {pageData.lines?.map((line, idx) => {
                    if (line.lineType === 'surah_name') {
                        const surahNum = line.surahNumber || (pageData.surahNumber ? pageData.surahNumber : 1);
                        const surahLigature = `surah${String(surahNum).padStart(3, '0')}`;
                        const surahNameArabic = line.surahName || SURAH_NAMES[surahNum - 1] || '';
                        const isHeaderActive = isSurahHeaderInRange(surahNum, normRange, hifzLimitRange);

                        return (
                            <div
                                key={idx}
                                className="my-1 shrink-0 flex items-center justify-center select-none"
                            >
                                {/* Islamic Ornamental Surah Header - Image Based */}
                                <div
                                    className="relative w-full flex items-center justify-center"
                                    style={{
                                        height: 'clamp(56px, 14vw, 78px)',
                                        backgroundImage: 'url(/images/surah-header.png)',
                                        backgroundSize: '100% 100%',
                                        backgroundRepeat: 'no-repeat',
                                        backgroundPosition: 'center',
                                        opacity: isHeaderActive ? 1 : 0.5,
                                        filter: isDarkMode
                                            ? (isHeaderActive ? 'brightness(0.7) sepia(0.3) saturate(1.2)' : 'brightness(0.35) sepia(0.2)')
                                            : (isHeaderActive ? 'none' : 'grayscale(0.4)'),
                                        transition: 'opacity 0.3s, filter 0.3s',
                                    }}
                                >
                                    <span
                                        style={{
                                            fontFamily: 'QPC-Surah-Name-V2, serif',
                                            fontSize: 'clamp(2rem, 8vw, 3.2rem)',
                                            lineHeight: '1.1',
                                            color: isHeaderActive
                                                ? (isDarkMode ? '#000000ff' : '#4a3a14')
                                                : (isDarkMode ? '#000000ff' : '#000000ff'),
                                            textShadow: isDarkMode
                                                ? '0 1px 4px rgba(0,0,0,0.7)'
                                                : 'none',
                                            position: 'relative',
                                            zIndex: 1,
                                        }}
                                        title={`سورة ${surahNameArabic}`}
                                    >
                                        {surahLigature}
                                    </span>
                                </div>
                            </div>
                        );
                    }

                    if (line.lineType === 'basmallah') {
                        let basmallahSurah = line.surahNumber;
                        if (!basmallahSurah && pageData.lines) {
                            for (let i = idx + 1; i < pageData.lines.length; i++) {
                                const nextL = pageData.lines[i];
                                if (nextL.surahNumber) {
                                    basmallahSurah = nextL.surahNumber;
                                    break;
                                }
                                if (nextL.words && nextL.words.length > 0 && nextL.words[0].surah) {
                                    basmallahSurah = nextL.words[0].surah;
                                    break;
                                }
                            }
                        }
                        const isBasmallahActive = isSurahHeaderInRange(basmallahSurah, normRange, hifzLimitRange);

                        return (
                            <div
                                key={idx}
                                className={`text-center py-0.5 my-0.5 shrink-0 select-none flex items-center justify-center transition-all ${isBasmallahActive
                                    ? (isDarkMode ? 'text-[#E8E0D5]' : 'text-[#2d2210]')
                                    : (isDarkMode ? 'text-[#E8E0D5]/40 opacity-60' : 'text-[#2d2210]/40 opacity-60')
                                    }`}
                                style={{
                                    fontFamily: 'QPC-Common, serif',
                                    fontSize: 'clamp(1.8rem, 6.5vw, 2.8rem)',
                                    lineHeight: '1.1'
                                }}
                                title="بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ"
                            >
                                &#xFDFD;
                            </div>
                        );
                    }

                    return (
                        <div
                            key={idx}
                            className={`w-full flex-1 flex items-center px-0.5 my-0 ${isDarkMode ? 'text-[#E8E0D5]' : 'text-slate-900'} whitespace-nowrap ${line.isCentered ? 'justify-center gap-1' : 'justify-between'}`}
                            style={{
                                fontFamily: fontName,
                                fontSize: 'clamp(1.15rem, 4.9vw, 2.2rem)',
                                direction: 'rtl',
                                lineHeight: '1.35',
                                wordSpacing: '-0.5px'
                            }}
                        >
                            {line.words?.map(word => {
                                const isEndSymbol = Boolean(word.isEndSymbol);
                                const wordActive = isWordInRange(word, normRange, hifzNormRange);

                                // If not active, we still show it but maybe slightly dimmer so they can read context
                                const inactiveClass = wordActive ? '' : 'opacity-40';

                                const markObj = wordActive ? wordMarks[word.id] : null;
                                let mark = null;
                                let isOldMistake = false;
                                let oldMistakeId = null;

                                if (markObj) {
                                    mark = markObj.status;
                                } else if (savedMistakes && savedMistakes.length > 0) {
                                    const saved = savedMistakes.find(m =>
                                        m.pageNumber === pageNum &&
                                        m.surahNumber === Number(word.surah) &&
                                        m.ayahNumber === Number(word.ayah) &&
                                        m.wordIndex === Number(word.word)
                                    );
                                    if (saved) {
                                        mark = saved.type === 'MISTAKE' ? 'ERROR' : saved.type;
                                        isOldMistake = true;
                                        oldMistakeId = saved.id;
                                    }
                                }

                                let bgClass = isDarkMode ? 'hover:bg-[#2A2A2A]/80 rounded transition-all cursor-pointer' : 'hover:bg-amber-100/60 rounded transition-all cursor-pointer';
                                if (isEndSymbol) {
                                    const isCurrentEnd = dynamicRange && Number(word.surah) === dynamicRange.toSurah && Number(word.ayah) === dynamicRange.toAyah;
                                    const isCurrentStart = dynamicRange && Number(word.surah) === dynamicRange.fromSurah && Number(word.ayah) === dynamicRange.fromAyah;
                                    if (isCurrentEnd) {
                                        bgClass = 'cursor-pointer select-none text-emerald-500 dark:text-emerald-400 font-black scale-110 drop-shadow-[0_0_8px_rgba(16,185,129,0.7)] animate-pulse-slow';
                                    } else if (isCurrentStart) {
                                        bgClass = 'cursor-pointer select-none text-amber-500 dark:text-amber-400 font-bold';
                                    } else {
                                        bgClass = 'cursor-pointer select-none ' + (isDarkMode ? 'text-[#a38d68] hover:text-emerald-400' : 'text-[#8c7853] hover:text-emerald-600') + ' hover:scale-125 transition-all';
                                    }
                                } else if (mark === 'ALERT' && !isOldMistake) {
                                    // تنبيه جديد (جلسة حالية)
                                    bgClass = 'bg-amber-300 text-amber-950 font-bold rounded ring-1 ring-amber-400 px-0.5 shadow-sm animate-pulse';
                                } else if (mark === 'ALERT' && isOldMistake) {
                                    // تنبيه قديم (من قاعدة البيانات)
                                    bgClass = isDarkMode
                                        ? 'bg-amber-600/20 text-amber-200 rounded ring-1 ring-amber-700/30 px-0.5 border-b-2 border-dotted border-amber-600'
                                        : 'bg-amber-200/30 text-amber-900 rounded ring-1 ring-amber-300/30 px-0.5 border-b-2 border-dotted border-amber-400';
                                } else if (mark === 'ERROR' && !isOldMistake) {
                                    // خطأ جديد (جلسة حالية)
                                    bgClass = 'bg-rose-500 text-white font-bold rounded ring-1 ring-rose-600 px-0.5 shadow-sm';
                                } else if (mark === 'ERROR' && isOldMistake) {
                                    // خطأ قديم (من قاعدة البيانات)
                                    bgClass = isDarkMode
                                        ? 'bg-rose-800/20 text-rose-300 rounded ring-1 ring-rose-700/30 px-0.5 border-b-2 border-dotted border-rose-600'
                                        : 'bg-rose-200/30 text-rose-900 rounded ring-1 ring-rose-300/30 px-0.5 border-b-2 border-dotted border-rose-400';
                                }

                                return (
                                    <span
                                        key={word.id}
                                        onClick={(e) => {
                                            if (isEndSymbol) {
                                                if (handleEndSymbolClick) handleEndSymbolClick(word, e, pageNum);
                                                return;
                                            }
                                            handleWordClick(word, e, pageNum, wordActive, isOldMistake ? mark : null);
                                        }}
                                        className={`inline-block px-[0.5px] py-0.5 select-none ${bgClass} ${inactiveClass} ${isEndSymbol ? 'hover:scale-110 active:scale-95 transition-transform' : ''}`}
                                        title={isEndSymbol ? (mode === 'HIFZ' ? `آية ${word.ayah} (انقر لتحديد نهاية الحفظ)` : `نهاية آية ${word.ayah}`) : `سورة ${word.surah} - آية ${word.ayah}`}
                                    >
                                        {word.text}
                                    </span>
                                );
                            })}
                        </div>
                    );
                })}
            </div>

            {/* Page Footer (Ayah App Style: Hizb, Rub & Page Number) */}
            <div className={`pt-1 border-t mt-0.5 flex justify-between items-center text-[10px] shrink-0 ${isDarkMode ? 'border-[#2A2A2A] text-[#a38d68]' : 'border-[#f4efe4] text-[#8c7853]'}`}>
                <div>الحزب {pageData.hizb || 1} - الربع {pageData.rub || 1}</div>
                <div className="font-bold">صفحة {pageNum}</div>
            </div>
        </div>
    );
}

export default function InteractiveMushafModal({
    isOpen,
    onClose,
    mode = 'HIFZ', // 'HIFZ' | 'MURAJAAH' | 'MINOR_MURAJAAH' | 'STATION_X'
    initialPage = 1,
    assignedRange = null,
    hifzLimitRange = null,
    studentName = '',
    studentId = null, // For mistake tracking
    teacherId = null, // For mistake tracking
    extraStations = [], // New: Receive stations from parent
    onConfirmSession, // Callback returning session evaluation data
    onModeToggle, // Optional callback to switch mode in parent
    onRangeChange, // Real-time callback to sync range changes with the page outside
    assignedStartPage, // The exact start page for the current assigned mode
    hasMurajaah = true, // Whether this student has murajaah available
    hasHifz = true, // Whether this student has hifz available
    sessionActive = true // Tracks whether the parent evaluation session is still active
}) {
    const [currentPage, setCurrentPage] = useState(initialPage);
    const [pageData, setPageData] = useState(null);
    const [wordMarks, setWordMarks] = useState({});
    const [markHistory, setMarkHistory] = useState([]);
    const [confirmClearAll, setConfirmClearAll] = useState(false);
    const clearConfirmTimerRef = useRef(null);
    const [savedMistakes, setSavedMistakes] = useState([]); // Mistakes from DB
    const [loading, setLoading] = useState(false);
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [showChrome, setShowChrome] = useState(true);

    // Interactions state: maps word.id -> 'ALERT' | 'ERROR'
    const [pagesVisited, setPagesVisited] = useState(new Set([initialPage]));
    const [isNavLocked, setIsNavLocked] = useState(true);
    const [dynamicRange, setDynamicRange] = useState(null);
    const [originalRange, setOriginalRange] = useState(null);
    const [unlockedPages, setUnlockedPages] = useState(new Set());
    const wasOpenRef = useRef(false);
    const prevModeRef = useRef(mode);
    const draftsByModeRef = useRef({});
    const prevStudentIdRef = useRef(studentId);

    // Carousel Slider State & Gestures (Live finger-following & smooth physics)
    const [dragOffset, setDragOffset] = useState(0);
    const [isSwiping, setIsSwiping] = useState(false);

    // Quick Slider: separate visual position from actual page (avoids re-render on every px)
    const [sliderPage, setSliderPage] = useState(currentPage);
    const sliderPageRef = useRef(currentPage); // always holds latest value for touch/mouse up handlers

    useEffect(() => {
        if (isNavLocked && dynamicRange?.fromPage && dynamicRange?.toPage) {
            setCurrentPage(prev => {
                if (prev < dynamicRange.fromPage) return dynamicRange.fromPage;
                if (prev > dynamicRange.toPage) return dynamicRange.toPage;
                return prev;
            });
        }
    }, [isNavLocked]);

    // Keep sliderPage in sync when currentPage changes from other controls (prev/next buttons, swipe)
    useEffect(() => {
        setSliderPage(currentPage);
    }, [currentPage]);

    const containerRef = useRef(null);

    const touchStartX = useRef(null);
    const isMouseDown = useRef(false);
    const mouseStartX = useRef(null);

    // We no longer use normRange directly for bounds, we use dynamicRange.
    // However, rangeLabel uses the original normRange to show what was ASSIGNED.
    const normRange = getNormalizedRange(assignedRange);
    const rangeLabel = getRangeLabel(dynamicRange || normRange);

    // Strict boundary enforcement for HIFZ mode: stay within the current Surah's pages
    const hifzSurahId = (mode === 'HIFZ') ? (assignedRange?.fromSurah || dynamicRange?.fromSurah || normRange?.fromSurah) : null;
    const hifzSurahPages = hifzSurahId ? getSurahPages(Number(hifzSurahId)) : null;
    const hifzMinPage = (hifzSurahPages && hifzSurahPages.length > 0) ? hifzSurahPages[0] : 1;
    const hifzMaxPage = (hifzSurahPages && hifzSurahPages.length > 0) ? hifzSurahPages[hifzSurahPages.length - 1] : 604;

    const isAnimating = useRef(false);

    const getThreshold = () => {
        const width = containerRef.current ? containerRef.current.clientWidth : (typeof window !== 'undefined' ? window.innerWidth : 400);
        return width * 0.45; // Require 45% page drag before committing to turn page
    };

    const handleTouchStart = (e) => {
        if (isAnimating.current) return;
        touchStartX.current = e.targetTouches[0].clientX;
        setIsSwiping(true);
    };

    const handleTouchMove = (e) => {
        if (touchStartX.current === null || isAnimating.current) return;
        const currentX = e.targetTouches[0].clientX;
        const deltaX = currentX - touchStartX.current;
        setDragOffset(deltaX);
    };

    const handleTouchEnd = () => {
        if (isAnimating.current) return;
        setIsSwiping(false);
        const threshold = getThreshold();

        let canGoPrev = currentPage > 1;
        let canGoNext = currentPage < 604;

        if (mode === 'HIFZ' && hifzSurahPages) {
            canGoPrev = canGoPrev && currentPage > hifzMinPage;
            canGoNext = canGoNext && currentPage < hifzMaxPage;
        }

        if (isNavLocked && dynamicRange?.fromPage && dynamicRange?.toPage) {
            canGoPrev = canGoPrev && currentPage > dynamicRange.fromPage;
            canGoNext = canGoNext && currentPage < dynamicRange.toPage;
        }

        if (dragOffset > threshold && canGoNext) {
            handleNextPage();
        } else if (dragOffset < -threshold && canGoPrev) {
            handlePrevPage();
        } else {
            setDragOffset(0);
        }
        touchStartX.current = null;
    };

    const handleMouseDown = (e) => {
        if (isAnimating.current) return;
        isMouseDown.current = true;
        mouseStartX.current = e.clientX;
        setIsSwiping(true);
    };

    const handleMouseMove = (e) => {
        if (!isMouseDown.current || mouseStartX.current === null || isAnimating.current) return;
        const deltaX = e.clientX - mouseStartX.current;
        setDragOffset(deltaX);
    };

    const handleMouseUp = () => {
        if (!isMouseDown.current || isAnimating.current) return;
        setIsSwiping(false);
        const threshold = getThreshold();

        let canGoPrev = currentPage > 1;
        let canGoNext = currentPage < 604;

        if (mode === 'HIFZ' && hifzSurahPages) {
            canGoPrev = canGoPrev && currentPage > hifzMinPage;
            canGoNext = canGoNext && currentPage < hifzMaxPage;
        }

        if (isNavLocked && dynamicRange?.fromPage && dynamicRange?.toPage) {
            canGoPrev = canGoPrev && currentPage > dynamicRange.fromPage;
            canGoNext = canGoNext && currentPage < dynamicRange.toPage;
        }

        if (dragOffset > threshold && canGoNext) {
            handleNextPage();
        } else if (dragOffset < -threshold && canGoPrev) {
            handlePrevPage();
        } else {
            setDragOffset(0);
        }
        isMouseDown.current = false;
        mouseStartX.current = null;
    };

    // Clear session drafts when parent evaluation session ends or student changes
    useEffect(() => {
        if (!sessionActive || prevStudentIdRef.current !== studentId) {
            draftsByModeRef.current = {};
            prevStudentIdRef.current = studentId;
            setWordMarks({});
            setMarkHistory([]);
            setConfirmClearAll(false);
        }
    }, [sessionActive, studentId]);

    // Continuously persist active mode state into draftsByModeRef while open
    useEffect(() => {
        if (!isOpen || !wasOpenRef.current || prevModeRef.current !== mode) return;
        draftsByModeRef.current[mode] = {
            wordMarks,
            markHistory,
            currentPage,
            dynamicRange,
            originalRange,
            pagesVisited
        };
    }, [isOpen, mode, wordMarks, markHistory, currentPage, dynamicRange, originalRange, pagesVisited]);

    // Restore draft or initialize when modal is opened or mode is switched
    useEffect(() => {
        if (!isOpen) {
            wasOpenRef.current = false;
            setConfirmClearAll(false);
            return;
        }

        const isJustOpened = !wasOpenRef.current;
        const isModeChanged = prevModeRef.current !== mode;

        if (isJustOpened || isModeChanged) {
            wasOpenRef.current = true;
            prevModeRef.current = mode;
            setConfirmClearAll(false);

            const norm = getNormalizedRange(assignedRange);
            const hifzNorm = getNormalizedRange(hifzLimitRange);
            const savedDraft = draftsByModeRef.current[mode];
            const targetInitialPage = norm?.fromPage || initialPage;

            if (savedDraft && Object.keys(savedDraft.wordMarks || {}).length > 0) {
                const prunedMarks = {};
                Object.entries(savedDraft.wordMarks || {}).forEach(([k, markObj]) => {
                    if (isMarkInRange(markObj, norm, hifzNorm)) {
                        prunedMarks[k] = markObj;
                    }
                });
                const clampedPage = (norm?.fromPage && norm?.toPage)
                    ? Math.max(norm.fromPage, Math.min(norm.toPage, savedDraft.currentPage || targetInitialPage))
                    : (savedDraft.currentPage || targetInitialPage);

                setWordMarks(prunedMarks);
                setMarkHistory(savedDraft.markHistory || []);
                setCurrentPage(clampedPage);
                setPagesVisited(savedDraft.pagesVisited || new Set([clampedPage]));
                setIsNavLocked(true);
                setDynamicRange(norm);
                setOriginalRange(savedDraft.originalRange || norm);
                setUnlockedPages(new Set());
            } else {
                setWordMarks({});
                setMarkHistory([]);
                setCurrentPage(targetInitialPage);
                setPagesVisited(new Set([targetInitialPage]));
                setIsNavLocked(true);
                setDynamicRange(norm);
                setOriginalRange(norm);
                setUnlockedPages(new Set());
            }

            // Fetch saved mistakes from DB for this student when opening
            if (isJustOpened && studentId) {
                fetch(`/api/mistakes?studentId=${studentId}`)
                    .then(res => res.ok ? res.json() : [])
                    .then(data => {
                        if (Array.isArray(data)) {
                            setSavedMistakes(data);
                        }
                    })
                    .catch(err => console.error('Failed to fetch saved mistakes:', err));
            }
        }
    }, [isOpen, mode, initialPage, assignedRange, hifzLimitRange, studentId]);

    // Inject dynamic font-face for QPC V2 font per page & Nastaleeq for Basmallah
    useEffect(() => {
        if (!isOpen) return;

        // Nastaleeq for Basmallah
        let nastaleeqTag = document.getElementById('font-style-nastaleeq');
        if (!nastaleeqTag) {
            nastaleeqTag = document.createElement('style');
            nastaleeqTag.id = 'font-style-nastaleeq';
            nastaleeqTag.innerHTML = `
                @font-face {
                    font-family: 'KFGQPCNastaleeq';
                    src: url('/fonts/qpc-v2/KFGQPCNastaleeq-Regular.ttf') format('truetype');
                    font-display: swap;
                }
            `;
            document.head.appendChild(nastaleeqTag);
        }

        // QPC Surah Name Font V2
        let surahNameFontTag = document.getElementById('font-style-surah-name-v2');
        if (!surahNameFontTag) {
            surahNameFontTag = document.createElement('style');
            surahNameFontTag.id = 'font-style-surah-name-v2';
            surahNameFontTag.innerHTML = `
                @font-face {
                    font-family: 'QPC-Surah-Name-V2';
                    src: url('/fonts/qpc-v2/surah-name-v2.woff2') format('woff2');
                    font-display: swap;
                }
            `;
            document.head.appendChild(surahNameFontTag);
        }
    }, [isOpen]);

    // Global / Client Cache for all 604 pages payload
    const [allPagesCache, setAllPagesCache] = useState(null);
    const [loadingAll, setLoadingAll] = useState(false);

    // Fetch all 604 pages in background when modal opens
    useEffect(() => {
        if (!isOpen) return;

        if (!allPagesCache) {
            const loadAllPages = async () => {
                setLoadingAll(true);
                try {
                    const res = await fetch('/api/mushaf/all-pages');
                    if (res.ok) {
                        const data = await res.json();
                        if (data.pages) {
                            setAllPagesCache(data.pages);
                        }
                    }
                } catch (e) {
                    console.error("Failed to load all pages:", e);
                } finally {
                    setLoadingAll(false);
                }
            };
            loadAllPages();
        }
    }, [isOpen, allPagesCache]);

    // Fetch current single page immediately whenever currentPage changes so pageData is never empty
    useEffect(() => {
        if (!isOpen || !currentPage) return;

        // If we already have it in allPagesCache, use it immediately
        if (allPagesCache && (allPagesCache[currentPage] || allPagesCache[String(currentPage)])) {
            setPageData(allPagesCache[currentPage] || allPagesCache[String(currentPage)]);
            setLoading(false);
            return;
        }

        const fetchSingle = async () => {
            setLoading(true);
            try {
                const res = await fetch(`/api/mushaf/page?page=${currentPage}`);
                if (res.ok) {
                    const data = await res.json();
                    setPageData(data);
                }
            } catch (e) {
                console.error("Failed to fetch single page:", e);
            } finally {
                setLoading(false);
            }
        };
        fetchSingle();
    }, [currentPage, isOpen, allPagesCache]);

    // Inject dynamic font-face for QPC V2 font for current and neighboring pages
    useEffect(() => {
        if (!isOpen) return;

        // Preload fonts for current page + 2 pages ahead and behind for instant swiping
        const pagesToLoad = [currentPage - 2, currentPage - 1, currentPage, currentPage + 1, currentPage + 2].filter(p => p >= 1 && p <= 604);

        pagesToLoad.forEach(p => {
            const fontName = `QPC-V2-P${p}`;
            const fontUrl = `/fonts/qpc-v2/p${p}.ttf`;
            let styleTag = document.getElementById(`font-style-p${p}`);
            if (!styleTag) {
                styleTag = document.createElement('style');
                styleTag.id = `font-style-p${p}`;
                styleTag.innerHTML = `
                    @font-face {
                        font-family: '${fontName}';
                        src: url('${fontUrl}') format('truetype');
                        font-display: swap;
                    }
                `;
                document.head.appendChild(styleTag);
            }
        });
    }, [currentPage, isOpen]);

    if (!isOpen) return null;

    const hifzNormRange = getNormalizedRange(hifzLimitRange);

    const pruneMarksForRange = (rangeToUse) => {
        if (!rangeToUse) return;
        setWordMarks(prev => {
            let changed = false;
            const next = {};
            for (const [k, markObj] of Object.entries(prev)) {
                if (isMarkInRange(markObj, rangeToUse, hifzNormRange)) {
                    next[k] = markObj;
                } else {
                    changed = true;
                }
            }
            return changed ? next : prev;
        });
        setMarkHistory(prev => prev.filter(item => {
            if (item.type === 'WORD') {
                return isMarkInRange(item, rangeToUse, hifzNormRange);
            }
            return true;
        }));
    };

    let alertsCount = 0;
    let errorsCount = 0;
    Object.values(wordMarks).forEach(markObj => {
        if (!isMarkInRange(markObj, dynamicRange, hifzNormRange)) return;
        if (markObj.status === 'ALERT') alertsCount++;
        if (markObj.status === 'ERROR') errorsCount++;
    });

    const handleEndSymbolClick = (word, e, pageNum) => {
        if (e) e.stopPropagation();

        const wS = Number(word.surah);
        const wA = Number(word.ayah);
        const originalNorm = originalRange || getNormalizedRange(assignedRange);

        if (mode === 'HIFZ' && hifzSurahPages) {
            if (wS !== Number(hifzSurahId)) return;
            if (pageNum < hifzMinPage || pageNum > hifzMaxPage) return;
        }

        if (!dynamicRange) return;
        const prev = dynamicRange;

        // 1. Toggle / Revert if clicking the currently selected toAyah
        if (wS === prev.toSurah && wA === prev.toAyah) {
            if (originalNorm && (prev.toSurah !== originalNorm.toSurah || prev.toAyah !== originalNorm.toAyah || prev.toPage !== originalNorm.toPage)) {
                if (currentPage > originalNorm.toPage) {
                    setCurrentPage(originalNorm.toPage);
                }
                const reverted = {
                    ...prev,
                    toSurah: originalNorm.toSurah,
                    toAyah: originalNorm.toAyah,
                    toPage: originalNorm.toPage
                };
                setDynamicRange(reverted);
                pruneMarksForRange(reverted);
                onRangeChange?.({
                    mode,
                    ...reverted
                });
                return;
            }
        }

        // 2. Toggle / Revert if clicking the currently selected fromAyah
        if (wS === prev.fromSurah && wA === prev.fromAyah) {
            if (originalNorm && (prev.fromSurah !== originalNorm.fromSurah || prev.fromAyah !== originalNorm.fromAyah || prev.fromPage !== originalNorm.fromPage)) {
                if (currentPage < originalNorm.fromPage) {
                    setCurrentPage(originalNorm.fromPage);
                }
                const reverted = {
                    ...prev,
                    fromSurah: originalNorm.fromSurah,
                    fromAyah: originalNorm.fromAyah,
                    fromPage: originalNorm.fromPage
                };
                setDynamicRange(reverted);
                pruneMarksForRange(reverted);
                onRangeChange?.({
                    mode,
                    ...reverted
                });
                return;
            }
        }

        // 3. Backward expansion: clicked ayah is before fromAyah
        if (wS < prev.fromSurah || (wS === prev.fromSurah && wA < prev.fromAyah)) {
            const targetPage = pageNum || getPageForAyah(wS, wA) || Math.min(prev.fromPage, pageNum);
            const updated = {
                ...prev,
                fromSurah: wS,
                fromAyah: wA,
                fromPage: Math.min(prev.fromPage, targetPage)
            };
            setDynamicRange(updated);
            pruneMarksForRange(updated);
            onRangeChange?.({
                mode,
                ...updated
            });
            return;
        }

        // 4. In all other cases (wA >= prev.fromAyah):
        // The clicked ayah becomes the NEW toAyah (shrinks or expands!)
        const targetPage = pageNum || getPageForAyah(wS, wA);
        if (currentPage > targetPage) {
            setCurrentPage(targetPage);
        }

        const updated = {
            ...prev,
            toSurah: wS,
            toAyah: wA,
            toPage: Math.max(prev.fromPage, targetPage)
        };

        setDynamicRange(updated);
        pruneMarksForRange(updated);
        onRangeChange?.({
            mode,
            ...updated
        });
    };

    const handleWordClick = (word, e, pageNum, wordActive, oldMark = null) => {
        if (e) e.stopPropagation();
        if (!wordActive) return;

        setConfirmClearAll(false);
        const wordId = word.id;
        const currentObj = wordMarks[wordId];
        const currentStatus = currentObj ? currentObj.status : null;

        let nextStatus;
        if (!currentStatus || currentStatus === 'CLEARED') {
            nextStatus = 'ALERT';
        } else if (currentStatus === 'ALERT') {
            nextStatus = 'ERROR';
        } else if (currentStatus === 'ERROR') {
            nextStatus = oldMark ? 'CLEARED' : null;
        }

        const updated = { ...wordMarks };
        if (nextStatus) {
            updated[wordId] = { status: nextStatus, pageNum, word };
        } else {
            delete updated[wordId];
        }

        // Track marked words by order of interaction; Undo always clears the word directly to normal
        setMarkHistory(prevHistory => {
            const filtered = prevHistory.filter(item => !(item.type === 'WORD' && item.wordId === wordId));
            if (!nextStatus || nextStatus === 'CLEARED') {
                return filtered;
            }
            return [...filtered.slice(-29), { type: 'WORD', wordId, pageNum, word, oldMark }];
        });

        setWordMarks(updated);
    };

    const handleUndo = (e) => {
        if (e) e.stopPropagation();
        setConfirmClearAll(false);
        if (markHistory.length === 0) return;

        const lastEntry = markHistory[markHistory.length - 1];
        setMarkHistory(prev => prev.slice(0, -1));

        if (lastEntry.type === 'CLEAR_ALL') {
            setWordMarks(lastEntry.marks || {});
            return;
        }

        if (lastEntry.type === 'WORD') {
            setWordMarks(prev => {
                const next = { ...prev };
                if (lastEntry.oldMark) {
                    next[lastEntry.wordId] = {
                        status: 'CLEARED',
                        pageNum: lastEntry.pageNum,
                        word: lastEntry.word
                    };
                } else {
                    delete next[lastEntry.wordId];
                }
                return next;
            });
            return;
        }

        // Fallback for any legacy snapshot entry
        if (lastEntry.marks) {
            setWordMarks(lastEntry.marks);
        }
    };

    const handleClearAll = (e) => {
        if (e) e.stopPropagation();
        if (Object.keys(wordMarks).length === 0) return;

        if (!confirmClearAll) {
            setConfirmClearAll(true);
            if (clearConfirmTimerRef.current) clearTimeout(clearConfirmTimerRef.current);
            clearConfirmTimerRef.current = setTimeout(() => {
                setConfirmClearAll(false);
            }, 3500);
            return;
        }

        if (clearConfirmTimerRef.current) clearTimeout(clearConfirmTimerRef.current);
        setConfirmClearAll(false);
        setMarkHistory(h => [...h.slice(-29), { type: 'CLEAR_ALL', marks: wordMarks }]);
        setWordMarks({});
    };

    const handleNextPage = (e) => {
        if (e) e.stopPropagation();
        if (isAnimating.current) return;
        if (mode === 'HIFZ' && hifzSurahPages && currentPage >= hifzMaxPage) return;
        if (isNavLocked && dynamicRange?.toPage && currentPage >= dynamicRange.toPage) return;
        if (currentPage < 604) {
            isAnimating.current = true;
            setIsSwiping(false);
            const width = containerRef.current ? containerRef.current.clientWidth : (typeof window !== 'undefined' ? window.innerWidth : 400);
            setDragOffset(width);

            setTimeout(() => {
                setIsSwiping(true);
                setDragOffset(0);
                const nextPage = currentPage + 1;
                setCurrentPage(nextPage);
                setPagesVisited(prev => new Set([...prev, nextPage]));

                setTimeout(() => {
                    setIsSwiping(false);
                    isAnimating.current = false;
                }, 50);
            }, 380);
        }
    };

    const handlePrevPage = (e) => {
        if (e) e.stopPropagation();
        if (isAnimating.current) return;
        if (mode === 'HIFZ' && hifzSurahPages && currentPage <= hifzMinPage) return;
        if (isNavLocked && dynamicRange?.fromPage && currentPage <= dynamicRange.fromPage) return;
        if (currentPage > 1) {
            isAnimating.current = true;
            setIsSwiping(false);
            const width = containerRef.current ? containerRef.current.clientWidth : (typeof window !== 'undefined' ? window.innerWidth : 400);
            setDragOffset(-width);

            setTimeout(() => {
                setIsSwiping(true);
                setDragOffset(0);
                const prevPage = currentPage - 1;
                setCurrentPage(prevPage);
                setPagesVisited(prev => new Set([...prev, prevPage]));

                setTimeout(() => {
                    setIsSwiping(false);
                    isAnimating.current = false;
                }, 50);
            }, 380);
        }
    };

    // 1. Calculate the total assigned pages matching the exact calculation in student page
    let totalAssignedPages = 1;
    if (dynamicRange?.fromSurah && dynamicRange?.toSurah && dynamicRange?.fromAyah && dynamicRange?.toAyah && mode !== 'HIFZ') {
        const startPos = getExactPosition(Number(dynamicRange.fromSurah), Number(dynamicRange.fromAyah), false);
        const endPos = getExactPosition(Number(dynamicRange.toSurah), Number(dynamicRange.toAyah), true);
        if (startPos !== null && endPos !== null) {
            let val = Math.abs((endPos || 0) - (startPos || 0));
            if (isNaN(val)) val = 0;
            if (val === 0 && (Number(dynamicRange.fromSurah) !== Number(dynamicRange.toSurah) || Number(dynamicRange.fromAyah) !== Number(dynamicRange.toAyah))) {
                val = 0.5;
            }
            totalAssignedPages = Math.ceil(val * 2) / 2;
        }
    } else if (dynamicRange?.fromPage && dynamicRange?.toPage) {
        totalAssignedPages = (dynamicRange.toPage - dynamicRange.fromPage) + 1;
        if (totalAssignedPages < 1) totalAssignedPages = 1;
    }

    // 2. Determine unclean pages by looking at wordMarks within active dynamicRange
    const uncleanPagesSet = new Set();
    Object.values(wordMarks).forEach(markObj => {
        if (!isMarkInRange(markObj, dynamicRange, hifzNormRange)) return;
        if (markObj.status === 'ERROR' || markObj.status === 'ALERT') {
            uncleanPagesSet.add(markObj.pageNum);
        }
    });

    // 3. Calculate cleanPagesCount intelligently
    const cleanPagesCount = Math.max(0, totalAssignedPages - uncleanPagesSet.size);

    const handleSaveSession = (perfectMatch = false, keepOpen = false) => {
        const finalErrors = perfectMatch ? 0 : errorsCount;
        const finalAlerts = perfectMatch ? 0 : alertsCount;
        const finalCleanPages = perfectMatch ? totalAssignedPages : cleanPagesCount;

        const activeWordMarks = {};
        Object.entries(wordMarks).forEach(([k, mark]) => {
            if (isMarkInRange(mark, dynamicRange, hifzNormRange)) {
                activeWordMarks[k] = mark;
            }
        });

        // Persist latest state into draft before closing or switching mode
        draftsByModeRef.current[mode] = {
            wordMarks: activeWordMarks,
            markHistory,
            currentPage,
            dynamicRange,
            originalRange,
            pagesVisited
        };

        const mistakesPayload = (studentId && teacherId && dynamicRange?.fromPage && dynamicRange?.toPage)
            ? {
                studentId,
                teacherId,
                fromPage: dynamicRange.fromPage,
                toPage: dynamicRange.toPage,
                activeWordMarks
            }
            : null;

        onConfirmSession({
            mode,
            errorsCount: finalErrors,
            alertsCount: finalAlerts,
            cleanPagesCount: finalCleanPages,
            startPage: dynamicRange?.fromPage || initialPage,
            endPage: dynamicRange?.toPage || currentPage,
            isGoalAchieved: perfectMatch || (finalErrors === 0 && finalAlerts === 0),
            wordMarks: activeWordMarks,
            mistakesPayload,
            newFromSurah: dynamicRange?.fromSurah,
            newFromAyah: dynamicRange?.fromAyah,
            newFromPage: dynamicRange?.fromPage,
            newToSurah: dynamicRange?.toSurah,
            newToAyah: dynamicRange?.toAyah,
            newToPage: dynamicRange?.toPage
        }, { keepOpen });

        if (!keepOpen) {
            onClose();
        }
    };

    const handleSwitchMode = (targetMode, e) => {
        if (e) e.stopPropagation();
        if (!onModeToggle) return;
        // Automatically commit current mode's marks & range to parent without closing modal
        handleSaveSession(false, true);
        onModeToggle(targetMode);
    };

    return (
        <div className={`fixed inset-0 z-50 flex flex-col justify-between overflow-hidden rtl font-noto select-none ${isDarkMode ? 'bg-[#121212]' : 'bg-[#fffefc]'}`} dir="rtl">
            {/* Header / Top Control Bar (Sleek Stacked Design) */}
            <div className={`px-3 py-2 sm:px-5 sm:py-3 flex flex-col gap-2 shadow-md shrink-0 z-20 transition-all duration-300 ease-in-out overflow-hidden ${isDarkMode ? 'bg-[#1A1A1A] border-b border-[#2A2A2A]' : 'bg-slate-900'} ${showChrome ? 'max-h-48 opacity-100' : 'max-h-0 opacity-0 !py-0 !border-transparent shadow-none'}`}>

                {/* Top Row: Utilities & Title */}
                <div className="flex items-center justify-between w-full">
                    {/* Right side (RTL): Utilities */}
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            onClick={onClose}
                            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors font-bold text-xs"
                            title="إغلاق"
                        >
                            ✕
                        </button>
                        <button
                            onClick={() => setIsDarkMode(!isDarkMode)}
                            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors font-bold text-sm ${isDarkMode ? 'bg-[#2A2A2A] hover:bg-[#333] text-amber-400' : 'bg-slate-800 hover:bg-slate-700 text-amber-300'}`}
                            title="الوضع الداكن"
                        >
                            {isDarkMode ? '☀️' : '🌙'}
                        </button>
                    </div>

                    {/* Center Title (Flexible) */}
                    <span className="font-bold text-sm sm:text-base text-white text-center flex-1 px-2 line-clamp-1">{studentName}</span>

                    {/* Invisible spacer for perfect centering of title */}
                    <div className="w-[72px] shrink-0"></div>
                </div>

                {/* Bottom Row: Badges */}
                <div className="flex items-center justify-center gap-1.5 flex-wrap w-full">
                    {/* Errors & Alerts Minimal Badge */}
                    <div className="flex items-center gap-2 bg-slate-800 px-2.5 py-0.5 rounded-full border border-slate-700">
                        <div className="flex items-center gap-1 text-amber-400 text-[11px] font-bold" title="تنبيهات">
                            <span>🟡</span> <span>{alertsCount}</span>
                        </div>
                        <div className="w-[1px] h-3 bg-slate-600"></div>
                        <div className="flex items-center gap-1 text-rose-400 text-[11px] font-bold" title="أخطاء">
                            <span>🔴</span> <span>{errorsCount}</span>
                        </div>
                    </div>

                    {/* Mode Badge (Read-only Indicator) */}
                    <div
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black transition-all flex items-center gap-1 cursor-default ${mode === 'HIFZ'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : mode === 'MURAJAAH'
                                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                                : mode === 'MINOR_MURAJAAH'
                                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                    : 'bg-slate-500/20 text-slate-300 border border-slate-500/30'
                            }`}
                    >
                        {mode === 'HIFZ' ? '📖 حفظ' : mode === 'MURAJAAH' ? '🔄 مراجعة كبرى' : '🔁 مراجعة صغرى'}
                    </div>

                    {/* Lock Toggle */}
                    {dynamicRange && (
                        <button
                            type="button"
                            onClick={() => setIsNavLocked(!isNavLocked)}
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black transition-all flex items-center gap-1 ${isNavLocked
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                                }`}
                            title={isNavLocked ? "انقر لفتح التصفح" : "انقر لقفل التصفح"}
                        >
                            {isNavLocked ? '🔒 تصفح مغلق' : '🔓 تصفح مفتوح'}
                        </button>
                    )}

                    {/* Active Range Display Badge */}
                    {rangeLabel && (
                        <div
                            className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-800/80 text-amber-200 border border-amber-500/30 flex items-center gap-1 shadow-sm"
                            title="المقدار الحالي للتسميع"
                        >
                            <span>📖</span>
                            <span>{rangeLabel}</span>
                        </div>
                    )}

                    {/* Restore Original Range if Modified */}
                    {(() => {
                        const orig = originalRange || getNormalizedRange(assignedRange);
                        const isModified = orig && dynamicRange && (
                            dynamicRange.fromSurah !== orig.fromSurah ||
                            dynamicRange.toSurah !== orig.toSurah ||
                            dynamicRange.fromAyah !== orig.fromAyah ||
                            dynamicRange.toAyah !== orig.toAyah ||
                            dynamicRange.fromPage !== orig.fromPage ||
                            dynamicRange.toPage !== orig.toPage
                        );
                        if (!isModified) return null;
                        return (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setDynamicRange(orig);
                                    pruneMarksForRange(orig);
                                    if (orig.fromPage && (currentPage < orig.fromPage || currentPage > orig.toPage)) {
                                        setCurrentPage(orig.fromPage);
                                    }
                                    onRangeChange?.({
                                        mode,
                                        ...orig
                                    });
                                }}
                                className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 transition-all flex items-center gap-1 active:scale-95"
                                title="استعادة المقدار الأصلي المحدد في بداية الجلسة"
                            >
                                <span>↺</span> استعادة المقدار الأصلي
                            </button>
                        );
                    })()}
                </div>

            </div>

            {/* Real Book Page Carousel Viewport Container (Ayah App Style) */}
            <div
                ref={containerRef}
                onClick={() => setShowChrome(!showChrome)}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                className={`flex-1 flex flex-col overflow-hidden relative w-full touch-pan-y cursor-grab active:cursor-grabbing select-none transition-all duration-300 ${isDarkMode ? 'bg-[#121212]' : 'bg-[#fffefc]'}`}
            >
                {loadingAll || loading ? (
                    <div className="flex flex-col items-center justify-center my-auto gap-3 text-amber-900 py-20 h-full">
                        <div className="w-9 h-9 border-4 border-amber-700 border-t-transparent rounded-full animate-spin"></div>
                        <span className="text-xs sm:text-sm font-bold">
                            {loadingAll ? 'جاري تحميل المصحف الشريف الشامل...' : 'جاري فتح الصفحة...'}
                        </span>
                    </div>
                ) : !pageData ? (
                    <div className="text-slate-400 text-sm my-auto text-center h-full flex items-center justify-center">عذراً، تعذر تحميل بيانات الصفحة</div>
                ) : (() => {
                    const nextPageData = allPagesCache?.[currentPage + 1] || allPagesCache?.[String(currentPage + 1)];
                    const prevPageData = allPagesCache?.[currentPage - 1] || allPagesCache?.[String(currentPage - 1)];

                    const transitionStyle = isSwiping ? 'none' : 'transform 380ms cubic-bezier(0.2, 0.9, 0.2, 1)';

                    return (
                        <>
                            <div className="flex-1 relative w-full h-full overflow-hidden">
                                {/* Next Page (Page + 1 towards An-Nas): Positioned 100% to the LEFT (-100%) */}
                                {nextPageData && (
                                    <div
                                        className="absolute inset-0 w-full h-full flex flex-col justify-between border-r border-[#e8dfcf]/60 shadow-[-10px_0_30px_rgba(0,0,0,0.05)]"
                                        style={{
                                            transform: `translateX(calc(-100% + ${dragOffset}px))`,
                                            transition: transitionStyle,
                                            willChange: 'transform'
                                        }}
                                    >
                                        <SinglePageView
                                            pageData={nextPageData}
                                            pageNum={currentPage + 1}
                                            wordMarks={wordMarks}
                                            savedMistakes={savedMistakes}
                                            handleWordClick={handleWordClick}
                                            handleEndSymbolClick={handleEndSymbolClick}
                                            dynamicRange={dynamicRange}
                                            hifzLimitRange={hifzLimitRange}
                                            mode={mode}
                                            isDarkMode={isDarkMode}
                                        />
                                    </div>
                                )}

                                {/* Active Current Page: Positioned in CENTER (0px) */}
                                <div
                                    className={`absolute inset-0 w-full h-full flex flex-col justify-between ${isDarkMode ? '' : 'shadow-[0_0_20px_rgba(0,0,0,0.03)]'}`}
                                    style={{
                                        transform: `translateX(${dragOffset}px)`,
                                        transition: transitionStyle,
                                        willChange: 'transform'
                                    }}
                                >
                                    <SinglePageView
                                        pageData={pageData}
                                        pageNum={currentPage}
                                        wordMarks={wordMarks}
                                        savedMistakes={savedMistakes}
                                        handleWordClick={handleWordClick}
                                        handleEndSymbolClick={handleEndSymbolClick}
                                        dynamicRange={dynamicRange}
                                        hifzLimitRange={hifzLimitRange}
                                        mode={mode}
                                        isDarkMode={isDarkMode}
                                    />

                                </div>

                                {/* Prev Page (Page - 1 towards Al-Baqarah): Positioned 100% to the RIGHT (+100%) */}
                                {prevPageData && (
                                    <div
                                        className="absolute inset-0 w-full h-full flex flex-col justify-between border-l border-[#e8dfcf]/60 shadow-[10px_0_30px_rgba(0,0,0,0.05)]"
                                        style={{
                                            transform: `translateX(calc(100% + ${dragOffset}px))`,
                                            transition: transitionStyle,
                                            willChange: 'transform'
                                        }}
                                    >
                                        <SinglePageView
                                            pageData={prevPageData}
                                            pageNum={currentPage - 1}
                                            wordMarks={wordMarks}
                                            savedMistakes={savedMistakes}
                                            handleWordClick={handleWordClick}
                                            handleEndSymbolClick={handleEndSymbolClick}
                                            dynamicRange={dynamicRange}
                                            hifzLimitRange={hifzLimitRange}
                                            mode={mode}
                                            isDarkMode={isDarkMode}
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Expand Range Buttons (Moved from floating over text) */}
                            {(() => {
                                const isHifz = mode === 'HIFZ';
                                const hifzSurah = isHifz && hifzSurahId ? quranData.find(s => s.id === Number(hifzSurahId)) : null;
                                const hifzTotalAyahs = hifzSurah?.ayahs;

                                const canExpandPrevHifz = !isHifz || (
                                    hifzSurahPages &&
                                    currentPage > hifzMinPage &&
                                    (dynamicRange?.fromPage > hifzMinPage)
                                );

                                const showExpandPrev = isNavLocked && dynamicRange?.fromPage === currentPage && currentPage > 1 && canExpandPrevHifz;

                                const canExpandNextHifz = !isHifz || (
                                    hifzSurahPages &&
                                    currentPage < hifzMaxPage &&
                                    (dynamicRange?.toPage < hifzMaxPage) &&
                                    (!hifzTotalAyahs || (dynamicRange?.toAyah < hifzTotalAyahs))
                                );

                                const showExpandNext = isNavLocked && dynamicRange?.toPage === currentPage && currentPage < 604 && canExpandNextHifz;

                                const showShrinkNext = isNavLocked && dynamicRange?.toPage && dynamicRange?.fromPage && dynamicRange.toPage > dynamicRange.fromPage && currentPage === dynamicRange.toPage;

                                const showShrinkPrev = isNavLocked && dynamicRange?.toPage && dynamicRange?.fromPage && dynamicRange.toPage > dynamicRange.fromPage && currentPage === dynamicRange.fromPage;

                                if (!showExpandPrev && !showExpandNext && !showShrinkNext && !showShrinkPrev) return null;

                                return (
                                    <div className="shrink-0 flex justify-center items-center px-4 w-full gap-3 pt-2 z-30 flex-wrap">
                                        {showExpandPrev && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (isHifz && hifzSurahPages && currentPage <= hifzMinPage) return;
                                                    const targetPage = currentPage - 1;
                                                    const prevPData = allPagesCache?.[targetPage] || allPagesCache?.[String(targetPage)];
                                                    let newFromSurah = dynamicRange?.fromSurah;
                                                    let newFromAyah = dynamicRange?.fromAyah;

                                                    if (isHifz && hifzSurahId) {
                                                        newFromSurah = Number(hifzSurahId);
                                                        let foundAyah = null;
                                                        if (prevPData && prevPData.lines) {
                                                            for (const line of prevPData.lines) {
                                                                if (line.words) {
                                                                    for (const word of line.words) {
                                                                        if (Number(word.surah) === Number(hifzSurahId)) {
                                                                            foundAyah = Number(word.ayah);
                                                                            break;
                                                                        }
                                                                    }
                                                                }
                                                                if (foundAyah !== null) break;
                                                            }
                                                        }
                                                        if (foundAyah !== null) {
                                                            newFromAyah = foundAyah;
                                                        } else if (targetPage <= hifzMinPage) {
                                                            newFromAyah = 1;
                                                        }
                                                    } else {
                                                        if (prevPData && prevPData.lines) {
                                                            for (const line of prevPData.lines) {
                                                                if (line.words && line.words.length > 0) {
                                                                    newFromSurah = Number(line.words[0].surah);
                                                                    newFromAyah = Number(line.words[0].ayah);
                                                                    break;
                                                                }
                                                            }
                                                        }
                                                    }

                                                    const updated = {
                                                        ...dynamicRange,
                                                        fromPage: Math.min(dynamicRange.fromPage, targetPage),
                                                        fromSurah: newFromSurah,
                                                        fromAyah: newFromAyah
                                                    };
                                                    setDynamicRange(updated);
                                                    setCurrentPage(targetPage);
                                                    setPagesVisited(prev => new Set([...prev, targetPage]));
                                                    onRangeChange?.({
                                                        mode,
                                                        ...updated
                                                    });
                                                }}
                                                className={`px-3 py-1.5 rounded-full shadow-sm text-[10px] sm:text-xs font-bold border transition-all active:scale-95 flex items-center gap-1 animate-pulse-slow ${isDarkMode ? 'bg-[#2A2A2A]/90 border-[#444] text-amber-400 hover:bg-[#333]' : 'bg-amber-100/90 border-amber-300 text-amber-800 hover:bg-amber-200'}`}
                                            >
                                                <span>🔼</span> اكشف السابقة
                                            </button>
                                        )}
                                        {showShrinkPrev && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    const targetPage = currentPage + 1;
                                                    const targetPData = allPagesCache?.[targetPage] || allPagesCache?.[String(targetPage)];
                                                    let newFromSurah = dynamicRange?.fromSurah;
                                                    let newFromAyah = dynamicRange?.fromAyah;

                                                    if (isHifz && hifzSurahId) {
                                                        newFromSurah = Number(hifzSurahId);
                                                        let foundAyah = null;
                                                        if (targetPData && targetPData.lines) {
                                                            for (const line of targetPData.lines) {
                                                                if (line.words) {
                                                                    for (const word of line.words) {
                                                                        if (Number(word.surah) === Number(hifzSurahId)) {
                                                                            foundAyah = Number(word.ayah);
                                                                            break;
                                                                        }
                                                                    }
                                                                }
                                                                if (foundAyah !== null) break;
                                                            }
                                                        }
                                                        if (foundAyah !== null) newFromAyah = foundAyah;
                                                    } else {
                                                        if (targetPData && targetPData.lines) {
                                                            for (const line of targetPData.lines) {
                                                                if (line.words && line.words.length > 0) {
                                                                    newFromSurah = Number(line.words[0].surah);
                                                                    newFromAyah = Number(line.words[0].ayah);
                                                                    break;
                                                                }
                                                            }
                                                        }
                                                    }

                                                    const updated = {
                                                        ...dynamicRange,
                                                        fromPage: targetPage,
                                                        fromSurah: newFromSurah,
                                                        fromAyah: newFromAyah
                                                    };
                                                    setDynamicRange(updated);
                                                    pruneMarksForRange(updated);
                                                    setCurrentPage(targetPage);
                                                    setPagesVisited(prev => new Set([...prev, targetPage]));
                                                    onRangeChange?.({
                                                        mode,
                                                        ...updated
                                                    });
                                                }}
                                                className={`px-3 py-1.5 rounded-full shadow-sm text-[10px] sm:text-xs font-bold border transition-all active:scale-95 flex items-center gap-1 ${isDarkMode ? 'bg-rose-950/40 border-rose-800 text-rose-300 hover:bg-rose-900/50' : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'}`}
                                                title={`استبعاد صفحة ${currentPage} والبدء من صفحة ${currentPage + 1}`}
                                            >
                                                <span>✕</span> استبعاد صفحة {currentPage}
                                            </button>
                                        )}
                                        {showShrinkNext && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    const targetPage = currentPage - 1;
                                                    const targetPData = allPagesCache?.[targetPage] || allPagesCache?.[String(targetPage)];
                                                    let newToSurah = dynamicRange?.toSurah;
                                                    let newToAyah = dynamicRange?.toAyah;

                                                    if (isHifz && hifzSurahId) {
                                                        newToSurah = Number(hifzSurahId);
                                                        let foundAyah = null;
                                                        if (targetPData && targetPData.lines) {
                                                            for (let i = targetPData.lines.length - 1; i >= 0; i--) {
                                                                const line = targetPData.lines[i];
                                                                if (line.words) {
                                                                    for (let w = line.words.length - 1; w >= 0; w--) {
                                                                        if (Number(line.words[w].surah) === Number(hifzSurahId)) {
                                                                            foundAyah = Number(line.words[w].ayah);
                                                                            break;
                                                                        }
                                                                    }
                                                                }
                                                                if (foundAyah !== null) break;
                                                            }
                                                        }
                                                        if (foundAyah !== null) newToAyah = foundAyah;
                                                    } else {
                                                        if (targetPData && targetPData.lines) {
                                                            for (let i = targetPData.lines.length - 1; i >= 0; i--) {
                                                                const line = targetPData.lines[i];
                                                                if (line.words && line.words.length > 0) {
                                                                    const lastW = line.words[line.words.length - 1];
                                                                    newToSurah = Number(lastW.surah);
                                                                    newToAyah = Number(lastW.ayah);
                                                                    break;
                                                                }
                                                            }
                                                        }
                                                    }

                                                    const updated = {
                                                        ...dynamicRange,
                                                        toPage: targetPage,
                                                        toSurah: newToSurah,
                                                        toAyah: newToAyah
                                                    };
                                                    setDynamicRange(updated);
                                                    pruneMarksForRange(updated);
                                                    setCurrentPage(targetPage);
                                                    onRangeChange?.({
                                                        mode,
                                                        ...updated
                                                    });
                                                }}
                                                className={`px-3 py-1.5 rounded-full shadow-sm text-[10px] sm:text-xs font-bold border transition-all active:scale-95 flex items-center gap-1 ${isDarkMode ? 'bg-rose-950/40 border-rose-800 text-rose-300 hover:bg-rose-900/50' : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'}`}
                                                title={`استبعاد صفحة ${currentPage} والعودة إلى صفحة ${currentPage - 1}`}
                                            >
                                                <span>✕</span> استبعاد صفحة {currentPage}
                                            </button>
                                        )}
                                        {showExpandNext && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (isHifz && hifzSurahPages && currentPage >= hifzMaxPage) return;
                                                    const targetPage = currentPage + 1;
                                                    const nextPData = allPagesCache?.[targetPage] || allPagesCache?.[String(targetPage)];
                                                    let newToSurah = dynamicRange?.toSurah;
                                                    let newToAyah = dynamicRange?.toAyah;

                                                    if (isHifz && hifzSurahId) {
                                                        newToSurah = Number(hifzSurahId);
                                                        let foundAyah = null;
                                                        if (nextPData && nextPData.lines) {
                                                            for (let i = nextPData.lines.length - 1; i >= 0; i--) {
                                                                const line = nextPData.lines[i];
                                                                if (line.words) {
                                                                    for (let w = line.words.length - 1; w >= 0; w--) {
                                                                        if (Number(line.words[w].surah) === Number(hifzSurahId)) {
                                                                            foundAyah = Number(line.words[w].ayah);
                                                                            break;
                                                                        }
                                                                    }
                                                                }
                                                                if (foundAyah !== null) break;
                                                            }
                                                        }
                                                        if (foundAyah !== null) {
                                                            newToAyah = foundAyah;
                                                        } else if (targetPage >= hifzMaxPage && hifzTotalAyahs) {
                                                            newToAyah = hifzTotalAyahs;
                                                        }
                                                    } else {
                                                        if (nextPData && nextPData.lines) {
                                                            for (let i = nextPData.lines.length - 1; i >= 0; i--) {
                                                                const line = nextPData.lines[i];
                                                                if (line.words && line.words.length > 0) {
                                                                    newToSurah = Number(line.words[line.words.length - 1].surah);
                                                                    newToAyah = Number(line.words[line.words.length - 1].ayah);
                                                                    break;
                                                                }
                                                            }
                                                        }
                                                    }

                                                    const updated = {
                                                        ...dynamicRange,
                                                        toPage: Math.max(dynamicRange.toPage, targetPage),
                                                        toSurah: newToSurah,
                                                        toAyah: newToAyah
                                                    };
                                                    setDynamicRange(updated);
                                                    setCurrentPage(targetPage);
                                                    setPagesVisited(prev => new Set([...prev, targetPage]));
                                                    onRangeChange?.({
                                                        mode,
                                                        ...updated
                                                    });
                                                }}
                                                className={`px-3 py-1.5 rounded-full shadow-sm text-[10px] sm:text-xs font-bold border transition-all active:scale-95 flex items-center gap-1 animate-pulse-slow ${isDarkMode ? 'bg-[#2A2A2A]/90 border-[#444] text-amber-400 hover:bg-[#333]' : 'bg-amber-100/90 border-amber-300 text-amber-800 hover:bg-amber-200'}`}
                                            >
                                                <span>🔽</span> اكشف التالية
                                            </button>
                                        )}
                                    </div>
                                );
                            })()}

                            {/* Quick Page Slider — spans only the navigable range when locked */}
                            {(() => {
                                const locked = isNavLocked && dynamicRange?.fromPage && dynamicRange?.toPage;
                                let sliderMin = locked ? dynamicRange.fromPage : (mode === 'HIFZ' && hifzSurahPages ? hifzMinPage : 1);
                                let sliderMax = locked ? dynamicRange.toPage : (mode === 'HIFZ' && hifzSurahPages ? hifzMaxPage : 604);
                                if (mode === 'HIFZ' && hifzSurahPages) {
                                    sliderMin = Math.max(sliderMin, hifzMinPage);
                                    sliderMax = Math.min(sliderMax, hifzMaxPage);
                                }
                                const activeColor = isDarkMode ? '#34d399' : '#10b981';
                                const inactiveColor = isDarkMode ? '#3A3A3A' : '#cbd5e1';
                                const fillPct = sliderMax === sliderMin ? 100 : ((sliderMax - sliderPage) / (sliderMax - sliderMin)) * 100;
                                return (
                                    <div className="shrink-0 flex items-center gap-2 px-5 sm:px-8 pt-1 pb-0 w-full max-w-xl mx-auto" onClick={(e) => e.stopPropagation()}>
                                        <span className={`text-[10px] font-black shrink-0 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>{sliderMin}</span>
                                        <input
                                            type="range"
                                            dir="rtl"
                                            min={sliderMin}
                                            max={sliderMax}
                                            value={Math.max(sliderMin, Math.min(sliderMax, sliderPage))}
                                            onChange={(e) => {
                                                const val = Number(e.target.value);
                                                setSliderPage(val);
                                                sliderPageRef.current = val;
                                            }}
                                            onMouseUp={(e) => { e.stopPropagation(); setCurrentPage(sliderPageRef.current); }}
                                            onClick={(e) => { e.stopPropagation(); setCurrentPage(sliderPageRef.current); }}
                                            onTouchEnd={() => setCurrentPage(sliderPageRef.current)}
                                            className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer"
                                            style={{
                                                accentColor: activeColor,
                                                background: `linear-gradient(to right, ${inactiveColor} ${fillPct}%, ${activeColor} ${fillPct}%)`
                                            }}
                                            title={`صفحة ${sliderPage}`}
                                        />
                                        <span className={`text-[10px] font-black shrink-0 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>{sliderMax}</span>
                                    </div>
                                );
                            })()}


                            {/* Navigation Pill & Mode Switchers */}
                            <div className="shrink-0 flex justify-between items-center px-4 sm:px-8 pb-3 pt-2 z-30 w-full max-w-xl mx-auto">
                                {/* Right Side: Switch to Hifz */}
                                <div className="flex-1 flex justify-start">
                                    {onModeToggle && mode !== 'HIFZ' && hasHifz ? (
                                        <button
                                            onClick={(e) => handleSwitchMode('HIFZ', e)}
                                            className={`flex items-center gap-1 sm:gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl transition-all shadow-sm border ${isDarkMode ? 'bg-[#0B2C24]/80 text-[#34d399] border-[#0B2C24] hover:bg-[#0B2C24]' : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'}`}
                                        >
                                            <span className="text-[11px] sm:text-xs font-black">🌱 للحفظ</span>
                                        </button>
                                    ) : <div />}
                                </div>

                                {/* Center: Navigation Pill */}
                                <div
                                    className={`flex items-center p-1.5 rounded-full shadow-md border shrink-0 mx-2 ${isDarkMode ? 'bg-[#1A1A1A] border-[#2A2A2A]' : 'bg-white border-slate-200'}`}
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <button
                                        onClick={handlePrevPage}
                                        disabled={
                                            currentPage <= 1 ||
                                            (mode === 'HIFZ' && hifzSurahPages && currentPage <= hifzMinPage) ||
                                            (isNavLocked && dynamicRange?.fromPage && currentPage <= dynamicRange.fromPage)
                                        }
                                        className={`w-10 h-10 flex items-center justify-center rounded-full transition-colors disabled:opacity-30 ${isDarkMode ? 'text-slate-300 hover:bg-[#2A2A2A]' : 'text-slate-700 hover:bg-slate-100'}`}
                                        title="الصفحة السابقة"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
                                    </button>
                                    <div className={`px-2 sm:px-4 font-bold text-[13px] sm:text-sm select-none ${isDarkMode ? 'text-[#E8E0D5]' : 'text-slate-800'}`}>
                                        {currentPage}
                                    </div>
                                    <button
                                        onClick={handleNextPage}
                                        disabled={
                                            currentPage >= 604 ||
                                            (mode === 'HIFZ' && hifzSurahPages && currentPage >= hifzMaxPage) ||
                                            (isNavLocked && dynamicRange?.toPage && currentPage >= dynamicRange.toPage)
                                        }
                                        className={`w-10 h-10 flex items-center justify-center rounded-full transition-colors disabled:opacity-30 ${isDarkMode ? 'text-slate-300 hover:bg-[#2A2A2A]' : 'text-slate-700 hover:bg-slate-100'}`}
                                        title="الصفحة التالية"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
                                    </button>
                                </div>

                                {/* Left Side: Switch to Murajaah or Stations */}
                                <div className="flex-1 flex justify-end items-center gap-1 sm:gap-2">
                                    {onModeToggle && mode === 'HIFZ' && hasMurajaah ? (
                                        <button
                                            onClick={(e) => handleSwitchMode('MURAJAAH_ANY', e)}
                                            className={`flex items-center gap-1 sm:gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl transition-all shadow-sm border ${isDarkMode ? 'bg-[#1A1F36]/80 text-[#818cf8] border-[#1A1F36] hover:bg-[#1A1F36]' : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'}`}
                                        >
                                            <span className="text-[11px] sm:text-xs font-black">للمراجعة 🔄</span>
                                        </button>
                                    ) : onModeToggle && mode !== 'HIFZ' ? (
                                        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto hide-scrollbar max-w-[120px] sm:max-w-[200px]">
                                            <button
                                                onClick={(e) => handleSwitchMode('STATION_NEW', e)}
                                                className={`shrink-0 px-2 sm:px-3 py-1.5 rounded-xl border text-[10px] sm:text-xs font-black shadow-sm flex items-center gap-1 transition-all ${isDarkMode ? 'bg-[#152336] text-blue-300 border-[#2A3F5F] hover:bg-[#1E3048]' : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'}`}
                                                title="إضافة محطة مراجعة"
                                            >
                                                <span>➕</span> <span className="hidden sm:inline">محطة</span>
                                            </button>

                                            {/* Render Extra Stations */}
                                            {extraStations.map((st, idx) => (
                                                <button
                                                    key={st.id || idx}
                                                    onClick={(e) => handleSwitchMode(`STATION_${st.id}`, e)}
                                                    className={`shrink-0 px-2 sm:px-3 py-1.5 rounded-xl border text-[10px] sm:text-xs font-black shadow-sm transition-all ${mode === 'STATION_' + st.id ? (isDarkMode ? 'bg-[#312e81] text-indigo-200 border-indigo-500' : 'bg-indigo-600 text-white border-indigo-700') : (isDarkMode ? 'bg-[#1A1F36] text-indigo-400 border-[#2A3F5F]' : 'bg-white text-indigo-600 border-indigo-200')}`}
                                                >
                                                    محطة {idx + 1}
                                                </button>
                                            ))}
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        </>
                    );
                })()}
            </div>

            {/* Floating Bottom Action Bar (Sleek Centered Design) */}
            <div className={`bg-slate-900 border-t border-slate-800 p-2.5 sm:p-3 flex items-center justify-center gap-2.5 sm:gap-4 shrink-0 z-20 transition-all duration-300 ease-in-out overflow-hidden ${showChrome ? 'max-h-32 opacity-100' : 'max-h-0 opacity-0 !py-0 !border-transparent shadow-none'}`}>

                {/* Undo Last Mark Button */}
                <button
                    onClick={handleUndo}
                    disabled={markHistory.length === 0}
                    className="w-10 h-10 sm:w-11 sm:h-11 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-amber-300 rounded-full flex items-center justify-center transition-colors border border-slate-700 shadow-md shrink-0 active:scale-95"
                    title="تراجع عن آخر علامة"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" /></svg>
                </button>

                {/* Delete All Button with Confirmation */}
                <button
                    onClick={handleClearAll}
                    disabled={Object.keys(wordMarks).length === 0}
                    className={`${confirmClearAll ? 'px-3.5 h-10 sm:h-11 bg-rose-600 hover:bg-rose-500 text-white border-rose-400 animate-pulse' : 'w-10 h-10 sm:w-11 sm:h-11 bg-slate-800 hover:bg-slate-700 text-rose-400 border-slate-700'} disabled:opacity-35 rounded-full flex items-center justify-center gap-1.5 transition-all border shadow-md shrink-0 active:scale-95 font-black text-xs`}
                    title={confirmClearAll ? "اضغط مرة أخرى لتأكيد مسح جميع العلامات" : "مسح جميع الأخطاء والتنبيهات"}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
                    {confirmClearAll && <span>تأكيد المسح؟</span>}
                </button>

                {/* Approve Button */}
                <button
                    onClick={() => handleSaveSession(false, false)}
                    className="px-5 py-2.5 sm:px-8 sm:py-3 bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-white font-black text-xs sm:text-base rounded-full shadow-xl transition-all flex items-center justify-center gap-2 active:scale-95"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                    <span>اعتماد التسميع ({errorsCount} أخطاء • {alertsCount} تنبيه)</span>
                </button>

            </div>
        </div>
    );
}
