const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

const dayRange = (day) => {
    const start = new Date(`${day}T00:00:00+03:00`);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    return { start, end };
};

(async () => {
    const days = ['2026-10-04', '2026-10-05'];
    
    for (const day of days) {
        const { start, end } = dayRange(day);
        
        const attendance = await prisma.attendance.findMany({
            where: {
                date: { gte: start, lt: end },
                status: { in: ['PRESENT', 'حاضر'] },
                student: {
                    halaqa: {
                        name: { contains: 'اول ثانوي' }
                    }
                }
            },
            select: {
                student: {
                    select: { name: true }
                }
            },
            orderBy: { student: { name: 'asc' } }
        });
        
        console.log(`\n=== حضور يوم ${day === '2026-10-04' ? 'الأحد 4/10' : 'الاثنين 5/10'} (${attendance.length} طلاب) ===`);
        attendance.forEach((a, i) => {
            console.log(`${i + 1}. ${a.student.name}`);
        });
    }
})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
