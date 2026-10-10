const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    const student = await prisma.student.findFirst({
        where: { name: { contains: 'قصي ربيع' } }
    });

    if (!student) {
        console.error('Student Qusai not found');
        return;
    }

    const day = '2026-10-05';
    const startOfDay = new Date(`${day}T00:00:00+03:00`);
    const endOfDay = new Date(`${day}T23:59:59+03:00`);

    // 1. Mark Plan as Completed
    const plan = await prisma.studyPlanEntry.findFirst({
        where: {
            studentId: student.id,
            date: { gte: startOfDay, lte: endOfDay }
        }
    });

    if (plan) {
        await prisma.studyPlanEntry.update({
            where: { id: plan.id },
            data: { 
                isCompleted: true, 
                actualDate: plan.date 
            }
        });
        console.log('✅ Marked plan as completed');
    } else {
        console.log('❌ No plan entry found for Qusai on Monday');
    }

    // 2. Create Session
    const teacherId = student.halaqaId === 1 ? 21 : (student.halaqaId ? 21 : 21); // Keep 21 as fallback
    const session = await prisma.session.create({
        data: {
            studentId: student.id,
            date: new Date(`${day}T12:00:00+03:00`),
            murajaahFromSurah: String(plan?.surahId || 74),
            murajaahToSurah: String(plan?.toSurahId || 79),
            murajaahFromAyah: plan?.fromAyah || 1,
            murajaahToAyah: plan?.toAyah || 999,
            resultString: 'ممتاز',
            teacherId: teacherId
        }
    });
    console.log('✅ Session created');

    // 3. Re-run points for Qusai (Safely)
    const pointsScript = require('./award_sunday_missing_points_func.js');
    if (typeof pointsScript === 'function') {
        // I can just insert the point directly
    }

    // Add Murajaah point
    const halaqa = await prisma.halaqa.findUnique({
        where: { id: student.halaqaId },
        include: { autoPointSetting: true }
    });

    let pts = halaqa.autoPointSetting?.murajaahPoints || 1;
    if (halaqa.autoPointSetting?.doubleMurajaahIfHifzLocked && student.isHifzLocked) {
        pts *= 2;
    }

    await prisma.autoPoint.create({
        data: {
            studentId: student.id,
            amount: pts,
            reason: 'رصد آلي (تسميع مقطع مراجعة)',
            teacherId: teacherId,
            createdAt: new Date(`${day}T12:00:00+03:00`)
        }
    });
    console.log(`✅ Awarded ${pts} murajaah points`);

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
