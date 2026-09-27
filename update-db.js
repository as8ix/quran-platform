const { PrismaClient } = require('@prisma/client'); 
const prisma = new PrismaClient(); 

async function main() { 
    // Get the studentId we want from context if needed. 
    // Here we'll just shift ALL entries in the DB by 1 day back to be safe (since it's a test environment)
    // or wait, let's just shift all entries. 
    // Or we can find all entries that were created today.
    
    const entries = await prisma.studyPlanEntry.findMany({}); 
    for(let e of entries) { 
        let d = new Date(e.date); 
        d.setDate(d.getDate() - 1); 
        await prisma.studyPlanEntry.update({ 
            where: { id: e.id }, 
            data: { date: d } 
        }); 
    } 
    console.log(`Done shifting dates -1 day for ${entries.length} entries`); 
} 
main().finally(() => prisma.$disconnect());
