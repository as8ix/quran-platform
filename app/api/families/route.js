import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Helper to verify teacher access to a specific Halaqa
async function checkHalaqaAccess(userId, role, halaqaId) {
    if (role === 'SUPERVISOR') return true;
    if (role === 'TEACHER') {
        // Find the queried halaqa to get its parent if it's merged
        const queriedHalaqa = await prisma.halaqa.findUnique({
            where: { id: parseInt(halaqaId) },
            select: { id: true, mergedWithId: true }
        });
        
        if (!queriedHalaqa) return false;
        
        const parentId = queriedHalaqa.mergedWithId || queriedHalaqa.id;
        
        // Find if the teacher has access to the parent or any of the parent's merged partners
        const networkHalaqa = await prisma.halaqa.findFirst({
            where: {
                OR: [
                    { id: parentId, OR: [{ teacherId: userId }, { assistants: { some: { id: userId } } }] },
                    { mergedWithId: parentId, OR: [{ teacherId: userId }, { assistants: { some: { id: userId } } }] }
                ]
            },
            select: { id: true }
        });
        
        return !!networkHalaqa;
    }
    return false;
}

export async function GET(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');
        const { searchParams } = new URL(request.url);
        const halaqaId = searchParams.get('halaqaId');
        const teacherId = searchParams.get('teacherId');

        if (!halaqaId && !teacherId) {
            return NextResponse.json({ error: 'halaqaId or teacherId required' }, { status: 400 });
        }

        let allowedHalaqaIds = [];

        if (halaqaId) {
            const isAuthorized = await checkHalaqaAccess(userId, role, halaqaId);
            if (!isAuthorized) {
                return NextResponse.json({ error: 'غير مصرح لك بالوصول لبيانات هذه الحلقة' }, { status: 403 });
            }

            // Find if the queried halaqa is merged with another one
            const halaqaWithMerge = await prisma.halaqa.findUnique({
                where: { id: parseInt(halaqaId) },
                select: {
                    id: true,
                    mergedWithId: true,
                }
            });
            
            allowedHalaqaIds = [parseInt(halaqaId)];
            if (halaqaWithMerge) {
                const parentId = halaqaWithMerge.mergedWithId || halaqaWithMerge.id;
                const familyNetwork = await prisma.halaqa.findUnique({
                    where: { id: parentId },
                    select: {
                        id: true,
                        mergedPartners: { select: { id: true } }
                    }
                });
                if (familyNetwork) {
                    allowedHalaqaIds = [familyNetwork.id];
                    if (familyNetwork.mergedPartners) {
                        allowedHalaqaIds.push(...familyNetwork.mergedPartners.map(p => p.id));
                    }
                }
            }
        } else if (teacherId) {
            const myHalaqas = await prisma.halaqa.findMany({
                where: {
                    OR: [
                        { teacherId: parseInt(teacherId) },
                        { assistants: { some: { id: parseInt(teacherId) } } }
                    ]
                },
                select: {
                    id: true,
                    mergedWithId: true,
                    mergedPartners: { select: { id: true } }
                }
            });
            
            const mergedWithIds = myHalaqas.filter(h => h.mergedWithId).map(h => h.mergedWithId);
            
            let parentHalaqas = [];
            if (mergedWithIds.length > 0) {
                parentHalaqas = await prisma.halaqa.findMany({
                    where: { id: { in: mergedWithIds } },
                    select: { id: true, mergedPartners: { select: { id: true } } }
                });
            }

            myHalaqas.forEach(h => {
                allowedHalaqaIds.push(h.id);
                if (h.mergedWithId) allowedHalaqaIds.push(h.mergedWithId);
                if (h.mergedPartners) allowedHalaqaIds.push(...h.mergedPartners.map(p => p.id));
            });

            parentHalaqas.forEach(p => {
                allowedHalaqaIds.push(p.id);
                if (p.mergedPartners) allowedHalaqaIds.push(...p.mergedPartners.map(mp => mp.id));
            });
            
            allowedHalaqaIds = [...new Set(allowedHalaqaIds)];
        }

        // Fetch families
        const families = await prisma.family.findMany({
            where: { halaqaId: { in: allowedHalaqaIds } },
            include: {
                students: {
                    select: {
                        id: true,
                        name: true,
                        points: {
                            select: { amount: true }
                        }
                    }
                }
            },
            orderBy: { createdAt: 'asc' }
        });

        // Format families to include total points and clean up nested points structures
        const formattedFamilies = families.map(family => {
            const students = family.students.map(s => {
                const totalPoints = s.points.reduce((sum, p) => sum + p.amount, 0);
                return {
                    id: s.id,
                    name: s.name,
                    totalPoints
                };
            });

            const familyTotalPoints = students.reduce((sum, s) => sum + s.totalPoints, 0);

            return {
                id: family.id,
                name: family.name,
                halaqaId: family.halaqaId,
                createdAt: family.createdAt,
                students,
                totalPoints: familyTotalPoints
            };
        });

        return NextResponse.json(formattedFamilies);
    } catch (error) {
        console.error("GET Families Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        const body = await request.json();
        const { name, halaqaId } = body;

        if (!name || !halaqaId) {
            return NextResponse.json({ error: 'name and halaqaId required' }, { status: 400 });
        }

        const isAuthorized = await checkHalaqaAccess(userId, role, halaqaId);
        if (!isAuthorized) {
            return NextResponse.json({ error: 'غير مصرح لك بإضافة أسر في هذه الحلقة' }, { status: 403 });
        }

        const family = await prisma.family.create({
            data: {
                name,
                halaqa: { connect: { id: parseInt(halaqaId) } }
            }
        });

        return NextResponse.json(family);
    } catch (error) {
        console.error("POST Family Error:", error);
        require('fs').writeFileSync('POST_FAMILY_ERROR.txt', String(error.stack || error.message));
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');

        if (!id) {
            return NextResponse.json({ error: 'Family ID required' }, { status: 400 });
        }

        const family = await prisma.family.findUnique({
            where: { id: parseInt(id) }
        });

        if (!family) {
            return NextResponse.json({ error: 'Family not found' }, { status: 404 });
        }

        const isAuthorized = await checkHalaqaAccess(userId, role, family.halaqaId);
        if (!isAuthorized) {
            return NextResponse.json({ error: 'غير مصرح لك بحذف أسر في هذه الحلقة' }, { status: 403 });
        }

        // Ensure students are disconnected before deleting the family
        await prisma.student.updateMany({
            where: { familyId: parseInt(id) },
            data: { familyId: null }
        });

        await prisma.family.delete({
            where: { id: parseInt(id) }
        });

        return NextResponse.json({ message: 'Deleted successfully' });
    } catch (error) {
        console.error("DELETE Family Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function PUT(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        const body = await request.json();
        const { id, name } = body;

        if (!id || !name) {
            return NextResponse.json({ error: 'Family ID and name required' }, { status: 400 });
        }

        const family = await prisma.family.findUnique({
            where: { id: parseInt(id) }
        });

        if (!family) {
            return NextResponse.json({ error: 'Family not found' }, { status: 404 });
        }

        const isAuthorized = await checkHalaqaAccess(userId, role, family.halaqaId);
        if (!isAuthorized) {
            return NextResponse.json({ error: 'غير مصرح لك بتعديل أسر هذه الحلقة' }, { status: 403 });
        }

        const updatedFamily = await prisma.family.update({
            where: { id: parseInt(id) },
            data: { name }
        });

        return NextResponse.json(updatedFamily);
    } catch (error) {
        console.error("PUT Family Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
