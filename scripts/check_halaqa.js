const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // Find the halaqa
  const halaqas = await prisma.halaqa.findMany({
    where: { name: { contains: 'ثانوي' } },
    include: {
      students: { select: { id: true, name: true, username: true } },
      autoPointSetting: true,
      teacher: { select: { id: true, name: true, username: true } }
    }
  });

  for (const h of halaqas) {
    console.log(`\n=== حلقة: ${h.name} (ID: ${h.id}) ===`);
    console.log(`المعلم: ${h.teacher?.name || 'لا يوجد'} (ID: ${h.teacher?.id})`);
    console.log(`عدد الطلاب: ${h.students.length}`);
    console.log(`إعدادات النقاط التلقائية:`, h.autoPointSetting || 'لا يوجد');
    console.log(`\nالطلاب:`);
    for (const s of h.students) {
      console.log(`  - ${s.name} (ID: ${s.id}, username: ${s.username})`);
    }
  }

  // Check existing auto points
  const autoPoints = await prisma.autoPoint.findMany({
    take: 5,
    orderBy: { createdAt: 'desc' }
  });
  console.log(`\nآخر 5 نقاط تلقائية:`, autoPoints);
}

main().catch(console.error).finally(() => prisma.$disconnect());
