import { quranData } from '../data/quranData';
import { pageAyahMap } from '../data/pageAyahMap';

export const normalizeSurahName = (name) => {
    if (!name) return '';
    return name.replace('سورة ', '').trim();
};

export const getPageForAyah = (surahId, ayahNum) => {
    if (!surahId || ayahNum === '' || ayahNum === undefined || isNaN(Number(ayahNum))) return null;
    const sId = Number(surahId);
    const aNum = Number(ayahNum);
    const surahObj = quranData.find(s => s.id === sId);
    if (!surahObj) return 1;

    const maxPage = Math.min(604, surahObj.startPage + 50);
    for (let i = surahObj.startPage; i <= maxPage; i++) {
        if (!pageAyahMap || !pageAyahMap[i]) continue;
        const sData = pageAyahMap[i][String(sId)];
        if (sData) {
            const start = Number((typeof sData === 'object') ? sData.start : sData);
            const end = Number((typeof sData === 'object') ? sData.end : sData);

            if (aNum >= start && aNum <= end) {
                return i;
            }
        }
    }

    for (const [pageStr, surahsMap] of Object.entries(pageAyahMap || {})) {
        const sData = surahsMap[String(sId)];
        if (!sData) continue;
        const start = Number((typeof sData === 'object') ? sData.start : sData);
        const end = Number((typeof sData === 'object') ? sData.end : sData);
        if (aNum >= start && aNum <= end) {
            return parseInt(pageStr);
        }
    }

    return surahObj.startPage;
};

export const getExactPosition = (surahId, ayahNum, isEnd = false) => {
    if (!surahId || isNaN(surahId) || ayahNum === '' || ayahNum === undefined) return null;
    let p = getPageForAyah(surahId, ayahNum) || 1;

    if (!pageAyahMap || !pageAyahMap[p]) return p;

    let totalAyahsOnPage = 0;
    let ayahsBefore = 0;

    const mapKeys = Object.keys(pageAyahMap[p]).map(Number).sort((a, b) => a - b);

    for (const sId of mapKeys) {
        const sData = pageAyahMap[p][String(sId)];
        const sStart = Number((typeof sData === 'object') ? sData.start : 1);
        const sEnd = Number((typeof sData === 'object') ? sData.end : sData);
        const sWeight = (typeof sData === 'object' && sData.weight) ? sData.weight : (sEnd - sStart + 1);
        
        totalAyahsOnPage += sWeight;

        if (Number(sId) < Number(surahId)) {
            ayahsBefore += sWeight;
        } else if (Number(sId) === Number(surahId)) {
            const ayahCountInS = (sEnd - sStart + 1);
            let effectiveAyah = Number(ayahNum);
            if (effectiveAyah < sStart) effectiveAyah = sStart;
            if (effectiveAyah > sEnd) effectiveAyah = sEnd;

            const progressInSurah = isEnd ? (effectiveAyah - sStart + 1) : (effectiveAyah - sStart);
            const weightedProgress = (progressInSurah / ayahCountInS) * sWeight;
            
            ayahsBefore += weightedProgress;
        }
    }

    const totalWeightOnPage = (pageAyahMap[p] && pageAyahMap[p].totalWeight) || totalAyahsOnPage;
    if (!totalWeightOnPage || totalWeightOnPage === 0) return p;

    const finalPos = p + (ayahsBefore / totalWeightOnPage);
    return isNaN(finalPos) ? p : finalPos;
};

export const getAyahAtPosition = (pos) => {
    if (isNaN(pos) || pos === null) return null;
    let pageNum = Math.floor(pos);
    let fraction = pos - pageNum;
    
    if (fraction < 0.001 && pageNum > 1) {
        pageNum = pageNum - 1;
        fraction = 0.999;
    }

    const pageData = pageAyahMap[String(pageNum)];
    if (!pageData) return null;

    const surahsOnPage = Object.keys(pageData).filter(k => k !== 'totalWeight').map(Number).sort((a, b) => a - b);
    if (surahsOnPage.length === 0) return null;

    const totalWeight = pageData.totalWeight || 15;
    const targetWeight = fraction * totalWeight;

    let accumulatedWeight = 0;
    for (const sid of surahsOnPage) {
        const data = pageData[String(sid)];
        const start = (typeof data === 'object') ? data.start : 1;
        const end = (typeof data === 'object') ? data.end : data;
        const weight = (typeof data === 'object' && data.weight) ? data.weight : (end - start + 1);

        if (targetWeight <= accumulatedWeight + weight) {
            const weightInS = targetWeight - accumulatedWeight;
            const ayahCount = (end - start + 1);
            const ayahOffset = Math.floor((weightInS / weight) * ayahCount);
            return { surahId: sid, ayah: Math.max(start, Math.min(end, start + ayahOffset)) };
        }
        accumulatedWeight += weight;
    }

    const lastSid = surahsOnPage[surahsOnPage.length - 1];
    const lastData = pageData[String(lastSid)];
    return { surahId: lastSid, ayah: (typeof lastData === 'object' ? lastData.end : lastData) };
};

