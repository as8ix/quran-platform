const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
    const plans = await p.student.groupBy({
        by: ['reviewPlan'],
        _count: { id: true }
    });
    console.log('=== قيم reviewPlan الموجودة ===');
    plans.forEach(p => console.log(`"${p.reviewPlan}" → ${p._count.id} طالب`));

    const targets = await p.student.groupBy({
        by: ['dailyTargetPages'],
        _count: { id: true }
    });
    console.log('\n=== قيم dailyTargetPages الموجودة ===');
    targets.forEach(t => console.log(`${t.dailyTargetPages} صفحة → ${t._count.id} طالب`));

    await p.$disconnect();
}
main();
