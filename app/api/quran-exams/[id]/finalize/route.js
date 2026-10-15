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

        let body = {};
        try {
            body = await request.json();
        } catch (e) {
            // body is optional (e.g. when called without body)
        }

        const hifzWeight = exam.hifzScoreWeight ?? 80;
        const tajweedAppWeight = exam.tajweedAppWeight ?? 15;
        const tajweedTheoWeight = exam.tajweedTheoWeight ?? (exam.branchName?.includes('واحد') || exam.branchName?.includes('جزآن') ? 0 : 5);

        let hifzDeductions = 0;
        let tajweedAppDeductions = 0;

        exam.questions.forEach(q => {
            q.errors.forEach(err => {
                if (err.errorType === 'HIFZ') {
                    hifzDeductions += err.deduction;
                } else if (err.errorType === 'TAJWEED') {
                    tajweedAppDeductions += err.deduction;
                }
            });
        });

        const hifzScore = Math.max(0, hifzWeight - hifzDeductions);
        const tajweedAppScore = Math.max(0, tajweedAppWeight - tajweedAppDeductions);

        // Theoretical score: use passed score if provided, else max possible (if no deductions)
        let tajweedTheoScore = 0;
        if (tajweedTheoWeight > 0) {
            if (typeof body.tajweedTheoScore === 'number') {
                tajweedTheoScore = Math.max(0, Math.min(tajweedTheoWeight, body.tajweedTheoScore));
            } else if (exam.tajweedTheoScore !== null && exam.tajweedTheoScore !== undefined) {
                tajweedTheoScore = exam.tajweedTheoScore;
            } else {
                tajweedTheoScore = tajweedTheoWeight;
            }
        }

        const finalScore = Number((hifzScore + tajweedAppScore + tajweedTheoScore).toFixed(2));

        const currentSnapshot = (exam.rulesSnapshot && typeof exam.rulesSnapshot === 'object') ? exam.rulesSnapshot : {};
        if (body.tajweedAnswers) {
            currentSnapshot.tajweedAnswers = body.tajweedAnswers;
        }

        const updatedExam = await prisma.quranExam.update({
            where: { id: exam.id },
            data: {
                status: 'APPROVED',
                hifzScore: Number(hifzScore.toFixed(2)),
                tajweedAppScore: Number(tajweedAppScore.toFixed(2)),
                tajweedTheoScore: Number(tajweedTheoScore.toFixed(2)),
                finalScore,
                rulesSnapshot: currentSnapshot,
                updatedAt: new Date()
            }
        });

        return NextResponse.json(updatedExam);
    } catch (error) {
        console.error("Error finalizing exam:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
