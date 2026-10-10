const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    const day = '2026-10-04';
    const startOfDay = new Date(`${day}T00:00:00+03:00`);
    const endOfDay = new Date(`${day}T23:59:59+03:00`);

    // 1. Get halaqa "اول ثانوي - حلقة مصعب بن عمير" and its settings
    const halaqa = await prisma.halaqa.findFirst({
        where: { name: { contains: 'اول ثانوي' } },
        include: { autoPointSetting: true }
    });

    if (!halaqa) {
        console.error('Halaqa not found');
        return;
    }

    const murajaahPoints = halaqa.autoPointSetting?.murajaahPoints ?? 1; // Default to 1 if not set
    console.log(`Halaqa: ${halaqa.name}`);
    console.log(`Murajaah Points (from AutoPointSetting): ${murajaahPoints}`);

    // 2. Find sessions on Sunday for this halaqa
    const sessions = await prisma.session.findMany({
        where: {
            date: { gte: startOfDay, lte: endOfDay },
            student: { halaqaId: halaqa.id }
        },
        include: { student: true }
    });

    const byStudent = new Map();
    sessions.forEach(s => {
        if (!byStudent.has(s.studentId)) byStudent.set(s.studentId, s);
    });

    console.log(`Found ${byStudent.size} unique students with sessions on Sunday.`);

    // 3. Find who already got the points
    const existing = await prisma.autoPoint.findMany({
        where: {
            studentId: { in: [...byStudent.keys()] },
            createdAt: { gte: startOfDay, lte: endOfDay },
            reason: { contains: 'تسميع' } // Wait, earlier I searched for 'تسميع' but is it 'تسميع' or 'مراجعة'? The typical string is "تسميع مقطع مراجعة". I will search 'تسميع'.
        },
        select: { studentId: true }
    });
    
    // Check if reason is "مراجعة" or "تسميع"
    const existing2 = await prisma.autoPoint.findMany({
        where: {
            studentId: { in: [...byStudent.keys()] },
            createdAt: { gte: startOfDay, lte: endOfDay },
            reason: { contains: 'مراجعة' }
        },
        select: { studentId: true }
    });

    const already = new Set([...existing.map(e => e.studentId), ...existing2.map(e => e.studentId)]);

    // 4. Create the points
    const toCreate = [];
    for (const [studentId, session] of byStudent) {
        if (already.has(studentId)) continue;
        
        toCreate.push({
            studentId: studentId,
            amount: murajaahPoints,
            reason: 'رصد آلي (تسميع مقطع مراجعة)',
            teacherId: halaqa.teacherId || 21,
            createdAt: session.date
        });
    }

    console.log(`Will create ${toCreate.length} auto point records.`);

    if (toCreate.length > 0) {
        const res = await prisma.autoPoint.createMany({ data: toCreate });
        console.log(`✅ Created ${res.count} auto points successfully.`);
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
