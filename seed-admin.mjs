import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('admin123', 10);

  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {
      password: hashedPassword,
      name: 'مدير النظام',
      role: 'DEVELOPER'
    },
    create: {
      username: 'admin',
      password: hashedPassword,
      name: 'مدير النظام',
      role: 'DEVELOPER'
    },
  });

  console.log('تم إنشاء/تحديث حساب المشرف بنجاح!');
  console.log('اسم المستخدم: admin');
  console.log('كلمة المرور: admin123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
