const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
    try {
        await prisma.point.create({
            data: {
                family: { connect: { id: 35 } },
                amount: 10,
                reason: 'test',
                category: 'ATTENDANCE',
                teacherId: 9
            }
        });
        console.log("Success");
    } catch (e) {
        console.error(e.message);
    } finally {
        await prisma.$disconnect();
    }
}
test();
