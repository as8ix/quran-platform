const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: "postgres://postgres:uqPyZMahLD7KoOLqf2gPPjV5mBdpf08PXefSV13X3E80y1D43pLOdOAoMqwvE6zI@91.99.129.212:5432/postgres"
    }
  }
});

async function main() {
  const targetStudentIds = [408, 411, 416, 420, 424, 423, 419, 409];
  const lebasCriteriaId = "c_1791038010937";
  const criteriaName = "اللباس";
  const reasonText = `تقييم مخصص (${criteriaName})`;

  console.log('Connecting to live production database...');

  const halaqa = await prisma.halaqa.findUnique({
    where: { id: 13 },
    select: { id: true, name: true, teacherId: true, customCriteria: true }
  });

  console.log(`Halaqa found: ${halaqa.name} (Teacher ID: ${halaqa.teacherId})`);
  console.log(`Criteria:`, halaqa.customCriteria);

  // 1. Fetch students to confirm names
  const students = await prisma.student.findMany({
    where: { id: { in: targetStudentIds } },
    select: { id: true, name: true }
  });

  console.log('\n--- TARGET STUDENTS ---');
  students.forEach(s => console.log(`ID: ${s.id} - ${s.name}`));

  // 2. Attendance date: check 2026-10-11 and 2026-10-12
  const datesToCheck = ['2026-10-11', '2026-10-12'];
  
  for (const dateStr of datesToCheck) {
    const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
    const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);

    const attRecords = await prisma.attendance.findMany({
      where: {
        studentId: { in: targetStudentIds },
        date: { gte: startOfDay, lte: endOfDay }
      }
    });

    console.log(`\nFound ${attRecords.length} attendance records for date ${dateStr}`);

    for (const record of attRecords) {
      let custom = {};
      if (record.customResults) {
        try {
          custom = typeof record.customResults === 'string'
            ? JSON.parse(record.customResults)
            : record.customResults;
        } catch (e) {
          custom = {};
        }
      }

      custom[lebasCriteriaId] = true;

      await prisma.attendance.update({
        where: { id: record.id },
        data: {
          customResults: custom
        }
      });
      console.log(`  Updated Attendance ID ${record.id} for student ${record.studentId}: set customResults[${lebasCriteriaId}] = true`);
    }
  }

  // 3. Award AutoPoints for "اللباس" (1 point each)
  console.log('\n--- AWARDING AUTO POINTS ---');
  // Check if they already have an autoPoint for 'تقييم مخصص (اللباس)' on 2026-10-11 or 2026-10-12
  const checkStart = new Date('2026-10-11T00:00:00.000Z');
  const checkEnd = new Date('2026-10-12T23:59:59.999Z');

  const existingAutoPoints = await prisma.autoPoint.findMany({
    where: {
      studentId: { in: targetStudentIds },
      reason: reasonText,
      createdAt: { gte: checkStart, lte: checkEnd }
    }
  });

  const existingStudentsWithPoints = new Set(existingAutoPoints.map(p => p.studentId));

  const pointsToCreate = [];
  for (const s of students) {
    if (!existingStudentsWithPoints.has(s.id)) {
      pointsToCreate.push({
        studentId: s.id,
        amount: 1,
        reason: reasonText,
        teacherId: 21, // active teacher / creator
        mosqueId: 1
      });
      console.log(`  + Queued 1 point for ${s.name} (${s.id})`);
    } else {
      console.log(`  = Student ${s.name} (${s.id}) already has points for ${reasonText}`);
    }
  }

  if (pointsToCreate.length > 0) {
    const res = await prisma.autoPoint.createMany({
      data: pointsToCreate
    });
    console.log(`\n Successfully created ${res.count} AutoPoint records!`);
  } else {
    console.log('\nNo new AutoPoint records needed to be created.');
  }

  console.log('\n--- VERIFYING FINAL ATTENDANCE & POINTS ---');
  const verifyAtt = await prisma.attendance.findMany({
    where: {
      studentId: { in: targetStudentIds },
      date: { gte: new Date('2026-10-11T00:00:00.000Z'), lte: new Date('2026-10-11T23:59:59.999Z') }
    }
  });
  verifyAtt.forEach(a => {
    console.log(`Student ${a.studentId}: status=${a.status}, customResults=${JSON.stringify(a.customResults)}`);
  });

  const verifyPts = await prisma.autoPoint.findMany({
    where: {
      studentId: { in: targetStudentIds },
      reason: reasonText
    },
    orderBy: { createdAt: 'desc' },
    take: 10
  });
  console.log(`\nVerified ${verifyPts.length} AutoPoint records for "${reasonText}":`);
  verifyPts.forEach(p => console.log(`  ID: ${p.id}, Student: ${p.studentId}, Amount: ${p.amount}, Reason: ${p.reason}, CreatedAt: ${p.createdAt}`));
}

main().catch(console.error).finally(() => prisma.$disconnect());
