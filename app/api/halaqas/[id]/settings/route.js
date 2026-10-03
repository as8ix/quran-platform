import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function PUT(request, { params }) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        if (!userId || !role) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;
        if (!id || id === 'undefined') {
            return NextResponse.json({ error: 'Halaqa ID is required' }, { status: 400 });
        }

        const body = await request.json();
        const { name, logo, streakCriteria, maxErrors, maxAlerts, customCriteria } = body;

        // Verify ownership (only the teacher or supervisor can update)
        const halaqa = await prisma.halaqa.findUnique({
            where: { id: parseInt(id) },
            select: { teacherId: true, mergedPartners: { select: { id: true } } }
        });

        if (!halaqa) {
            return NextResponse.json({ error: 'Halaqa not found' }, { status: 404 });
        }

        if (role !== 'SUPERVISOR' && halaqa.teacherId !== userId) {
            return NextResponse.json({ error: 'Unauthorized to edit this halaqa' }, { status: 403 });
        }

        // Update the primary halaqa
        const updatedHalaqa = await prisma.halaqa.update({
            where: { id: parseInt(id) },
            data: {
                name: name !== undefined ? name : undefined,
                logo: logo !== undefined ? logo : undefined,
                streakCriteria: streakCriteria !== undefined ? streakCriteria : undefined,
                maxErrors: maxErrors !== undefined ? maxErrors : undefined,
                maxAlerts: maxAlerts !== undefined ? maxAlerts : undefined,
                customCriteria: customCriteria !== undefined ? (customCriteria.length > 0 ? customCriteria : null) : undefined,
            }
        });

        // Update streak criteria for merged partners if any
        if (streakCriteria !== undefined && halaqa.mergedPartners?.length > 0) {
            await prisma.halaqa.updateMany({
                where: { id: { in: halaqa.mergedPartners.map(p => p.id) } },
                data: {
                    streakCriteria: streakCriteria
                }
            });
        }

        return NextResponse.json(updatedHalaqa);
    } catch (error) {
        console.error('Error updating halaqa settings:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
