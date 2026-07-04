const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const families = await prisma.family.findMany();
    console.log("All Families:", families.map(f => ({ name: f.name, halaqaId: f.halaqaId, id: f.id })));
}
main();
