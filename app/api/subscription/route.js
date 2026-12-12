import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';
import { getMosqueSubscription, SUBSCRIPTION_PLANS, checkMosqueQuota } from '@/app/lib/subscription';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const mosqueIdHeader = request.headers.get('x-mosque-id');
    const mosqueId = Number(mosqueIdHeader) || 1;

    const [subscription, halaqasCount, studentsCount, recentReceipts, mosque] = await Promise.all([
      getMosqueSubscription(prisma, mosqueId),
      prisma.halaqa.count({ where: { mosqueId } }),
      prisma.student.count({ where: { mosqueId } }),
      prisma.bankTransferReceipt.findMany({
        where: { mosqueId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.mosque.findUnique({
        where: { id: mosqueId },
        select: { id: true, name: true },
      }),
    ]);

    const bankDetails = {
      bankName: process.env.BANK_NAME || 'مصرف الراجحي',
      accountName: process.env.BANK_ACCOUNT_NAME || 'منصة مُعِين لخدمة القرآن الكريم',
      iban: process.env.BANK_IBAN || 'SA9880000123456789012345',
      accountNumber: process.env.BANK_ACCOUNT_NUMBER || '1234567890',
    };

    return NextResponse.json({
      mosque,
      subscription,
      plans: SUBSCRIPTION_PLANS,
      usage: {
        halaqas: halaqasCount,
        maxHalaqat: subscription.planDetails?.maxHalaqat ?? Infinity,
        students: studentsCount,
        maxStudents: subscription.planDetails?.maxStudents ?? Infinity,
      },
      bankDetails,
      recentReceipts,
    });
  } catch (error) {
    console.error('Error fetching subscription:', error);
    return NextResponse.json(
      { error: 'Failed to fetch subscription details', details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const mosqueIdHeader = request.headers.get('x-mosque-id');
    const userRoleHeader = request.headers.get('x-client-role') || request.headers.get('x-user-role');
    const body = await request.json();
    const mosqueId = Number(body.mosqueId) || Number(mosqueIdHeader) || 1;
    const { planRequested, billingCycle = 'MONTHLY', amount, receiptUrl, senderName, senderBank } = body;

    const isTeacher = userRoleHeader === 'TEACHER' || body.submittedByRole === 'TEACHER';
    let finalSenderName = senderName || '';
    if (isTeacher && !finalSenderName.includes('معلم')) {
      finalSenderName = finalSenderName ? `${finalSenderName} (طلب معلم - باقة أساسية)` : 'معلم الحلقة (باقة أساسية)';
    }

    if (!planRequested || !receiptUrl || !amount) {
      return NextResponse.json(
        { error: 'يرجى تزويد الباقة المطلوبة والمبلغ وإرفاق صورة الإيصال' },
        { status: 400 }
      );
    }

    const currentSub = await prisma.subscription.findUnique({
      where: { mosqueId },
    });

    const receipt = await prisma.bankTransferReceipt.create({
      data: {
        mosqueId,
        subscriptionId: currentSub?.id || null,
        planRequested: planRequested.toUpperCase(),
        billingCycle: billingCycle.toUpperCase(),
        amount: Number(amount),
        receiptUrl,
        senderName: finalSenderName || null,
        adminNote: isTeacher ? "طلب وارد من حساب المعلم مباشرة (باقة أساسية)" : null,
        senderBank: senderBank || null,
        status: 'PENDING',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'تم إرسال إيصال التحويل بنجاح! سيتم مراجعته واعتماد اشتراككم فوراً.',
      receipt,
    });
  } catch (error) {
    console.error('Error creating bank transfer receipt:', error);
    return NextResponse.json(
      { error: 'فشل في حفظ إيصال التحويل', details: error.message },
      { status: 500 }
    );
  }
}
