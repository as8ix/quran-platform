const { PrismaClient } = require('./node_modules/@prisma/client');
const p = new PrismaClient();

async function main() {
    // بسام id=13
    const halaqas = await p.halaqa.findMany({
        where: { teacherId: 13 },
        include: {
            teacher: { select: { id: true, name: true } },
            mergedWith: { select: { id: true, name: true } },
            mergedPartner: { select: { id: true, name: true } },
        }
    });

    console.log('Halaqas for بسام:');
    halaqas.forEach(h => {
        console.log(JSON.stringify({
            id: h.id,
            name: h.name,
            mergedWithId: h.mergedWithId,
            mergedWith: h.mergedWith,
            mergedPartner: h.mergedPartner,
        }, null, 2));
    });

    // Also check عبدالعزيز id=6
    const halaqas2 = await p.halaqa.findMany({
        where: { teacherId: 6 },
        include: {
            teacher: { select: { id: true, name: true } },
            mergedWith: { select: { id: true, name: true } },
            mergedPartner: { select: { id: true, name: true } },
        }
    });

    console.log('\nHalaqas for عبدالعزيز:');
    halaqas2.forEach(h => {
        console.log(JSON.stringify({
            id: h.id,
            name: h.name,
            mergedWithId: h.mergedWithId,
            mergedWith: h.mergedWith,
            mergedPartner: h.mergedPartner,
        }, null, 2));
    });
}

main().catch(console.error).finally(() => p.$disconnect());
