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

    const responses = await prisma.surveyResponse.findMany({
      where: { surveyId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { name: true, username: true } },
        student: { select: { name: true, username: true } },
        answers: {
          include: {
            question: { select: { text: true, type: true } }
          }
        }
      }
    });

    return NextResponse.json(responses);
  } catch (error) {
    console.error('Error fetching survey responses:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
