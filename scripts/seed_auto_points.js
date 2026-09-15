const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const halaqaId = 3; // اولى ثانوي
  const teacherId = 6; // عبدالعزيز سفياني

  // جيب الطلاب
  const students = await prisma.student.findMany({
    where: { halaqaId },
    select: { id: true, name: true }
  });

  console.log(`🎯 إضافة نقاط تلقائية لـ ${students.length} طالب في حلقة أولى ثانوي...\n`);

  const reasons = [
    { reason: 'حضور', amount: 1 },
    { reason: 'حضور', amount: 1 },
    { reason: 'تأخر', amount: 0 },
    { reason: 'حفظ', amount: 2 },
    { reason: 'حفظ', amount: 2 },
    { reason: 'مراجعة', amount: 1 },
    { reason: 'مراجعة', amount: 1 },
    { reason: 'غياب', amount: -1 },
  ];

  // نسوي نقاط لآخر 7 أيام
  const now = new Date();
  let totalCreated = 0;

  for (const student of students) {
    const pointsForStudent = [];

    for (let daysAgo = 0; daysAgo < 7; daysAgo++) {
      const date = new Date(now);
      date.setDate(date.getDate() - daysAgo);
      date.setHours(8 + Math.floor(Math.random() * 4), Math.floor(Math.random() * 60), 0, 0);

      // كل يوم نعطي 2-4 نقاط عشوائية
      const dailyCount = 2 + Math.floor(Math.random() * 3);
      
      for (let i = 0; i < dailyCount; i++) {
        const pick = reasons[Math.floor(Math.random() * reasons.length)];
        pointsForStudent.push({
          studentId: student.id,
          amount: pick.amount,
          reason: pick.reason,
          teacherId: teacherId,
          mosqueId: 1,
          createdAt: date,
        });
      }
    }

    // أدخلهم دفعة وحدة
    const result = await prisma.autoPoint.createMany({
      data: pointsForStudent
    });
    
    totalCreated += result.count;
    console.log(`  ✅ ${student.name}: ${result.count} نقطة`);
  }

  console.log(`\n🎉 تم إضافة ${totalCreated} نقطة تلقائية بنجاح!`);

  // تأكد
  const total = await prisma.autoPoint.count();
  console.log(`📊 إجمالي النقاط التلقائية في القاعدة: ${total}`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
