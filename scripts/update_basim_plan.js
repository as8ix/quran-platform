const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

(async () => {
    // Find student
    const student = await prisma.student.findFirst({
        where: { name: 'باسم هاني خضر' }
    });

    if (!student) {
        console.error('Student not found');
        return;
    }

    console.log(`Found student: ${student.name} (ID: ${student.id})`);

    // Delete existing plan
    const deleteRes = await prisma.studyPlanEntry.deleteMany({
        where: { studentId: student.id }
    });
    console.log(`Deleted ${deleteRes.count} existing plan entries.`);

    // New plan entries
    // Surahs:
    // التحريم 66, التغابن 64, المنافقون 63, الجمعة 62, الصف 61
    // الممتحنة 60, الحشر 59, المجادلة 58
    // الحديد 57, الواقعة 56, الرحمن 55
    // القمر 54, النجم 53, الطور 52

    const newEntries = [
        {
            studentId: student.id,
            date: new Date('2026-10-04T12:00:00+03:00'), // Sunday
            type: 'MURAJAAH',
            surahId: 61, // الصف
            toSurahId: 66, // التحريم
            fromAyah: 1,
            toAyah: 12, // End of At-Tahrim
            isCompleted: false
        },
        {
            studentId: student.id,
            date: new Date('2026-10-05T12:00:00+03:00'), // Monday
            type: 'MURAJAAH',
            surahId: 58, // المجادلة
            toSurahId: 60, // الممتحنة
            fromAyah: 1,
            toAyah: 13, // End of Al-Mumtahanah
            isCompleted: false
        },
        {
            studentId: student.id,
            date: new Date('2026-10-06T12:00:00+03:00'), // Tuesday
            type: 'MURAJAAH',
            surahId: 55, // الرحمن
            toSurahId: 57, // الحديد
            fromAyah: 1,
            toAyah: 29, // End of Al-Hadid
            isCompleted: false
        },
        {
            studentId: student.id,
            date: new Date('2026-10-07T12:00:00+03:00'), // Wednesday
            type: 'MURAJAAH',
            surahId: 52, // الطور
            toSurahId: 54, // القمر
            fromAyah: 1,
            toAyah: 55, // End of Al-Qamar
            isCompleted: false
        }
    ];

    const createRes = await prisma.studyPlanEntry.createMany({
        data: newEntries
    });

    console.log(`Created ${createRes.count} new plan entries.`);

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
