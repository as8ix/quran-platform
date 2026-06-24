const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

prisma.$queryRawUnsafe('SELECT id, "mosqueId" FROM "User" LIMIT 5')
  .then(res => {
    console.log(res);
    prisma.$disconnect();
  })
  .catch(e => {
    console.error(e);
    prisma.$disconnect();
  });
