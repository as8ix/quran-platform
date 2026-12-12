import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const role = request.headers.get('x-client-role') || request.headers.get('x-user-role');
    if (role && role !== 'DEVELOPER' && role !== 'SUPERVISOR' && role !== 'ADMIN') {
      return NextResponse.json({ error: 'غير مصرح لك بعرض هذه البيانات' }, { status: 403 });
    }

    const receipts = await prisma.bankTransferReceipt.findMany({
      include: {
        mosque: {
          select: {
            id: true,
            name: true,
            neighborhood: true,
            halaqas: {
              select: { id: true, name: true },
            },
            users: {
              select: { id: true, name: true, role: true },
            },
          },
        },
        subscription: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ receipts });
  } catch (error) {
    console.error('Error fetching admin receipts:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const role = request.headers.get('x-client-role') || request.headers.get('x-user-role');
    const reviewerId = Number(request.headers.get('x-user-id')) || null;

    if (role && role !== 'DEVELOPER' && role !== 'SUPERVISOR' && role !== 'ADMIN') {
      return NextResponse.json({ error: 'غير مصرح لك باتخاذ هذا الإجراء' }, { status: 403 });
    }

    const body = await request.json();
    const { receiptId, action, adminNote, mosqueId, mosqueName, amount, plan, billingCycle, paymentMethod } = body;

    // 1. Handle manual invoice registration from developer dashboard
    if (action === 'CREATE_MANUAL') {
      if (!amount) {
        return NextResponse.json({ error: 'المبلغ مطلوب' }, { status: 400 });
      }

      let targetMosqueId = Number(mosqueId);
      if (!targetMosqueId && mosqueName) {
        const foundMosque = await prisma.mosque.findFirst({
          where: { name: { contains: mosqueName } },
        });
        if (foundMosque) targetMosqueId = foundMosque.id;
      }
      if (!targetMosqueId) {
        const firstMosque = await prisma.mosque.findFirst();
        targetMosqueId = firstMosque ? firstMosque.id : 1;
      }

      const now = new Date();
      const planCode = plan ? plan.toUpperCase() : 'ADVANCED';
      const cycle = billingCycle || 'MONTHLY';
      const durationDays = cycle === 'YEARLY' ? 365 : 30;
      const newEndDate = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

      const [newReceipt, updatedSub] = await prisma.$transaction([
        prisma.bankTransferReceipt.create({
          data: {
            mosqueId: targetMosqueId,
            planRequested: planCode,
            billingCycle: cycle,
            amount: Number(amount),
            receiptUrl: '/logo-text.png',
            senderName: mosqueName || 'المشرف',
            senderBank: paymentMethod === 'BANK_TRANSFER' ? 'تحويل بنكي' : paymentMethod === 'CASH' ? 'نقدي' : 'مدى / إلكتروني',
            status: 'APPROVED',
            adminNote: 'سند قبض ودفع صادر يدوياً من لوحة المطور',
            reviewedAt: now,
            reviewedBy: reviewerId || 1,
          },
          include: {
            mosque: { select: { id: true, name: true } },
          },
        }),
        prisma.subscription.upsert({
          where: { mosqueId: targetMosqueId },
          update: {
            plan: planCode,
            status: 'ACTIVE',
            billingCycle: cycle,
            endDate: newEndDate,
            price: Number(amount),
          },
          create: {
            mosqueId: targetMosqueId,
            plan: planCode,
            status: 'ACTIVE',
            billingCycle: cycle,
            startDate: now,
            endDate: newEndDate,
            price: Number(amount),
          },
        }),
      ]);

      return NextResponse.json({
        success: true,
        message: 'تم تسجيل الدفعة وإصدار سند القبض بنجاح في قاعدة البيانات!',
        receipt: newReceipt,
        subscription: updatedSub,
      });
    }

    // 2. Handle review actions (APPROVE / REJECT)
    if (!receiptId || !action) {
      return NextResponse.json({ error: 'بيانات الطلب غير مكتملة' }, { status: 400 });
    }

    const receipt = await prisma.bankTransferReceipt.findUnique({
      where: { id: Number(receiptId) },
    });

    if (!receipt) {
      return NextResponse.json({ error: 'الإيصال غير موجود' }, { status: 404 });
    }

    if (action === 'APPROVE') {
      const now = new Date();
      const currentSub = await prisma.subscription.findUnique({
        where: { mosqueId: receipt.mosqueId },
      });

      let baseDate = now;
      if (currentSub?.endDate && new Date(currentSub.endDate) > now) {
        baseDate = new Date(currentSub.endDate);
      }

      const durationDays = receipt.billingCycle === 'YEARLY' ? 365 : 30;
      const newEndDate = new Date(baseDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

      const [updatedReceipt, updatedSub] = await prisma.$transaction([
        prisma.bankTransferReceipt.update({
          where: { id: receipt.id },
          data: {
            status: 'APPROVED',
            adminNote: adminNote || 'تم التحقق من الحوالة وتفعيل الباقة بنجاح',
            reviewedAt: now,
            reviewedBy: reviewerId,
          },
        }),
        prisma.subscription.upsert({
          where: { mosqueId: receipt.mosqueId },
          update: {
            plan: receipt.planRequested,
            status: 'ACTIVE',
            billingCycle: receipt.billingCycle,
            endDate: newEndDate,
            price: receipt.amount,
          },
          create: {
            mosqueId: receipt.mosqueId,
            plan: receipt.planRequested,
            status: 'ACTIVE',
            billingCycle: receipt.billingCycle,
            startDate: now,
            endDate: newEndDate,
            price: receipt.amount,
          },
        }),
      ]);

      return NextResponse.json({
        success: true,
        message: 'تم اعتماد الحوالة وتفعيل الاشتراك بنجاح!',
        receipt: updatedReceipt,
        subscription: updatedSub,
      });
    }

    if (action === 'REJECT') {
      const updatedReceipt = await prisma.bankTransferReceipt.update({
        where: { id: receipt.id },
        data: {
          status: 'REJECTED',
          adminNote: adminNote || 'تم رفض الإيصال لعدم مطابقة الحوالة',
          reviewedAt: new Date(),
          reviewedBy: reviewerId,
        },
      });

      return NextResponse.json({
        success: true,
        message: 'تم رفض الإيصال وتسجيل الملاحظة',
        receipt: updatedReceipt,
      });
    }

    return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 });
  } catch (error) {
    console.error('Error reviewing receipt:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const role = request.headers.get('x-client-role') || request.headers.get('x-user-role');
    if (role && role !== 'DEVELOPER' && role !== 'ADMIN') {
      return NextResponse.json({ error: 'غير مصرح لك بحذف هذه البيانات' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const receiptIdParam = searchParams.get('receiptId');

    if (!receiptIdParam) {
      return NextResponse.json({ error: 'معرّف السند مطلوب' }, { status: 400 });
    }

    let receiptId = parseInt(receiptIdParam, 10);
    if (isNaN(receiptId) && receiptIdParam.startsWith('INV-')) {
      receiptId = parseInt(receiptIdParam.split('-').pop(), 10);
    }

    if (!receiptId || isNaN(receiptId)) {
      return NextResponse.json({ error: 'معرّف السند غير صالح' }, { status: 400 });
    }

    const receipt = await prisma.bankTransferReceipt.findUnique({
      where: { id: receiptId },
    });

    if (!receipt) {
      return NextResponse.json({ error: 'السند المالي غير موجود في قاعدة البيانات' }, { status: 404 });
    }

    await prisma.bankTransferReceipt.delete({
      where: { id: receiptId },
    });

    return NextResponse.json({
      success: true,
      message: 'تم حذف السند المالي بنجاح من قاعدة البيانات 🗑️',
    });
  } catch (error) {
    console.error('Error deleting receipt:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
