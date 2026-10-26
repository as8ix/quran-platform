// constants for khayrukum branches and logic to determine eligibility

export const KHAYRUKUM_BRANCHES = [
    { number: 1,  label: 'الفرع الأول',        parts: 'جزء واحد',            juzRequired: 1,  endSurah: 'النبأ (78)',       endSurahId: 78 },
    { number: 2,  label: 'الفرع الثاني',       parts: 'جزءان',               juzRequired: 2,  endSurah: 'الملك (67)',       endSurahId: 67 },
    { number: 3,  label: 'الفرع الثالث',       parts: 'ثلاثة أجزاء',         juzRequired: 3,  endSurah: 'المجادلة (58)',    endSurahId: 58 },
    { number: 4,  label: 'الفرع الرابع',       parts: 'خمسة أجزاء',          juzRequired: 5,  endSurah: 'الأحقاف (46)',    endSurahId: 46 },
    { number: 5,  label: 'الفرع الخامس',       parts: 'ثمانية أجزاء',        juzRequired: 8,  endSurah: 'يس (36)',          endSurahId: 36 },
    { number: 6,  label: 'الفرع السادس',       parts: 'عشرة أجزاء',          juzRequired: 10, endSurah: 'الروم (30)',       endSurahId: 30 },
    { number: 7,  label: 'الفرع السابع',       parts: 'ثلاثة عشر جزءاً',    juzRequired: 13, endSurah: 'المؤمنون (23)',    endSurahId: 23 },
    { number: 8,  label: 'الفرع الثامن',       parts: 'خمسة عشر جزءاً',     juzRequired: 15, endSurah: 'مريم (19)',        endSurahId: 19 },
    { number: 9,  label: 'الفرع التاسع',       parts: 'عشرون جزءاً',         juzRequired: 20, endSurah: 'يونس (10)',        endSurahId: 10 },
    { number: 10, label: 'الفرع العاشر',       parts: 'خمسة وعشرون جزءاً',  juzRequired: 25, endSurah: 'المائدة (5)',      endSurahId: 5 },
    { number: 11, label: 'الفرع الحادي عشر',  parts: 'القرآن كاملاً',        juzRequired: 30, endSurah: 'الفاتحة (1)',      endSurahId: 1 },
];

/**
 * Returns the highest branch a student is eligible for based on their juz count
 * @param {number} juzCount - The number of juz the student has memorized
 * @returns {object|null} - The branch object or null if not eligible for any
 */
export const getHighestEligibleBranch = (juzCount) => {
    if (typeof juzCount !== 'number' || juzCount < 1) return null;
    
    // Sort descending to find highest first
    const sortedBranches = [...KHAYRUKUM_BRANCHES].sort((a, b) => b.juzRequired - a.juzRequired);
    return sortedBranches.find(branch => juzCount >= branch.juzRequired) || null;
};

/**
 * Returns the branches a student is fully eligible for but hasn't earned yet.
 * @param {number} juzCount - The student's total juz count
 * @param {number} currentSurahId - Current surah ID the student is memorizing
 * @param {Array} certificates - Array of certificate objects {branchNumber: number}
 * @returns {Array} - Array of branch objects
 */
export const getPendingEligibleBranches = (juzCount, currentSurahId, certificates = []) => {
    const earnedBranchNumbers = certificates.map(cert => parseInt(cert.branchNumber));
    
    let effectiveJuz = typeof juzCount === 'number' ? juzCount : 0;
    if (currentSurahId) {
        if (currentSurahId <= 1 && effectiveJuz < 30) effectiveJuz = 30;
        else if (currentSurahId <= 4 && effectiveJuz < 25) effectiveJuz = 25; // Reaching An-Nisaa means Al-Ma'idah is completed
    }
    
    return KHAYRUKUM_BRANCHES.filter(branch => {
        const hasJuz = effectiveJuz >= branch.juzRequired;
        // Since memorization goes from 114 to 1, reaching past the branch means currentSurahId < endSurahId
        // Exception: Branch 11 (Whole Quran) where endSurahId is 1, and there is no surah < 1.
        const hasPassedSurah = currentSurahId ? 
            (branch.number === 11 && effectiveJuz >= 30 ? true : currentSurahId < branch.endSurahId) 
            : true;
        
        return hasJuz && hasPassedSurah && !earnedBranchNumbers.includes(branch.number);
    });
};

/**
 * Returns the next branch the student is very close to completing (within 1-2 surahs)
 * @param {number} currentSurahId - Current surah ID the student is memorizing
 * @param {Array} certificates - Array of certificate objects {branchNumber: number}
 * @returns {object|null} - The branch object or null
 */
