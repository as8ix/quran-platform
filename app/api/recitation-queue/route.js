import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import {
    ensureRecitationQueueTables,
    resetRecitationQueueTablesFlag,
    getTodayQueueDateStr,
    resolveTeacherQueueScope,
    reindexQueuePositions
} from '@/app/lib/recitationQueue';

export const dynamic = 'force-dynamic';

const VALID_TYPES = ['HIFZ', 'MURAJAAH', 'BOTH'];
const VALID_MODES = ['UNIFIED', 'PER_TEACHER'];

function toSaudiDateKey(dateInput) {
    const dt = new Date(dateInput);
    if (isNaN(dt.getTime())) return '';
    try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(dt);
    } catch {
        return dt.toISOString().split('T')[0];
    }
}

async function buildDisplayEnrichment(scope, entries) {
    const allHalaqaIds = scope.allHalaqaIds || [];
    if (!scope.sharedScopeHalaqaId || allHalaqaIds.length === 0) {
        return {
            entries,
            display: {
                halaqaName: '',
                halaqaLogo: null,
                totalStudentsCount: 0,
                recitedTodayCount: 0,
                familyRace: []
            }
        };
    }

    const todayStr = getTodayQueueDateStr();
    const recentSessionStart = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    const [halaqas, allStudents, families] = await Promise.all([
        prisma.halaqa.findMany({
            where: { id: { in: allHalaqaIds } },
            select: { id: true, name: true, logo: true, pointsEnabled: true }
        }),
        prisma.student.findMany({
            where: { halaqaId: { in: allHalaqaIds } },
            select: {
                id: true,
                name: true,
                reviewPlan: true,
                halaqaId: true,
                familyId: true,
                family: { select: { id: true, name: true } }
            },
            orderBy: { name: 'asc' }
        }),
        prisma.family.findMany({
            where: { halaqaId: { in: allHalaqaIds } },
            select: { id: true, name: true },
            orderBy: { createdAt: 'asc' }
        })
    ]);

    const halaqaMap = new Map(halaqas.map(h => [h.id, h]));
    const primaryH = halaqaMap.get(scope.primaryHalaqaId) || halaqas[0] || null;
    const halaqaName = halaqas.map(h => h.name).filter(Boolean).join(' • ') || primaryH?.name || '';
    const halaqaLogo = primaryH?.logo || halaqas.find(h => h.logo)?.logo || null;

    const studentIds = allStudents.map(s => s.id);

    const sessionRows = studentIds.length > 0
        ? await prisma.session.findMany({
            where: { studentId: { in: studentIds }, date: { gte: recentSessionStart } },
            select: { studentId: true, date: true, pagesCount: true }
        })
        : [];

    const sessionsMap = new Map();
    sessionRows.forEach(s => {
        const list = sessionsMap.get(s.studentId) || [];
        list.push(s);
        sessionsMap.set(s.studentId, list);
    });

    const studentStatsMap = new Map();
    const familyProgressMap = new Map();
    let recitedTodayCount = 0;

    allStudents.forEach(st => {
        const stSess = sessionsMap.get(st.id) || [];

        let todayPages = 0;
        let hasTodaySession = false;
        stSess.forEach(s => {
            if (toSaudiDateKey(s.date) === todayStr) {
                hasTodaySession = true;
                todayPages += Number(s.pagesCount) || 0;
            }
        });
        if (hasTodaySession) recitedTodayCount += 1;

        if (st.familyId) {
            const famStats = familyProgressMap.get(st.familyId) || { completedCount: 0, totalCount: 0 };
            famStats.totalCount += 1;
            if (hasTodaySession) {
                famStats.completedCount += 1;
            }
            familyProgressMap.set(st.familyId, famStats);
        }

        studentStatsMap.set(st.id, {
            familyId: st.familyId || null,
            familyName: st.family?.name || null,
            reviewPlan: st.reviewPlan || null,
            todayPages: Number(todayPages.toFixed(1))
        });
    });

    const familyRace = families
        .map(f => {
            const st = familyProgressMap.get(f.id) || { completedCount: 0, totalCount: 0 };
            const totalCount = st.totalCount;
            const progressPct = totalCount > 0 ? Math.min(100, Math.round((st.completedCount / totalCount) * 100)) : 0;
            return {
                id: f.id,
                name: f.name,
                completedCount: st.completedCount,
                totalCount,
                progressPct
            };
        })
        .sort((a, b) => (b.progressPct - a.progressPct) || (b.completedCount - a.completedCount) || (b.totalCount - a.totalCount));

    const enrichedEntries = entries.map(e => {
        const meta = studentStatsMap.get(e.studentId) || {};
        return {
            ...e,
            familyId: meta.familyId || null,
            familyName: meta.familyName || null,
            reviewPlan: meta.reviewPlan || null,
            todayPages: meta.todayPages || 0
        };
    });

    return {
        entries: enrichedEntries,
        display: {
            halaqaName,
            halaqaLogo,
            totalStudentsCount: allStudents.length,
            recitedTodayCount,
            familyRace
        }
    };
}

