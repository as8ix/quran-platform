import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';
import { SignJWT } from 'jose';

// POST /api/auth/nfc-login
// تسجيل دخول الطالب تلقائياً عند مسح بطاقة NFC
// لا يحتاج كلمة مرور — البطاقة الفيزيائية هي التحقق
export async function POST(request) {
    if (!process.env.JWT_SECRET) {
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
    const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET);

    try {
        const { studentId } = await request.json();

        if (!studentId || isNaN(parseInt(studentId))) {
            return NextResponse.json({ error: 'studentId غير صالح' }, { status: 400 });
        }

        const student = await prisma.student.findUnique({
            where: { id: parseInt(studentId) },
            select: {
                id: true,
                displayId: true,
                name: true,
                username: true,
                halaqaId: true,
                mosqueId: true,
                avatar: true,
                nfcUid: true, // تأكد أن الطالب عنده بطاقة مربوطة
            },
        });

        if (!student) {
            return NextResponse.json({ error: 'الطالب غير موجود' }, { status: 404 });
        }

        // أمان إضافي: لا يسجّل دخول إلا إذا كان عنده nfcUid مربوط
        if (!student.nfcUid) {
            return NextResponse.json(
                { error: 'هذا الطالب ليس لديه بطاقة NFC مربوطة' },
                { status: 403 }
            );
        }

        const userData = {
            id: student.id,
            displayId: student.displayId,
            name: student.name,
            username: student.username,
            role: 'STUDENT',
            halaqaId: student.halaqaId,
            mosqueId: student.mosqueId,
            avatar: student.avatar || null,
        };

        // إنشاء JWT
        const token = await new SignJWT({
            id: userData.id,
            username: userData.username,
            role: userData.role,
            mosqueId: userData.mosqueId,
        })
        .setProtectedHeader({ alg: 'HS256' })
        .setExpirationTime('30d')
        .sign(JWT_SECRET);

        const response = NextResponse.json({ ...userData, token });

        response.cookies.set({
            name: 'auth-token',
            value: token,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: 60 * 60 * 24 * 30,
        });

        return response;

    } catch (error) {
        console.error('NFC login error:', error);
        return NextResponse.json(
            { error: `حدث خطأ: ${error.message}` },
            { status: 500 }
        );
    }
}
