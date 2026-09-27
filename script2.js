const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await prisma.studyPlanEntry.create({
    data: {
      studentId: 1,
      type: 'HIFZ',
      date: new Date('2026-09-26T00:00:00.000Z'),
      surahId: 3,
      fromAyah: 1,
      toAyah: 10,
      isCompleted: false
    }
  });
  console.log("Created today's entry.");
}

main().finally(() => {});
