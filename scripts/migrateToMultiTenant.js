const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Starting migration to Multi-Tenant...');

    // 1. Create or get "Al-Hadeeqah" Mosque (ID 1)
    let mosque = await prisma.mosque.findUnique({ where: { id: 1 } });
    if (!mosque) {
        mosque = await prisma.mosque.create({
            data: {
                id: 1,
                name: 'جامع الحديقة'
            }
        });
        console.log('Created Mosque: جامع الحديقة');
    } else {
        console.log('Mosque 1 already exists.');
    }

    const tables = [
        'user', 'halaqa', 'student', 'point', 'attendance', 'session',
        'quranicEvent', 'eventAssignment', 'notification', 'exam', 'holiday',
        'studyPlanEntry', 'khayrukumCertificate', 'family'
    ];

    for (const table of tables) {
        try {
            const res = await prisma[table].updateMany({
                where: { mosqueId: null },
                data: { mosqueId: 1 }
            });
            console.log(`Updated ${res.count} records in ${table}`);
        } catch (error) {
            console.error(`Error updating ${table}:`, error.message);
        }
    }

    console.log('Migration completed successfully.');
}

main()
  .catch(e => {
    console.error('Fatal error during migration:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
