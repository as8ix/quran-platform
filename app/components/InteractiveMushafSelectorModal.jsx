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
  "نوح", "الجن", "المزمل", "المدثر"
];

function SelectorPageView({ pageData, pageNum, isDarkMode, onClick, isSelected, selectionType }) {
    if (!pageData) return <div className="flex-1 w-full max-w-[500px] bg-slate-50 dark:bg-slate-900 rounded-lg animate-pulse" />;
    
    const fontName = `QPC-V2-P${pageNum}`;
    
    // Selection styling
    let borderClass = "border-transparent";
    let bgClass = isDarkMode ? "bg-[#1A1A1A]" : "bg-[#fdfbf7]";
    
    if (isSelected) {
        if (selectionType === 'from') {
            borderClass = "border-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.4)]";
            bgClass = isDarkMode ? "bg-indigo-900/30" : "bg-indigo-50";
        } else if (selectionType === 'to') {
            borderClass = "border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.4)]";
            bgClass = isDarkMode ? "bg-emerald-900/30" : "bg-emerald-50";
        } else if (selectionType === 'range') {
            borderClass = "border-indigo-300 dark:border-indigo-600";
            bgClass = isDarkMode ? "bg-indigo-900/20" : "bg-indigo-100";
        }
    }

    return (
        <div 
            onClick={() => onClick(pageNum)}
            className={`flex-1 flex flex-col justify-between py-1 my-auto max-h-full max-w-[500px] w-full px-2 sm:px-4 select-none lg:[zoom:0.75] xl:[zoom:0.85] rounded-xl border-2 cursor-pointer transition-all hover:scale-[1.01] ${borderClass} ${bgClass}`}
        >
            <div className={`flex justify-between items-center text-[9px] sm:text-[11px] font-bold pb-1 mb-0.5 shrink-0 border-b ${isDarkMode ? 'text-[#a38d68] border-[#2A2A2A]' : 'text-[#8c7853] border-[#f4efe4]'}`}>
                <div>سورة {pageData.surahNames?.join(' - ') || ''}</div>
                <div>الجزء {pageData.juz || 1}</div>
            </div>

            <div className="flex-1 flex flex-col justify-between py-0 h-full min-h-0 space-y-0">
                {pageData.lines?.map((line, idx) => {
                    if (line.lineType === 'surah_name') {
                        const surahNum = line.surahNumber || (pageData.surahNumber ? pageData.surahNumber : 1);
                        const surahLigature = `surah${String(surahNum).padStart(3, '0')}`;
                        const surahNameArabic = line.surahName || SURAH_NAMES[surahNum - 1] || '';

                        return (
                            <div key={idx} className={`my-1 py-1 px-3 text-center rounded-xl border shrink-0 flex items-center justify-center ${isDarkMode ? 'bg-[#1A1A1A] border-[#2A2A2A] text-[#a38d68]' : 'bg-[#f4efe4]/50 border-transparent text-[#2d2210]'}`}>
                                <span style={{ fontFamily: 'QPC-Surah-Name-V2, serif', fontSize: 'clamp(1.5rem, 4vw, 2.8rem)', lineHeight: '1.1' }} title={`سورة ${surahNameArabic}`}>
                                    {surahLigature}
                                </span>
                            </div>
                        );
                    }

                    if (line.lineType === 'basmallah') {
                        return (
                            <div key={idx} className={`text-center py-0.5 my-0.5 shrink-0 flex items-center justify-center ${isDarkMode ? 'text-[#E8E0D5]' : 'text-[#2d2210]'}`} style={{ fontFamily: 'QPC-Common, serif', fontSize: 'clamp(1rem, 2.5vw, 1.8rem)', lineHeight: '1.1' }}>
                                &#xFDFD;
                            </div>
                        );
                    }

                    return (
                        <div key={idx} className={`w-full flex-1 flex items-center px-0.5 my-0 ${isDarkMode ? 'text-[#E8E0D5]' : 'text-slate-900'} whitespace-nowrap ${line.isCentered ? 'justify-center gap-1' : 'justify-between'}`}
                            style={{ fontFamily: fontName, fontSize: 'clamp(0.9rem, 2.2vw, 1.6rem)', direction: 'rtl', lineHeight: '1.35', wordSpacing: '-0.5px' }}>
                            {line.words?.map(word => {
                                const isEndSymbol = Boolean(word.isEndSymbol);
                                return (
                                    <span key={word.id} className={`inline-block px-[0.5px] py-0.5 ${isEndSymbol ? (isDarkMode ? 'text-[#a38d68]' : 'text-[#8c7853]') : ''}`}>
                                        {word.text}
                                    </span>
                                );
                            })}
                        </div>
                    );
                })}
            </div>

            <div className={`pt-1 border-t mt-0.5 flex justify-between items-center text-[9px] shrink-0 ${isDarkMode ? 'border-[#2A2A2A] text-[#a38d68]' : 'border-[#f4efe4] text-[#8c7853]'}`}>
                <div>الحزب {pageData.hizb || 1}</div>
                <div className="font-bold">صفحة {pageNum}</div>
            </div>
        </div>
    );
}

