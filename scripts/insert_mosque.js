const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

prisma.mosque.create({ data: { id: 1, name: 'جامع الحديقة' } })
  .then(() => {
    console.log('Inserted Mosque 1');
    prisma.$disconnect();
  })
  .catch(e => {
    console.error(e.message);
    prisma.$disconnect();
  });