async function loadQueueState(scope, teacherId, preloadedConfig = null) {
    const today = getTodayQueueDateStr();
    const scopeId = scope.sharedScopeHalaqaId;
    if (!scopeId) {
        return {
            config: { halaqaId: null, isEnabled: false, mode: 'UNIFIED' },
            entries: [],
            availableTeachers: [],
            scopeHalaqaId: null,
            triggerKey: null
        };
    }

    let config = preloadedConfig;
    if (!config) {
        const cfgRows = await prisma.$queryRawUnsafe(
            `SELECT "halaqaId", "isEnabled", "mode", "updatedAt"
             FROM "RecitationQueueConfig"
             WHERE "halaqaId" = $1`,
            scopeId
        );

        config = cfgRows[0]
            ? {
                halaqaId: Number(cfgRows[0].halaqaId),
                isEnabled: Boolean(cfgRows[0].isEnabled),
                mode: VALID_MODES.includes(cfgRows[0].mode) ? cfgRows[0].mode : 'UNIFIED'
            }
            : {
                halaqaId: scopeId,
                isEnabled: false,
                mode: 'UNIFIED'
            };
    }

    const ownerFilterId = config.mode === 'PER_TEACHER' ? Number(teacherId) : null;

    const rawEntries = await prisma.$queryRawUnsafe(
        `SELECT e.*, s."name" AS "studentName", s."halaqaId" AS "studentHalaqaId", h."name" AS "studentHalaqaName"
         FROM "RecitationQueueEntry" e
         LEFT JOIN "Student" s ON s."id" = e."studentId"
         LEFT JOIN "Halaqa" h ON h."id" = s."halaqaId"
         WHERE e."halaqaId" = $1
           AND e."ownerTeacherId" IS NOT DISTINCT FROM $2::integer
           AND e."queueDate" = $3
         ORDER BY e."position" ASC, e."id" ASC`,
        scopeId,
        ownerFilterId,
        today
    );

    const entries = rawEntries.map((r, idx) => ({
        id: Number(r.id),
        halaqaId: Number(r.halaqaId),
        ownerTeacherId: r.ownerTeacherId ? Number(r.ownerTeacherId) : null,
        studentId: Number(r.studentId),
        studentName: r.studentName || 'طالب',
        studentHalaqaId: r.studentHalaqaId ? Number(r.studentHalaqaId) : null,
        studentHalaqaName: r.studentHalaqaName || null,
        recitationType: VALID_TYPES.includes(r.recitationType) ? r.recitationType : 'BOTH',
        status: r.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'WAITING',
        assignedTeacherId: r.assignedTeacherId ? Number(r.assignedTeacherId) : null,
        assignedTeacherName: r.assignedTeacherName || null,
        position: idx + 1,
        queueDate: r.queueDate,
        createdAt: r.createdAt
    }));

    return {
        config,
        entries,
        availableTeachers: scope.availableTeachers,
        scopeHalaqaId: scopeId,
        triggerKey: `halaqa_${scopeId}`
    };
}

