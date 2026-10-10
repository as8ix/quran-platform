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
        'عمر محمد مهند',
        'يحيى عبدالله دعقين',
        'محمد محمود الديب',
        'أنس عاصم النمر',
        'عبدالله محسن بن غرامة',
        'عبدالرحمن أيمن الشريف',
        'عبدالرحمن محمود محمد',
        'عمار ياسر الحداد',
        'معاذ عبدالعزيز بخاري',
        'قصي ربيع'
    ];

    console.log('--- تقرير النقاط الحالي للطلاب ---');
    for (const name of studentsToProcess) {
        const student = await prisma.student.findFirst({
            where: { name: { contains: name } }
        });

        if (!student) {
            console.log(`❌ Student not found: ${name}`);
            continue;
        }

        const points = await prisma.autoPoint.findMany({
            where: { studentId: student.id },
            orderBy: { createdAt: 'asc' }
        });

        const totalPoints = points.reduce((sum, p) => sum + p.amount, 0);
        
        console.log(`\n👤 الطالب: ${student.name}`);
        console.log(`مجموع النقاط: ${totalPoints}`);
        if (points.length === 0) {
            console.log(`- لا يوجد نقاط مسجلة`);
        } else {
            const reasonsMap = {};
            points.forEach(p => {
                if (!reasonsMap[p.reason]) reasonsMap[p.reason] = 0;
                reasonsMap[p.reason] += p.amount;
            });
            
            Object.keys(reasonsMap).forEach(reason => {
                console.log(`  • ${reason}: ${reasonsMap[reason]} نقطة`);
            });
        }
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
