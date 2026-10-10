const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    const day = '2026-10-05';
    const startOfDay = new Date(`${day}T00:00:00+03:00`);
    const endOfDay = new Date(`${day}T23:59:59+03:00`);

    const points = await prisma.autoPoint.findMany({
        where: {
            createdAt: { gte: startOfDay, lte: endOfDay },
            student: {
                halaqa: {
                    name: { contains: 'اول ثانوي' }
                }
            }
        },
        include: {
            student: true
        }
    });

    const byStudent = {};
    for (const p of points) {
        const name = p.student.name;
        if (!byStudent[name]) byStudent[name] = [];
        byStudent[name].push({ reason: p.reason, amount: p.amount });
    }

    console.log(`\n=== تفاصيل النقاط التلقائية ليوم الأحد ===`);
    const sortedNames = Object.keys(byStudent).sort();
    
    sortedNames.forEach((name, i) => {
        const pts = byStudent[name];
        const total = pts.reduce((sum, p) => sum + p.amount, 0);
        console.log(`\n${i + 1}. ${name} (إجمالي: ${total} نقاط)`);
        pts.forEach(p => {
            console.log(`   - ${p.reason}: ${p.amount} نقطة`);
        });
    });

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
