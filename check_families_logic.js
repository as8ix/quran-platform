const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const teacherId = 21;
    
    const user = await prisma.user.findUnique({
        where: { id: teacherId },
        include: {
            teacherHalaqas: { select: { id: true } },
            assistantHalaqas: { select: { id: true } }
        }
    });

    const myHalaqaIds = [
        ...(user.teacherHalaqas?.map(h => h.id) || []),
        ...(user.assistantHalaqas?.map(h => h.id) || [])
    ];

    console.log("My Halaqa IDs:", myHalaqaIds);

    const families = await prisma.family.findMany({
        where: { halaqaId: { in: myHalaqaIds } },
        include: {
            students: { select: { id: true, name: true } }
        }
    });

    console.log("Families found:", families.map(f => f.name));
    console.log("Details:", JSON.stringify(families.map(f => ({ name: f.name, studentCount: f.students.length, halaqaId: f.halaqaId })), null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
