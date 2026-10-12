const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: "postgres://postgres:uqPyZMahLD7KoOLqf2gPPjV5mBdpf08PXefSV13X3E80y1D43pLOdOAoMqwvE6zI@91.99.129.212:5432/postgres"
    }
  }
});

async function main() {
  const halaqa = await prisma.halaqa.findUnique({
    where: { id: 13 },
    select: { id: true, name: true, teacherId: true, customCriteria: true }
  });

  console.log(`Halaqa: ${halaqa.name}`);
  console.log(`Custom Criteria:`, halaqa.customCriteria);

  const criteriaList = Array.isArray(halaqa.customCriteria)
    ? halaqa.customCriteria
    : (typeof halaqa.customCriteria === 'string' ? JSON.parse(halaqa.customCriteria) : []);

  const tajheezCrit = criteriaList.find(c => c.name.includes('التجهيز')) || {
    id: 'c_1791038098372',
    name: 'التجهيز من المنزل',
    points: 1
  };

  console.log(`Selected Criterion:`, tajheezCrit);

  // Search queries for the 11 requested students:
  const targetNames = [
    'يحيى عبدالله',
    'موسى هيثم',
    'محمد محمود الديب',
    'كنان فادي',
    'قصي ربيع',
    'عناني أشرف',
    'عمر محمد مهند',
    'عمار ياسر',
    'عبدالله محسن بن غرامة',
    'عبدالرحمن محمود',
    'سالم محمد الكيال'
  ];

  // Fetch all students in Halaqa 13
  const halaqaStudents = await prisma.student.findMany({
    where: { halaqaId: 13 },
    select: { id: true, name: true }
  });

  console.log(`\nTotal students in Halaqa 13: ${halaqaStudents.length}`);

  const matchedStudents = [];
  const unmatched = [];

  for (const query of targetNames) {
    const found = halaqaStudents.find(s => s.name.includes(query) || query.split(' ').every(part => s.name.includes(part)));
    if (found) {
      matchedStudents.push(found);
    } else {
      // Check in the entire database in case they are in another halaqa
      const globalFound = await prisma.student.findMany({
        where: { name: { contains: query } },
        select: { id: true, name: true, halaqaId: true }
      });
      unmatched.push({ query, globalFound });
    }
  }

  console.log('\n--- MATCHED STUDENTS IN HALAQA 13 ---');
  matchedStudents.forEach(s => console.log(`✓ ID: ${s.id} - ${s.name}`));

  if (unmatched.length > 0) {
    console.log('\n--- UNMATCHED / SEARCHED GLOBALLY ---');
    unmatched.forEach(u => console.log(`? Query: "${u.query}":`, u.globalFound));
  }

  const targetStudentIds = matchedStudents.map(s => s.id);
  const reasonText = `تقييم مخصص (${tajheezCrit.name})`;

  // 1. Update Attendance for 2026-10-11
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

    const existingStudentIdsWithAtt = new Set(attRecords.map(a => a.studentId));

    // Update existing records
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

      custom[tajheezCrit.id] = true;

      await prisma.attendance.update({
        where: { id: record.id },
        data: { customResults: custom }
      });
      console.log(`  Updated attendance ID ${record.id} for student ${record.studentId}`);
    }

    // For date 2026-10-11, if any student didn't have an attendance record, create one with PRESENT
    if (dateStr === '2026-10-11') {
      for (const s of matchedStudents) {
        if (!existingStudentIdsWithAtt.has(s.id)) {
          const newAtt = await prisma.attendance.create({
            data: {
              studentId: s.id,
              status: 'PRESENT',
              customResults: { [tajheezCrit.id]: true },
              date: startOfDay
            }
          });
          console.log(`  Created new attendance record ID ${newAtt.id} for student ${s.name} (${s.id})`);
        }
      }
    }
  }

  // 2. Award AutoPoint for "التجهيز" (1 point)
  console.log('\n--- AWARDING AUTO POINTS ---');
  const checkStart = new Date('2026-10-11T00:00:00.000Z');
  const checkEnd = new Date('2026-10-12T23:59:59.999Z');

  const existingAutoPoints = await prisma.autoPoint.findMany({
    where: {
      studentId: { in: targetStudentIds },
      reason: reasonText,
      createdAt: { gte: checkStart, lte: checkEnd }
    }
  });

  const studentsWithPoints = new Set(existingAutoPoints.map(p => p.studentId));
  const pointsToCreate = [];

  for (const s of matchedStudents) {
    if (!studentsWithPoints.has(s.id)) {
      pointsToCreate.push({
        studentId: s.id,
        amount: tajheezCrit.points || 1,
        reason: reasonText,
        teacherId: 21,
        mosqueId: 1
      });
      console.log(`  + Queuing ${tajheezCrit.points || 1} point for ${s.name} (${s.id})`);
    } else {
      console.log(`  = Already has point: ${s.name} (${s.id})`);
    }
  }

  if (pointsToCreate.length > 0) {
    const res = await prisma.autoPoint.createMany({ data: pointsToCreate });
    console.log(`\n✅ Successfully created ${res.count} AutoPoint records!`);
  } else {
    console.log('\nNo new AutoPoint records needed.');
  }

  // 3. Final verification
  console.log('\n--- FINAL VERIFICATION FOR 2026-10-11 ---');
  const finalAtt = await prisma.attendance.findMany({
    where: {
      studentId: { in: targetStudentIds },
      date: { gte: new Date('2026-10-11T00:00:00.000Z'), lte: new Date('2026-10-11T23:59:59.999Z') }
    },
    include: { student: { select: { name: true } } }
  });

  finalAtt.forEach(a => {
    console.log(`${a.student?.name} (${a.studentId}): customResults=${JSON.stringify(a.customResults)}`);
  });
}

main().catch(console.error).finally(() => prisma.$disconnect());
