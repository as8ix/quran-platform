const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await prisma.studyPlanEntry.deleteMany({
    where: { studentId: 5 }
  });
  console.log("Deleted all entries for student 5.");
}

main().finally(() => {});
