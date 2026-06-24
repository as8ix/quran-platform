const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    try {
        const halaqas = await prisma.halaqa.findMany({
            where: { allowPeerPointsDelegation: true },
            select: { name: true }
        });
        console.log("Halaqas with delegation enabled:");
        halaqas.forEach(h => console.log("- " + h.name));
    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

main();
