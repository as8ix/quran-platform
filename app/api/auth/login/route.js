import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';
import { getMosqueSubscription } from '@/app/lib/subscription';


export async function POST(request) {
    if (!process.env.JWT_SECRET) {
        console.error('FATAL: JWT_SECRET environment variable is not set.');
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
    const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET);

    try {
        const body = await request.json();
        const { username, password, role } = body;

        // Validate input
        if (!username || !password || !role) {
            return NextResponse.json(
                { error: 'جميع الحقول مطلوبة' },
                { status: 400 }
            );
        }

        const userRole = role.toUpperCase();

        let userData = null;

        // Check if role is STUDENT
        if (userRole === 'STUDENT') {
            const student = await prisma.student.findUnique({
                where: { username }
            });

            if (!student) {
                return NextResponse.json(
                    { error: 'اسم المستخدم أو كلمة المرور غير صحيحة' },
                    { status: 401 }
                );
            }

            const isPasswordValid = await bcrypt.compare(password, student.password);
            if (!isPasswordValid) {
                return NextResponse.json(
                    { error: 'اسم المستخدم أو كلمة المرور غير صحيحة' },
                    { status: 401 }
                );
            }

            // Check if student's mosque allows student portal login
            const mosqueSub = await getMosqueSubscription(prisma, student.mosqueId || 1);
            if (!mosqueSub.planDetails?.allowsStudentLogin) {
                return NextResponse.json(
                    { error: 'حسابات دخول الطلاب غير مفعلة في باقة حلقتكم الحالية (الأساسية). يرجى التواصل مع المعلم أو المشرف لترقية الباقة إلى المتقدمة 🚀' },
                    { status: 403 }
                );
            }

            userData = {
                id: student.id,
                displayId: student.displayId,
                name: student.name,
                username: student.username,
                role: 'STUDENT',
                halaqaId: student.halaqaId,
                mosqueId: student.mosqueId,
                avatar: student.avatar || null
            };
        } else {
            // Otherwise check User table (Teacher/Supervisor)
            const user = await prisma.user.findUnique({
                where: { username },
            });

            if (!user) {
                return NextResponse.json(
                    { error: 'اسم المستخدم أو كلمة المرور غير صحيحة' },
                    { status: 401 }
                );
            }

            const isPasswordValid = await bcrypt.compare(password, user.password);
            if (!isPasswordValid) {
                return NextResponse.json(
                    { error: 'اسم المستخدم أو كلمة المرور غير صحيحة' },
                    { status: 401 }
                );
            }

            // Check if supervisor role is allowed in current mosque plan
            if (userRole === 'SUPERVISOR') {
                const mosqueSub = await getMosqueSubscription(prisma, user.mosqueId || 1);
                if (!mosqueSub.planDetails?.allowsSupervisorAccount) {
                    return NextResponse.json(
                        { error: 'حساب المشرف العام غير متاح في الباقة الأساسية. يرجى ترقية الباقة إلى المتقدمة لتفعيل لوحة المشرف 🚀' },
                        { status: 403 }
                    );
                }
            }

            if (user.role !== userRole && user.role !== 'DEVELOPER') {
                return NextResponse.json(
                    { error: `هذا المستخدم ليس مسجلاً كـ ${role === 'student' ? 'طالب' : role === 'teacher' ? 'معلم' : 'مشرف'}` },
                    { status: 403 }
                );
            }

            let halaqaId = null;
            if (user.role === 'TEACHER') {
                const teacherHalaqa = await prisma.halaqa.findFirst({
                    where: {
                        OR: [
                            { teacherId: user.id },
                            { assistants: { some: { id: user.id } } }
                        ]
                    }
                });
                halaqaId = teacherHalaqa?.id;
            }

            userData = {
                id: user.id,
                displayId: user.displayId,
                name: user.name,
                username: user.username,
                role: user.role,
                halaqaId,
                mosqueId: user.mosqueId,
                avatar: user.avatar || null
            };
        }

        // Generate JWT
        const token = await new SignJWT({ 
            id: userData.id, 
            username: userData.username, 
            role: userData.role,
            mosqueId: userData.mosqueId
        })
        .setProtectedHeader({ alg: 'HS256' })
        .setExpirationTime('30d')
        .sign(JWT_SECRET);

        const response = NextResponse.json({ ...userData, token });

        // Set HttpOnly cookie
        response.cookies.set({
            name: 'auth-token',
            value: token,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: 60 * 60 * 24 * 30 // 30 days
        });

        return response;

    } catch (error) {
        console.error('Login error:', error);
        return NextResponse.json(
            { error: `حدث خطأ أثناء تسجيل الدخول: ${error.message}` },
            { status: 500 }
        );
    }
}
