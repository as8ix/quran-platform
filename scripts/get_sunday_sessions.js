const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    // 2026-10-04
    const startOfDay = new Date('2026-10-04T00:00:00+03:00');
    const endOfDay = new Date('2026-10-04T23:59:59+03:00');

    const sessions = await prisma.session.findMany({
        where: {
            date: { gte: startOfDay, lte: endOfDay },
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

    // deduplicate by student name
    const uniqueStudents = Array.from(new Set(sessions.map(s => s.student.name)));
    
    console.log(`\n=== الطلاب اللي سمعوا (أو ترصدت لهم جلسة) يوم الأحد 4 أكتوبر (${uniqueStudents.length} طلاب) ===`);
    uniqueStudents.sort().forEach((name, i) => {
        console.log(`${i + 1}. ${name}`);
    });
})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
