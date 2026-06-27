const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
    try {
        const points = await prisma.point.findMany({ where: { familyId: { not: null } } });
        console.log('Points with family:', points.length);
        if (points.length > 0) {
            console.log('Trying to delete the family with point:', points[0].familyId);
            await prisma.family.delete({ where: { id: points[0].familyId } });
            console.log('Deleted successfully with cascade!');
        }
    } catch(e) {
        console.error(e.message);
    }
}
run().finally(() => prisma.$disconnect());
