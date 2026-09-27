import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function POST(request, { params }) {
  try {
    const { id } = await params;
    const surveyId = parseInt(id, 10);
    const data = await request.json();
    
    // answers is an object like: { questionId: 'value' }
    const { respondentName, respondentEmail, userId, studentId, answers } = data;

    if (isNaN(surveyId)) {
      return NextResponse.json({ error: 'Invalid survey ID' }, { status: 400 });
    }

    // Convert answers object to array for Prisma creation
    const answerEntries = Object.entries(answers).map(([questionId, value]) => ({
      questionId: parseInt(questionId, 10),
      value: Array.isArray(value) ? JSON.stringify(value) : String(value)
    }));

    const response = await prisma.surveyResponse.create({
      data: {
        surveyId,
        respondentName,
        respondentEmail,
        userId,
        studentId,
        answers: {
          create: answerEntries
        }
      }
    });

    return NextResponse.json({ message: 'Response submitted successfully', responseId: response.id }, { status: 201 });
  } catch (error) {
    console.error('Error submitting survey response:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
