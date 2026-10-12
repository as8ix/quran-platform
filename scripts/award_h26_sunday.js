const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: "postgres://postgres:uqPyZMahLD7KoOLqf2gPPjV5mBdpf08PXefSV13X3E80y1D43pLOdOAoMqwvE6zI@91.99.129.212:5432/postgres"
    }
  }
});

async function main() {
  console.log('Connecting to live production database...');

  // Halaqa 26: ثالث متوسط - حَلْقَةُ مُصْعَبِ بْنِ عُمَيْر
  const halaqaId = 26;
  const teacherId = 15;
  const sundayDate = new Date('2026-10-11T12:00:00.000Z');

  const startOfDay = new Date('2026-10-11T00:00:00.000Z');
  const endOfDay = new Date('2026-10-11T23:59:59.999Z');

  // Criteria definition for Halaqa 26:
  // c_1791256935860 -> اللباس (1 point)
  // c_1791256957793 -> التجهيز (1 point)
  const criteriaMap = {
    'c_1791256935860': { name: 'اللباس', points: 1 },
    'c_1791256957793': { name: 'التجهيز', points: 1 }
  };

  // 1. Fetch attendance records for Halaqa 26 on Sunday 2026-10-11
  const students = await prisma.student.findMany({
    where: { halaqaId },
    select: { id: true, name: true }
  });
  const studentMap = new Map(students.map(s => [s.id, s.name]));

  const attendances = await prisma.attendance.findMany({
    where: {
      studentId: { in: students.map(s => s.id) },
      date: { gte: startOfDay, lte: endOfDay }
    }
  });

  console.log(`\nFound ${attendances.length} attendance records for Halaqa 26 on 2026-10-11:`);

  const pointsToCreate = [];
  const autoPointsToCreate = [];

  for (const att of attendances) {
    if (!att.customResults) continue;
    let custom = {};
    try {
      custom = typeof att.customResults === 'string' ? JSON.parse(att.customResults) : att.customResults;
    } catch (e) {
      continue;
    }

    const sName = studentMap.get(att.studentId) || `طالب ${att.studentId}`;

    for (const [critId, isDone] of Object.entries(custom)) {
      if (!isDone) continue;
      const crit = criteriaMap[critId];
      if (!crit) continue;

      const reason = `تقييم مخصص (${crit.name})`;
      console.log(`- ${sName} (ID: ${att.studentId}): يستحق ${crit.points} نقطة لـ "${crit.name}"`);

      pointsToCreate.push({
        studentId: att.studentId,
        amount: crit.points,
        reason: reason,
        category: 'ATTENDANCE',
        teacherId: teacherId,
        createdAt: sundayDate
      });

      autoPointsToCreate.push({
        studentId: att.studentId,
        amount: crit.points,
        reason: reason,
        teacherId: teacherId,
        mosqueId: 1,
        createdAt: sundayDate
      });
    }
  }

  console.log(`\nTotal points to create: ${pointsToCreate.length}`);

  // 2. Insert into Point table (Main points balance & profile)
  // Check existing Point records for that day to avoid duplicate awards
  const existingPoints = await prisma.point.findMany({
    where: {
      studentId: { in: students.map(s => s.id) },
      reason: { startsWith: 'تقييم مخصص' },
      createdAt: { gte: startOfDay, lte: endOfDay }
    }
  });

  const existingPointKeys = new Set(existingPoints.map(p => `${p.studentId}_${p.reason}`));
  const filteredPoints = pointsToCreate.filter(p => !existingPointKeys.has(`${p.studentId}_${p.reason}`));

  if (filteredPoints.length > 0) {
    const pRes = await prisma.point.createMany({
      data: filteredPoints
    });
    console.log(`✅ Successfully inserted ${pRes.count} records into Point table!`);
  } else {
    console.log(`ℹ️ All Point records already exist for 2026-10-11.`);
  }

  // 3. Update existing AutoPoints created today to date 2026-10-11 if they were created with now()
  const nowStart = new Date('2026-10-12T00:00:00.000Z');
  const misdatedAutoPoints = await prisma.autoPoint.updateMany({
    where: {
      studentId: { in: students.map(s => s.id) },
      reason: { startsWith: 'تقييم مخصص' },
      createdAt: { gte: nowStart }
    },
    data: {
      createdAt: sundayDate
    }
  });
  console.log(`✅ Updated ${misdatedAutoPoints.count} AutoPoint records to Sunday 2026-10-11!`);

  // Verify total points for each student
  console.log('\n--- VERIFICATION: POINTS PER STUDENT FOR SUNDAY 2026-10-11 ---');
  const allSundayPoints = await prisma.point.findMany({
    where: {
      studentId: { in: students.map(s => s.id) },
      createdAt: { gte: startOfDay, lte: endOfDay }
    },
    include: { student: { select: { name: true } } }
  });

  allSundayPoints.forEach(p => {
    console.log(`Student: ${p.student?.name} (${p.studentId}) | +${p.amount} | ${p.reason} | ${p.createdAt.toISOString()}`);
  });
}

main().catch(console.error).finally(() => prisma.$disconnect());
