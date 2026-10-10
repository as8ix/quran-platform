const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

const parseDate = (d) => new Date(`2026-10-${d}T12:00:00+03:00`);

const plans = [
    {
        name: 'عناني أشرف العناني',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 72, toSurahId: 76 },
            { date: '05', type: 'MURAJAAH', surahId: 77, toSurahId: 84 },
            { date: '06', type: 'MURAJAAH', surahId: 85, toSurahId: 98 },
            { date: '07', type: 'MURAJAAH', surahId: 99, toSurahId: 114 },
            { date: '07', type: 'MURAJAAH', surahId: 34, toSurahId: 34 }
        ]
    },
    {
        name: 'محمد عمر محمد مهند الحجار',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 67, toSurahId: 63 },
            { date: '05', type: 'MURAJAAH', surahId: 62, toSurahId: 60 },
            { date: '06', type: 'MURAJAAH', surahId: 59, toSurahId: 59 },
            { date: '06', type: 'MURAJAAH', surahId: 114, toSurahId: 97 },
            { date: '07', type: 'MURAJAAH', surahId: 58, toSurahId: 58 },
            { date: '07', type: 'MURAJAAH', surahId: 96, toSurahId: 82 }
        ]
    },
    {
        name: 'عبدالله محسن بن غرامة',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 63, toSurahId: 68 },
            { date: '05', type: 'MURAJAAH', surahId: 59, toSurahId: 62 },
            { date: '06', type: 'MURAJAAH', surahId: 57, toSurahId: 58 },
            { date: '07', type: 'MURAJAAH', surahId: 54, toSurahId: 56 }
        ]
    },
    {
        name: 'يحيى عبدالله دعقين',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 51, toSurahId: 53 },
            { date: '05', type: 'MURAJAAH', surahId: 54, toSurahId: 56 },
            { date: '06', type: 'MURAJAAH', surahId: 57, toSurahId: 58 },
            { date: '07', type: 'MURAJAAH', surahId: 59, toSurahId: 62 }
        ]
    },
    {
        name: 'قصي ربيع الجنادي',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 69, toSurahId: 73 },
            { date: '05', type: 'MURAJAAH', surahId: 74, toSurahId: 79 },
            { date: '06', type: 'MURAJAAH', surahId: 80, toSurahId: 90 },
            { date: '07', type: 'MURAJAAH', surahId: 91, toSurahId: 114 }
        ]
    },
    {
        name: 'سالم محمد الكيال',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 59, toSurahId: 65 },
            { date: '05', type: 'MURAJAAH', surahId: 57, toSurahId: 58 },
            { date: '06', type: 'MURAJAAH', surahId: 54, toSurahId: 56 },
            { date: '07', type: 'MURAJAAH', surahId: 50, toSurahId: 53 }
        ]
    },
    {
        name: 'موسى هيثم موسى أبوعودة',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 62, toSurahId: 66 },
            { date: '05', type: 'MURAJAAH', surahId: 67, toSurahId: 71 },
            { date: '06', type: 'MURAJAAH', surahId: 72, toSurahId: 77 },
            { date: '07', type: 'MURAJAAH', surahId: 78, toSurahId: 87 }
        ]
    },
    {
        name: 'عبدالرحمن يحيى الشحود',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 91, toSurahId: 114 },
            { date: '05', type: 'MURAJAAH', surahId: 80, toSurahId: 90 },
            { date: '06', type: 'MURAJAAH', surahId: 74, toSurahId: 79 },
            { date: '07', type: 'MURAJAAH', surahId: 69, toSurahId: 73 }
        ]
    },
    {
        name: 'ماهر كيلاني',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 91, toSurahId: 114 },
            { date: '05', type: 'MURAJAAH', surahId: 80, toSurahId: 90 },
            { date: '06', type: 'MURAJAAH', surahId: 74, toSurahId: 79 },
            { date: '07', type: 'MURAJAAH', surahId: 69, toSurahId: 73 }
        ]
    },
    {
        name: 'علي قعقاع الفرهود',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 91, toSurahId: 114 },
            { date: '05', type: 'MURAJAAH', surahId: 80, toSurahId: 90 },
            { date: '06', type: 'MURAJAAH', surahId: 74, toSurahId: 79 },
            { date: '07', type: 'MURAJAAH', surahId: 69, toSurahId: 73 }
        ]
    },
    {
        name: 'إبراهيم النقيب',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 91, toSurahId: 114 },
            { date: '05', type: 'MURAJAAH', surahId: 80, toSurahId: 90 },
            { date: '06', type: 'MURAJAAH', surahId: 74, toSurahId: 79 },
            { date: '07', type: 'MURAJAAH', surahId: 69, toSurahId: 73 }
        ]
    },
    {
        name: 'عبدالله المزمومي',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 91, toSurahId: 114 },
            { date: '05', type: 'MURAJAAH', surahId: 80, toSurahId: 90 },
            { date: '06', type: 'MURAJAAH', surahId: 74, toSurahId: 79 },
            { date: '07', type: 'MURAJAAH', surahId: 69, toSurahId: 73 }
        ]
    },
    {
        name: 'عبدالرحمن أيمن الشريف',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 91, toSurahId: 114 },
            { date: '05', type: 'MURAJAAH', surahId: 80, toSurahId: 90 },
            { date: '06', type: 'MURAJAAH', surahId: 74, toSurahId: 79 },
            { date: '07', type: 'MURAJAAH', surahId: 69, toSurahId: 73 }
        ]
    },
    {
        name: 'عمار ياسر الحداد',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 91, toSurahId: 114 },
            { date: '05', type: 'MURAJAAH', surahId: 90, toSurahId: 80 },
            { date: '06', type: 'MURAJAAH', surahId: 74, toSurahId: 79 },
            { date: '07', type: 'MURAJAAH', surahId: 69, toSurahId: 73 }
        ]
    },
    {
        name: 'باسم هاني خضر',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 61, toSurahId: 66 },
            { date: '05', type: 'MURAJAAH', surahId: 58, toSurahId: 60 },
            { date: '06', type: 'MURAJAAH', surahId: 55, toSurahId: 57 },
            { date: '07', type: 'MURAJAAH', surahId: 52, toSurahId: 54 }
        ]
    },
    {
        name: 'أنس عاصم النمر',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 58, toSurahId: 59 },
            { date: '04', type: 'MURAJAAH', surahId: 90, toSurahId: 114 },
            { date: '05', type: 'MURAJAAH', surahId: 80, toSurahId: 89 },
            { date: '06', type: 'MURAJAAH', surahId: 74, toSurahId: 79 },
            { date: '07', type: 'MURAJAAH', surahId: 69, toSurahId: 73 }
        ]
    },
    {
        name: 'كنان فادي حجق',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 79, toSurahId: 89 },
            { date: '05', type: 'MURAJAAH', surahId: 72, toSurahId: 78 },
            { date: '06', type: 'MURAJAAH', surahId: 66, toSurahId: 71 },
            { date: '07', type: 'MURAJAAH', surahId: 60, toSurahId: 65 }
        ]
    },
    {
        name: 'عبدالرحمن محمود محمد',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 63, toSurahId: 69 },
            { date: '05', type: 'MURAJAAH', surahId: 59, toSurahId: 62 },
            { date: '06', type: 'MURAJAAH', surahId: 58, toSurahId: 58 },
            { date: '06', type: 'MURAJAAH', surahId: 97, toSurahId: 114 },
            { date: '07', type: 'MURAJAAH', surahId: 82, toSurahId: 96 }
        ]
    },
    {
        name: 'محمد وليد العبدالله',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 93, toSurahId: 102 },
            { date: '05', type: 'MURAJAAH', surahId: 103, toSurahId: 114 },
            { date: '05', type: 'MURAJAAH', surahId: 67, toSurahId: 67, fromAyah: 1, toAyah: 12 },
            { date: '06', type: 'MURAJAAH', surahId: 67, toSurahId: 69, fromAyah: 13 },
            { date: '07', type: 'MURAJAAH', surahId: 70, toSurahId: 72, toAyah: 13 }
        ]
    },
    {
        name: 'باسل محمد موسى أبوعودة',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 72, toSurahId: 77 },
            { date: '05', type: 'MURAJAAH', surahId: 67, toSurahId: 71 },
            { date: '06', type: 'MURAJAAH', surahId: 62, toSurahId: 66 },
            { date: '07', type: 'MURAJAAH', surahId: 60, toSurahId: 61 }
        ]
    },
    {
        name: 'معاذ عبدالعزيز بخاري',
        entries: [
            { date: '04', type: 'MURAJAAH', surahId: 35, toSurahId: 36 },
            { date: '05', type: 'MURAJAAH', surahId: 33, toSurahId: 33, fromAyah: 1, toAyah: 30 },
            { date: '05', type: 'MURAJAAH', surahId: 34, toSurahId: 34 },
            { date: '06', type: 'MURAJAAH', surahId: 32, toSurahId: 32 },
            { date: '06', type: 'MURAJAAH', surahId: 33, toSurahId: 33, fromAyah: 31 },
            { date: '07', type: 'MURAJAAH', surahId: 30, toSurahId: 31 }
        ]
    }
];

