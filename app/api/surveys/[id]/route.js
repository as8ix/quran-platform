import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const surveyId = parseInt(id, 10);

    if (isNaN(surveyId)) {
      return NextResponse.json({ error: 'Invalid survey ID' }, { status: 400 });
    }

    const survey = await prisma.survey.findUnique({
      where: { id: surveyId },
      include: {
        questions: {
          orderBy: { order: 'asc' }
        }
      }
    });

    if (!survey) {
      return NextResponse.json({ error: 'Survey not found' }, { status: 404 });
    }

    return NextResponse.json(survey);
  } catch (error) {
    console.error('Error fetching survey:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const surveyId = parseInt(id, 10);
    const data = await request.json();
    const { title, description, isActive, isScored, headerImage, questions } = data;

    // Use transaction to ensure data integrity when updating questions
    const survey = await prisma.$transaction(async (tx) => {
      // Delete old questions (Cascade will handle answers if any, but wait, if it's an edit, they might want to keep answers? 
      // Actually, editing questions might invalidate answers, but let's just delete and recreate questions for simplicity)
      if (questions && Array.isArray(questions)) {
        await tx.surveyQuestion.deleteMany({
          where: { surveyId: surveyId }
        });
      }

      // Update survey main details
      const updatedSurvey = await tx.survey.update({
        where: { id: surveyId },
        data: {
          title,
          description,
          isActive,
          isScored,
          headerImage,
          ...(questions && Array.isArray(questions) ? {
            questions: {
              create: questions.map((q, index) => ({
                text: q.text,
                type: q.type,
                isRequired: q.isRequired || false,
                options: q.options || null,
                order: index
              }))
            }
          } : {})
        },
        include: {
          questions: true
        }
      });
      return updatedSurvey;
    });

    return NextResponse.json(survey);
  } catch (error) {
    console.error('Error updating survey:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const surveyId = parseInt(id, 10);

    await prisma.survey.delete({
      where: { id: surveyId }
    });

    return NextResponse.json({ message: 'Survey deleted successfully' });
  } catch (error) {
    console.error('Error deleting survey:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
