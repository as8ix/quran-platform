const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: "postgres://postgres:uqPyZMahLD7KoOLqf2gPPjV5mBdpf08PXefSV13X3E80y1D43pLOdOAoMqwvE6zI@91.99.129.212:5432/postgres"
    }
  }
});

async function main() {
  // Delete all uncompleted plan entries for student 416
  const deleted = await prisma.studyPlanEntry.deleteMany({
    where: {
      studentId: 416,
      isCompleted: false
    }
  });
  console.log(`Deleted ${deleted.count} uncompleted plan entries for student 416`);
}

main().finally(() => prisma.$disconnect());
