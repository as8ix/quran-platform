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

    const points = await prisma.autoPoint.findMany({
        where: {
            createdAt: { gte: startOfDay, lte: endOfDay },
            reason: { contains: 'تسميع' },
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

    const manualPoints = await prisma.point.findMany({
        where: {
            createdAt: { gte: startOfDay, lte: endOfDay },
            reason: { contains: 'تسميع' },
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

    console.log(`\n=== نقاط التسميع التلقائية (AutoPoint) ليوم الأحد ===`);
    console.log(`العدد: ${points.length}`);
    if (points.length > 0) {
        points.forEach(p => console.log(`- ${p.student.name}: ${p.amount} نقطة (${p.reason})`));
    }

    console.log(`\n=== نقاط التسميع اليدوية/العامة (Point) ليوم الأحد ===`);
    console.log(`العدد: ${manualPoints.length}`);
    if (manualPoints.length > 0) {
        manualPoints.forEach(p => console.log(`- ${p.student.name}: ${p.amount} نقطة (${p.reason})`));
    }

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
