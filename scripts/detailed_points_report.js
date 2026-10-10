const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

const dayMap = {
    0: 'الأحد',
    1: 'الاثنين',
    2: 'الثلاثاء',
    3: 'الأربعاء',
    4: 'الخميس',
    5: 'الجمعة',
    6: 'السبت'
};

function getArabicDayName(dateInput) {
    const d = new Date(dateInput);
    return dayMap[d.getDay()];
}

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

    console.log('--- تقرير النقاط المفصل للطلاب ---');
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
                if (!reasonsMap[p.reason]) reasonsMap[p.reason] = [];
                reasonsMap[p.reason].push({ amount: p.amount, day: getArabicDayName(p.createdAt) });
            });
            
            Object.keys(reasonsMap).forEach(reason => {
                const items = reasonsMap[reason];
                const totalForReason = items.reduce((sum, i) => sum + i.amount, 0);
                
                // Group by day for nicer display
                const daysMap = {};
                items.forEach(i => {
                    if (!daysMap[i.day]) daysMap[i.day] = 0;
                    daysMap[i.day] += i.amount;
                });
                
                const daysStr = Object.keys(daysMap).map(d => {
                    if(daysMap[d] !== 1 && daysMap[d] !== -1 && daysMap[d] !== -2) {
                        return `${d} (${daysMap[d]} نقطة)`;
                    } else if (daysMap[d] === -1 || daysMap[d] === -2) {
                        return `${d} (${daysMap[d]} نقطة)`;
                    }
                    return d;
                }).join('، ');

                console.log(`  • ${reason}: ${totalForReason} نقطة (الأيام: ${daysStr})`);
            });
        }
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
