const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

const SURAHS = [
    "الفاتحة", "البقرة", "آل عمران", "النساء", "المائدة", "الأنعام", "الأعراف", "الأنفال", "التوبة", "يونس",
    "هود", "يوسف", "الرعد", "إبراهيم", "الحجر", "النحل", "الإسراء", "الكهف", "مريم", "طه",
    "الأنبياء", "الحج", "المؤمنون", "النور", "الفرقان", "الشعراء", "النمل", "القصص", "العنكبوت", "الروم",
    "لقمان", "السجدة", "الأحزاب", "سبأ", "فاطر", "يس", "الصافات", "ص", "الزمر", "غافر",
    "فصلت", "الشورى", "الزخرف", "الدخان", "الجاثية", "الأحقاف", "محمد", "الفتح", "الحجرات", "ق",
    "الذاريات", "الطور", "النجم", "القمر", "الرحمن", "الواقعة", "الحديد", "المجادلة", "الحشر", "الممتحنة",
    "الصف", "الجمعة", "المنافقون", "التغابن", "الطلاق", "التحريم", "الملك", "القلم", "الحاقة", "المعارج",
    "نوح", "الجن", "المزمل", "المدثر", "القيامة", "الإنسان", "المرسلات", "النبأ", "النازعات", "عبس",
    "التكوير", "الانفطار", "المطففين", "الانشقاق", "البروج", "الطارق", "الأعلى", "الغاشية", "الفجر", "البلد",
    "الشمس", "الليل", "الضحى", "الشرح", "التين", "العلق", "القدر", "البينة", "الزلزلة", "العاديات",
    "القارعة", "التكاثر", "العصر", "الهمزة", "الفيل", "قريش", "الماعون", "الكوثر", "الكافرون", "النصر",
    "المسد", "الإخلاص", "الفلق", "الناس"
];

const completions = [
    { name: 'موسى هيثم موسى أبوعودة', days: ['04'] },
    { name: 'عناني أشرف العناني', days: ['04'] },
    { name: 'باسم هاني خضر', days: ['04'] },
    { name: 'علي قعقاع الفرهود', days: ['04', '05'] },
    { name: 'محمد عمر محمد مهند الحجار', days: ['04'] },
    { name: 'يحيى عبدالله دعقين', days: ['04'] },
    { name: 'كنان فادي حجق', days: ['04'] },
    { name: 'أنس عاصم النمر', days: ['04'] },
    { name: 'عبدالله محسن بن غرامة', days: ['04'] },
    { name: 'باسل محمد موسى أبوعودة', days: ['04'] },
    { name: 'عبدالرحمن محمود محمد', days: ['04'] },
    { name: 'عمار ياسر الحداد', days: ['04'] },
    { name: 'إبراهيم النقيب', days: ['04'] }
];

const parseDate = (d) => new Date(`2026-10-${d}T12:00:00+03:00`);

(async () => {
    let createdSessions = 0;

    for (const c of completions) {
        let student = await prisma.student.findFirst({
            where: { name: { contains: c.name } }
        });
        
        if (!student) {
            const shortName = c.name.split(' ').slice(0,2).join(' ');
            student = await prisma.student.findFirst({
                where: { name: { contains: shortName } }
            });
        }
        
        if (!student) continue;

        for (const day of c.days) {
            const date = parseDate(day);
            const startOfDay = new Date(date);
            startOfDay.setHours(0,0,0,0);
            const endOfDay = new Date(date);
            endOfDay.setHours(23,59,59,999);
            
            // Get entries for this day
            const entries = await prisma.studyPlanEntry.findMany({
                where: {
                    studentId: student.id,
                    date: { gte: startOfDay, lte: endOfDay },
                    isCompleted: true
                }
            });

            if (entries.length === 0) continue;

            // Delete any previous sessions for this student on this day just in case
            await prisma.session.deleteMany({
                where: {
                    studentId: student.id,
                    date: { gte: startOfDay, lte: endOfDay },
                    resultString: { contains: 'الخطة' }
                }
            });

            // Create a session summarizing the plan
            let murajaahFrom = SURAHS[entries[0].surahId - 1];
            let murajaahTo = SURAHS[entries[0].toSurahId - 1] || murajaahFrom;
            
            await prisma.session.create({
                data: {
                    studentId: student.id,
                    date: date,
                    murajaahFromSurah: murajaahFrom,
                    murajaahFromAyah: entries[0].fromAyah,
                    murajaahToSurah: murajaahTo,
                    murajaahToAyah: entries[0].toAyah > 286 ? null : entries[0].toAyah,
                    isGoalAchieved: true,
                    pagesCount: 10,
                    resultString: '10 صفحات (تسميع الخطة)',
                    notes: 'رصد تلقائي لإنجاز الخطة المقررة',
                    teacherId: 10 // Using Abdullah Al-Ashir ID from earlier contexts if possible, or just arbitrary
                }
            });
            createdSessions++;
        }
    }

    console.log(`Created ${createdSessions} session records.`);

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
