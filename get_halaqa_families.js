const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const halaqas = await prisma.halaqa.findMany({
        where: { name: { contains: "زيد" } },
        include: { families: true }
    });
    
    console.log("Halaqas found:", JSON.stringify(halaqas.map(h => ({
        id: h.id,
        name: h.name,
        families: h.families.map(f => f.name)
    })), null, 2));
}

main();
