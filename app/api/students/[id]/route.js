import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
    try {
        const resolvedParams = await params;
        const studentId = parseInt(resolvedParams.id);
        if (isNaN(studentId)) {
            return NextResponse.json({ error: 'معرّف غير صالح' }, { status: 400 });
        }

        const student = await prisma.student.findUnique({
            where: { id: studentId },
            select: {
                id: true,
                name: true,
                username: true,
                displayId: true,
                halaqaId: true,
                familyId: true,
                mosqueId: true,
                halaqa: { select: { id: true, name: true, maxErrors: true, maxAlerts: true } },
                family: { select: { id: true, name: true } }
            }
        });

        if (!student) {
            return NextResponse.json({ error: 'الطالب غير موجود' }, { status: 404 });
        }

        return NextResponse.json(student);
    } catch (e) {
        console.error('Student by ID error:', e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
