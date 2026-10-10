const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    // 1. Find the correct teacher
    const teacherName = 'عبدالله عبدالعزيز أشير';
    const teacher = await prisma.user.findFirst({
        where: { name: { contains: 'أشير' }, role: 'TEACHER' }
    });

    if (!teacher) {
        console.error('Teacher not found');
        return;
    }
    console.log(`Found teacher: ${teacher.name} (ID: ${teacher.id})`);

    // 2. Update the sessions that were created by script
    // These have notes: 'رصد تلقائي لإنجاز الخطة المقررة'
    const updateRes = await prisma.session.updateMany({
        where: {
            notes: 'رصد تلقائي لإنجاز الخطة المقررة'
        },
        data: {
            teacherId: teacher.id
        }
    });

    console.log(`Updated ${updateRes.count} sessions to have the correct teacher.`);
})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
