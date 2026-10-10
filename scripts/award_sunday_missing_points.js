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

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    const halaqa = await prisma.halaqa.findFirst({
        where: { name: { contains: 'اول ثانوي' } },
        include: { autoPointSetting: true }
    });
    if (!halaqa) return console.log('Halaqa not found');

    const day = '2026-10-05';
    const startOfDay = new Date(`${day}T00:00:00+03:00`);
    const endOfDay = new Date(`${day}T23:59:59+03:00`);

    // 1. Get all students in the halaqa
    const students = await prisma.student.findMany({
        where: { halaqaId: halaqa.id }
    });
    const studentMap = new Map(students.map(s => [s.id, s]));

    // 2. Fetch everything for Sunday
    const attendanceRecords = await prisma.attendance.findMany({
        where: { studentId: { in: students.map(s=>s.id) }, date: { gte: startOfDay, lte: endOfDay } }
    });
    const sessions = await prisma.session.findMany({
        where: { studentId: { in: students.map(s=>s.id) }, date: { gte: startOfDay, lte: endOfDay } }
    });
    const existingPoints = await prisma.autoPoint.findMany({
        where: { studentId: { in: students.map(s=>s.id) }, createdAt: { gte: startOfDay, lte: endOfDay } }
    });

    const toCreate = [];

    const getExistingReasons = (sId) => existingPoints.filter(p => p.studentId === sId).map(p => p.reason);
    
    // Check criteria IDs
    const criteria = halaqa.customCriteria || [];
    const lebasCrit = criteria.find(c => c.name.includes('اللباس'));
    const tajheezCrit = criteria.find(c => c.name.includes('التجهيز'));

    for (const student of students) {
        const sId = student.id;
        const reasons = new Set(getExistingReasons(sId));
        
        // --- 1. Attendance & Custom Criteria ---
        const att = attendanceRecords.find(a => a.studentId === sId);
        if (att && (att.status === 'PRESENT' || att.status === 'حاضر')) {
            // Did they get attendance points?
            if (!reasons.has('رصد آلي (حضور)')) {
                toCreate.push({
                    studentId: sId, name: student.name,
                    amount: halaqa.autoPointSetting?.presentPoints || 1,
                    reason: 'رصد آلي (حضور)', teacherId: halaqa.teacherId
                });
            }
            
            // Check custom results for Lebas and Tajheez
            const custom = typeof att.customResults === 'string' ? JSON.parse(att.customResults) : (att.customResults || {});
            
            if (lebasCrit && custom[lebasCrit.id]) {
                const r = `تقييم مخصص (${lebasCrit.name})`;
                if (!reasons.has(r)) {
                    toCreate.push({
                        studentId: sId, name: student.name,
                        amount: lebasCrit.points, reason: r, teacherId: halaqa.teacherId
                    });
                }
            }
            if (tajheezCrit && custom[tajheezCrit.id]) {
                const r = `تقييم مخصص (${tajheezCrit.name})`;
                if (!reasons.has(r)) {
                    toCreate.push({
                        studentId: sId, name: student.name,
                        amount: tajheezCrit.points, reason: r, teacherId: halaqa.teacherId
                    });
                }
            }
        }

        // --- 2. Sessions (Murajaah & Hifz) ---
        const sessList = sessions.filter(s => s.studentId === sId);
        if (sessList.length > 0) {
            // Assume if they have any session, they did murajaah (based on our previous step)
            // Or strictly check if murajaahFromSurah is not null
            const hasMurajaah = sessList.some(s => s.murajaahFromSurah);
            const hasHifz = sessList.some(s => s.hifzSurah);

            if (hasMurajaah && !reasons.has('رصد آلي (تسميع مقطع مراجعة)')) {
                toCreate.push({
                    studentId: sId, name: student.name,
                    amount: halaqa.autoPointSetting?.murajaahPoints || 1,
                    reason: 'رصد آلي (تسميع مقطع مراجعة)', teacherId: halaqa.teacherId
                });
            }
            if (hasHifz && !reasons.has('رصد آلي (تسميع مقطع حفظ)')) {
                toCreate.push({
                    studentId: sId, name: student.name,
                    amount: halaqa.autoPointSetting?.hifzPoints || 1,
                    reason: 'رصد آلي (تسميع مقطع حفظ)', teacherId: halaqa.teacherId
                });
            }
        }
    }

    if (!APPLY) {
        console.log(`\n=== DRY RUN (No points created) ===`);
        console.log(`To apply, run with --apply flag.`);
        if (toCreate.length === 0) console.log('No missing points found!');
        toCreate.forEach(p => {
            console.log(`- ${p.name}: ${p.amount} نقاط (${p.reason})`);
        });
    } else {
        if (toCreate.length > 0) {
            const createPayload = toCreate.map(p => ({
                studentId: p.studentId,
                amount: p.amount,
                reason: p.reason,
                teacherId: p.teacherId || 21,
                createdAt: new Date(`${day}T12:00:00+03:00`)
            }));
            const res = await prisma.autoPoint.createMany({ data: createPayload });
            console.log(`✅ APPLIED: Created ${res.count} missing point records!`);
        } else {
            console.log('No points missing!');
        }
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
