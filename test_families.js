const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const teacherId = 21;
    const teacher = await prisma.user.findUnique({
        where: { id: teacherId },
        include: { teacherHalaqas: true }
    });
    console.log("Teacher Halaqas:", teacher?.teacherHalaqas.map(h => h.id));

    const halaqas = teacher?.teacherHalaqas.map(h => h.id) || [];
    const families = await prisma.family.findMany({
        where: { halaqaId: { in: halaqas } }
    });
    console.log("Families:", families.map(f => ({ id: f.id, name: f.name, halaqaId: f.halaqaId })));
    
    // Check all families
    const allFamilies = await prisma.family.findMany();
    console.log("All Families:", allFamilies.map(f => ({ id: f.id, name: f.name, halaqaId: f.halaqaId })));
}
main();