export const getSurahPages = (surahId) => {
    const surah = quranData.find(s => s.id === surahId);
    if (!surah) return [];
    const nextSurah = quranData.find(s => s.id === surahId + 1);
    let endPage = nextSurah ? nextSurah.startPage : 604;
    
    if (pageAyahMap && pageAyahMap[endPage]) {
        if (!pageAyahMap[endPage][surahId]) {
            endPage = endPage - 1;
        }
    }
    const pages = [];
    for (let i = surah.startPage; i <= endPage; i++) pages.push(i);
    return pages;
};

export const resolveSurahObj = (nameOrId) => {
    if (nameOrId === null || nameOrId === undefined || nameOrId === '') return null;
    if (typeof nameOrId === 'number' && !isNaN(nameOrId)) {
        return quranData.find(s => s.id === nameOrId) || null;
    }
    const str = String(nameOrId).trim();
    if (!str) return null;
    if (/^\d+$/.test(str)) {
        return quranData.find(s => s.id === Number(str)) || null;
    }
    const clean = normalizeSurahName(str);
    return quranData.find(s => normalizeSurahName(s.name) === clean) || null;
};

export const calculateHifzPages = (hifzSurahNameOrId, hifzFromPage, hifzToPage, hifzFromAyah, hifzToAyah) => {
    if (!hifzSurahNameOrId || !hifzFromPage || !hifzToPage) return 0;
    const surahObj = resolveSurahObj(hifzSurahNameOrId);
    const fromP = parseInt(hifzFromPage);
    const toP = parseInt(hifzToPage);
    if (isNaN(fromP) || isNaN(toP)) return 0;

    if (!surahObj || !hifzFromAyah || !hifzToAyah) {
        return Math.max(0, Number(toP) - Number(fromP) + 1);
    }

    const startSId = surahObj.id;
    const startA = parseInt(hifzFromAyah) || 1;
    const endA = parseInt(hifzToAyah) || startA;
    const startP = Math.min(fromP, toP);
    const endP = Math.max(fromP, toP);
    const minA = Math.min(startA, endA);
    const maxA = Math.max(startA, endA);

    let hifzDone = 0;
    for (let p = startP; p <= endP; p++) {
        const pageDataObj = pageAyahMap?.[p];
        if (!pageDataObj || !pageDataObj[String(startSId)]) continue;

        const sData = pageDataObj[String(startSId)];
        const sStart = Number((typeof sData === 'object') ? sData.start : sData);
        const sEnd = Number((typeof sData === 'object') ? sData.end : sData);
        const sWeight = (typeof sData === 'object' && sData.weight) ? sData.weight : (sEnd - sStart + 1);

        const actualFrom = Math.max(minA, sStart);
        const actualTo = Math.min(maxA, sEnd);

        if (actualFrom <= actualTo) {
            const recitedCount = (actualTo - actualFrom + 1);
            const totalInS = (sEnd - sStart + 1);
            const baseWeight = (p >= 582) ? 15 : (pageDataObj.totalWeight || Object.values(pageDataObj).reduce((sum, d) => {
                if (typeof d === 'object' && d !== null && 'start' in d && 'end' in d) {
                    return sum + (Number(d.end) - Number(d.start) + 1);
                }
                return sum;
            }, 0) || (sEnd - sStart + 1));

            const surahShareOfPage = (sWeight / baseWeight);
            hifzDone += (recitedCount / totalInS) * surahShareOfPage;
        }
    }
    return Number(hifzDone.toFixed(1));
};

export const calculateRangePages = (fromSurahNameOrId, fromAyah, toSurahNameOrId, toAyah) => {
    if (!fromSurahNameOrId) return 0;
    const fObj = resolveSurahObj(fromSurahNameOrId);
    const tObj = resolveSurahObj(toSurahNameOrId || fromSurahNameOrId);
    if (!fObj || !tObj) return 0;

    const fA = Number(fromAyah) || 1;
    const rawTo = Number(toAyah);
    const tA = (rawTo === 999 || toAyah === null || toAyah === undefined || toAyah === '' || isNaN(rawTo))
        ? tObj.ayahs
        : rawTo;

    const startPos = getExactPosition(fObj.id, fA, false);
    const endPos = getExactPosition(tObj.id, tA, true);
    if (startPos === null || endPos === null) return 0;

    let val = Math.abs((endPos || 0) - (startPos || 0));
    if (isNaN(val)) val = 0;
    if (val === 0 && (fObj.id !== tObj.id || fA !== tA)) val = 0.5;
    return Math.ceil(val * 2) / 2;
};

