import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// GET /api/nfc?uid=XXXX — ابحث عن طالب بالـ UID
export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const uid = searchParams.get('uid');

    if (!uid) {
        return NextResponse.json({ error: 'uid مطلوب' }, { status: 400 });
    }

    const student = await prisma.student.findUnique({
        where: { nfcUid: uid },
        select: {
            id: true,
            name: true,
            nfcUid: true,
            halaqa: { select: { id: true, name: true, logo: true } },
        },
    });

    if (!student) {
        return NextResponse.json({ error: 'لا يوجد طالب مرتبط بهذه البطاقة' }, { status: 404 });
    }

    return NextResponse.json(student);
}

// PATCH /api/nfc — ربط UID بطالب
export async function PATCH(request) {
    try {
        const { studentId, uid } = await request.json();

        if (!studentId || !uid) {
            return NextResponse.json({ error: 'studentId و uid مطلوبان' }, { status: 400 });
        }

        // تحقق لو UID مستخدم لطالب آخر
        const existing = await prisma.student.findUnique({
            where: { nfcUid: uid },
            select: { id: true, name: true },
        });

        if (existing && existing.id !== studentId) {
            return NextResponse.json(
                { error: `هذه البطاقة مربوطة بالفعل بـ ${existing.name}` },
                { status: 409 }
            );
        }

        const updated = await prisma.student.update({
            where: { id: studentId },
            data: { nfcUid: uid },
            select: { id: true, name: true, nfcUid: true },
        });

        return NextResponse.json(updated);
    } catch (e) {
        console.error(e);
        return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 });
    }
}

// DELETE /api/nfc?studentId=X — إلغاء ربط البطاقة
export async function DELETE(request) {
    const { searchParams } = new URL(request.url);
    const studentId = parseInt(searchParams.get('studentId'));

    if (!studentId) {
        return NextResponse.json({ error: 'studentId مطلوب' }, { status: 400 });
    }

    await prisma.student.update({
        where: { id: studentId },
        data: { nfcUid: null },
    });

    return NextResponse.json({ success: true });
}
