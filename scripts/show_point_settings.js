const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    const halaqa = await prisma.halaqa.findFirst({
        where: { name: { contains: 'اول ثانوي' } },
        include: { autoPointSetting: true }
    });

    if (!halaqa) return console.log('Halaqa not found');

    console.log(`\n=== إعدادات النقاط التلقائية لحلقة: ${halaqa.name} ===`);
    if (halaqa.autoPointSetting) {
        console.log(`- حضور مبكر (PRESENT): ${halaqa.autoPointSetting.presentPoints}`);
        console.log(`- تأخر (LATE): ${halaqa.autoPointSetting.latePoints}`);
        console.log(`- غياب (ABSENT): ${halaqa.autoPointSetting.absentPoints}`);
        console.log(`- تسميع حفظ: ${halaqa.autoPointSetting.hifzPoints}`);
        console.log(`- تسميع مراجعة: ${halaqa.autoPointSetting.murajaahPoints}`);
    } else {
        console.log('لا يوجد إعدادات نقاط تلقائية (يستخدم الافتراضي)');
    }

    console.log(`\n=== المعايير المخصصة (Custom Criteria) ===`);
    const criteria = halaqa.customCriteria || [];
    criteria.forEach(c => {
        console.log(`- ${c.name} ${c.icon}: ${c.points} نقطة`);
    });

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
