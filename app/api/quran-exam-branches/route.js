import { prisma } from '../../lib/prisma';
import { NextResponse } from 'next/server';

const DEFAULT_BRANCHES = [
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

export async function GET(request) {
    try {
        let branches = await prisma.quranExamBranch.findMany({
            where: { isActive: true },
            orderBy: { id: 'asc' }
        });

        // Auto-seed if database has no branches yet
        if (branches.length === 0) {
            for (const branch of DEFAULT_BRANCHES) {
                const existing = await prisma.quranExamBranch.findFirst({
                    where: { name: branch.name }
                });
                if (!existing) {
                    await prisma.quranExamBranch.create({
                        data: {
                            name: branch.name,
                            questionsCount: branch.questionsCount,
                            linesPerQuestion: branch.linesPerQuestion,
                            isActive: true
                        }
                    });
                }
            }

            branches = await prisma.quranExamBranch.findMany({
                where: { isActive: true },
                orderBy: { id: 'asc' }
            });
        }

        return NextResponse.json(branches);
    } catch (error) {
        console.error("Error fetching Quran Exam Branches:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

