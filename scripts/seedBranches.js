const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const branches = [
    { name: 'جزء واحد', questionsCount: 5, linesPerQuestion: 7 },
    { name: 'جزآن', questionsCount: 5, linesPerQuestion: 7 },
    { name: '3 أجزاء', questionsCount: 5, linesPerQuestion: 10 },
    { name: '5 أجزاء', questionsCount: 8, linesPerQuestion: 10 },
    { name: '8 أجزاء', questionsCount: 8, linesPerQuestion: 10 },
    { name: '10 أجزاء', questionsCount: 10, linesPerQuestion: 10 },
    { name: '13 جزءًا', questionsCount: 10, linesPerQuestion: 10 },
    { name: '15 جزءًا', questionsCount: 15, linesPerQuestion: 10 },
    { name: '20 جزءًا', questionsCount: 15, linesPerQuestion: 10 },
    { name: '25 جزءًا', questionsCount: 15, linesPerQuestion: 10 },
    { name: '30 جزءًا', questionsCount: 30, linesPerQuestion: 10 },
];

async function main() {
    for (const branch of branches) {
        const existing = await prisma.quranExamBranch.findFirst({ where: { name: branch.name } });
        if (!existing) {
            await prisma.quranExamBranch.create({ data: branch });
            console.log(`Created branch: ${branch.name}`);
        } else {
            console.log(`Branch already exists: ${branch.name}`);
        }
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
