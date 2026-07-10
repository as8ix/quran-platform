import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function PUT(request, { params }) {
    try {
        const { id } = await params;
        const body = await request.json();
        const { meetingLink, meetingIsActive } = body;

        // Both Teacher and Supervisor can update the meeting link
        const role = request.headers.get('x-user-role');
        const userId = parseInt(request.headers.get('x-user-id'));

        if (!role || !userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const halaqa = await prisma.halaqa.findUnique({
            where: { id: parseInt(id) },
            include: { assistants: true }
        });

        if (!halaqa) {
            return NextResponse.json({ error: 'Halaqa not found' }, { status: 404 });
        }

        const isTeacher = halaqa.teacherId === userId;
        const isAssistant = halaqa.assistants.some(a => a.id === userId);
        const isSupervisor = role === 'SUPERVISOR';

        if (!isTeacher && !isAssistant && !isSupervisor) {
            return NextResponse.json({ error: 'Unauthorized to update this halaqa' }, { status: 403 });
        }

        const dataToUpdate = {};
        if (meetingLink !== undefined) dataToUpdate.meetingLink = meetingLink || null;
        if (meetingIsActive !== undefined) dataToUpdate.meetingIsActive = meetingIsActive;

        const updatedHalaqa = await prisma.halaqa.update({
            where: { id: parseInt(id) },
            data: dataToUpdate
        });

        return NextResponse.json(updatedHalaqa);
    } catch (error) {
        console.error("Update Meeting Link Error:", error);
        return NextResponse.json({ error: 'Failed to update meeting link' }, { status: 500 });
    }
}
