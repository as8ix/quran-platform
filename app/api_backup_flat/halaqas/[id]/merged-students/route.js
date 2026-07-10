import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');
        const awaitedParams = await params;
        const halaqaId = parseInt(awaitedParams.id);

        if (isNaN(halaqaId)) {
            return NextResponse.json({ error: 'Invalid halaqa ID' }, { status: 400 });
        }

        // Security: Only teachers and supervisors can access this
        if (role === 'STUDENT') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        // Fetch the halaqa along with its merge relation
        const halaqa = await prisma.halaqa.findUnique({
            where: { id: halaqaId },
            select: {
                id: true,
                teacherId: true,
                assistants: { select: { id: true } },
                mergedWithId: true,
                mergedPartners: { select: { id: true, name: true } }
            }
        });

        if (!halaqa) {
            return NextResponse.json({ error: 'Halaqa not found' }, { status: 404 });
        }

        // For teachers: verify they belong to this halaqa
        if (role === 'TEACHER') {
            const isTeacher = halaqa.teacherId === userId;
            const isAssistant = halaqa.assistants.some(a => a.id === userId);
            if (!isTeacher && !isAssistant) {
                return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
            }
        }

        const rootId = halaqa.mergedWithId || halaqa.id;

        // Fetch all merged halaqas in the group (root + children) EXCEPT the current halaqa
        const mergedHalaqas = await prisma.halaqa.findMany({
            where: {
                OR: [
                    { id: rootId },
                    { mergedWithId: rootId }
                ],
                id: { not: halaqa.id }
            },
            select: {
                id: true,
                name: true,
                students: {
                    orderBy: { name: 'asc' },
                    select: {
                        id: true,
                        name: true,
                        displayId: true,
                        hifzProgress: true,
                        juzCount: true,
                        currentHifzSurahId: true,
                        halaqa: {
                            select: {
                                id: true,
                                name: true
                            }
                        },
                        khayrukumCertificates: {
                            select: {
                                branchNumber: true
                            }
                        }
                    }
                }
            }
        });

        if (mergedHalaqas.length === 0) {
            return NextResponse.json({ students: [], mergedHalaqaName: null });
        }

        return NextResponse.json({
            mergedHalaqas: mergedHalaqas.map(h => ({
                id: h.id,
                name: h.name,
                students: h.students
            }))
        });

    } catch (error) {
        console.error('GET Merged Students Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
