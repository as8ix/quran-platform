const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await prisma.mosque.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, name: 'المسجد الافتراضي' }
  });

  const hash = await bcrypt.hash('123', 10);

  // Supervisor
  const supervisor = await prisma.user.upsert({
    where: { username: 'test' },
    update: {},
    create: { username: 'test', password: hash, name: 'المشرف', role: 'SUPERVISOR', mosqueId: 1 }
  });
  console.log('Supervisor:', supervisor.id, supervisor.username, supervisor.role);

  // Teacher
  const teacher = await prisma.user.upsert({
    where: { username: 't123' },
    update: { mosqueId: 1 },
    create: { username: 't123', password: hash, name: 'معلم تجريبي', role: 'TEACHER', mosqueId: 1 }
  });
  console.log('Teacher:', teacher.id, teacher.username, teacher.role);
  await prisma.$disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
