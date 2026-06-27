const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
    try {
        const f = await prisma.family.findMany();
        console.log(JSON.stringify(f, null, 2));
    } catch(e) {
        console.error(e.message);
    }
}
run().finally(() => prisma.$disconnect());
