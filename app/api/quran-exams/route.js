import { prisma } from '../../lib/prisma';
import { NextResponse } from 'next/server';

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const studentId = searchParams.get('studentId');

    try {
        const where = {};
        if (studentId) where.studentId = parseInt(studentId);

        const exams = await prisma.quranExam.findMany({
            where,
            include: {
                branch: true
            },
            orderBy: { createdAt: 'desc' }
        });
        return NextResponse.json(exams);
    } catch (error) {
        console.error("Error fetching Quran Exams:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const body = await request.json();
        const { studentId, examinerId, branchId } = body;

        if (!studentId || !examinerId || !branchId) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        // Fetch branch details to snapshot them
        const branch = await prisma.quranExamBranch.findUnique({
            where: { id: parseInt(branchId) }
        });

        if (!branch) {
            return NextResponse.json({ error: 'Branch not found' }, { status: 404 });
        }

        const newExam = await prisma.quranExam.create({
            data: {
                studentId: parseInt(studentId),
                examinerId: parseInt(examinerId),
                branchId: parseInt(branchId),
                status: 'DRAFT', // initial status
                branchName: branch.name,
                questionsCount: branch.questionsCount,
                linesPerQuestion: branch.linesPerQuestion,
                hifzScoreWeight: 80,
                tajweedAppWeight: 15,
                tajweedTheoWeight: 5,
            }
        });

        return NextResponse.json(newExam);
    } catch (error) {
        console.error("Error creating Quran Exam:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
