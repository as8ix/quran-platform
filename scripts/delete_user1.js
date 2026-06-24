const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

prisma.user.delete({ where: { id: 1 } })
  .then(() => {
    console.log('Deleted user id 1');
    prisma.$disconnect();
  })
  .catch(e => {
    console.error(e);
    prisma.$disconnect();
  });
