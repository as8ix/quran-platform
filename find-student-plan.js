const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: "postgres://postgres:uqPyZMahLD7KoOLqf2gPPjV5mBdpf08PXefSV13X3E80y1D43pLOdOAoMqwvE6zI@91.99.129.212:5432/postgres"
    }
  }
});

async function main() {
  const entries = await prisma.studyPlanEntry.findMany({
    where: {
      type: 'HIFZ',
      surahId: 39, // Az-Zumar
      fromAyah: 57
    },
    include: {
      Student: true
    }
  });
  console.log(JSON.stringify(entries, null, 2));
}

main().finally(() => prisma.$disconnect());
