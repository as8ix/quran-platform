const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    const studentsToProcess = [
        'موسى هيثم موسى',
        'عمر محمد مهند',
        'يحيى عبدالله دعقين',
        'قصي ربيع',
        'كنان فادي',
        'أنس عاصم النمر',
        'عبدالرحمن أيمن الشريف',
        'عبدالرحمن محمود محمد',
        'معاذ عبدالعزيز بخاري',
        'باسل محمد موسى'
    ];

    const day = '2026-10-06';
    const startOfDay = new Date(`${day}T00:00:00+03:00`);
    const endOfDay = new Date(`${day}T23:59:59+03:00`);

    console.log('--- تفاصيل يوم الثلاثاء للمجموعة المحددة ---');
    for (const name of studentsToProcess) {
        const student = await prisma.student.findFirst({
            where: { name: { contains: name } }
        });

        if (!student) continue;

        const session = await prisma.session.findFirst({
            where: {
                studentId: student.id,
                date: { gte: startOfDay, lte: endOfDay }
            }
        });

        const points = await prisma.autoPoint.findMany({
            where: { studentId: student.id }
        });

        const totalPoints = points.reduce((sum, p) => sum + p.amount, 0);

        let addedStr = 'لم يتم إضافة جلسة جديدة';
        if (session && session.murajaahFromSurah) {
            addedStr = `${session.murajaahFromSurah} ⬅️ ${session.murajaahToSurah}`;
        }
        
        console.log(`👤 ${student.name.split(' ').slice(0,2).join(' ')}`);
        console.log(`   الجلسة المُضافة: ${addedStr}`);
        console.log(`   المجموع الكلي للنقاط: ${totalPoints}`);
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
