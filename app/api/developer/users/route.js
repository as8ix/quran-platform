import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';

// Verify that the user has the DEVELOPER role
function isDeveloper(request) {
    const role = request.headers.get('x-user-role');
    return role === 'DEVELOPER';
}

export async function GET(request) {
    if (!isDeveloper(request)) {
        return NextResponse.json({ error: 'Unauthorized: Developer access required' }, { status: 403 });
    }

    try {
        const users = await prisma.user.findMany({
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                displayId: true,
                name: true,
                username: true,
                role: true,
                createdAt: true,
                mosque: {
                    select: {
                        id: true,
                        name: true
                    }
                },
                _count: {
                    select: {
                        teacherHalaqas: true,
                        assistantHalaqas: true
                    }
                }
            }
        });
        return NextResponse.json(users);
    } catch (error) {
        console.error("GET Developer Users Error:", error);
        return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
    }
}

export async function POST(request) {
    if (!isDeveloper(request)) {
        return NextResponse.json({ error: 'Unauthorized: Developer access required' }, { status: 403 });
    }

    try {
        const body = await request.json();
        const { name, username, password, role, mosqueId } = body;

        if (!name || !username || !password || !role) {
            return NextResponse.json({ error: 'جميع الحقول مطلوبة' }, { status: 400 });
        }

        const existingUser = await prisma.user.findUnique({
            where: { username }
        });

        if (existingUser) {
            return NextResponse.json({ error: 'اسم المستخدم محجوز مسبقاً' }, { status: 400 });
        }

        // Get next displayId
        const lastUser = await prisma.user.findFirst({
            where: { role },
            orderBy: { displayId: 'desc' }
        });
        const nextDisplayId = (lastUser?.displayId || 0) + 1;

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await prisma.user.create({
            data: {
                name,
                username,
                password: hashedPassword,
                role: role.toUpperCase(),
                displayId: nextDisplayId,
                mosqueId: mosqueId ? parseInt(mosqueId) : 1
            },
            select: {
                id: true,
                name: true,
                username: true,
                role: true,
                displayId: true,
                mosque: { select: { id: true, name: true } }
            }
        });

        return NextResponse.json(newUser);
    } catch (error) {
        console.error("POST Developer User Error:", error);
        return NextResponse.json({ error: 'فشل في إنشاء الحساب' }, { status: 500 });
    }
}

export async function PUT(request) {
    if (!isDeveloper(request)) {
        return NextResponse.json({ error: 'Unauthorized: Developer access required' }, { status: 403 });
    }

    try {
        const body = await request.json();
        const { id, name, username, password, role, mosqueId } = body;

        if (!id) {
            return NextResponse.json({ error: 'ID required' }, { status: 400 });
        }

        if (username) {
            const existingUser = await prisma.user.findFirst({
                where: {
                    username,
                    NOT: { id: parseInt(id) }
                }
            });
            if (existingUser) {
                return NextResponse.json({ error: 'اسم المستخدم محجوز مسبقاً' }, { status: 400 });
            }
        }

        const updateData = {};
        if (name) updateData.name = name;
        if (username) updateData.username = username;
        if (password) updateData.password = await bcrypt.hash(password, 10);
        if (role) updateData.role = role.toUpperCase();
        if (mosqueId) updateData.mosqueId = parseInt(mosqueId);

        const updatedUser = await prisma.user.update({
            where: { id: parseInt(id) },
            data: updateData,
            select: {
                id: true,
                name: true,
                username: true,
                role: true,
                displayId: true,
                mosque: { select: { id: true, name: true } }
            }
        });

        return NextResponse.json(updatedUser);
    } catch (error) {
        console.error("PUT Developer User Error:", error);
        return NextResponse.json({ error: 'فشل في تحديث بيانات الحساب' }, { status: 500 });
    }
}

export async function DELETE(request) {
    if (!isDeveloper(request)) {
        return NextResponse.json({ error: 'Unauthorized: Developer access required' }, { status: 403 });
    }

    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');

        if (!id) {
            return NextResponse.json({ error: 'ID required' }, { status: 400 });
        }

        const userId = parseInt(id);

        // Don't allow developer to delete their own active account by accident
        const reqUserId = parseInt(request.headers.get('x-user-id'));
        if (userId === reqUserId) {
            return NextResponse.json({ error: 'لا يمكنك حذف حساب المطور النشط الخاص بك' }, { status: 400 });
        }

        await prisma.user.delete({
            where: { id: userId }
        });

        return NextResponse.json({ message: 'تم حذف الحساب بنجاح' });
    } catch (error) {
        console.error("DELETE Developer User Error:", error);
        return NextResponse.json({ error: 'فشل في حذف الحساب (قد يكون مرتبطاً بحلقات)' }, { status: 500 });
    }
}
