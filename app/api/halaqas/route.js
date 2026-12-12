import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

// Removed force-dynamic to allow caching

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const teacherId = searchParams.get('teacherId');

        let where = {};
        if (id) {
            const parsedId = parseInt(id);
            if (isNaN(parsedId)) {
                return NextResponse.json({ error: 'Invalid ID format' }, { status: 400 });
            }
            where.id = parsedId;
        }
        const includeMerged = searchParams.get('includeMerged') === 'true';
        let parsedTeacherId = null;

        if (teacherId) {
            parsedTeacherId = parseInt(teacherId);
            if (isNaN(parsedTeacherId)) {
                return NextResponse.json({ error: 'Invalid teacher ID format' }, { status: 400 });
            }

            if (includeMerged) {
                const directHalaqas = await prisma.halaqa.findMany({
                    where: {
                        OR: [
                            { teacherId: parsedTeacherId },
                            { assistants: { some: { id: parsedTeacherId } } }
                        ]
                    },
                    select: {
                        id: true,
                        mergedWithId: true,
                        mergedPartners: { select: { id: true } }
                    }
                });

                const networkIds = new Set(directHalaqas.map(h => h.id));
                for (const h of directHalaqas) {
                    if (h.mergedWithId) networkIds.add(h.mergedWithId);
                    if (h.mergedPartners) h.mergedPartners.forEach(p => networkIds.add(p.id));
                }

                const mergedWithIds = directHalaqas.filter(h => h.mergedWithId).map(h => h.mergedWithId);
                if (mergedWithIds.length > 0) {
                    const parentHalaqas = await prisma.halaqa.findMany({
                        where: { id: { in: mergedWithIds } },
                        select: { id: true, mergedPartners: { select: { id: true } } }
                    });
                    for (const p of parentHalaqas) {
                        networkIds.add(p.id);
                        if (p.mergedPartners) p.mergedPartners.forEach(mp => networkIds.add(mp.id));
                    }
                }

                where = { id: { in: Array.from(networkIds) } };
            } else {
                where.OR = [
                    { teacherId: parsedTeacherId },
                    { assistants: { some: { id: parsedTeacherId } } }
                ];
            }
        }

        const halaqas = await prisma.halaqa.findMany({
            where,
            select: {
                id: true,
                name: true,
                teacherId: true,
                createdAt: true,
                pointsEnabled: true,
                allowPeerPointsDelegation: true,
                logo: true,
                meetingLink: true,
                meetingIsActive: true,
                mergedWithId: true,
                streakCriteria: true,
                maxErrors: true,
                maxAlerts: true,
                customCriteria: true,
                teacher: {
                    select: { id: true, name: true }
                },
                assistants: {
                    select: { id: true, name: true }
                },
                mergedWith: {
                    select: { id: true, name: true }
                },
                mergedPartners: {
                    select: { id: true, name: true }
                },
                _count: {
                    select: { students: true }
                }
            }
        });

        const result = halaqas.map(h => {
            const isOwn = parsedTeacherId
                ? (h.teacherId === parsedTeacherId || h.assistants?.some(a => a.id === parsedTeacherId))
                : true;
            return {
                ...h,
                isOwn,
                isMerged: !isOwn
            };
        });

        if (includeMerged && parsedTeacherId) {
            result.sort((a, b) => {
                if (a.isOwn && !b.isOwn) return -1;
                if (!a.isOwn && b.isOwn) return 1;
                return (a.name || '').localeCompare(b.name || '', 'ar');
            });
        }

        const response = NextResponse.json(result);
        if (includeMerged) {
            response.headers.set('Cache-Control', 'no-store');
        } else {
            // Cache for 60s, stale-while-revalidate for 5 minutes
            response.headers.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
        }
        return response;

    } catch (error) {
        console.error("GET Halaqas Error:", error);
        return NextResponse.json({ error: 'Failed to fetch halaqas' }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        // SECURITY FIX (HIGH-05): Only supervisors can create halaqas
        const role = request.headers.get('x-user-role');
        if (role !== 'SUPERVISOR' && role !== 'DEVELOPER') {
            return NextResponse.json({ error: 'Unauthorized: Only supervisors can create halaqas' }, { status: 403 });
        }

        const mosqueId = Number(request.headers.get('x-mosque-id')) || 1;

        // Quota Enforcement
        const { checkMosqueQuota } = await import('@/app/lib/subscription');
        const quota = await checkMosqueQuota(prisma, mosqueId, 'halaqat');
        if (!quota.allowed) {
            return NextResponse.json(
                { error: `لقد بلغت الحد الأقصى للحلقات في باقتك (${quota.max} حلقات). يرجى ترقية الباقة لإضافة المزيد من الحلقات 🚀` },
                { status: 403 }
            );
        }

        const body = await request.json();
        const { name, teacherId, assistantTeacherIds, logo, allowPeerPointsDelegation, maxErrors, maxAlerts } = body;

        const data = {
            name,
            mosqueId,
            teacherId: teacherId ? parseInt(teacherId) : null,
            logo: logo || null,
            allowPeerPointsDelegation: allowPeerPointsDelegation !== undefined ? allowPeerPointsDelegation : false,
            maxErrors: maxErrors ? parseInt(maxErrors) : null,
            maxAlerts: maxAlerts ? parseInt(maxAlerts) : null
        };

        if (assistantTeacherIds && assistantTeacherIds.length > 0) {
            data.assistants = {
                connect: assistantTeacherIds.map(id => ({ id: parseInt(id) }))
            };
        }

        const halaqa = await prisma.halaqa.create({
            data,
            include: {
                teacher: { select: { name: true } },
                assistants: { select: { name: true } }
            }
        });

        return NextResponse.json(halaqa);
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: 'Failed to create halaqa' }, { status: 500 });
    }
}

