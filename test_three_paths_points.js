// Load dotenv to access env variables from .env file
require('dotenv').config();

// Override DATABASE_URL with the public Hetzner connection string provided by the user
process.env.DATABASE_URL = "postgresql://postgres:uqPyZMahLD7KoOLqf2gPPjV5mBdpf08PXefSV13X3E80y1D43pLOdOAoMqwvE6zI@91.99.129.212:5432/postgres";

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
    try {
        console.log('=== الأسر النشطة الحاصلة على نقاط ===\n');

        const families = await prisma.family.findMany({
            include: {
                halaqa: true,
                points: true,
                students: {
                    include: {
                        points: true
                    }
                }
            }
        });

        // Filter families that have points
        const activeFamilies = families.map(family => {
            const directFamilyPoints = family.points.reduce((sum, p) => sum + p.amount, 0);
            
            let studentsTotalPoints = 0;
            const studentsWithPoints = [];
            
            family.students.forEach(student => {
                const total = student.points.reduce((sum, p) => sum + p.amount, 0);
                studentsTotalPoints += total;
                if (total > 0) {
                    studentsWithPoints.push({ name: student.name, points: total });
                }
            });

            const grandTotal = directFamilyPoints + studentsTotalPoints;
            return {
                id: family.id,
                name: family.name,
                halaqaName: family.halaqa?.name || 'غير محدد',
                directPoints: directFamilyPoints,
                directCount: family.points.length,
                studentsTotal: studentsTotalPoints,
                studentsCount: family.students.length,
                studentsWithPoints,
                grandTotal
            };
        }).filter(f => f.grandTotal > 0)
          .sort((a, b) => b.grandTotal - a.grandTotal); // sort by highest points

        activeFamilies.forEach(f => {
            console.log(`👪 الأسرة: ${f.name} (ID: ${f.id})`);
            console.log(`   - المسار: ${f.halaqaName}`);
            console.log(`   - نقاط الأسرة المباشرة: ${f.directPoints} نقطة (من ${f.directCount} سجلات)`);
            console.log(`   - نقاط طلاب الأسرة: ${f.studentsTotal} نقطة (من أصل ${f.studentsCount} طلاب)`);
            if (f.studentsWithPoints.length > 0) {
                console.log(`      * الطلاب المساهمين بالنقاط:`);
                f.studentsWithPoints.forEach(s => {
                    console.log(`        - ${s.name}: ${s.points} نقطة`);
                });
            }
            console.log(`   - 📊 المجموع الكلي للأسرة: ${f.grandTotal} نقطة`);
            console.log('--------------------------------------------------');
        });

    } catch (e) {
        console.error('حدث خطأ أثناء فحص نقاط الأسر:', e);
    } finally {
        await prisma.$disconnect();
    }
}

run();
