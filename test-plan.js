const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const student = await prisma.user.findFirst({
        where: { name: { contains: 'عبدالله' }, role: 'STUDENT' },
        include: { planEntries: true }
    });
    if (!student) {
        console.log('Student not found');
        return;
    }
    console.log('Student:', student.name, 'ID:', student.id);
    console.log('Plan entries count:', student.planEntries.length);
    if (student.planEntries.length > 0) {
        console.log('First entry date:', student.planEntries[0].date);
    }
}
main().catch(console.error).finally(() => prisma.$disconnect());
