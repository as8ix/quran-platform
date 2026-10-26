import { prisma } from '../../../lib/prisma';
import { NextResponse } from 'next/server';

export async function GET(request, { params }) {
    const { id } = await params;
    
    try {
        const exam = await prisma.quranExam.findUnique({
            where: { id: parseInt(id) },
            include: {
                student: {
                    include: {
                        halaqa: {
                            include: {
                                mosque: true
                            }
                        }
                    }
                },
                examiner: true,
                branch: true,
                questions: {
                    include: {
                        errors: true
                    },
                    orderBy: { order: 'asc' }
                }
            }
        });

        if (!exam) {
            return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
        }

        return NextResponse.json(exam);
    } catch (error) {
        console.error("Error fetching exam:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function PATCH(request, { params }) {
    const { id } = await params;
    try {
        const body = await request.json();
        const examId = parseInt(id);

        const updateData = {};
        if (typeof body.tajweedTheoScore === 'number') {
            updateData.tajweedTheoScore = Number(body.tajweedTheoScore.toFixed(2));
        }
        if (typeof body.questionsCount === 'number' && body.questionsCount > 0) {
            updateData.questionsCount = parseInt(body.questionsCount);
        }
        if (body.rulesSnapshot) {
            updateData.rulesSnapshot = body.rulesSnapshot;
        }

        const updated = await prisma.quranExam.update({
            where: { id: examId },
            data: updateData
        });

        return NextResponse.json(updated);
    } catch (error) {
        console.error("Error updating exam:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(request, { params }) {
    const { id } = await params;
    
    try {
        const examId = parseInt(id);

        // Delete all associated errors first
        await prisma.quranExamError.deleteMany({
            where: {
                question: {
                    examId: examId
                }
            }
        });

        // Delete all associated questions
        await prisma.quranExamQuestion.deleteMany({
            where: { examId: examId }
        });

        // Delete the exam
        await prisma.quranExam.delete({
            where: { id: examId }
        });

        return NextResponse.json({ success: true, message: 'تم حذف الاختبار بنجاح' });
    } catch (error) {
        console.error("Error deleting exam:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

