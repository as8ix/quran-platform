// app/lib/recitationQueue.js

let queueTablesInitialized = false;
const SCOPE_CACHE_TTL_MS = 60_000;
const scopeCache = new Map();

export function getTodayQueueDateStr() {
    try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date());
    } catch (e) {
        return new Date().toISOString().split('T')[0];
    }
}

export function resetRecitationQueueTablesFlag() {
    queueTablesInitialized = false;
}

export async function ensureRecitationQueueTables(prisma, force = false) {
    if (force) queueTablesInitialized = false;
    if (queueTablesInitialized) return;

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "RecitationQueueConfig" (
            "halaqaId" INTEGER PRIMARY KEY,
            "isEnabled" BOOLEAN NOT NULL DEFAULT false,
            "mode" TEXT NOT NULL DEFAULT 'UNIFIED',
            "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);

    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "RecitationQueueEntry" (
            "id" SERIAL PRIMARY KEY,
            "halaqaId" INTEGER NOT NULL,
            "ownerTeacherId" INTEGER,
            "studentId" INTEGER NOT NULL,
            "recitationType" TEXT NOT NULL DEFAULT 'BOTH',
            "status" TEXT NOT NULL DEFAULT 'WAITING',
            "assignedTeacherId" INTEGER,
            "assignedTeacherName" TEXT,
            "position" INTEGER NOT NULL DEFAULT 1,
            "queueDate" TEXT NOT NULL,
            "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);

    await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "idx_recitation_queue_scope_date"
        ON "RecitationQueueEntry" ("halaqaId", "queueDate", "position");
    `);

    await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "idx_recitation_queue_student_date"
        ON "RecitationQueueEntry" ("studentId", "queueDate");
    `);

    queueTablesInitialized = true;
}

export async function resolveTeacherQueueScope(prisma, teacherId, forceRefresh = false) {
    const tId = parseInt(teacherId);
    if (isNaN(tId)) {
        return {
            primaryHalaqaId: null,
            sharedScopeHalaqaId: null,
            allHalaqaIds: [],
            availableTeachers: []
        };
    }

    const cached = !forceRefresh ? scopeCache.get(tId) : null;
    if (cached && cached.expiresAt > Date.now()) {
        return cached.value;
    }

    const myHalaqas = await prisma.halaqa.findMany({
        where: {
            OR: [
                { teacherId: tId },
                { assistants: { some: { id: tId } } }
            ]
        },
        select: {
            id: true,
            name: true,
            teacherId: true,
            mergedWithId: true,
            mergedPartners: { select: { id: true } }
        }
    });

    if (myHalaqas.length === 0) {
        return {
            primaryHalaqaId: null,
            sharedScopeHalaqaId: null,
            allHalaqaIds: [],
            availableTeachers: []
        };
    }

    const primaryH = myHalaqas.find(h => h.teacherId === tId) || myHalaqas[0];
    const allIdsSet = new Set();

    const mergedWithIds = myHalaqas.filter(h => h.mergedWithId).map(h => h.mergedWithId);
    let parentHalaqas = [];
    if (mergedWithIds.length > 0) {
        parentHalaqas = await prisma.halaqa.findMany({
            where: { id: { in: mergedWithIds } },
            select: { id: true, mergedPartners: { select: { id: true } } }
        });
    }

    myHalaqas.forEach(h => {
        allIdsSet.add(h.id);
        if (h.mergedWithId) allIdsSet.add(h.mergedWithId);
        (h.mergedPartners || []).forEach(p => allIdsSet.add(p.id));
    });

    parentHalaqas.forEach(p => {
        allIdsSet.add(p.id);
        (p.mergedPartners || []).forEach(mp => allIdsSet.add(mp.id));
    });

    const allHalaqaIds = Array.from(allIdsSet).sort((a, b) => a - b);
    // Shared canonical scope ID so merged halaqas share one unified config/queue
    const sharedScopeHalaqaId = primaryH.mergedWithId
        ? Number(primaryH.mergedWithId)
        : (allHalaqaIds.length > 0 ? allHalaqaIds[0] : primaryH.id);

    const halaqasWithTeachers = await prisma.halaqa.findMany({
        where: { id: { in: allHalaqaIds } },
        select: {
            id: true,
            name: true,
            teacher: { select: { id: true, name: true } },
            assistants: { select: { id: true, name: true } }
        }
    });

    const teachersMap = new Map();
    const addT = (t, roleLabel) => {
        if (!t?.id || !t?.name) return;
        const idNum = Number(t.id);
        if (!teachersMap.has(idNum)) {
            teachersMap.set(idNum, { id: idNum, name: t.name, roleLabel });
        }
    };

    halaqasWithTeachers.forEach(h => {
        addT(h.teacher, 'معلم الحلقة');
        (h.assistants || []).forEach(a => addT(a, 'معلم مساعد'));
    });

    const result = {
        primaryHalaqaId: primaryH.id,
        sharedScopeHalaqaId,
        allHalaqaIds,
        availableTeachers: Array.from(teachersMap.values())
    };
    scopeCache.set(tId, { value: result, expiresAt: Date.now() + SCOPE_CACHE_TTL_MS });
    return result;
}

export async function reindexQueuePositions(prisma, scopeHalaqaId, ownerTeacherId, queueDate) {
    const ownerId = ownerTeacherId === null || ownerTeacherId === undefined ? null : Number(ownerTeacherId);
    await prisma.$executeRawUnsafe(
        `WITH ranked AS (
             SELECT "id", ROW_NUMBER() OVER (ORDER BY "position" ASC, "id" ASC) AS new_pos
             FROM "RecitationQueueEntry"
             WHERE "halaqaId" = $1
               AND "ownerTeacherId" IS NOT DISTINCT FROM $2::integer
               AND "queueDate" = $3
         )
         UPDATE "RecitationQueueEntry" e
         SET "position" = r.new_pos
         FROM ranked r
         WHERE e."id" = r."id" AND e."position" IS DISTINCT FROM r.new_pos`,
        Number(scopeHalaqaId),
        ownerId,
        queueDate
    );
}

export async function syncQueueAfterSessionSaved(prisma, { studentId, hasHifz, hasReview }) {
    try {
        const sId = parseInt(studentId);
        if (isNaN(sId) || (!hasHifz && !hasReview)) return [];

        await ensureRecitationQueueTables(prisma);
        const today = getTodayQueueDateStr();

        const entries = await prisma.$queryRawUnsafe(
            `SELECT "id", "halaqaId", "ownerTeacherId", "recitationType"
             FROM "RecitationQueueEntry"
             WHERE "studentId" = $1 AND "queueDate" = $2`,
            sId,
            today
        );

        if (!entries || entries.length === 0) return [];

        const affectedScopes = new Set();

        for (const entry of entries) {
            const type = (entry.recitationType || 'BOTH').toUpperCase();
            let shouldRemove = false;
            let nextType = null;

            if (type === 'HIFZ' && hasHifz) {
                shouldRemove = true;
            } else if (type === 'MURAJAAH' && hasReview) {
                shouldRemove = true;
            } else if (type === 'BOTH') {
                if (hasHifz && hasReview) {
                    shouldRemove = true;
                } else if (hasHifz && !hasReview) {
                    nextType = 'MURAJAAH';
                } else if (!hasHifz && hasReview) {
                    nextType = 'HIFZ';
                }
            }

            if (shouldRemove) {
                await prisma.$executeRawUnsafe(
                    `DELETE FROM "RecitationQueueEntry" WHERE "id" = $1`,
                    entry.id
                );
                await reindexQueuePositions(prisma, entry.halaqaId, entry.ownerTeacherId, today);
                affectedScopes.add(Number(entry.halaqaId));
            } else if (nextType) {
                await prisma.$executeRawUnsafe(
                    `UPDATE "RecitationQueueEntry"
                     SET "recitationType" = $1,
                         "status" = 'WAITING',
                         "assignedTeacherId" = NULL,
                         "assignedTeacherName" = NULL,
                         "updatedAt" = NOW()
                     WHERE "id" = $2`,
                    nextType,
                    entry.id
                );
                affectedScopes.add(Number(entry.halaqaId));
            }
        }

        return Array.from(affectedScopes);
    } catch (err) {
        console.error('syncQueueAfterSessionSaved error:', err);
        return [];
    }
}
