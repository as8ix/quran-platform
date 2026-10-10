import { prisma } from '../../../../lib/prisma';
import { NextResponse } from 'next/server';

export async function POST(request, { params }) {
    const { id } = await params;

    try {
        const body = await request.json();
        const { questionId, type, deduction, notes } = body;

        const newError = await prisma.quranExamError.create({
            data: {
                questionId: parseInt(questionId),
                errorType: type,
                deduction: parseFloat(deduction),
                notes: notes
            }
        });

        // Also update exam status to IN_PROGRESS if it was DRAFT
        await prisma.quranExam.updateMany({
            where: { id: parseInt(id), status: 'DRAFT' },
            data: { status: 'IN_PROGRESS' }
        });

        return NextResponse.json(newError);
    } catch (error) {
        console.error("Error adding error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(request, { params }) {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const errorId = searchParams.get('errorId');

    try {
        await prisma.quranExamError.delete({
            where: { id: parseInt(errorId) }
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
