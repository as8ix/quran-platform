import { GET as flatGet, POST as flatPost, PUT as flatPut, DELETE as flatDelete } from '@/app/api_backup_flat/students/[id]/attendance/route';
import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

async function verifyStudentBelongsToHalaqa(studentId, halaqaId) {
    const student = await prisma.student.findUnique({
        where: { id: parseInt(studentId) },
        select: { halaqaId: true }
    });
    if (!student) return false;
    return student.halaqaId === parseInt(halaqaId);
}

export async function GET(request, { params }) {
    const { studentId, id: halaqaId } = await params;
    if (!(await verifyStudentBelongsToHalaqa(studentId, halaqaId))) {
        return NextResponse.json({ error: 'الطالب لا ينتمي لهذه الحلقة' }, { status: 404 });
    }
    return flatGet(request, { params: { id: studentId } });
}

export async function POST(request, { params }) {
    const { studentId, id: halaqaId } = await params;
    if (!(await verifyStudentBelongsToHalaqa(studentId, halaqaId))) {
        return NextResponse.json({ error: 'الطالب لا ينتمي لهذه الحلقة' }, { status: 404 });
    }
    return flatPost(request, { params: { id: studentId } });
}

export async function PUT(request, { params }) {
    const { studentId, id: halaqaId } = await params;
    if (!(await verifyStudentBelongsToHalaqa(studentId, halaqaId))) {
        return NextResponse.json({ error: 'الطالب لا ينتمي لهذه الحلقة' }, { status: 404 });
    }
    return flatPut(request, { params: { id: studentId } });
}

export async function DELETE(request, { params }) {
    const { studentId, id: halaqaId } = await params;
    if (!(await verifyStudentBelongsToHalaqa(studentId, halaqaId))) {
        return NextResponse.json({ error: 'الطالب لا ينتمي لهذه الحلقة' }, { status: 404 });
    }
    return flatDelete(request, { params: { id: studentId } });
}
