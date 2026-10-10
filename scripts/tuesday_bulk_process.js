const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });
const quranData = require('../app/data/quranData').quranData || require('../app/data/quranData').surahs || require('../app/data/quranData');

function getSurahName(id) {
    if (!id) return null;
    const surah = quranData.find(s => String(s.id) === String(id));
    return surah ? surah.name : String(id);
}

(async () => {
    const studentsToProcess = [
        'موسى هيثم موسى',    // موسى أبو عوده
        'عمر محمد مهند',     // عمر الحجار
        'يحيى عبدالله دعقين',
        'قصي ربيع',
        'كنان فادي',
        'أنس عاصم النمر',
        'عبدالرحمن أيمن الشريف',
        'عبدالرحمن محمود محمد',
        'معاذ عبدالعزيز بخاري',
        'باسل محمد موسى'     // باسل أبو عودة
    ];

    const day = '2026-10-06';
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
            console.log(`✅ [${student.name}] Marked Tuesday plan as completed`);
        } else {
            console.log(`⚠️ [${student.name}] No plan entry found for Tuesday`);
        }

        // 2. Create Session
        // Check if there is already a session for Tuesday
        const existingSession = await prisma.session.findFirst({
            where: {
                studentId: student.id,
                date: { gte: startOfDay, lte: endOfDay }
            }
        });

        if (!existingSession && plan) {
            const fromName = getSurahName(plan.surahId);
            const toName = getSurahName(plan.toSurahId || plan.surahId);

            await prisma.session.create({
                data: {
                    studentId: student.id,
                    date: new Date(`${day}T12:00:00+03:00`),
                    murajaahFromSurah: fromName,
                    murajaahToSurah: toName,
                    murajaahFromAyah: plan.fromAyah || 1,
                    murajaahToAyah: plan.toAyah || 999,
                    resultString: 'ممتاز',
                    teacherId: teacherId
                }
            });
            console.log(`✅ [${student.name}] Created Session: ${fromName} -> ${toName}`);
        } else if (existingSession) {
            console.log(`⚠️ [${student.name}] Session already exists for Tuesday`);
        } else if (!plan) {
            // Fallback for missing plans: let's not create a dummy session unless asked
            console.log(`⚠️ [${student.name}] Could not create Session because no Plan was found!`);
        }

        // 3. Give 1 point for Murajaah (if plan exists, or even if we assume they did it)
        if (plan) {
            // check if they already have Murajaah point for today
            const pts = await prisma.autoPoint.findFirst({
                where: {
                    studentId: student.id,
                    reason: { contains: 'مراجعة' },
                    createdAt: { gte: startOfDay, lte: endOfDay }
                }
            });

            if (!pts) {
                await prisma.autoPoint.create({
                    data: {
                        studentId: student.id,
                        amount: 1,
                        reason: 'رصد آلي (تسميع مقطع مراجعة)',
                        teacherId: 21,
                        createdAt: new Date(`${day}T12:00:00+03:00`)
                    }
                });
                console.log(`✅ [${student.name}] Awarded 1 Murajaah point`);
            } else {
                console.log(`⚠️ [${student.name}] Already has Murajaah point for Tuesday`);
            }
        }
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
