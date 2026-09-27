const { PrismaClient } = require('@prisma/client'); 
const prisma = new PrismaClient(); 

async function main() { 
    const entries = await prisma.studyPlanEntry.findMany({}); 
    for(let e of entries) { 
        let d = new Date(e.date); 
        d.setFullYear(2026); // Fix the year!
        await prisma.studyPlanEntry.update({ 
            where: { id: e.id }, 
            data: { date: d } 
        }); 
    } 
    console.log(`Done fixing year to 2026 for ${entries.length} entries`); 
} 
main().finally(() => prisma.$disconnect());
