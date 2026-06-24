const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

prisma.$executeRawUnsafe(`INSERT INTO "Mosque" (id, name, "createdAt") VALUES (1, 'جامع الحديقة', NOW())`)
  .then(() => {
    console.log('Inserted Mosque 1 via raw SQL');
    prisma.$disconnect();
  })
  .catch(e => {
    console.error(e.message);
    prisma.$disconnect();
  });
