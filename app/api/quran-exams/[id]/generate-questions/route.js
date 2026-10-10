import { prisma } from '../../../../lib/prisma';
import { NextResponse } from 'next/server';
import { exactAyahMap } from '../../../../data/exactAyahMap';

// Helper to get number of ayahs in a surah
const getSurahAyahCount = (surahId) => {
    return Object.keys(exactAyahMap[surahId] || {}).length;
};

// Helper to calculate distance in lines between two positions
const calculateLines = (startP, startS, endP, endE) => {
    if (startP === endP) {
        return endE - startS + 1;
    }
    // lines on start page + lines on full pages between + lines on end page
    let lines = (15 - startS + 1);
    lines += (endP - startP - 1) * 15;
    lines += endE;
    return lines;
};

export async function POST(request, { params }) {
    const { id } = await params;

    try {
        const exam = await prisma.quranExam.findUnique({
            where: { id: parseInt(id) },
            include: { 
                questions: true,
                student: true 
            }
        });

        if (!exam) return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
        if (exam.questions.length > 0) return NextResponse.json({ error: 'Questions already generated' }, { status: 400 });

        const questionsCount = exam.questionsCount;
        const linesPerQuestion = exam.linesPerQuestion;
        const questions = [];

        // If student is learning from the back of the Quran, they memorized from currentHifzSurahId to 114.
        const minSurah = exam.student?.currentHifzSurahId || 78;
        const maxSurah = 114;
        
        for (let i = 0; i < questionsCount; i++) {
            let surahId = Math.floor(Math.random() * (maxSurah - minSurah + 1)) + minSurah;
            let startAyah = Math.floor(Math.random() * getSurahAyahCount(surahId)) + 1;
            
            const startPos = exactAyahMap[surahId][startAyah];
            if (!startPos) continue;

            let currentSurah = surahId;
            let currentAyah = startAyah;
            let endSurah = currentSurah;
            let endAyah = currentAyah;
            let endPos = startPos;

            let accumulatedLines = 0;

            while (accumulatedLines < linesPerQuestion) {
                endPos = exactAyahMap[currentSurah][currentAyah];
                if (!endPos) break;
                
                accumulatedLines = calculateLines(startPos.p, startPos.s, endPos.p, endPos.e);
                
                if (accumulatedLines >= linesPerQuestion) {
                    endSurah = currentSurah;
                    endAyah = currentAyah;
                    break;
                }

                currentAyah++;
                if (currentAyah > getSurahAyahCount(currentSurah)) {
                    currentSurah++;
                    currentAyah = 1;
                    if (currentSurah > 114) {
                        endSurah = 114;
                        endAyah = 6;
                        break;
                    }
                }
            }

            questions.push({
                examId: exam.id,
                order: i + 1,
                surahId: surahId,
                startAyah: startAyah,
                endSurahId: endSurah,
                endAyah: endAyah,
                startPage: startPos.p,
                endPage: endPos.p,
                isAnswered: false
            });
        }

        await prisma.quranExamQuestion.createMany({
            data: questions
        });

        const generated = await prisma.quranExamQuestion.findMany({
            where: { examId: exam.id },
            orderBy: { order: 'asc' }
        });

        return NextResponse.json(generated);
    } catch (error) {
        console.error("Error generating questions:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