export default function InteractiveMushafSelectorModal({
    isOpen,
    onClose,
    onSelectPages, // (fromSurahId, fromAyah, toSurahId, toAyah, fromPage, toPage) => void
    initialFromPage = null,
    initialToPage = null
}) {
    const [allPagesCache, setAllPagesCache] = useState(null);
    const [isDarkMode, setIsDarkMode] = useState(false);
    
    // Spread index (0 = pages 1 & 2, 1 = pages 3 & 4, etc.)
    const [spreadIndex, setSpreadIndex] = useState(0);
    
    const [fromPage, setFromPage] = useState(initialFromPage);
    const [toPage, setToPage] = useState(initialToPage);
    
    useEffect(() => {
        if (isOpen) {
            setFromPage(initialFromPage);
            setToPage(initialToPage);
            if (initialFromPage) {
                setSpreadIndex(Math.floor((initialFromPage - 1) / 2));
            } else {
                setSpreadIndex(0);
            }
        }
    }, [isOpen, initialFromPage, initialToPage]);

    // Fetch pages
    useEffect(() => {
        if (!isOpen) return;
        if (!allPagesCache) {
            const loadAllPages = async () => {
                try {
                    const res = await fetch('/api/mushaf/all-pages');
                    if (res.ok) {
                        const data = await res.json();
                        if (data.pages) setAllPagesCache(data.pages);
                    }
                } catch (e) {
                    console.error("Failed to load all pages:", e);
                }
            };
            loadAllPages();
        }
    }, [isOpen, allPagesCache]);

    // Inject fonts
    useEffect(() => {
        if (!isOpen) return;
        let nastaleeqTag = document.getElementById('font-style-nastaleeq');
        if (!nastaleeqTag) {
            nastaleeqTag = document.createElement('style');
            nastaleeqTag.id = 'font-style-nastaleeq';
            nastaleeqTag.innerHTML = `@font-face { font-family: 'KFGQPCNastaleeq'; src: url('/fonts/qpc-v2/KFGQPCNastaleeq-Regular.ttf') format('truetype'); font-display: swap; }`;
            document.head.appendChild(nastaleeqTag);
        }
        let surahNameFontTag = document.getElementById('font-style-surah-name-v2');
        if (!surahNameFontTag) {
            surahNameFontTag = document.createElement('style');
            surahNameFontTag.id = 'font-style-surah-name-v2';
            surahNameFontTag.innerHTML = `@font-face { font-family: 'QPC-Surah-Name-V2'; src: url('/fonts/qpc-v2/surah-name-v2.woff2') format('woff2'); font-display: swap; }`;
            document.head.appendChild(surahNameFontTag);
        }
    }, [isOpen]);

    // Inject page-specific fonts
    useEffect(() => {
        if (!isOpen) return;
        const rightPageNum = spreadIndex * 2 + 1;
        const leftPageNum = spreadIndex * 2 + 2;
        
        [rightPageNum, leftPageNum].forEach(pageNum => {
            if (pageNum > 604) return;
            const fontId = `font-style-page-${pageNum}`;
            if (!document.getElementById(fontId)) {
                const style = document.createElement('style');
                style.id = fontId;
                style.innerHTML = `@font-face { font-family: 'QPC-V2-P${pageNum}'; src: url('/fonts/qpc-v2/p${pageNum}.ttf') format('truetype'); font-display: swap; }`;
                document.head.appendChild(style);
            }
        });
    }, [isOpen, spreadIndex]);

    if (!isOpen) return null;

    const rightPageNum = spreadIndex * 2 + 1;
    const leftPageNum = spreadIndex * 2 + 2 <= 604 ? spreadIndex * 2 + 2 : null;

    const rightPageData = allPagesCache ? (allPagesCache[rightPageNum] || allPagesCache[String(rightPageNum)]) : null;
    const leftPageData = leftPageNum && allPagesCache ? (allPagesCache[leftPageNum] || allPagesCache[String(leftPageNum)]) : null;

    const handlePageClick = (pageNum) => {
        if (!fromPage) {
            setFromPage(pageNum);
        } else if (!toPage) {
            if (pageNum < fromPage) {
                setToPage(fromPage);
                setFromPage(pageNum);
            } else {
                setToPage(pageNum);
            }
        } else {
            setFromPage(pageNum);
            setToPage(null);
        }
    };

    const handleConfirm = () => {
        if (!fromPage || !toPage || !allPagesCache) return;
        
        const fData = allPagesCache[fromPage] || allPagesCache[String(fromPage)];
        const tData = allPagesCache[toPage] || allPagesCache[String(toPage)];
        
        if (!fData || !tData) return;
        
        let fromSurahId = null, fromAyah = null;
        for (const line of fData.lines) {
            if (line.words && line.words.length > 0) {
                const firstWord = line.words.find(w => w.surah && w.ayah);
                if (firstWord) {
                    fromSurahId = firstWord.surah;
                    fromAyah = firstWord.ayah;
                    break;
                }
            }
        }

        let toSurahId = null, toAyah = null;
        for (let i = tData.lines.length - 1; i >= 0; i--) {
            const line = tData.lines[i];
            if (line.words && line.words.length > 0) {
                const lastWord = [...line.words].reverse().find(w => w.surah && w.ayah && !w.isEndSymbol);
                if (lastWord) {
                    toSurahId = lastWord.surah;
                    toAyah = lastWord.ayah;
                    break;
                }
            }
        }
        
        onSelectPages(fromSurahId, fromAyah, toSurahId, toAyah, fromPage, toPage);
        onClose();
    };

    const getSelectionType = (pageNum) => {
        if (pageNum === fromPage) return 'from';
        if (pageNum === toPage) return 'to';
        if (fromPage && toPage) {
            const minP = Math.min(fromPage, toPage);
            const maxP = Math.max(fromPage, toPage);
            if (pageNum > minP && pageNum < maxP) return 'range';
        }
        return null;
    };

    return (
        <div className="fixed inset-0 z-[100] flex flex-col bg-black/60 backdrop-blur-sm sm:p-4">
            <div className={`flex items-center justify-between p-4 sm:rounded-t-2xl shrink-0 ${isDarkMode ? 'bg-[#111111] text-white' : 'bg-white text-slate-800'}`}>
                <div className="flex items-center gap-3">
                    <button onClick={onClose} className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                        ✕
                    </button>
                    <div>
                        <h2 className="font-black text-lg">تحديد صفحات المراجعة</h2>
                        <p className="text-xs text-slate-500 font-bold">
                            {!fromPage ? '١. انقر على صفحة البداية' : !toPage ? '٢. انقر على صفحة النهاية' : 'اضغط اعتماد لحفظ النطاق'}
                        </p>
                    </div>
                </div>
                
                <div className="flex items-center gap-3">
                    <button onClick={() => setIsDarkMode(!isDarkMode)} className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                        {isDarkMode ? '☀️' : '🌙'}
                    </button>
                    <button 
                        onClick={handleConfirm}
                        disabled={!fromPage || !toPage}
                        className="px-6 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                        اعتماد
                    </button>
                </div>
            </div>

            <div className={`flex-1 flex flex-col relative overflow-hidden sm:rounded-b-2xl ${isDarkMode ? 'bg-[#0a0a0a]' : 'bg-[#e5dfd5]'}`}>
                <div className="flex-1 flex items-center justify-center p-2 sm:p-6 md:p-8">
                    <div className="flex flex-row w-full h-full max-w-5xl justify-center gap-2 sm:gap-4 md:gap-8 transition-transform duration-300">
                        <div className="flex-1 flex justify-end h-full">
                            <SelectorPageView 
                                pageData={rightPageData} 
                                pageNum={rightPageNum} 
                                isDarkMode={isDarkMode} 
                                onClick={handlePageClick}
                                isSelected={!!getSelectionType(rightPageNum)}
                                selectionType={getSelectionType(rightPageNum)}
                            />
                        </div>
                        
                        <div className="hidden md:block w-1 rounded-full bg-black/10 dark:bg-white/10 shrink-0 shadow-inner" />

                        <div className="flex-1 flex justify-start h-full">
                            {leftPageNum ? (
                                <SelectorPageView 
                                    pageData={leftPageData} 
                                    pageNum={leftPageNum} 
                                    isDarkMode={isDarkMode} 
                                    onClick={handlePageClick}
                                    isSelected={!!getSelectionType(leftPageNum)}
                                    selectionType={getSelectionType(leftPageNum)}
                                />
                            ) : (
                                <div className="flex-1 max-w-[500px]" />
                            )}
                        </div>
                    </div>
                </div>

                <div className={`p-4 flex items-center justify-center gap-4 shrink-0 border-t ${isDarkMode ? 'border-white/10 bg-[#111111]' : 'border-black/5 bg-white'}`}>
                    <button 
                        onClick={() => setSpreadIndex(s => Math.max(0, s - 1))}
                        disabled={spreadIndex <= 0}
                        className="w-12 h-12 flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                    </button>
                    
                    <div className="font-bold text-sm bg-slate-100 dark:bg-slate-800 px-6 py-2 rounded-full text-slate-800 dark:text-white">
                        {rightPageNum} - {leftPageNum || 604}
                    </div>

                    <button 
                        onClick={() => setSpreadIndex(s => Math.min(Math.floor((604 - 1) / 2), s + 1))}
                        disabled={spreadIndex >= Math.floor(604 / 2)}
                        className="w-12 h-12 flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                    </button>
                </div>
            </div>
        </div>
    );
}
