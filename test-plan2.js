const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const student = await prisma.student.findFirst({
        where: { name: { contains: 'عبدالله' } },
        include: { StudyPlanEntry: true }
    });
    if (!student) {
        console.log('Student not found');
        return;
    }
    console.log('Student:', student.name, 'ID:', student.id);
    console.log('Plan entries count:', student.StudyPlanEntry.length);
    if (student.StudyPlanEntry.length > 0) {
        console.log('First entry date:', student.StudyPlanEntry[0].date);
        console.log('First entry surahId:', student.StudyPlanEntry[0].surahId);
    }
}
main().catch(console.error).finally(() => prisma.$disconnect());
