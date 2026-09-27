const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await prisma.studyPlanEntry.deleteMany({
    where: { studentId: 5 }
  });
  console.log("Deleted old dummy entries for student 5.");

  await prisma.studyPlanEntry.create({
    data: {
      studentId: 5,
      type: 'MURAJAAH',
      date: new Date('2026-09-23T00:00:00.000Z'),
      surahId: 2, // Al-Baqarah
      fromAyah: 1,
      toAyah: 141,
      isCompleted: false
    }
  });

  await prisma.studyPlanEntry.create({
    data: {
      studentId: 5,
      type: 'MURAJAAH',
      date: new Date('2026-09-24T00:00:00.000Z'),
      surahId: 2,
      fromAyah: 142,
      toAyah: 252,
      isCompleted: false
    }
  });

  await prisma.studyPlanEntry.create({
    data: {
      studentId: 5,
      type: 'MURAJAAH',
      date: new Date('2026-09-25T00:00:00.000Z'),
      surahId: 2,
      fromAyah: 253,
      toAyah: 286,
      isCompleted: false
    }
  });
  
  await prisma.studyPlanEntry.create({
    data: {
      studentId: 5,
      type: 'MURAJAAH',
      date: new Date('2026-09-26T00:00:00.000Z'),
      surahId: 3, // Aal-E-Imran
      fromAyah: 1,
      toAyah: 92,
      isCompleted: false
    }
  });
  console.log("Created realistic entries for student 5.");
}

main().finally(() => {});