export async function GET(request) {
    try {
        await ensureRecitationQueueTables(prisma);

        const headerUserId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');
        const { searchParams } = new URL(request.url);
        const paramTeacherId = parseInt(searchParams.get('teacherId'));

        const effectiveTeacherId = !isNaN(paramTeacherId) ? paramTeacherId : headerUserId;
        if (isNaN(effectiveTeacherId)) {
            return NextResponse.json({ error: 'Missing teacherId' }, { status: 400 });
        }

        if (role === 'STUDENT') {
            return NextResponse.json({ error: 'غير مصرح' }, { status: 403 });
        }

        const viewMode = searchParams.get('view');
        const scope = await resolveTeacherQueueScope(prisma, effectiveTeacherId);
        const state = await loadQueueState(scope, effectiveTeacherId);

        if (viewMode === 'display') {
            const enriched = await buildDisplayEnrichment(scope, state.entries);
            return NextResponse.json({
                ...state,
                entries: enriched.entries,
                display: enriched.display
            });
        }

        return NextResponse.json(state);
    } catch (error) {
        console.error('GET /api/recitation-queue error:', error);
        const msg = String(error?.message || '');
        if (msg.includes('42P01') || msg.includes('does not exist')) {
            resetRecitationQueueTablesFlag();
        }
        return NextResponse.json({ error: 'تعذر جلب قائمة الانتظار، يرجى المحاولة مرة أخرى' }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        await ensureRecitationQueueTables(prisma);

        const headerUserId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        if (role && role !== 'TEACHER' && role !== 'SUPERVISOR' && role !== 'DEVELOPER') {
            return NextResponse.json({ error: 'غير مصرح لك بهذا الإجراء' }, { status: 403 });
        }

        const body = await request.json();
        const action = body.action;
        const effectiveTeacherId = !isNaN(parseInt(body.teacherId)) ? parseInt(body.teacherId) : headerUserId;

        if (isNaN(effectiveTeacherId)) {
            return NextResponse.json({ error: 'معرّف المعلم مطلوب' }, { status: 400 });
        }

        const scope = await resolveTeacherQueueScope(prisma, effectiveTeacherId);
        const scopeId = scope.sharedScopeHalaqaId;
        if (!scopeId) {
            return NextResponse.json({ error: 'لم يتم العثور على حلقة مرتبطة بحسابك' }, { status: 404 });
        }

        const today = getTodayQueueDateStr();

        if (action === 'UPDATE_CONFIG') {
            const existingRows = await prisma.$queryRawUnsafe(
                `SELECT "isEnabled", "mode" FROM "RecitationQueueConfig" WHERE "halaqaId" = $1`,
                scopeId
            );
            const currentEnabled = existingRows[0] ? Boolean(existingRows[0].isEnabled) : false;
            const currentMode = existingRows[0]?.mode || 'UNIFIED';

            const nextEnabled = body.isEnabled !== undefined ? Boolean(body.isEnabled) : currentEnabled;
            const nextMode = VALID_MODES.includes(body.mode) ? body.mode : currentMode;

            await prisma.$executeRawUnsafe(
                `INSERT INTO "RecitationQueueConfig" ("halaqaId", "isEnabled", "mode", "updatedAt")
                 VALUES ($1, $2, $3, NOW())
                 ON CONFLICT ("halaqaId")
                 DO UPDATE SET "isEnabled" = EXCLUDED."isEnabled", "mode" = EXCLUDED."mode", "updatedAt" = NOW()`,
                scopeId,
                nextEnabled,
                nextMode
            );

            const updatedConfig = {
                halaqaId: scopeId,
                isEnabled: nextEnabled,
                mode: VALID_MODES.includes(nextMode) ? nextMode : 'UNIFIED'
            };
            const state = await loadQueueState(scope, effectiveTeacherId, updatedConfig);
            return NextResponse.json({ success: true, ...state });
        }

        const cfgRows = await prisma.$queryRawUnsafe(
            `SELECT "isEnabled", "mode" FROM "RecitationQueueConfig" WHERE "halaqaId" = $1`,
            scopeId
        );
        const mode = cfgRows[0]?.mode === 'PER_TEACHER' ? 'PER_TEACHER' : 'UNIFIED';
        const preloadedConfig = {
            halaqaId: scopeId,
            isEnabled: cfgRows[0] ? Boolean(cfgRows[0].isEnabled) : false,
            mode
        };
        const ownerTeacherId = mode === 'PER_TEACHER' ? effectiveTeacherId : null;

        if (action === 'ADD_OR_UPDATE') {
            const studentId = parseInt(body.studentId);
            const recitationType = VALID_TYPES.includes(body.recitationType) ? body.recitationType : 'BOTH';
            if (isNaN(studentId)) {
                return NextResponse.json({ error: 'معرّف الطالب غير صالح' }, { status: 400 });
            }

            const updated = await prisma.$queryRawUnsafe(
                `UPDATE "RecitationQueueEntry"
                 SET "recitationType" = $1, "updatedAt" = NOW()
                 WHERE "halaqaId" = $2
                   AND "ownerTeacherId" IS NOT DISTINCT FROM $3::integer
                   AND "studentId" = $4
                   AND "queueDate" = $5
                 RETURNING "id"`,
                recitationType,
                scopeId,
                ownerTeacherId,
                studentId,
                today
            );

            if (updated.length === 0) {
                await prisma.$executeRawUnsafe(
                    `INSERT INTO "RecitationQueueEntry"
                     ("halaqaId", "ownerTeacherId", "studentId", "recitationType", "status", "position", "queueDate")
                     SELECT $1, $2::integer, $3, $4, 'WAITING',
                            COALESCE((SELECT MAX("position") FROM "RecitationQueueEntry"
                                      WHERE "halaqaId" = $1
                                        AND "ownerTeacherId" IS NOT DISTINCT FROM $2::integer
                                        AND "queueDate" = $5), 0) + 1,
                            $5`,
                    scopeId,
                    ownerTeacherId,
                    studentId,
                    recitationType,
                    today
                );
            }

            const state = await loadQueueState(scope, effectiveTeacherId, preloadedConfig);
            return NextResponse.json({ success: true, ...state });
        }

        if (action === 'UPDATE_TYPE') {
            const entryId = parseInt(body.entryId);
            const studentId = parseInt(body.studentId);
            const recitationType = VALID_TYPES.includes(body.recitationType) ? body.recitationType : null;
            if (!recitationType || ((isNaN(entryId) || entryId <= 0) && isNaN(studentId))) {
                return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });
            }

            if (!isNaN(entryId) && entryId > 0) {
                await prisma.$executeRawUnsafe(
                    `UPDATE "RecitationQueueEntry"
                     SET "recitationType" = $1, "updatedAt" = NOW()
                     WHERE "id" = $2 AND "halaqaId" = $3`,
                    recitationType,
                    entryId,
                    scopeId
                );
            } else {
                await prisma.$executeRawUnsafe(
                    `UPDATE "RecitationQueueEntry"
                     SET "recitationType" = $1, "updatedAt" = NOW()
                     WHERE "halaqaId" = $2
                       AND "ownerTeacherId" IS NOT DISTINCT FROM $3::integer
                       AND "studentId" = $4
                       AND "queueDate" = $5`,
                    recitationType,
                    scopeId,
                    ownerTeacherId,
                    studentId,
                    today
                );
            }

            const state = await loadQueueState(scope, effectiveTeacherId, preloadedConfig);
            return NextResponse.json({ success: true, ...state });
        }

        if (action === 'SET_STATUS') {
            const entryId = parseInt(body.entryId);
            const studentId = parseInt(body.studentId);
            const status = body.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'WAITING';
            if ((isNaN(entryId) || entryId <= 0) && isNaN(studentId)) {
                return NextResponse.json({ error: 'معرّف الدور غير صالح' }, { status: 400 });
            }

            let assignedTeacherId = null;
            let assignedTeacherName = null;

            if (status === 'IN_PROGRESS') {
                const reqTId = parseInt(body.assignedTeacherId);
                const matched = !isNaN(reqTId)
                    ? scope.availableTeachers.find(t => Number(t.id) === reqTId)
                    : scope.availableTeachers.find(t => Number(t.id) === effectiveTeacherId);

                assignedTeacherId = matched ? matched.id : effectiveTeacherId;
                assignedTeacherName = body.assignedTeacherName || matched?.name || null;
            }

            if (!isNaN(entryId) && entryId > 0) {
                await prisma.$executeRawUnsafe(
                    `UPDATE "RecitationQueueEntry"
                     SET "status" = $1,
                         "assignedTeacherId" = $2,
                         "assignedTeacherName" = $3,
                         "updatedAt" = NOW()
                     WHERE "id" = $4 AND "halaqaId" = $5`,
                    status,
                    assignedTeacherId,
                    assignedTeacherName,
                    entryId,
                    scopeId
                );
            } else {
                await prisma.$executeRawUnsafe(
                    `UPDATE "RecitationQueueEntry"
                     SET "status" = $1,
                         "assignedTeacherId" = $2,
                         "assignedTeacherName" = $3,
                         "updatedAt" = NOW()
                     WHERE "halaqaId" = $4
                       AND "ownerTeacherId" IS NOT DISTINCT FROM $5::integer
                       AND "studentId" = $6
                       AND "queueDate" = $7`,
                    status,
                    assignedTeacherId,
                    assignedTeacherName,
                    scopeId,
                    ownerTeacherId,
                    studentId,
                    today
                );
            }

            const state = await loadQueueState(scope, effectiveTeacherId, preloadedConfig);
            return NextResponse.json({ success: true, ...state });
        }

        if (action === 'MOVE') {
            const entryId = parseInt(body.entryId);
            const studentId = parseInt(body.studentId);
            const direction = body.direction === 'UP' ? 'UP' : 'DOWN';
            if ((isNaN(entryId) || entryId <= 0) && isNaN(studentId)) {
                return NextResponse.json({ error: 'معرّف الدور غير صالح' }, { status: 400 });
            }

            const rows = await prisma.$queryRawUnsafe(
                `SELECT "id", "studentId", "position" FROM "RecitationQueueEntry"
                 WHERE "halaqaId" = $1
                   AND "ownerTeacherId" IS NOT DISTINCT FROM $2::integer
                   AND "queueDate" = $3
                 ORDER BY "position" ASC, "id" ASC`,
                scopeId,
                ownerTeacherId,
                today
            );

            const idx = !isNaN(entryId) && entryId > 0
                ? rows.findIndex(r => Number(r.id) === entryId)
                : rows.findIndex(r => Number(r.studentId) === studentId);
            const targetIdx = direction === 'UP' ? idx - 1 : idx + 1;

            if (idx >= 0 && targetIdx >= 0 && targetIdx < rows.length) {
                const rowA = rows[idx];
                const rowB = rows[targetIdx];
                const posA = Number(rowA.position);
                const posB = Number(rowB.position);

                if (posA !== posB) {
                    await prisma.$executeRawUnsafe(
                        `UPDATE "RecitationQueueEntry"
                         SET "position" = CASE WHEN "id" = $1 THEN $2::integer WHEN "id" = $3 THEN $4::integer END,
                             "updatedAt" = NOW()
                         WHERE "id" IN ($1, $3)`,
                        rowA.id,
                        posB,
                        rowB.id,
                        posA
                    );
                } else {
                    await reindexQueuePositions(prisma, scopeId, ownerTeacherId, today);
                    await prisma.$executeRawUnsafe(
                        `UPDATE "RecitationQueueEntry"
                         SET "position" = CASE WHEN "id" = $1 THEN $2::integer WHEN "id" = $3 THEN $4::integer END,
                             "updatedAt" = NOW()
                         WHERE "id" IN ($1, $3)`,
                        rowA.id,
                        targetIdx + 1,
                        rowB.id,
                        idx + 1
                    );
                }
            }

            const state = await loadQueueState(scope, effectiveTeacherId, preloadedConfig);
            return NextResponse.json({ success: true, ...state });
        }

        if (action === 'REMOVE') {
            const entryId = parseInt(body.entryId);
            const studentId = parseInt(body.studentId);

            if (!isNaN(entryId) && entryId > 0) {
                await prisma.$executeRawUnsafe(
                    `DELETE FROM "RecitationQueueEntry" WHERE "id" = $1 AND "halaqaId" = $2`,
                    entryId,
                    scopeId
                );
            } else if (!isNaN(studentId)) {
                await prisma.$executeRawUnsafe(
                    `DELETE FROM "RecitationQueueEntry"
                     WHERE "halaqaId" = $1
                       AND "ownerTeacherId" IS NOT DISTINCT FROM $2::integer
                       AND "studentId" = $3
                       AND "queueDate" = $4`,
                    scopeId,
                    ownerTeacherId,
                    studentId,
                    today
                );
            }

            await reindexQueuePositions(prisma, scopeId, ownerTeacherId, today);
            const state = await loadQueueState(scope, effectiveTeacherId, preloadedConfig);
            return NextResponse.json({ success: true, ...state });
        }

        if (action === 'CLEAR_ALL') {
            await prisma.$executeRawUnsafe(
                `DELETE FROM "RecitationQueueEntry"
                 WHERE "halaqaId" = $1
                   AND "ownerTeacherId" IS NOT DISTINCT FROM $2::integer
                   AND "queueDate" = $3`,
                scopeId,
                ownerTeacherId,
                today
            );

            const state = await loadQueueState(scope, effectiveTeacherId, preloadedConfig);
            return NextResponse.json({ success: true, ...state });
        }

        return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 });
    } catch (error) {
        console.error('POST /api/recitation-queue error:', error);
        const msg = String(error?.message || '');
        if (msg.includes('42P01') || msg.includes('does not exist')) {
            resetRecitationQueueTablesFlag();
        }
        return NextResponse.json({ error: 'تعذر تحديث قائمة الانتظار، يرجى المحاولة مرة أخرى' }, { status: 500 });
    }
}