export async function PUT(request) {
    try {
        const role = request.headers.get('x-user-role');
        const userId = parseInt(request.headers.get('x-user-id'));
        const body = await request.json();
        const { id, name, teacherId, assistantTeacherIds, pointsEnabled, logo, allowPeerPointsDelegation, wheelEnabled, maxErrors, maxAlerts } = body;

        if (role !== 'SUPERVISOR') {
            const existing = await prisma.halaqa.findUnique({
                where: { id: parseInt(id) },
                select: { teacherId: true, assistants: { select: { id: true } } }
            });
            const isTeacher = existing && (existing.teacherId === userId || existing.assistants.some(a => a.id === userId));
            if (!isTeacher) {
                return NextResponse.json({ error: 'Unauthorized: Only supervisors or the assigned teacher can update halaqas' }, { status: 403 });
            }
            
            // Only allow teacher to update logo and wheel/points settings, not reassigning the teacher
            if (teacherId !== undefined && parseInt(teacherId) !== existing.teacherId) {
                return NextResponse.json({ error: 'Unauthorized: Teacher cannot reassign the halaqa' }, { status: 403 });
            }
        }

        const data = {};
        if (name !== undefined) data.name = name;
        if (teacherId !== undefined) data.teacherId = teacherId ? parseInt(teacherId) : null;
        if (pointsEnabled !== undefined) data.pointsEnabled = pointsEnabled;
        if (logo !== undefined) data.logo = logo;
        if (allowPeerPointsDelegation !== undefined) data.allowPeerPointsDelegation = allowPeerPointsDelegation;
        if (wheelEnabled !== undefined) data.wheelEnabled = wheelEnabled;
        if (maxErrors !== undefined) data.maxErrors = maxErrors ? parseInt(maxErrors) : null;
        if (maxAlerts !== undefined) data.maxAlerts = maxAlerts ? parseInt(maxAlerts) : null;

        // Handle halaqa merging
        if ('mergedWithId' in body) {
            if (body.mergedWithId === null) {
                // Unmerge: clear mergedWithId
                data.mergedWithId = null;
            } else {
                const targetId = parseInt(body.mergedWithId);
                // check how many halaqas are already merged with the target
                const existingPartnersCount = await prisma.halaqa.count({
                    where: { mergedWithId: targetId }
                });
                
                // the limit is 3, which means 1 parent + 2 children.
                // so existing partners (children) count should be < 2 to allow adding another one.
                if (existingPartnersCount >= 2) {
                    return NextResponse.json({ error: 'عذراً، لا يمكن دمج أكثر من ٣ حلقات معاً' }, { status: 400 });
                }

                data.mergedWithId = targetId;
            }
        }

        if (assistantTeacherIds) {
            data.assistants = {
                set: assistantTeacherIds.map(uid => ({ id: parseInt(uid) }))
            };
        }

        const halaqa = await prisma.halaqa.update({
            where: { id: parseInt(id) },
            data,
            include: {
                teacher: { select: { name: true } },
                assistants: { select: { name: true } }
            }
        });

        // --- Firebase Real-time Trigger for Points Status ---
        if (pointsEnabled !== undefined) {
            try {
                const { db } = await import('@/app/lib/firebase');
                const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
                
                // Trigger for the main teacher
                if (halaqa.teacherId) {
                    await setDoc(doc(db, "notification_triggers", `user_${halaqa.teacherId}`), {
                        lastUpdate: serverTimestamp(),
                        type: 'POINTS_STATUS_CHANGE'
                    }, { merge: true });
                }
                // Trigger for assistants
                if (halaqa.assistants && halaqa.assistants.length > 0) {
                    for (const assistant of halaqa.assistants) {
                        await setDoc(doc(db, "notification_triggers", `user_${assistant.id}`), {
                            lastUpdate: serverTimestamp(),
                            type: 'POINTS_STATUS_CHANGE'
                        }, { merge: true });
                    }
                }
            } catch (fbError) {
                console.error('Firebase Halaqa Trigger Error:', fbError);
            }
        }

        return NextResponse.json(halaqa);
    } catch (error) {
        console.error("Update Halaqa Error:", error);
        return NextResponse.json({ error: error.message || 'Failed to update halaqa' }, { status: 500 });
    }
}

