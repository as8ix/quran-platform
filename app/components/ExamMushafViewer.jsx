'use client';
import { useState, useEffect, useRef } from 'react';

const SURAH_NAMES = [
    "الفاتحة", "البقرة", "آل عمران", "النساء", "المائدة", "الأنعام", "الأعراف", "الأنفال", "التوبة", "يونس",
    "هود", "يوسف", "الرعد", "إبراهيم", "الحجر", "النحل", "الإسراء", "الكهف", "مريم", "طه",
    "الأنبياء", "الحج", "المؤمنون", "النور", "الفرقان", "الشعراء", "النمل", "القصص", "العنكبوت", "الروم",
    "لقمان", "السجدة", "الأحزاب", "سبأ", "فاطر", "يس", "الصافات", "ص", "الزمر", "غافر",
    "فصلت", "الشورى", "الزخرف", "الدخان", "الجاثية", "الأحقاف", "محمد", "الفتح", "الحجرات", "ق",
    "الذاريات", "الطور", "النجم", "القمر", "الرحمن", "الواقعة", "الحديد", "المجادلة", "الحشر", "الممتحنة",
    "الصف", "الجمعة", "المنافقون", "التغابن", "الطلاق", "التحريم", "الملك", "القلم", "الحاقة", "المعارج",
    "نوح", "الجن", "المزمل", " المدثر", "القيامة", "الإنسان", "المرسلات", "النبأ", "النازعات", "عبس",
    "التكوير", "الإنفطار", "المطففين", "الإنشقاق", "البروج", "الطارق", "الأعلى", "الغاشية", "الفجر", "البلد",
    "الشمس", "الليل", "الضحى", "الشرح", "التين", "العلق", "القدر", "البينة", "الزلزلة", "العاديات",
    "القارعة", "التكاثر", "العصر", "الهمزة", "الفيل", "قريش", "الماعون", "الكوثر", "الكافرون", "النصر",
    "المسد", "الإخلاص", "الفلق", "الناس"
];

// A helper to normalize ranges (same as InteractiveMushafModal)
function getNormalizedRange(range) {
    if (!range) return null;
    let fromS = Number(range.fromSurah);
    let fromA = Number(range.fromAyah);
    let toS = Number(range.toSurah);
    let toA = Number(range.toAyah);

    // If start is after end, swap them
    if (fromS > toS || (fromS === toS && fromA > toA)) {
        return {
            fromSurah: toS,
            fromAyah: toA,
            toSurah: fromS,
            toAyah: fromA,
            fromPage: range.toPage,
            toPage: range.fromPage
        };
    }
    return { ...range, fromSurah: fromS, fromAyah: fromA, toSurah: toS, toAyah: toA };
}

function isWordInRange(word, normRange) {
    if (!normRange) return false;
    const wS = Number(word.surah);
    const wA = Number(word.ayah);

    if (wS > normRange.fromSurah && wS < normRange.toSurah) return true;
    if (wS === normRange.fromSurah && wS === normRange.toSurah) {
        return wA >= normRange.fromAyah && wA <= normRange.toAyah;
    }
    if (wS === normRange.fromSurah) return wA >= normRange.fromAyah;
    if (wS === normRange.toSurah) return wA <= normRange.toAyah;
    
    return false;
}

function isSurahHeaderInRange(surahNum, normRange) {
    if (!surahNum || !normRange) return true;
    const sNum = Number(surahNum);
    const { fromSurah, toSurah } = normRange;
    if (sNum < fromSurah || sNum > toSurah) return false;
    return true;
}

