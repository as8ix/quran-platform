const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const teachers = await prisma.user.findMany({
        where: { name: { contains: 'عبدالله' } }
    });
    console.log('Teachers matching Abdullah:', JSON.stringify(teachers, null, 2));

    const teacherIds = teachers.map(t => t.id);

    const halaqas = await prisma.halaqa.findMany({
        where: {
            OR: [
                { teacherId: { in: teacherIds } },
                { assistants: { some: { id: { in: teacherIds } } } }
            ]
        },
        include: {
            teacher: { select: { id: true, name: true } },
            assistants: { select: { id: true, name: true } },
            mergedWith: { select: { id: true, name: true } },
            mergedPartner: { select: { id: true, name: true } },
            _count: { select: { students: true } }
        }
    });
    console.log('Halaqas matching Abdullah:', JSON.stringify(halaqas, null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
