'use client';
import { useState, useEffect } from 'react';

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
                        
                        return (
                            <div 
                                key={`l-${lIdx}`} 
                                className={`my-1 py-1 px-3 text-center rounded-xl border shrink-0 flex items-center justify-center transition-all ${isDarkMode ? 'bg-[#1A1A1A] border-[#2A2A2A] text-[#a38d68] opacity-80' : 'bg-[#f4efe4]/30 border-transparent text-[#2d2210]/60 opacity-60'}`}
                            >
                                <span 
                                    style={{ 
                                        fontFamily: 'QPC-Surah-Name-V2, serif',
                                        fontSize: 'clamp(1.5rem, 2.1vw, 2.25rem)',
                                        lineHeight: '1.1'
                                    }}
                                    title={`سورة ${surahNameArabic}`}
                                >
                                    {surahLigature}
                                </span>
                            </div>
                        );
                    }

                    if (line.lineType === 'basmallah') {
                        return (
                            <div 
                                key={`l-${lIdx}`} 
                                className={`text-center py-0.5 my-0.5 shrink-0 select-none flex items-center justify-center transition-all ${isDarkMode ? 'text-[#E8E0D5]/40 opacity-60' : 'text-[#2d2210]/40 opacity-60'}`}
                                style={{ 
                                    fontFamily: 'QPC-Common, serif',
                                    fontSize: 'clamp(0.9rem, 1.2vw, 1.3rem)',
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
    endAyah,
    isDarkMode = false
}) {
    const [pagesData, setPagesData] = useState([]);
    const [loading, setLoading] = useState(true);

    const dynamicRange = {
        fromSurah: startSurah,
        fromAyah: startAyah,
        toSurah: endSurah,
        toAyah: endAyah,
        fromPage: startPage,
        toPage: endPage
    };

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

    if (loading) {
        return (
            <div className="w-full h-full min-h-[400px] flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin"></div>
            </div>
        );
    }

    return (
        <div className="w-full flex flex-nowrap items-start justify-center gap-3 sm:gap-5 rounded-2xl overflow-x-auto py-1 custom-scrollbar">
            {pagesData.map(pd => (
                <div 
                    key={pd.page} 
                    className="w-full max-w-[300px] sm:max-w-[340px] md:max-w-[380px] xl:max-w-[420px] aspect-[1/1.55] bg-white shadow-md rounded-xl overflow-hidden shrink-0 border border-slate-100 dark:border-slate-800"
                >
                    <SinglePageView 
                        pageData={pd.data} 
                        pageNum={pd.page} 
                        dynamicRange={dynamicRange}
                        isDarkMode={isDarkMode} 
                    />
                </div>
            ))}
        </div>
    );
}