(async () => {
    let createdCount = 0;
    
    for (const p of plans) {
        let student = await prisma.student.findFirst({
            where: { name: { contains: p.name } }
        });
        
        // Try fallback for some names
        if (!student) {
            const shortName = p.name.split(' ').slice(0,2).join(' ');
            student = await prisma.student.findFirst({
                where: { name: { contains: shortName } }
            });
        }
        
        if (!student) {
            console.error(`Student not found: ${p.name}`);
            continue;
        }

        console.log(`Processing student: ${student.name} (ID: ${student.id})`);

        // Delete plans for these specific days only to not mess up future/past if any
        const dates = ['04', '05', '06', '07'].map(parseDate);
        
        for (const date of dates) {
            const startOfDay = new Date(date);
            startOfDay.setHours(0,0,0,0);
            const endOfDay = new Date(date);
            endOfDay.setHours(23,59,59,999);
            
            await prisma.studyPlanEntry.deleteMany({
                where: { 
                    studentId: student.id,
                    date: { gte: startOfDay, lte: endOfDay }
                }
            });
        }
        
        const newEntries = p.entries.map(e => ({
            studentId: student.id,
            date: parseDate(e.date),
            type: e.type,
            surahId: e.surahId,
            toSurahId: e.toSurahId,
            fromAyah: e.fromAyah || 1,
            toAyah: e.toAyah || 999,
            isCompleted: false
        }));

        await prisma.studyPlanEntry.createMany({ data: newEntries });
        createdCount += newEntries.length;
    }

    console.log(`Finished inserting ${createdCount} entries.`);

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
