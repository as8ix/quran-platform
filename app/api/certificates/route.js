import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const studentId = searchParams.get('studentId');

    if (!studentId) {
      return NextResponse.json({ error: 'معرف الطالب مطلوب' }, { status: 400 });
    }

    const certificates = await prisma.khayrukumCertificate.findMany({
      where: {
        studentId: parseInt(studentId),
      },
      orderBy: {
        branchNumber: 'asc',
      },
      include: {
        teacher: {
          select: {
            name: true,
          }
        }
      }
    });

    return NextResponse.json(certificates);
  } catch (error) {
    console.error('Error fetching certificates:', error);
    return NextResponse.json({ error: 'حدث خطأ أثناء جلب الشهادات' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const mosqueId = Number(request.headers.get('x-mosque-id')) || 1;
    const { canAccessFeature } = await import('@/app/lib/subscription');
    const allowed = await canAccessFeature(prisma, mosqueId, 'allowsKhayrukumCertificates');
    if (!allowed) {
      return NextResponse.json(
        { error: 'حفظ شهادات خيركم متاح حصرياً للباقة الاحترافية. يرجى ترقية الباقة للاستفادة من الميزة' },
        { status: 403 }
      );
    }

    const data = await request.json();
    const { studentId, teacherId, title, branchNumber, examType, examDate, grade, fileUrl } = data;

    if (!studentId || !branchNumber || !examDate || grade === undefined || grade === null || grade === '') {
      return NextResponse.json({ error: 'جميع الحقول المطلوبة (الفرع، نوع الاختبار، التاريخ، الدرجة) يجب تعبئتها' }, { status: 400 });
    }

    // 1. Create Certificate (fileUrl is optional)
    const certificate = await prisma.khayrukumCertificate.create({
      data: {
        studentId: parseInt(studentId),
        teacherId: teacherId ? parseInt(teacherId) : null,
        title: title || null,
        branchNumber: parseInt(branchNumber),
        examType: examType || 'حضوري',
        examDate: new Date(examDate),
        grade: parseFloat(grade),
        fileUrl: fileUrl || '',
      }
    });

    // 2. Create Notification for the student
    const certTitleStr = title ? title : `الفرع رقم ${branchNumber}`;
    let teacherName = '';
    if (teacherId) {
      const teacher = await prisma.user.findUnique({
        where: { id: parseInt(teacherId) },
        select: { name: true }
      });
      if (teacher?.name) teacherName = teacher.name;
    }
    const teacherSuffix = teacherName ? ` بواسطة المعلم ${teacherName}` : '';
    const notificationMsg = fileUrl 
      ? `مبارك لك! تم رفع شهادة خيركم لاجتيازك (${certTitleStr}) بتقدير ${grade}%${teacherSuffix}.`
      : `مبارك لك! تم اعتماد وتوثيق اجتيازك (${certTitleStr}) في اختبارات خيركم بتقدير ${grade}%${teacherSuffix}.`;

    await prisma.notification.create({
      data: {
        studentId: parseInt(studentId),
        title: 'شهادة جديدة! 🎉',
        message: notificationMsg,
        type: 'CERTIFICATE',
        senderId: teacherId ? parseInt(teacherId) : null,
        senderRole: 'TEACHER',
      }
    });

    return NextResponse.json({ success: true, certificate }, { status: 201 });
  } catch (error) {
    console.error('Error creating certificate:', error);
    return NextResponse.json({ error: 'حدث خطأ أثناء إضافة الشهادة' }, { status: 500 });
  }
}
