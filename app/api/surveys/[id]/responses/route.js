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

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const surveyId = parseInt(id, 10);
    const { searchParams } = new URL(request.url);
    const responseId = searchParams.get('responseId');

    if (isNaN(surveyId)) {
      return NextResponse.json({ error: 'Invalid survey ID' }, { status: 400 });
    }

    if (responseId) {
      // Delete a single response
      await prisma.surveyResponse.delete({
        where: { id: parseInt(responseId, 10) }
      });
      return NextResponse.json({ message: 'Response deleted successfully' });
    } else {
      // Delete all responses for this survey
      await prisma.surveyResponse.deleteMany({
        where: { surveyId }
      });
      return NextResponse.json({ message: 'All responses deleted successfully' });
    }
  } catch (error) {
    console.error('Error deleting survey responses:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
