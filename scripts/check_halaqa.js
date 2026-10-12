const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: "postgres://postgres:uqPyZMahLD7KoOLqf2gPPjV5mBdpf08PXefSV13X3E80y1D43pLOdOAoMqwvE6zI@91.99.129.212:5432/postgres"
    }
  }
});

async function main() {
  const h13 = await prisma.halaqa.findUnique({
    where: { id: 13 },
    include: {
      autoPointSetting: true
    }
  });

  console.log('--- AUTO POINT SETTINGS FOR HALAQA 13 ---');
  console.log(h13.autoPointSetting);

  // Check recent attendance for Halaqa 13
  const studentIds = [408, 411, 416, 420, 424, 423, 419, 409];
  const atts = await prisma.attendance.findMany({
    where: {
      studentId: { in: studentIds }
    },
    orderBy: { date: 'desc' },
    take: 20
  });

  console.log('\n--- ATTENDANCE FOR THESE 8 STUDENTS ---');
  atts.forEach(a => {
    console.log(`Student ${a.studentId}: date=${a.date.toISOString().split('T')[0]}, status=${a.status}, customResults=${JSON.stringify(a.customResults)}`);
  });

  // Check recent Points / AutoPoints for these students
  const pts = await prisma.point.findMany({
    where: { studentId: { in: studentIds } },
    orderBy: { createdAt: 'desc' },
    take: 10
  });
  console.log('\n--- RECENT POINT RECORDS ---');
  console.log(pts);

  const autoPts = await prisma.autoPoint.findMany({
    where: { studentId: { in: studentIds } },
    orderBy: { createdAt: 'desc' },
    take: 10
  });
  console.log('\n--- RECENT AUTO POINT RECORDS ---');
  console.log(autoPts);
}

main().catch(console.error).finally(() => prisma.$disconnect());
