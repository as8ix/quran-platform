const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

prisma.$queryRawUnsafe('SELECT * FROM "Mosque"')
  .then(res => {
    console.log(res);
    prisma.$disconnect();
  })
  .catch(e => {
    console.error(e.message);
    prisma.$disconnect();
  });