function SinglePageView({ pageData, pageNum, dynamicRange, isDarkMode = false }) {
    if (!pageData) return <div className="flex-1" />;
    const fontName = `QPC-V2-P${pageNum}`;
    const normRange = getNormalizedRange(dynamicRange);

    let hasAssigned = false;
    if (normRange && pageData.lines) {
        for (const line of pageData.lines) {
            if (line.words) {
                for (const word of line.words) {
                    if (isWordInRange(word, normRange)) {
                        hasAssigned = true;
                        break;
                    }
                }
            }
            if (hasAssigned) break;
        }
    }

    return (
        <div 
            className="flex-1 flex flex-col justify-between w-full h-full relative" 
            style={{ 
                fontFamily: fontName, 
                direction: 'rtl',
                padding: '2% 4%',
                backgroundColor: isDarkMode ? '#1e293b' : '#FDFBF7'
            }}
        >
            {/* Header */}
            <div className={`flex justify-between items-center text-[10px] md:text-xs font-bold border-b pb-1 mb-1 shrink-0 ${isDarkMode ? 'border-slate-700 text-slate-400' : 'border-[#e8dfcf] text-[#8c7853]'}`}>
                <div>سورة {pageData.surahNames?.join(' - ') || '...'}</div>
                <div>الجزء {pageData.juz || 1}</div>
            </div>

            {/* Lines */}
            <div className="flex-1 flex flex-col justify-around py-1">
                {pageData.lines?.map((line, lIdx) => {
                    if (line.lineType === 'surah_name') {
                        const surahNum = line.surahNumber || (pageData.surahNumber ? pageData.surahNumber : 1);
                        const surahLigature = `surah${String(surahNum).padStart(3, '0')}`;
                        const surahNameArabic = line.surahName || SURAH_NAMES[surahNum - 1] || '';
                        const isHeaderActive = isSurahHeaderInRange(surahNum, normRange);
                        
                        return (
                            <div 
                                key={`l-${lIdx}`} 
                                className="w-full my-0.5 shrink-0 flex items-center justify-center select-none"
                            >
                                {/* Islamic Ornamental Surah Header Frame - Compact 1-line proportion */}
                                <div
                                    className="relative w-full flex items-center justify-center"
                                    style={{
                                        height: 'clamp(32px, 4.2vw, 42px)',
                                        backgroundImage: 'url(/images/surah-header.png)',
                                        backgroundSize: '100% 100%',
                                        backgroundRepeat: 'no-repeat',
                                        backgroundPosition: 'center',
                                        opacity: isHeaderActive ? 1 : 0.45,
                                        filter: isDarkMode
                                            ? (isHeaderActive ? 'brightness(0.75) sepia(0.3) saturate(1.2)' : 'brightness(0.35) sepia(0.2)')
                                            : (isHeaderActive ? 'none' : 'grayscale(0.4)'),
                                        transition: 'opacity 0.3s, filter 0.3s',
                                    }}
                                >
                                    <span 
                                        style={{ 
                                            fontFamily: 'QPC-Surah-Name-V2, serif',
                                            fontSize: 'clamp(1.65rem, 2.3vw, 2.15rem)',
                                            lineHeight: '1',
                                            color: isDarkMode ? '#000000ff' : '#4a3a14',
                                            textShadow: isDarkMode ? '0 1px 2px rgba(0,0,0,0.6)' : 'none',
                                            position: 'relative',
                                            zIndex: 1,
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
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
                            for (let i = lIdx + 1; i < pageData.lines.length; i++) {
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
                        const isBasmallahActive = isSurahHeaderInRange(basmallahSurah, normRange);

                        return (
                            <div 
                                key={`l-${lIdx}`} 
                                className={`text-center py-0 my-0.5 shrink-0 select-none flex items-center justify-center transition-all ${
                                    isBasmallahActive
                                        ? (isDarkMode ? 'text-[#E8E0D5]' : 'text-[#2d2210]')
                                        : (isDarkMode ? 'text-[#E8E0D5]/40 opacity-50' : 'text-[#2d2210]/40 opacity-50')
                                }`}
                                style={{ 
                                    fontFamily: 'QPC-Common, serif',
                                    fontSize: 'clamp(1.15rem, 1.6vw, 1.55rem)',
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
                            key={`l-${lIdx}`} 
                            className="w-full flex-1 flex items-center justify-between px-[2%] my-0 shrink-0"
                            style={{ 
                                fontFamily: fontName, 
                                fontSize: 'clamp(0.85rem, 1.2vw, 1.25rem)',
                                direction: 'rtl',
                                lineHeight: '1.4',
                                wordSpacing: '-0.5px'
                            }}
                        >
                            {line.words?.map((word, wIdx) => {
                                const isEndSymbol = word.type === 'end';
                                const inAssigned = isWordInRange(word, normRange);
                                
                                // Dim words not in the question range
                                const inactiveClass = (!inAssigned && hasAssigned) ? (isDarkMode ? 'opacity-20' : 'opacity-30') : '';
                                
                                // Highlight for active range
                                const bgClass = inAssigned ? (isDarkMode ? 'bg-emerald-900/40 rounded-sm' : 'bg-emerald-50 rounded-sm') : '';
                                
                                const baseColor = isEndSymbol ? (isDarkMode ? 'text-amber-500' : 'text-[#c6a256]') : (isDarkMode ? 'text-white' : 'text-black');

                                return (
                                    <span 
                                        key={`w-${wIdx}`}
                                        onClick={(e) => {
                                            if (inAssigned && typeof window !== 'undefined' && window.handleWordClickCallback) {
                                                window.handleWordClickCallback(word, e);
                                            }
                                        }}
                                        className={`inline-block px-[0.5px] py-0.5 select-none transition-all ${baseColor} ${inactiveClass} ${bgClass} ${inAssigned ? 'cursor-pointer hover:bg-emerald-100 dark:hover:bg-emerald-800/50' : ''}`}
                                        title={isEndSymbol ? `آية ${word.ayah}` : `سورة ${word.surah} - آية ${word.ayah}`}
                                    >
                                        {word.text}
                                    </span>
                                );
                            })}
                        </div>
                    );
                })}
            </div>

            {/* Footer */}
            <div className={`pt-1 border-t mt-0.5 flex justify-between items-center text-[10px] md:text-xs shrink-0 ${isDarkMode ? 'border-slate-700 text-slate-400' : 'border-[#e8dfcf] text-[#8c7853]'}`}>
                <div>حزب {pageData.hizb || 1} - ربع {pageData.rub || 1}</div>
                <div className="font-bold">صفحة {pageNum}</div>
            </div>
        </div>
    );
}

export default function ExamMushafViewer({ 
    startPage, 
    endPage, 
    startSurah, 
    startAyah, 
    endSurah, 
    endAyah
}) {
    const [pagesData, setPagesData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeMobilePageIndex, setActiveMobilePageIndex] = useState(0);

    const touchStartX = useRef(0);
    const touchEndX = useRef(0);

    const dynamicRange = {
        fromSurah: startSurah,
        fromAyah: startAyah,
        toSurah: endSurah,
        toAyah: endAyah,
        fromPage: startPage,
        toPage: endPage
    };

    // Reset mobile active page to 0 when question/pages change
    useEffect(() => {
        setActiveMobilePageIndex(0);
    }, [startPage, endPage]);

    useEffect(() => {
        if (!startPage || !endPage) return;

        const fetchPages = async () => {
            setLoading(true);
            try {
                // Fetch all pages at once or sequentially
                const pagesToFetch = [];
                for (let i = startPage; i <= endPage; i++) {
                    pagesToFetch.push(i);
                }

                // Inject fonts
                if (!document.getElementById('font-style-surah-name-v2')) {
                    const surahNameFontTag = document.createElement('style');
                    surahNameFontTag.id = 'font-style-surah-name-v2';
                    surahNameFontTag.innerHTML = `@font-face { font-family: 'QPC-Surah-Name-V2'; src: url('/fonts/qpc-v2/surah-name-v2.woff2') format('woff2'); font-display: swap; }`;
                    document.head.appendChild(surahNameFontTag);
                }
                if (!document.getElementById('font-style-qpc-common')) {
                    const commonFontTag = document.createElement('style');
                    commonFontTag.id = 'font-style-qpc-common';
                    commonFontTag.innerHTML = `@font-face { font-family: 'QPC-Common'; src: url('/fonts/qpc-v2/QPC-Common.woff2') format('woff2'); font-display: swap; }`;
                    document.head.appendChild(commonFontTag);
                }

                pagesToFetch.forEach(p => {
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

                // Fetch page data
                const fetched = await Promise.all(
                    pagesToFetch.map(async p => {
                        const res = await fetch(`/api/mushaf/page?page=${p}`);
                        if (res.ok) return { page: p, data: await res.json() };
                        return null;
                    })
                );

                setPagesData(fetched.filter(Boolean));
            } catch (e) {
                console.error("Failed to load pages for exam", e);
            } finally {
                setLoading(false);
            }
        };

        fetchPages();
    }, [startPage, endPage]);

    // Touch swipe handlers for mobile
    const handleTouchStart = (e) => {
        touchStartX.current = e.changedTouches[0].clientX;
    };

    const handleTouchEnd = (e) => {
        touchEndX.current = e.changedTouches[0].clientX;
        const diff = touchStartX.current - touchEndX.current;
        // In RTL: swiping right-to-left (diff > 50) moves to next page
        if (diff > 50 && activeMobilePageIndex < pagesData.length - 1) {
            setActiveMobilePageIndex(prev => prev + 1);
        } else if (diff < -50 && activeMobilePageIndex > 0) {
            // Swiping left-to-right (diff < -50) moves to previous page
            setActiveMobilePageIndex(prev => prev - 1);
        }
    };

    if (loading) {
        return (
            <div className="w-full h-full min-h-[400px] flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin"></div>
            </div>
        );
    }

    if (!pagesData || pagesData.length === 0) {
        return null;
    }

    const isMultiplePages = pagesData.length > 1;

    return (
        <div className="w-full flex flex-col items-center">
            {/* Desktop Layout: Side-by-Side Pages */}
            <div className="hidden md:flex flex-nowrap items-start justify-center gap-4 xl:gap-6 py-1 w-full overflow-x-auto custom-scrollbar">
                {pagesData.map(pd => (
                    <div 
                        key={pd.page} 
                        className="w-full max-w-[340px] md:max-w-[380px] xl:max-w-[420px] aspect-[1/1.55] bg-white shadow-md rounded-xl overflow-hidden shrink-0 border border-slate-100"
                    >
                        <SinglePageView 
                            pageData={pd.data} 
                            pageNum={pd.page} 
                            dynamicRange={dynamicRange}
                            isDarkMode={false} 
                        />
                    </div>
                ))}
            </div>

            {/* Mobile Layout: Full-Width Single Page with Navigation Arrows & Indicator */}
            <div className="flex md:hidden flex-col items-center w-full max-w-[420px] mx-auto gap-2.5">
                {isMultiplePages && (
                    <div className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-2xl border bg-white border-slate-200/90 shadow-xs">
                        {/* Previous Page Arrow (RTL Right) */}
                        <button
                            type="button"
                            onClick={() => setActiveMobilePageIndex(prev => Math.max(0, prev - 1))}
                            disabled={activeMobilePageIndex === 0}
                            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all select-none ${
                                activeMobilePageIndex === 0
                                    ? 'opacity-30 cursor-not-allowed text-slate-400'
                                    : 'text-emerald-700 hover:bg-emerald-50 active:scale-95 bg-emerald-50/70'
                            }`}
                        >
                            <svg className="w-3.5 h-3.5 rtl:rotate-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                            </svg>
                            <span>السابقة</span>
                        </button>

                        {/* Page Tabs */}
                        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                            {pagesData.map((pd, idx) => (
                                <button
                                    key={pd.page}
                                    type="button"
                                    onClick={() => setActiveMobilePageIndex(idx)}
                                    className={`px-3 py-1 text-xs font-black rounded-lg transition-all ${
                                        activeMobilePageIndex === idx
                                            ? 'bg-emerald-600 text-white shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    صفحة {pd.page}
                                </button>
                            ))}
                        </div>

                        {/* Next Page Arrow (RTL Left) */}
                        <button
                            type="button"
                            onClick={() => setActiveMobilePageIndex(prev => Math.min(pagesData.length - 1, prev + 1))}
                            disabled={activeMobilePageIndex === pagesData.length - 1}
                            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all select-none ${
                                activeMobilePageIndex === pagesData.length - 1
                                    ? 'opacity-30 cursor-not-allowed text-slate-400'
                                    : 'text-emerald-700 hover:bg-emerald-50 active:scale-95 bg-emerald-50/70'
                            }`}
                        >
                            <span>التالية</span>
                            <svg className="w-3.5 h-3.5 rtl:rotate-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
                            </svg>
                        </button>
                    </div>
                )}

                {/* The Mobile Active Page at Full Width */}
                {pagesData[activeMobilePageIndex] && (
                    <div 
                        onTouchStart={handleTouchStart}
                        onTouchEnd={handleTouchEnd}
                        className="w-full aspect-[1/1.55] bg-white shadow-md rounded-2xl overflow-hidden shrink-0 border border-slate-100 touch-pan-y"
                    >
                        <SinglePageView 
                            pageData={pagesData[activeMobilePageIndex].data} 
                            pageNum={pagesData[activeMobilePageIndex].page} 
                            dynamicRange={dynamicRange}
                            isDarkMode={false} 
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
