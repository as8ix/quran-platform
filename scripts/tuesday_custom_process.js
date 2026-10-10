const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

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

// Extract plans from set_all_plans.js text directly
const plansText = fs.readFileSync(path.join(__dirname, 'set_all_plans.js'), 'utf-8');
const plansMatch = plansText.match(/const plans = (\[[\s\S]*?\]);/);
let parsedPlans = [];
if (plansMatch) {
    // using eval to parse the JS array
    parsedPlans = eval(plansMatch[1]);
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
    const sessionDate = new Date(`${day}T12:00:00+03:00`);

    for (const name of studentsToProcess) {
        const student = await prisma.student.findFirst({
            where: { name: { contains: name } }
        });

        if (!student) {
            console.log(`❌ Student not found: ${name}`);
            continue;
        }

        const teacherId = 21;
        
        // Find their intended Tuesday ('06') plan from the static list
        let studentStaticPlans = parsedPlans.find(p => p.name.includes(name) || name.includes(p.name.split(' ')[0]));
        if (!studentStaticPlans && name === 'موسى هيثم موسى') studentStaticPlans = parsedPlans.find(p => p.name.includes('موسى هيثم'));
        if (!studentStaticPlans && name === 'عمر محمد مهند') studentStaticPlans = parsedPlans.find(p => p.name.includes('عمر'));
        if (!studentStaticPlans && name === 'باسل محمد موسى') studentStaticPlans = parsedPlans.find(p => p.name.includes('باسل'));
        if (!studentStaticPlans && name === 'كنان فادي') studentStaticPlans = parsedPlans.find(p => p.name.includes('كنان'));
        
        let tuesdayEntries = [];
        if (studentStaticPlans) {
            tuesdayEntries = studentStaticPlans.entries.filter(e => e.date === '06');
        }

        if (tuesdayEntries.length === 0) {
            console.log(`⚠️ No static plan found for ${student.name} on Tuesday. Proceeding with dummy session.`);
            // Just create a dummy session
            tuesdayEntries = [{ surahId: 1, toSurahId: 1, fromAyah: 1, toAyah: 999 }];
        }

        // 1. Mark Plan as Completed (find by surahId since dates might have shifted)
        // We will just process the first entry for the session creation
        let mainPlanEntry = null;
        for (const targetEntry of tuesdayEntries) {
            const planInDb = await prisma.studyPlanEntry.findFirst({
                where: {
                    studentId: student.id,
                    surahId: targetEntry.surahId,
                    isCompleted: false
                }
            });
            if (planInDb) {
                await prisma.studyPlanEntry.update({
                    where: { id: planInDb.id },
                    data: { isCompleted: true, actualDate: sessionDate }
                });
                console.log(`✅ [${student.name}] Marked shifted plan (Surah ${targetEntry.surahId}) as completed.`);
                if (!mainPlanEntry) mainPlanEntry = planInDb;
            }
        }
        
        const firstTarget = tuesdayEntries[0];
        const fromName = getSurahName(firstTarget.surahId);
        const toName = getSurahName(firstTarget.toSurahId || firstTarget.surahId);

        // 2. Create Session
        const existingSession = await prisma.session.findFirst({
            where: {
                studentId: student.id,
                date: { gte: new Date(`${day}T00:00:00+03:00`), lte: new Date(`${day}T23:59:59+03:00`) }
            }
        });

        if (!existingSession) {
            await prisma.session.create({
                data: {
                    studentId: student.id,
                    date: sessionDate,
                    murajaahFromSurah: fromName,
                    murajaahToSurah: toName,
                    murajaahFromAyah: firstTarget.fromAyah || 1,
                    murajaahToAyah: firstTarget.toAyah || 999,
                    resultString: 'ممتاز',
                    teacherId: teacherId
                }
            });
            console.log(`✅ [${student.name}] Created Session: ${fromName} -> ${toName}`);
        } else {
            console.log(`⚠️ [${student.name}] Session already exists for Tuesday`);
            // Update to use names if it's using numbers
            if (!isNaN(parseInt(existingSession.murajaahFromSurah))) {
                await prisma.session.update({
                    where: { id: existingSession.id },
                    data: { murajaahFromSurah: fromName, murajaahToSurah: toName }
                });
                console.log(`✅ [${student.name}] Fixed existing session names`);
            }
        }

        // 3. Give 1 point for Murajaah
        const pts = await prisma.autoPoint.findFirst({
            where: {
                studentId: student.id,
                reason: { contains: 'مراجعة' },
                createdAt: { gte: new Date(`${day}T00:00:00+03:00`), lte: new Date(`${day}T23:59:59+03:00`) }
            }
        });

        if (!pts) {
            await prisma.autoPoint.create({
                data: {
                    studentId: student.id,
                    amount: 1,
                    reason: 'رصد آلي (تسميع مقطع مراجعة)',
                    teacherId: 21,
                    createdAt: sessionDate
                }
            });
            console.log(`✅ [${student.name}] Awarded 1 Murajaah point`);
        } else {
            console.log(`⚠️ [${student.name}] Already has Murajaah point for Tuesday`);
        }
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
