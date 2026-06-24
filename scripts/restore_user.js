const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function restoreUser() {
  try {
    await prisma.user.create({
      data: {
        id: 1,
        username: "supervisor",
        password: "$2b$10$MgBKfprjE3i17heG6yj.fOW3jrhP3atOj/5SbP0dP3Hit/jc9yyke",
        name: "المطور عبدالله",
        role: "SUPERVISOR",
        createdAt: new Date("2026-01-06T03:29:11.481Z"),
        displayId: 1,
        mosqueId: 1
      }
    });
    console.log("User restored successfully.");
  } catch (error) {
    console.error("Error restoring user:", error);
  } finally {
    await prisma.$disconnect();
  }
}

restoreUser();
