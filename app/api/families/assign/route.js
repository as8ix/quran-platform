import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Helper to verify teacher access to a specific Halaqa
async function checkHalaqaAccess(userId, role, halaqaId) {
    if (role === 'SUPERVISOR') return true;
    if (role === 'TEACHER') {
        const myHalaqa = await prisma.halaqa.findFirst({
            where: {
                id: parseInt(halaqaId),
                OR: [
                    { teacherId: userId },
                    { assistants: { some: { id: userId } } },
                    { mergedPartners: { some: { teacherId: userId } } },
                    { mergedPartners: { some: { assistants: { some: { id: userId } } } } },
                    { mergedWith: { teacherId: userId } },
                    { mergedWith: { assistants: { some: { id: userId } } } }
                ]
            },
            select: { id: true }
        });
        return !!myHalaqa;
    }
    return false;
}

export async function POST(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        const body = await request.json();
        const { assignments, halaqaId } = body; // Map: { "studentId": familyId | null }

        if (!assignments || !halaqaId) {
            return NextResponse.json({ error: 'assignments and halaqaId required' }, { status: 400 });
        }

        const isAuthorized = await checkHalaqaAccess(userId, role, halaqaId);
        if (!isAuthorized) {
            return NextResponse.json({ error: 'غير مصرح لك بتوزيع طلاب هذه الحلقة' }, { status: 403 });
        }

        // Find if the queried halaqa is merged with another one
        const halaqaWithMerge = await prisma.halaqa.findUnique({
            where: { id: parseInt(halaqaId) },
            select: {
                id: true,
                mergedWithId: true,
                mergedPartners: { select: { id: true } }
            }
        });
        
        const allowedHalaqaIds = [parseInt(halaqaId)];
        if (halaqaWithMerge) {
            if (halaqaWithMerge.mergedWithId) allowedHalaqaIds.push(halaqaWithMerge.mergedWithId);
            if (halaqaWithMerge.mergedPartners) allowedHalaqaIds.push(...halaqaWithMerge.mergedPartners.map(p => p.id));
        }

        // Validate that all students belong to the allowed halaqas
        const studentIds = Object.keys(assignments).map(id => parseInt(id));
        const students = await prisma.student.findMany({
            where: {
                id: { in: studentIds },
                halaqaId: { in: allowedHalaqaIds }
            },
            select: { id: true }
        });

        const validStudentIds = new Set(students.map(s => s.id));
        const finalAssignments = {};
        
        // Only include assignments for students that actually belong to this halaqa
        Object.entries(assignments).forEach(([studentId, familyId]) => {
            const parsedStudentId = parseInt(studentId);
            if (validStudentIds.has(parsedStudentId)) {
                finalAssignments[parsedStudentId] = familyId;
            }
        });

        const updatePromises = [];
        const studentsToStamp = [];

        Object.entries(finalAssignments).forEach(([studentId, familyId]) => {
            const parsedStudentId = parseInt(studentId);
            updatePromises.push(
                prisma.student.update({
                    where: { id: parsedStudentId },
                    data: {
                        familyId: familyId ? parseInt(familyId) : null
                    }
                })
            );

            if (familyId) {
                studentsToStamp.push(parsedStudentId);
            }
        });

        // Check if halaqa has a logo (stamp)
        const halaqaInfo = await prisma.halaqa.findUnique({
            where: { id: parseInt(halaqaId) },
            select: { logo: true }
        });

        if (halaqaInfo && halaqaInfo.logo && studentsToStamp.length > 0) {
            updatePromises.push(
                prisma.studentStamp.createMany({
                    data: studentsToStamp.map(sId => ({
                        studentId: sId,
                        halaqaId: parseInt(halaqaId)
                    })),
                    skipDuplicates: true
                })
            );
        }

        // Add family rename promises if provided
        if (body.families && Array.isArray(body.families)) {
            body.families.forEach(f => {
                if (f.id && f.name) {
                    updatePromises.push(
                        prisma.family.update({
                            where: { id: parseInt(f.id) },
                            data: { name: f.name }
                        })
                    );
                }
            });
        }

        await prisma.$transaction(updatePromises);

        return NextResponse.json({ message: 'تم حفظ توزيع الطلاب بنجاح' });
    } catch (error) {
        console.error("POST Assign Family Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
