/**
 * ApiClient - Centralized frontend service for interacting with the backend API.
 * Uses the new Nested API architecture for better routing and maintainability.
 */

class ApiClientError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}

async function fetchJson(url, options = {}) {
    const response = await fetch(url, options);
    
    if (!response.ok) {
        let errorMsg = 'An error occurred';
        try {
            const data = await response.json();
            errorMsg = data.error || errorMsg;
        } catch (e) {
            errorMsg = response.statusText || errorMsg;
        }
        throw new ApiClientError(errorMsg, response.status);
    }

    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
        return response.json();
    }
    return response;
}

export const ApiClient = {
    // ----------------------------------------------------
    // Student Context
    // ----------------------------------------------------
    async getStudentFull(studentId) {
        // Keeps old flat route for getting the specific student by ID, since /api/students is flat
        return fetchJson(`/api/students?id=${studentId}&full=true`);
    },
    async getStudentSessions(studentId) {
        return fetchJson(`/api/students/${studentId}/sessions`);
    },
    async getStudentAttendance(studentId) {
        return fetchJson(`/api/students/${studentId}/attendance`);
    },
    async getStudentPoints(studentId, options = {}) {
        const queryParams = new URLSearchParams();
        if (options.aggregate) queryParams.set('aggregate', 'true');
        if (options.t) queryParams.set('t', options.t);
        
        const qs = queryParams.toString() ? `?${queryParams.toString()}` : '';
        return fetchJson(`/api/students/${studentId}/points${qs}`, { cache: options.cache });
    },
    async getStudentPlans(studentId) {
        return fetchJson(`/api/students/${studentId}/plans`);
    },
    async getStudentExams(studentId) {
        return fetchJson(`/api/students/${studentId}/exams`);
    },
    async getStudentCertificates(studentId) {
        // Still flat, as we didn't create a proxy for this yet
        return fetchJson(`/api/certificates?studentId=${studentId}`);
    },

    // ----------------------------------------------------
    // Halaqa Context
    // ----------------------------------------------------
    async getHalaqaStudents(halaqaId, options = {}) {
        const qs = options.t ? `?t=${options.t}` : '';
        return fetchJson(`/api/halaqas/${halaqaId}/students${qs}`);
    },
    async getHalaqaFamilies(halaqaId, options = {}) {
        const qs = options.t ? `?t=${options.t}` : '';
        return fetchJson(`/api/halaqas/${halaqaId}/families${qs}`);
    },

    // ----------------------------------------------------
    // Global / Other Contexts
    // ----------------------------------------------------
    async getHolidays() {
        return fetchJson(`/api/holidays`);
    }
};
