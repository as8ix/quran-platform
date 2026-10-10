import { prisma } from '../../../../lib/prisma';
import { NextResponse } from 'next/server';

export async function POST(request, { params }) {
    const { id } = await params;

    try {
        const exam = await prisma.quranExam.findUnique({
            where: { id: parseInt(id) },
            include: {
                branch: true,
                questions: {
                    include: { errors: true }
                }
            }
        });

        if (!exam) {
            return NextResponse.json({ error: 'الاختبار غير موجود' }, { status: 404 });
        }

        if (exam.status === 'APPROVED') {
            return NextResponse.json({ error: 'تم اعتماد الاختبار مسبقاً' }, { status: 400 });
        }

        const hifzWeight = exam.hifzScoreWeight || 80;
        const tajweedAppWeight = exam.tajweedAppWeight || 15;
        const tajweedTheoWeight = exam.tajweedTheoWeight || 5;

        let hifzDeductions = 0;
        let tajweedAppDeductions = 0;
        let tajweedTheoDeductions = 0;

        exam.questions.forEach(q => {
            q.errors.forEach(err => {
                if (err.errorType === 'HIFZ') {
                    hifzDeductions += err.deduction;
                } else if (err.errorType === 'TAJWEED') {
                    if (err.notes?.includes('نظري')) {
                        tajweedTheoDeductions += err.deduction;
                    } else {
                        tajweedAppDeductions += err.deduction;
                    }
                }
            });
        });

        const hifzScore = Math.max(0, hifzWeight - hifzDeductions);
        const tajweedAppScore = Math.max(0, tajweedAppWeight - tajweedAppDeductions);
        const tajweedTheoScore = Math.max(0, tajweedTheoWeight - tajweedTheoDeductions);
        const finalScore = hifzScore + tajweedAppScore + tajweedTheoScore;

        const updatedExam = await prisma.quranExam.update({
            where: { id: exam.id },
            data: {
                status: 'APPROVED',
                hifzScore,
                tajweedAppScore,
                tajweedTheoScore,
                finalScore,
                updatedAt: new Date()
            }
        });

        return NextResponse.json(updatedExam);
    } catch (error) {
        console.error("Error finalizing exam:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
