const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    try {
        const points = await prisma.point.findMany({
            take: 1,
            include: { teacher: true, observerStudent: true }
        });
        console.log("Success:", points);
    } catch (e) {
        console.error("Error:", e.message);
    } finally {
        await prisma.$disconnect();
    }
}
main();