export async function DELETE(request) {
    try {
        // SECURITY: Only supervisors can delete halaqas
        const role = request.headers.get('x-user-role');
        if (role !== 'SUPERVISOR') {
            return NextResponse.json({ error: 'Unauthorized: Only supervisors can delete halaqas' }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');

        if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

        const halaqaId = parseInt(id);

        // Get all student IDs in this halaqa
        const studentsInHalaqa = await prisma.student.findMany({
            where: { halaqaId },
            select: { id: true }
        });
        const studentIds = studentsInHalaqa.map(s => s.id);

        // Delete all students and their relations, then the halaqa, in a single transaction
        const ops = [];
        if (studentIds.length > 0) {
            ops.push(
                prisma.attendance.deleteMany({ where: { studentId: { in: studentIds } } }),
                prisma.session.deleteMany({ where: { studentId: { in: studentIds } } }),
                prisma.exam.deleteMany({ where: { studentId: { in: studentIds } } }),
                prisma.notification.deleteMany({ where: { studentId: { in: studentIds } } }),
                prisma.eventAssignment.deleteMany({ where: { studentId: { in: studentIds } } }),
                prisma.studyPlanEntry.deleteMany({ where: { studentId: { in: studentIds } } }),
                prisma.point.deleteMany({ where: { studentId: { in: studentIds } } }),
                prisma.student.deleteMany({ where: { id: { in: studentIds } } })
            );
        }
        ops.push(prisma.halaqa.delete({ where: { id: halaqaId } }));

        await prisma.$transaction(ops);

        return NextResponse.json({ message: 'Halaqa and all students deleted', deletedStudents: studentIds.length });
    } catch (error) {
        console.error("Delete Halaqa Error:", error);
        return NextResponse.json({ error: 'Failed to delete halaqa' }, { status: 500 });
    }
}
