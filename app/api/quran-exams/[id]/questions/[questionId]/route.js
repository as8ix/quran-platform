import { prisma } from '../../../../../lib/prisma';
import { NextResponse } from 'next/server';

export async function PUT(request, { params }) {
    const { id, questionId } = await params;

    try {
        const body = await request.json();
        const { isAnswered } = body;

        const updatedQ = await prisma.quranExamQuestion.update({
            where: { id: parseInt(questionId), examId: parseInt(id) },
            data: { isAnswered }
        });

        // Check if all questions are answered, to potentially mark exam as COMPLETED
        // Actually, Khayrukum rules say the examiner must finalize and calculate score at the end,
        // so we don't automatically mark it COMPLETED here, just IN_PROGRESS.
        
        await prisma.quranExam.updateMany({
            where: { id: parseInt(id), status: 'DRAFT' },
            data: { status: 'IN_PROGRESS' }
        });

        return NextResponse.json(updatedQ);
    } catch (error) {
        console.error("Error updating question:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