export const getAlmostEligibleBranch = (currentSurahId, certificates = []) => {
    if (!currentSurahId) return null;
    
    const earnedBranchNumbers = certificates.map(cert => parseInt(cert.branchNumber));
    
    // Find the first branch they haven't earned yet
    const nextUnearnedBranch = KHAYRUKUM_BRANCHES.find(b => !earnedBranchNumbers.includes(b.number));
    
    if (!nextUnearnedBranch) return null;

    // Check if the student is currently memorizing the endSurah of that branch,
    // OR the surah exactly preceding it (e.g., endSurahId + 1 because they memorize backwards from 114 to 1)
    if (currentSurahId === nextUnearnedBranch.endSurahId || currentSurahId === nextUnearnedBranch.endSurahId + 1) {
        return nextUnearnedBranch;
    }
    
    return null;
};

/**
 * Returns scoring configuration for a given branch based on official Khayrukum rules
 * @param {string|number} branchNameOrNumber
 * @returns {{ hifzWeight: number, tajweedAppWeight: number, tajweedTheoWeight: number, voiceWeight: number, readingPool: number }}
 */
export const getBranchScoringWeights = (branchNameOrNumber) => {
    let num = typeof branchNameOrNumber === 'number' ? branchNameOrNumber : null;
    if (!num && typeof branchNameOrNumber === 'string') {
        const found = KHAYRUKUM_BRANCHES.find(b => 
            branchNameOrNumber.includes(b.label) || 
            branchNameOrNumber.includes(b.parts)
        );
        if (found) num = found.number;
        else if (branchNameOrNumber.includes('الأول') || branchNameOrNumber.includes('واحد')) num = 1;
        else if (branchNameOrNumber.includes('الثاني') || branchNameOrNumber.includes('جزآن') || branchNameOrNumber.includes('جزءان')) num = 2;
        else if (branchNameOrNumber.includes('الثالث')) num = 3;
        else if (branchNameOrNumber.includes('الرابع')) num = 4;
        else if (branchNameOrNumber.includes('الخامس')) num = 5;
        else if (branchNameOrNumber.includes('السادس')) num = 6;
        else if (branchNameOrNumber.includes('السابع')) num = 7;
        else if (branchNameOrNumber.includes('الثامن')) num = 8;
        else if (branchNameOrNumber.includes('التاسع')) num = 9;
        else if (branchNameOrNumber.includes('العاشر')) num = 10;
        else if (branchNameOrNumber.includes('الحادي عشر') || branchNameOrNumber.includes('كامل')) num = 11;
    }

    if (num === 1 || num === 2) {
        return { hifzWeight: 80, tajweedAppWeight: 20, tajweedTheoWeight: 0, voiceWeight: 0, readingPool: 100 };
    }
    if (num >= 3 && num <= 5) {
        return { hifzWeight: 80, tajweedAppWeight: 15, tajweedTheoWeight: 5, voiceWeight: 0, readingPool: 95 };
    }
    if (num >= 6) {
        return { hifzWeight: 75, tajweedAppWeight: 15, tajweedTheoWeight: 5, voiceWeight: 5, readingPool: 90 };
    }
    return { hifzWeight: 80, tajweedAppWeight: 20, tajweedTheoWeight: 0, voiceWeight: 0, readingPool: 100 };
};

/**
 * Calculates per-question max scores dynamically based on actual question count
 * @param {object} exam
 * @param {number} questionsCount
 */
export const calculateQuestionScores = (exam, questionsCount = null) => {
    const totalQ = questionsCount || exam?.questions?.length || exam?.questionsCount || 1;
    const weights = getBranchScoringWeights(exam?.branchName || exam?.branch?.name);
    
    const hifzWeight = exam?.hifzScoreWeight ?? weights.hifzWeight;
    const tajweedAppWeight = exam?.tajweedAppWeight ?? weights.tajweedAppWeight;
    const readingPool = hifzWeight + tajweedAppWeight;

    const rawQuestionScore = readingPool / totalQ;
    const questionScore = Number((readingPool / totalQ).toFixed(2));
    const hifzMax = Number((hifzWeight / totalQ).toFixed(2));
    const tajweedMax = Number((tajweedAppWeight / totalQ).toFixed(2));

    return {
        totalQuestions: totalQ,
        readingPool,
        rawQuestionScore,
        questionScore, // E.g. 20, 19, 11.88, 9, 6, 3 (or dynamically calculated if count changed)
        hifzMax,
        tajweedMax
    };
};
