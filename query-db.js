const { PrismaClient } = require('@prisma/client'); 
const prisma = new PrismaClient(); 

async function main() { 
    const entries = await prisma.studyPlanEntry.findMany({
        orderBy: { date: 'asc' }
    }); 
    console.log(entries);
} 
main().finally(() => prisma.$disconnect());
