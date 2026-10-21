'use client';

import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { formatHijri } from '../utils/dateUtils';

export default function MoeenExamCertificate({ exam, isPrintOnly = false }) {
    if (!exam) return null;

    const studentName = exam.student?.name || 'اسم الطالب';
    const halaqaName = exam.student?.halaqa?.name ? `حلقة ${exam.student.halaqa.name}` : 'حلقة التحفيظ';
    const mosqueName = exam.student?.halaqa?.mosque?.name ? `مسجد ${exam.student.halaqa.mosque.name}` : 'المسجد';
    const branchName = exam.branchName || exam.branch?.name || 'الفرع القرآني';
    const examinerName = exam.examiner?.name || 'معلم الحلقة';
    const score = Number((exam.finalScore ?? 0).toFixed(2));

    // Determine Grade Description
    const getGradeText = (sc) => {
        if (sc >= 95) return 'مُمْتَازٌ مُرْتَفِعٌ';
        if (sc >= 90) return 'مُمْتَازٌ';
        if (sc >= 80) return 'جَيِّدٌ جِدّاً';
        if (sc >= 70) return 'جَيِّدٌ';
        if (sc >= 60) return 'مَقْبُولٌ';
        return 'مُجْتَازٌ';
    };
    const gradeText = getGradeText(score);

    // Dates
    const examDateObj = exam.examDate ? new Date(exam.examDate) : new Date(exam.createdAt || Date.now());
    const issueDateObj = exam.updatedAt ? new Date(exam.updatedAt) : new Date();

    const examDateHijri = formatHijri(examDateObj, 'numeric');
    const issueDateHijri = formatHijri(issueDateObj, 'numeric');

    const certRefNumber = `MOEEN-${String(exam.id).padStart(6, '0')}`;
    const verifyUrl = typeof window !== 'undefined'
        ? `${window.location.origin}/verify/exam/${exam.id}`
        : `https://mue3n.com/verify/exam/${exam.id}`;

    return (
        <div
            id="moeen-printable-certificate"
            className="relative w-full max-w-[1100px] mx-auto select-none overflow-hidden print:m-0 print:p-0 print:max-w-none print:w-full print:h-screen"
            style={{
                aspectRatio: '1.414 / 1', // A4 Landscape ratio
                background: 'linear-gradient(135deg, #fffdf8 0%, #faf5ea 50%, #fffbf2 100%)',
                color: '#1e293b',
                fontFamily: "'Amiri', 'Tajawal', serif",
                direction: 'rtl',
                boxShadow: isPrintOnly ? 'none' : '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                border: '1px solid #e8dbbe',
            }}
        >
            {/* Background Subtle Islamic Geometric Watermark */}
            <div
                className="absolute inset-0 pointer-events-none opacity-[0.035] bg-repeat"
                style={{
                    backgroundImage: 'url(/images/islamic-pattern.svg)',
                    backgroundSize: '120px 120px',
                }}
            />

            {/* Outer Golden/Bronze Double Border */}
            <div className="absolute inset-3 md:inset-5 border-[3px] border-[#c49a45] rounded-2xl pointer-events-none" />
            <div className="absolute inset-4 md:inset-7 border border-[#d8b872]/70 rounded-xl pointer-events-none" />

            {/* Four Ornate Corner Accents */}
            <svg className="absolute top-4 right-4 md:top-6 md:right-6 w-12 h-12 md:w-16 md:h-16 text-[#c49a45] pointer-events-none" viewBox="0 0 100 100" fill="currentColor">
                <path d="M0,0 L35,0 C25,10 15,20 15,35 L15,100 L0,100 Z" opacity="0.3"/>
                <path d="M5,5 L40,5 C30,15 20,25 20,40 L20,70 L5,70 Z" fill="#b88930"/>
                <circle cx="28" cy="28" r="6" fill="#8c6519" />
                <path d="M0,25 Q25,25 25,0" stroke="#b88930" strokeWidth="3" fill="none" />
            </svg>
            <svg className="absolute top-4 left-4 md:top-6 md:left-6 w-12 h-12 md:w-16 md:h-16 text-[#c49a45] pointer-events-none -scale-x-100" viewBox="0 0 100 100" fill="currentColor">
                <path d="M0,0 L35,0 C25,10 15,20 15,35 L15,100 L0,100 Z" opacity="0.3"/>
                <path d="M5,5 L40,5 C30,15 20,25 20,40 L20,70 L5,70 Z" fill="#b88930"/>
                <circle cx="28" cy="28" r="6" fill="#8c6519" />
                <path d="M0,25 Q25,25 25,0" stroke="#b88930" strokeWidth="3" fill="none" />
            </svg>
            <svg className="absolute bottom-4 right-4 md:bottom-6 md:right-6 w-12 h-12 md:w-16 md:h-16 text-[#c49a45] pointer-events-none -scale-y-100" viewBox="0 0 100 100" fill="currentColor">
                <path d="M0,0 L35,0 C25,10 15,20 15,35 L15,100 L0,100 Z" opacity="0.3"/>
                <path d="M5,5 L40,5 C30,15 20,25 20,40 L20,70 L5,70 Z" fill="#b88930"/>
                <circle cx="28" cy="28" r="6" fill="#8c6519" />
                <path d="M0,25 Q25,25 25,0" stroke="#b88930" strokeWidth="3" fill="none" />
            </svg>
            <svg className="absolute bottom-4 left-4 md:bottom-6 md:left-6 w-12 h-12 md:w-16 md:h-16 text-[#c49a45] pointer-events-none scale-[-1]" viewBox="0 0 100 100" fill="currentColor">
                <path d="M0,0 L35,0 C25,10 15,20 15,35 L15,100 L0,100 Z" opacity="0.3"/>
                <path d="M5,5 L40,5 C30,15 20,25 20,40 L20,70 L5,70 Z" fill="#b88930"/>
                <circle cx="28" cy="28" r="6" fill="#8c6519" />
                <path d="M0,25 Q25,25 25,0" stroke="#b88930" strokeWidth="3" fill="none" />
            </svg>

            {/* Inner Content Container */}
            <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-8 md:p-12 lg:p-14">

                {/* ===== Header Row ===== */}
                <div className="flex items-center justify-between border-b-2 border-[#d9c491]/60 pb-3 md:pb-4">
                    {/* Right: Moeen Platform Identity */}
                    <div className="flex items-center gap-2.5 sm:gap-3.5">
                        <img src="/logo.svg" alt="شعار منصة مُعِين" className="w-11 h-11 md:w-14 md:h-14 object-contain drop-shadow-xs" />
                        <div>
                            <div className="font-amiri text-lg sm:text-xl md:text-2xl font-black text-[#0f345c] leading-tight">
                                مَنَصَّةُ مُعِين التَّعْلِيمِيَّة
                            </div>
                            <div className="text-[10px] sm:text-xs md:text-sm text-[#8c6b23] font-bold">
                                لإِدَارَةِ حَلَقَاتِ تَحْفِيظِ القُرْآنِ الكَرِيمِ
                            </div>
                        </div>
                    </div>

                    {/* Center: Main Certificate Badge */}
                    <div className="text-center px-2">
                        <div className="font-amiri text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-[#b38428] tracking-wide" style={{ textShadow: '1px 2px 3px rgba(179,132,40,0.2)' }}>
                            شَهَادَةٌ
                        </div>
                        <div className="text-[11px] sm:text-xs md:text-sm font-bold text-[#0f345c] -mt-1 tracking-wider">
                            اجْتِيَازُ اخْتِبَارِ إِتْمَامِ الفَرْعِ
                        </div>
                    </div>

                    {/* Left: Halaqa & Mosque Info */}
                    <div className="text-left leading-tight hidden sm:block">
                        <div className="text-xs md:text-sm font-black text-[#0f345c]">
                            {halaqaName}
                        </div>
                        <div className="text-[11px] md:text-xs text-slate-500 font-bold mt-0.5">
                            {mosqueName}
                        </div>
                        <div className="text-[10px] md:text-xs text-[#b38428] font-bold mt-0.5">
                            المملكة العربية السعودية
                        </div>
                    </div>
                </div>

                {/* ===== Certificate Preamble & Body ===== */}
                <div className="my-auto text-center py-2 sm:py-3 md:py-4 space-y-2 sm:space-y-3 md:space-y-4">
                    {/* Preamble */}
                    <div className="font-amiri text-xs sm:text-sm md:text-base text-slate-700 font-semibold leading-relaxed">
                        الحَمْدُ لِلَّهِ وَالصَّلَاةُ وَالسَّلَامُ عَلَى رَسُولِ اللَّهِ وَعَلَى آلِهِ وَصَحْبِهِ وَمَنْ وَالَاهُ، وَبَعْدُ :
                    </div>

                    {/* Student Name Declaration */}
                    <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-sm sm:text-base md:text-lg text-slate-800">
                        <span className="font-amiri text-[#8c6b23] font-bold">فَإِنَّ مَنَصَّةَ مُعِين تَشْهَدُ بِأَنَّ الطَّالِبَ:</span>
                        <span className="font-amiri text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black text-[#0f345c] px-4 py-0.5 border-b-2 border-[#c49a45] inline-block tracking-wide">
                            {studentName}
                        </span>
                    </div>

                    {/* Halaqa reference (mobile visible) */}
                    <div className="sm:hidden text-xs text-slate-600 font-bold">
                        مِنْ {halaqaName} • {mosqueName}
                    </div>

                    {/* Branch Passed */}
                    <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-sm sm:text-base md:text-lg text-slate-800">
                        <span className="font-amiri font-bold text-slate-700">قَدِ اجْتَازَ بِتَوْفِيقِ اللَّهِ وَمَنِّهِ اخْتِبَارَ الفَرْعِ:</span>
                        <span className="font-amiri text-lg sm:text-xl md:text-2xl font-black text-[#b38428] bg-[#fbf6e9] px-3.5 py-1 rounded-xl border border-[#d9c491]">
                            {branchName}
                        </span>
                    </div>

                    {/* Results Badges: Score, Grade, Date */}
                    <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 md:gap-6 pt-1">
                        {/* Score */}
                        <div className="flex items-center gap-1.5 bg-white/90 px-3.5 py-1 rounded-xl border border-[#e0d3b6] shadow-xs">
                            <span className="text-xs sm:text-sm font-bold text-slate-500 font-amiri">بِمَجْمُوعِ:</span>
                            <span className="text-sm sm:text-base md:text-lg font-black text-emerald-700 font-mono">{score}</span>
                            <span className="text-xs text-slate-400">/ 100</span>
                        </div>

                        {/* Grade */}
                        <div className="flex items-center gap-1.5 bg-white/90 px-3.5 py-1 rounded-xl border border-[#e0d3b6] shadow-xs">
                            <span className="text-xs sm:text-sm font-bold text-slate-500 font-amiri">وَتَقْدِيرِ:</span>
                            <span className="text-sm sm:text-base md:text-lg font-black text-[#0f345c] font-amiri">{gradeText}</span>
                        </div>

                        {/* Exam Date */}
                        <div className="flex items-center gap-1.5 bg-white/90 px-3.5 py-1 rounded-xl border border-[#e0d3b6] shadow-xs">
                            <span className="text-xs sm:text-sm font-bold text-slate-500 font-amiri">بِتَارِيخِ:</span>
                            <span className="text-xs sm:text-sm md:text-base font-black text-slate-800 font-mono">{examDateHijri} هـ</span>
                        </div>
                    </div>

                    {/* Advice & Closing Dua */}
                    <div className="max-w-3xl mx-auto font-amiri text-[11px] sm:text-xs md:text-sm text-slate-600 leading-relaxed pt-1">
                        وَالمَنَصَّةُ إِذْ تَمْنَحُهُ هَذِهِ الشَّهَادَةَ تُبَارِكُ لَهُ وَلِوَالِدَيْهِ هَذَا الإِنْجَازَ المُبَارَكَ، وَتُوصِيهِ بِتَقْوَى اللَّهِ فِي السِّرِّ وَالعَلَنِ، وَدَوَامِ حِفْظِ كِتَابِهِ الكَرِيمِ وَتَعَاهُدِهِ وَالعَمَلِ بِمَا فِيهِ.
                    </div>
                    <div className="font-amiri text-[10px] sm:text-xs md:text-xs text-slate-500">
                        وَصَلَّى اللَّهُ وَسَلَّمَ عَلَى نَبِيِّنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ، وَالحَمْدُ لِلَّهِ رَبِّ العَالَمِينَ.
                    </div>
                </div>

                {/* ===== Footer: Electronic Verification, QR & Official Stamp ===== */}
                <div className="border-t-2 border-[#d9c491]/60 pt-3 md:pt-4">
                    <div className="grid grid-cols-3 items-center gap-2 text-center md:text-right">

                        {/* Column 1: Examiner Teacher Signature */}
                        <div className="flex flex-col items-center sm:items-start text-center sm:text-right">
                            <div className="text-xs sm:text-sm font-bold text-slate-500 font-amiri">
                                مُعَلِّمُ الحَلَقَةِ وَالمُمْتَحِنُ:
                            </div>
                            <div className="font-amiri text-sm sm:text-base md:text-lg font-black text-[#0f345c] mt-0.5">
                                أ. {examinerName}
                            </div>
                            {/* Electronic Signature Line */}
                            <div className="font-amiri italic text-xs text-[#8c6b23] mt-1 font-bold">
                                معتمد إلكترونياً ✓
                            </div>
                        </div>

                        {/* Column 2: Official Moeen Blue Stamp & QR Code */}
                        <div className="flex items-center justify-center gap-3 md:gap-5">
                            {/* Official Round Stamp */}
                            <div
                                className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 rounded-full border-2 border-dashed border-[#1d4ed8] p-1 flex items-center justify-center shrink-0 rotate-[-8deg] shadow-xs"
                                style={{
                                    background: 'radial-gradient(circle, rgba(239,246,255,0.7) 0%, rgba(219,234,254,0.4) 100%)',
                                    color: '#1d4ed8'
                                }}
                            >
                                <div className="w-full h-full rounded-full border border-[#1d4ed8] flex flex-col items-center justify-center text-center p-0.5 leading-none">
                                    <div className="text-[7px] sm:text-[9px] md:text-[10px] font-black tracking-tighter">مَنَصَّةُ مُعِين</div>
                                    <div className="text-[6px] sm:text-[7px] md:text-[8px] font-bold text-sky-800 my-0.5">★ معتمد إلكترونياً ★</div>
                                    <div className="text-[8px] sm:text-[10px] md:text-[12px]">📖</div>
                                    <div className="text-[6px] sm:text-[7px] md:text-[8px] font-mono font-bold mt-0.5">EXAM-{exam.id}</div>
                                </div>
                            </div>

                            {/* Verification QR Code */}
                            <div className="flex flex-col items-center">
                                <div className="p-1.5 bg-white rounded-lg border border-[#d9c491] shadow-xs">
                                    <QRCodeSVG
                                        value={verifyUrl}
                                        size={58}
                                        level="M"
                                        includeMargin={false}
                                    />
                                </div>
                                <span className="text-[8px] sm:text-[9px] text-slate-500 font-bold mt-1 font-mono">
                                    امسح للتحقق
                                </span>
                            </div>
                        </div>

                        {/* Column 3: Registration Data & Issue Date */}
                        <div className="text-left sm:text-left leading-relaxed">
                            <div className="text-[10px] sm:text-xs md:text-sm text-slate-600">
                                <span className="font-bold text-slate-400 font-amiri">حُرِّرَتْ فِي / </span>
                                <span className="font-mono font-bold text-slate-800">{issueDateHijri} هـ</span>
                            </div>
                            <div className="text-[10px] sm:text-xs md:text-sm text-slate-600 mt-0.5">
                                <span className="font-bold text-slate-400 font-amiri">سُجِّلَتْ بِرَقْمِ / </span>
                                <span className="font-mono font-bold text-[#b38428]">{certRefNumber}</span>
                            </div>
                            <div className="text-[9px] sm:text-[10px] md:text-xs text-emerald-700 font-bold mt-1">
                                أُصْدِرَتْ هَذِهِ الشَّهَادَةُ إِلِكْتْرُونِيّاً عَبْرَ مَنَصَّةِ مُعِين
                            </div>
                        </div>
                    </div>

                    {/* Disclaimer Line */}
                    <div className="text-center text-[9px] sm:text-[10px] text-slate-400 font-bold mt-2 border-t border-slate-200/50 pt-1">
                        أَيُّ كَشْطٍ أَوْ تَعْدِيلٍ فِي هَذِهِ الشَّهَادَةِ يَلْغِيهَا • لِلْتَّحَقُّقِ مِنْ صِحَّةِ الشَّهَادَةِ يُمْكِنُ مَسْحُ رَمْزِ الاسْتِجَابَةِ السَّرِيعَةِ (QR) أَعْلَاهُ
                    </div>
                </div>

            </div>
        </div>
    );
}
