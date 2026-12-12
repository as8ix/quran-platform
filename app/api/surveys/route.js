import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { canAccessFeature } from '@/app/lib/subscription';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get('activeOnly');
    
    let where = {};
    if (activeOnly === 'true') {
      where.isActive = true;
    }

    const surveys = await prisma.survey.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { responses: true }
        }
      }
    });

    return NextResponse.json(surveys);
  } catch (error) {
    console.error('Error fetching surveys:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const data = await request.json();
    const { title, description, headerImage, isScored, questions, createdById, mosqueId } = data;

    const mId = request.headers.get('x-mosque-id') || mosqueId || 1;
    const hasAccess = await canAccessFeature(prisma, mId, 'allowsSurveys');
    if (!hasAccess) {
      return NextResponse.json(
        { error: 'إنشاء الاستبيانات متاح حصرياً للباقة الاحترافية 📋' },
        { status: 403 }
      );
    }

    const survey = await prisma.survey.create({
      data: {
        title,
        description,
        headerImage: headerImage || null,
        isScored: isScored || false,
        createdById: createdById || null,
        mosqueId: mosqueId || 1,
        questions: {
          create: questions.map((q, index) => ({
            text: q.text,
            type: q.type || 'TEXT',
            options: q.options || null,
            isRequired: q.isRequired || false,
            order: index
          }))
        }
      },
      include: {
        questions: true
      }
    });

    return NextResponse.json(survey, { status: 201 });
  } catch (error) {
    console.error('Error creating survey:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