export const normalizeReviewListeners = (rawList) => {
    if (!Array.isArray(rawList) || rawList.length === 0) return [];
    const seen = new Set();
    const out = [];
    for (const item of rawList) {
        if (!item || typeof item !== 'object') continue;
        const type = item.type === 'TEACHER' || item.type === 'STUDENT' ? item.type : null;
        const id = Number(item.id);
        const name = typeof item.name === 'string' ? item.name.trim() : '';
        if (!type || !Number.isFinite(id) || id <= 0 || !name) continue;
        const key = `${type}:${id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ type, id, name });
    }
    return out;
};

export const parseSessionStations = (rawStations) => {
    let list = [];
    if (Array.isArray(rawStations)) {
        list = rawStations;
    } else if (typeof rawStations === 'string' && rawStations.trim()) {
        try {
            const parsed = JSON.parse(rawStations);
            if (Array.isArray(parsed)) list = parsed;
        } catch (e) {
            return [];
        }
    }
    if (!list || list.length === 0) return [];

    return list
        .filter(st => st && typeof st === 'object' && (st.fromSurah || st.surah))
        .map((st, idx) => {
            const rawFrom = st.fromSurah ?? st.surah;
            const rawTo = st.toSurah ?? rawFrom;
            const fromObj = resolveSurahObj(rawFrom);
            const toObj = resolveSurahObj(rawTo);

            const fromAyah = Number(st.fromAyah) || 1;
            const rawToAyahNum = Number(st.toAyah);
            const effectiveToAyah = (rawToAyahNum === 999 || st.toAyah === null || st.toAyah === undefined || st.toAyah === '' || isNaN(rawToAyahNum))
                ? (toObj?.ayahs || 1)
                : rawToAyahNum;

            const computedPages = calculateRangePages(
                fromObj?.id ?? rawFrom,
                fromAyah,
                toObj?.id ?? rawTo,
                effectiveToAyah
            );

            const pagesCount = (typeof st.pagesCount === 'number' && !isNaN(st.pagesCount) && st.pagesCount > 0)
                ? Number(st.pagesCount)
                : computedPages;

            const errors = Number(st.errors) || 0;
            const alerts = Number(st.alerts) || 0;
            const cleanPages = (st.cleanPages !== undefined && st.cleanPages !== null && st.cleanPages !== '')
                ? (Number(st.cleanPages) || 0)
                : Math.max(0, Number((pagesCount - errors - alerts).toFixed(1)));
            const reviewListeners = normalizeReviewListeners(st.reviewListeners);

            return {
                id: st.id ?? (idx + 1),
                type: 'MURAJAAH',
                fromSurah: fromObj?.id ?? rawFrom,
                fromSurahName: fromObj?.name || st.fromSurahName || normalizeSurahName(String(rawFrom || '')),
                fromAyah,
                toSurah: toObj?.id ?? rawTo,
                toSurahName: toObj?.name || st.toSurahName || normalizeSurahName(String(rawTo || '')),
                toAyah: effectiveToAyah,
                rawToAyah: st.toAyah,
                pagesCount,
                errors,
                alerts,
                cleanPages,
                ...(reviewListeners.length > 0 ? { reviewListeners } : {})
            };
        });
};

export const normalizeStationsForSave = (rawStations) => {
    const parsed = parseSessionStations(rawStations);
    if (parsed.length === 0) return null;

    return parsed.map((st) => {
        const computedPages = calculateRangePages(st.fromSurah, st.fromAyah, st.toSurah, st.toAyah);
        const finalPages = computedPages > 0 ? computedPages : (Number(st.pagesCount) || 0);
        const reviewListeners = normalizeReviewListeners(st.reviewListeners);
        return {
            id: st.id,
            type: 'MURAJAAH',
            fromSurah: st.fromSurah,
            fromSurahName: st.fromSurahName,
            fromAyah: st.fromAyah,
            toSurah: st.toSurah,
            toSurahName: st.toSurahName,
            toAyah: st.toAyah,
            pagesCount: finalPages,
            errors: Number(st.errors) || 0,
            alerts: Number(st.alerts) || 0,
            cleanPages: Number(st.cleanPages) || 0,
            ...(reviewListeners.length > 0 ? { reviewListeners } : {})
        };
    });
};

export const getSessionPagesBreakdown = (session) => {
    const stationsList = parseSessionStations(session?.stations);
    const stationsPages = Number(
        stationsList.reduce((sum, st) => sum + (Number(st.pagesCount) || 0), 0).toFixed(1)
    );

    let primaryMajorPages = session?.murajaahFromSurah
        ? calculateRangePages(
            session.murajaahFromSurah,
            session.murajaahFromAyah || 1,
            session.murajaahToSurah || session.murajaahFromSurah,
            session.murajaahToAyah || 999
        )
        : 0;

    let minorPages = session?.minorMurajaahFromSurah
        ? calculateRangePages(
            session.minorMurajaahFromSurah,
            session.minorMurajaahFromAyah || 1,
            session.minorMurajaahToSurah || session.minorMurajaahFromSurah,
            session.minorMurajaahToAyah || 999
        )
        : 0;

    let hifzPages = session?.hifzSurah
        ? calculateHifzPages(
            session.hifzSurah,
            session.hifzFromPage,
            session.hifzToPage,
            session.hifzFromAyah,
            session.hifzToAyah
        )
        : 0;

    const storedTotal = Number(session?.pagesCount) || 0;
    const computedSum = Number((hifzPages + primaryMajorPages + stationsPages + minorPages).toFixed(1));

    if (storedTotal > 0 && computedSum === 0) {
        if (session?.hifzSurah && !session?.murajaahFromSurah && !session?.minorMurajaahFromSurah && stationsList.length === 0) {
            hifzPages = Number(storedTotal.toFixed(1));
        } else if (session?.minorMurajaahFromSurah && !session?.murajaahFromSurah && stationsList.length === 0) {
            minorPages = Number(storedTotal.toFixed(1));
        } else {
            primaryMajorPages = Number(storedTotal.toFixed(1));
        }
    } else if (storedTotal > computedSum + 0.05 && (session?.murajaahFromSurah || stationsList.length > 0)) {
        primaryMajorPages = Number((primaryMajorPages + (storedTotal - computedSum)).toFixed(1));
    }

    const majorPages = Number((primaryMajorPages + stationsPages).toFixed(1));
    const totalReviewPages = Number((majorPages + minorPages).toFixed(1));
    const totalPages = storedTotal > 0
        ? Number(storedTotal.toFixed(1))
        : Number((hifzPages + majorPages + minorPages).toFixed(1));

    const hasHifz = Boolean(session?.hifzSurah);
    const hasPrimaryMajor = Boolean(session?.murajaahFromSurah);
    const hasStations = stationsList.length > 0;
    const hasMajor = hasPrimaryMajor || hasStations;
    const hasMinor = Boolean(session?.minorMurajaahFromSurah);
    const hasReview = hasMajor || hasMinor;

    const stationsErrors = stationsList.reduce((sum, st) => sum + (Number(st.errors) || 0), 0);
    const stationsAlerts = stationsList.reduce((sum, st) => sum + (Number(st.alerts) || 0), 0);
    const stationsCleanPages = Number(
        stationsList.reduce((sum, st) => sum + (Number(st.cleanPages) || 0), 0).toFixed(1)
    );

    const majorErrorsTotal = (Number(session?.errorsCount) || 0) + stationsErrors;
    const majorAlertsTotal = (Number(session?.alertsCount) || 0) + stationsAlerts;
    const majorCleanPagesTotal = Number(((Number(session?.cleanPagesCount) || 0) + stationsCleanPages).toFixed(1));

    const totalErrors = (Number(session?.hifzErrors) || 0) + majorErrorsTotal + (Number(session?.minorErrorsCount) || 0);
    const totalAlerts = (Number(session?.hifzAlerts) || 0) + majorAlertsTotal + (Number(session?.minorAlertsCount) || 0);
    const totalCleanPages = Number((
        (Number(session?.hifzCleanPages) || 0) + majorCleanPagesTotal + (Number(session?.minorCleanPagesCount) || 0)
    ).toFixed(1));

    return {
        stationsList,
        stationsPages,
        primaryMajorPages,
        majorPages,
        minorPages,
        hifzPages,
        totalReviewPages,
        totalPages,
        hasHifz,
        hasPrimaryMajor,
        hasStations,
        hasMajor,
        hasMinor,
        hasReview,
        stationsErrors,
        stationsAlerts,
        stationsCleanPages,
        majorErrorsTotal,
        majorAlertsTotal,
        majorCleanPagesTotal,
        totalErrors,
        totalAlerts,
        totalCleanPages
    };
};
