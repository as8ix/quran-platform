/**
 * Award "رصد آلي (حضور)" auto points to students marked PRESENT on given days.
 *
 * Usage (dry run – read only, default):
 *   $env:PROD_DATABASE_URL="postgres://..."; node scripts/seed_attendance_autopoints.js
 * Apply:
 *   $env:PROD_DATABASE_URL="postgres://..."; node scripts/seed_attendance_autopoints.js --apply
 *
 * Options:
 *   --days=2026-10-04,2026-10-05   days (Riyadh time, +03:00)
 *   --amount=N                     force amount (default: halaqa presentPoints, fallback 1)
 *   --include-late                 also award students marked LATE (uses latePoints)
 *
 * Safety: skips any student who already has an auto point containing "حضور" on that day.
 */
const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const args = Object.fromEntries(process.argv.slice(2).map(a => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v === undefined ? true : v];
}));
const APPLY = !!args.apply;
const DAYS = (args.days || '2026-10-04,2026-10-05').split(',');
const FORCED_AMOUNT = args.amount !== undefined ? parseInt(args.amount) : null;
const INCLUDE_LATE = !!args['include-late'];
const HALAQA_FILTER = typeof args.halaqa === 'string' ? args.halaqa : null; // substring of halaqa name

const PRESENT = ['PRESENT', 'حاضر'];
const LATE = ['LATE', 'متأخر'];

const prisma = new PrismaClient({ datasources: { db: { url } } });

const dayRange = (day) => {
    const start = new Date(`${day}T00:00:00+03:00`);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    return { start, end };
};

(async () => {
    console.log(`Mode: ${APPLY ? 'APPLY (writing!)' : 'DRY RUN (read only)'}`);
    console.log(`Days: ${DAYS.join(', ')} | include late: ${INCLUDE_LATE} | forced amount: ${FORCED_AMOUNT ?? 'no'}\n`);

    const settings = await prisma.autoPointSetting.findMany();
    const settingByHalaqa = new Map(settings.map(s => [s.halaqaId, s]));
    const halaqas = await prisma.halaqa.findMany({ select: { id: true, name: true, teacherId: true } });
    const halaqaById = new Map(halaqas.map(h => [h.id, h]));
    const allowedHalaqaIds = HALAQA_FILTER ? new Set(halaqas.filter(h => h.name.includes(HALAQA_FILTER)).map(h => h.id)) : null;
    if (allowedHalaqaIds) {
        console.log(`Halaqa filter "${HALAQA_FILTER}" ->`, halaqas.filter(h => allowedHalaqaIds.has(h.id)).map(h => `${h.id}: ${h.name}`));
        if (allowedHalaqaIds.size !== 1) { console.error('Halaqa filter must match exactly one halaqa.'); process.exit(1); }
    }

    const toCreate = [];

    for (const day of DAYS) {
        const { start, end } = dayRange(day);

        const all = await prisma.attendance.findMany({
            where: { date: { gte: start, lt: end } },
            select: { studentId: true, status: true, date: true, student: { select: { name: true, halaqaId: true } } }
        });

        const statusCounts = {};
        all.forEach(a => { statusCounts[a.status] = (statusCounts[a.status] || 0) + 1; });
        console.log(`=== ${day} === attendance records: ${all.length}`, statusCounts);

        const eligibleStatuses = INCLUDE_LATE ? [...PRESENT, ...LATE] : PRESENT;
        // One record per student per day
        const byStudent = new Map();
        all.filter(a => eligibleStatuses.includes(a.status)).forEach(a => {
            if (!byStudent.has(a.studentId)) byStudent.set(a.studentId, a);
        });

        const existing = await prisma.autoPoint.findMany({
            where: {
                studentId: { in: [...byStudent.keys()] },
                createdAt: { gte: start, lt: end },
                reason: { contains: 'حضور' }
            },
            select: { studentId: true }
        });
        const already = new Set(existing.map(e => e.studentId));

        const perHalaqa = {};
        let skipped = 0;
        for (const [studentId, a] of byStudent) {
            if (already.has(studentId)) { skipped++; continue; }
            const hId = a.student?.halaqaId;
            if (allowedHalaqaIds && !allowedHalaqaIds.has(hId)) continue;
            const s = settingByHalaqa.get(hId);
            const isLate = LATE.includes(a.status);
            const amount = FORCED_AMOUNT ?? (isLate ? (s?.latePoints ?? 0) : (s?.presentPoints ?? 1));
            if (!amount) continue;

            toCreate.push({
                studentId,
                amount,
                reason: `رصد آلي (${isLate ? 'تأخر' : 'حضور'})`,
                teacherId: halaqaById.get(hId)?.teacherId ?? null,
                createdAt: new Date(a.date)
            });

            const hName = halaqaById.get(hId)?.name || 'بدون حلقة';
            perHalaqa[hName] = perHalaqa[hName] || { students: 0, points: 0, settingActive: s?.isActive ?? false };
            perHalaqa[hName].students++;
            perHalaqa[hName].points += amount;
        }

        console.log(`  eligible: ${byStudent.size} | already have attendance points (skipped): ${skipped}`);
        console.table(perHalaqa);
    }

    const total = toCreate.reduce((s, p) => s + p.amount, 0);
    console.log(`\nTOTAL to create: ${toCreate.length} auto points, sum = ${total}`);

    if (APPLY && toCreate.length > 0) {
        const res = await prisma.autoPoint.createMany({ data: toCreate });
        console.log(`✅ Created ${res.count} auto points.`);
    } else if (!APPLY) {
        console.log('Dry run only – nothing written. Re-run with --apply to write.');
    }
})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
