const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
    try {
        const familyId = 23; // 'الرُشد'
        await prisma.student.updateMany({
            where: { familyId },
            data: { familyId: null }
        });

        await prisma.family.delete({
            where: { id: familyId }
        });
        console.log('success');
    } catch(e) {
        console.error(e.message);
    }
}
run().finally(() => prisma.$disconnect());
