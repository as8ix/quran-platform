const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    const studentsToProcess = [
        'عناني أشرف',
        'عمر محمد مهند', // الحجار
        'يحيى عبدالله دعقين',
        'محمد محمود الديب',
        'أنس عاصم النمر',
        'عبدالله محسن بن غرامة',
        'عبدالرحمن أيمن الشريف',
        'عبدالرحمن محمود محمد',
        'عمار ياسر الحداد',
        'معاذ عبدالعزيز بخاري'
    ];

    const day = '2026-10-05';
    const startOfDay = new Date(`${day}T00:00:00+03:00`);
    const endOfDay = new Date(`${day}T23:59:59+03:00`);

    for (const name of studentsToProcess) {
        const student = await prisma.student.findFirst({
            where: { name: { contains: name } }
        });

        if (!student) {
            console.log(`❌ Student not found: ${name}`);
            continue;
        }

        const teacherId = 21;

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
                    actualDate: new Date(`${day}T12:00:00+03:00`) 
                }
            });
            console.log(`✅ [${student.name}] Marked plan as completed`);
        } else {
            console.log(`⚠️ [${student.name}] No plan entry found for Monday`);
        }

        // 2. Create Session
        const existingSession = await prisma.session.findFirst({
            where: {
                studentId: student.id,
                date: { gte: startOfDay, lte: endOfDay }
            }
        });

        if (!existingSession && plan) {
            await prisma.session.create({
                data: {
                    studentId: student.id,
                    date: new Date(`${day}T12:00:00+03:00`),
                    murajaahFromSurah: String(plan.surahId),
                    murajaahToSurah: String(plan.toSurahId || plan.surahId),
                    murajaahFromAyah: plan.fromAyah || 1,
                    murajaahToAyah: plan.toAyah || 999,
                    resultString: 'ممتاز',
                    teacherId: teacherId
                }
            });
            console.log(`✅ [${student.name}] Created Session`);
        } else {
             if(existingSession) console.log(`⚠️ [${student.name}] Session already exists`);
        }
    }

    // Process Qusai point deduction
    const qusai = await prisma.student.findFirst({
        where: { name: { contains: 'قصي ربيع' } }
    });

    if (qusai) {
        await prisma.autoPoint.create({
            data: {
                studentId: qusai.id,
                amount: -1,
                reason: 'تعديل آلي - خصم نقطة مراجعة مكررة',
                teacherId: 21,
                createdAt: new Date()
            }
        });
        console.log(`✅ [${qusai.name}] Deducted 1 point`);
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
