/**
 * Module-level teacher data cache.
 * Lives in JS memory → instant reads, shared across all pages in the same session.
 * Falls back to localStorage for persistence across hard refreshes.
 */

const _store = {
    data: {},   // { 'students_7': [...], 'halaqas_7': [...], ... }
    ts: {},     // { 7: 1719400000000 }
};

export const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export function cGet(key)              { return _store.data[key] ?? null; }
export function cSet(key, value)       { _store.data[key] = value; }
export function cHas(key)              { return key in _store.data && _store.data[key] !== null; }
export function cGetTs(userId)         { return _store.ts[userId] ?? 0; }
export function cSetTs(userId)         { _store.ts[userId] = Date.now(); }
export function cIsFresh(userId, ttl = CACHE_TTL) {
    return (Date.now() - cGetTs(userId)) < ttl;
}

/** Save students + timestamp atomically */
export function cSaveStudents(userId, data) {
    cSet(`students_${userId}`, data);
    cSetTs(userId);
    try {
        localStorage.setItem(`teacher_students_${userId}`, JSON.stringify(data));
        localStorage.setItem(`teacher_data_ts_${userId}`, Date.now().toString());
    } catch (_) {}
}

/** Save halaqas atomically */
export function cSaveHalaqas(userId, data) {
    cSet(`halaqas_${userId}`, data);
    try {
        localStorage.setItem(`teacher_halaqas_${userId}`, JSON.stringify(data));
    } catch (_) {}
}

/** Read students: memory first → localStorage fallback */
export function cReadStudents(userId) {
    if (cHas(`students_${userId}`)) return cGet(`students_${userId}`);
    try {
        const raw = localStorage.getItem(`teacher_students_${userId}`);
        if (raw) {
            const parsed = JSON.parse(raw);
            cSet(`students_${userId}`, parsed); // warm memory cache
            return parsed;
        }
    } catch (_) {}
    return null;
}

/** Read halaqas: memory first → localStorage fallback */
export function cReadHalaqas(userId) {
    if (cHas(`halaqas_${userId}`)) return cGet(`halaqas_${userId}`);
    try {
        const raw = localStorage.getItem(`teacher_halaqas_${userId}`);
        if (raw) {
            const parsed = JSON.parse(raw);
            cSet(`halaqas_${userId}`, parsed);
            return parsed;
        }
    } catch (_) {}
    return null;
}

/** Check if we have ANY cached students (memory or localStorage) */
export function cHasStudents(userId) {
    if (cHas(`students_${userId}`)) return true;
    try { return !!localStorage.getItem(`teacher_students_${userId}`); } catch (_) { return false; }
}

/** Get the last fetch timestamp (memory first → localStorage) */
export function cGetLastFetch(userId) {
    const memTs = cGetTs(userId);
    if (memTs > 0) return memTs;
    try {
        return parseInt(localStorage.getItem(`teacher_data_ts_${userId}`) || '0');
    } catch (_) { return 0; }
}

/** Save merged halaqas atomically */
export function cSaveMergedHalaqas(userId, data) {
    cSet(`merged_halaqas_${userId}`, data);
    try {
        localStorage.setItem(`teacher_merged_halaqas_${userId}`, JSON.stringify(data));
    } catch (_) {}
}

/** Read merged halaqas: memory first → localStorage fallback */
export function cReadMergedHalaqas(userId) {
    if (cHas(`merged_halaqas_${userId}`)) return cGet(`merged_halaqas_${userId}`);
    try {
        const raw = localStorage.getItem(`teacher_merged_halaqas_${userId}`);
        if (raw) {
            const parsed = JSON.parse(raw);
            cSet(`merged_halaqas_${userId}`, parsed);
            return parsed;
        }
    } catch (_) {}
    return null;
}
