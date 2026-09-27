const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await prisma.studyPlanEntry.create({
    data: {
      studentId: 5,
      type: 'HIFZ',
      date: new Date('2026-09-23T00:00:00.000Z'),
      surahId: 1,
      fromAyah: 1,
      toAyah: 7,
      isCompleted: false
    }
  });

  await prisma.studyPlanEntry.create({
    data: {
      studentId: 5,
      type: 'MURAJAAH',
      date: new Date('2026-09-24T00:00:00.000Z'),
      surahId: 2,
      fromAyah: 1,
      toAyah: 10,
      isCompleted: false
    }
  });

  await prisma.studyPlanEntry.create({
    data: {
      studentId: 5,
      type: 'HIFZ',
      date: new Date('2026-09-25T00:00:00.000Z'),
      surahId: 2,
      fromAyah: 11,
      toAyah: 20,
      isCompleted: false
    }
  });
  
  await prisma.studyPlanEntry.create({
    data: {
      studentId: 5,
      type: 'HIFZ',
      date: new Date('2026-09-26T00:00:00.000Z'),
      surahId: 3,
      fromAyah: 1,
      toAyah: 10,
      isCompleted: false
    }
  });
  console.log("Created entries for student 5.");
}

main().finally(() => {});
