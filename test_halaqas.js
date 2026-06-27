const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
    const halaqas = await prisma.halaqa.findMany({
        where: {
            OR: [
                { name: { contains: 'زيد' } },
                { name: { contains: 'التكرار' } },
                { name: { contains: 'ثانوي' } }
            ]
        },
        include: { families: true }
    });
    console.log(JSON.stringify(halaqas, null, 2));
}
run().catch(console.error).finally(() => prisma.$disconnect());
