const { PrismaClient } = require('@prisma/client');

const url = process.env.PROD_DATABASE_URL;
if (!url) {
    console.error('PROD_DATABASE_URL is required.');
    process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

const parseDate = (d) => new Date(`2026-10-${d}T12:00:00+03:00`);

const completions = [
    { name: 'موسى هيثم موسى أبوعودة', days: ['04'] },
    { name: 'عناني أشرف العناني', days: ['04'] },
    { name: 'باسم هاني خضر', days: ['04'] },
    { name: 'علي قعقاع الفرهود', days: ['04', '05'] },
    { name: 'محمد عمر محمد مهند الحجار', days: ['04'] },
    { name: 'يحيى عبدالله دعقين', days: ['04'] },
    { name: 'محمد محمود الديب', days: ['04'] },
    { name: 'كنان فادي حجق', days: ['04'] },
    { name: 'أنس عاصم النمر', days: ['04'] },
    { name: 'عبدالله محسن بن غرامة', days: ['04'] },
    { name: 'باسل محمد موسى أبوعودة', days: ['04'] },
    { name: 'عبدالرحمن محمود محمد', days: ['04'] },
    { name: 'عمار ياسر الحداد', days: ['04'] },
    { name: 'إبراهيم النقيب', days: ['04'] }
];

(async () => {
    let updatedCount = 0;
    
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
        
        if (!student) {
            console.error(`Student not found: ${c.name}`);
            continue;
        }

        console.log(`Processing completions for: ${student.name} (ID: ${student.id})`);

        for (const day of c.days) {
            const date = parseDate(day);
            const startOfDay = new Date(date);
            startOfDay.setHours(0,0,0,0);
            const endOfDay = new Date(date);
            endOfDay.setHours(23,59,59,999);
            
            // Mark all plan entries for this day as completed with actualDate = plan date
            const res = await prisma.studyPlanEntry.updateMany({
                where: {
                    studentId: student.id,
                    date: { gte: startOfDay, lte: endOfDay }
                },
                data: {
                    isCompleted: true,
                    actualDate: date
                }
            });
            updatedCount += res.count;
            if (res.count > 0) {
                console.log(` - Marked ${res.count} entries completed for day ${day}`);
            } else {
                console.log(` - No entries found for day ${day} to mark completed!`);
            }
        }
    }

    console.log(`Finished updating ${updatedCount} entries to completed.`);

})()
    .catch(e => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
