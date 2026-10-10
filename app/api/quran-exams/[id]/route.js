import { prisma } from '../../../lib/prisma';
import { NextResponse } from 'next/server';

export async function GET(request, { params }) {
    const { id } = await params;
    
    try {
        const exam = await prisma.quranExam.findUnique({
            where: { id: parseInt(id) },
            include: {
                student: true,
                examiner: true,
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
