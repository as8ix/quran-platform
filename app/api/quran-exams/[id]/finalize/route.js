import { prisma } from '../../../../lib/prisma';
import { NextResponse } from 'next/server';
import { getBranchScoringWeights } from '../../../../utils/khayrukumBranches';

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

        const totalQuestions = exam.questions.length || 1;
        const weights = getBranchScoringWeights(exam.branchName || exam.branch?.name);

        const hifzWeight = exam.hifzScoreWeight ?? weights.hifzWeight;
        const tajweedAppWeight = exam.tajweedAppWeight ?? weights.tajweedAppWeight;
        const tajweedTheoWeight = exam.tajweedTheoWeight ?? weights.tajweedTheoWeight;

        const questionHifzMax = hifzWeight / totalQuestions;
        const questionTajweedMax = tajweedAppWeight / totalQuestions;
        const questionTotalMax = questionHifzMax + questionTajweedMax;

        let totalHifzScore = 0;
        let totalTajweedScore = 0;

        exam.questions.forEach(q => {
            let qHifzDeduct = 0;
            let qTajweedDeduct = 0;
            let didNotAnswer = false;

            q.errors.forEach(err => {
                if (err.notes && (err.notes.includes('لم يجب') || err.notes.includes('تجاوز الموضع') || err.notes.includes('تجاوز السؤال'))) {
                    didNotAnswer = true;
                }
                if (err.errorType === 'HIFZ') {
                    qHifzDeduct += err.deduction;
                } else if (err.errorType === 'TAJWEED') {
                    qTajweedDeduct += err.deduction;
                }
            });

            // 1) التجويد العملي: إذا تم تجاوز السؤال يُحسم تجويده بالكامل (0)، وإلا يُحسم بمقدار أخطاء التجويد
            const qTajweedScore = didNotAnswer ? 0 : Math.max(0, questionTajweedMax - qTajweedDeduct);
            totalTajweedScore += qTajweedScore;

            // 2) الحفظ: إذا تم تجاوز السؤال، يُحسم حفظ الموضع كاملاً (0)، وإلا يُحسم بمقدار أخطاء الحفظ
            const qHifzScore = didNotAnswer ? 0 : Math.max(0, questionHifzMax - qHifzDeduct);
            totalHifzScore += qHifzScore;
        });

        const hifzScore = Math.max(0, Math.min(hifzWeight, totalHifzScore));
        const tajweedAppScore = Math.max(0, Math.min(tajweedAppWeight, totalTajweedScore));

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
