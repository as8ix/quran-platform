import { GET as flatGet, PUT as flatPut, DELETE as flatDelete } from '@/app/api_backup_flat/students/[id]/route';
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
    
    const isValid = await verifyStudentBelongsToHalaqa(studentId, halaqaId);
    if (!isValid) {
        return NextResponse.json({ error: 'هذا الطالب غير موجود في هذه الحلقة' }, { status: 404 });
    }
    
    return flatGet(request, { params: { id: studentId } });
}

export async function PUT(request, { params }) {
    const { studentId, id: halaqaId } = await params;
    
    const isValid = await verifyStudentBelongsToHalaqa(studentId, halaqaId);
    if (!isValid) {
        return NextResponse.json({ error: 'هذا الطالب غير موجود في هذه الحلقة' }, { status: 404 });
    }
    
    return flatPut(request, { params: { id: studentId } });
}

export async function DELETE(request, { params }) {
    const { studentId, id: halaqaId } = await params;
    
    const isValid = await verifyStudentBelongsToHalaqa(studentId, halaqaId);
    if (!isValid) {
        return NextResponse.json({ error: 'هذا الطالب غير موجود في هذه الحلقة' }, { status: 404 });
    }
    
    return flatDelete(request, { params: { id: studentId } });
}
