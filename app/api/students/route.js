import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';

export const dynamic = 'force-dynamic';

// Helper function to verify if a teacher is authorized to manage a student
async function checkTeacherAccess(teacherId, studentId) {
    const eventAccess = await prisma.eventAssignment.findFirst({
        where: {
            teacherId: teacherId,
            studentId: studentId
        },
        select: { id: true }
    });
    if (eventAccess) return true;

    const student = await prisma.student.findUnique({
        where: { id: studentId },
        select: { halaqaId: true }
    });
    if (!student || !student.halaqaId) return false;

    const teacherHalaqas = await prisma.halaqa.findMany({
        where: {
            OR: [
                { teacherId: teacherId },
                { assistants: { some: { id: teacherId } } }
            ]
        },
        select: {
            id: true,
            mergedWithId: true,
            mergedPartners: { select: { id: true } }
        }
    });

    // Collect all halaqa IDs in the teacher's merge network
    const networkIds = new Set();
    for (const h of teacherHalaqas) {
        networkIds.add(h.id);
        if (h.mergedWithId) networkIds.add(h.mergedWithId);
        if (h.mergedPartners) h.mergedPartners.forEach(p => networkIds.add(p.id));
    }

    // If the teacher's halaqas include a mergedWithId, also fetch that parent's mergedPartners
    const mergedWithIds = teacherHalaqas.filter(h => h.mergedWithId).map(h => h.mergedWithId);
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

    return networkIds.has(student.halaqaId);
}

export async function GET(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');

        const { searchParams } = new URL(request.url);
        const juzFilter = searchParams.get('juzFilter');
        const halaqaId = searchParams.get('halaqaId');
        const teacherId = searchParams.get('teacherId');
        const id = searchParams.get('id');
        const excludeMerged = searchParams.get('excludeMerged') === 'true';

        let where = {};
        
        // Variables to store teacher context to avoid redundant queries later
        let myHalaqaIds = [];
        let specificIds = [];
        let activeEventStudentIds = new Set();

        // Security Check (IDOR validation)
        if (role === 'STUDENT') {
            const callerStudent = await prisma.student.findUnique({ 
                where: { id: userId },
                include: { halaqa: { include: { mergedPartners: true, mergedWith: true } } }
            });
            
            const allowedHalaqaIds = [callerStudent?.halaqaId];
            if (callerStudent?.halaqa?.mergedWithId) allowedHalaqaIds.push(callerStudent.halaqa.mergedWithId);
            if (callerStudent?.halaqa?.mergedPartners) allowedHalaqaIds.push(...callerStudent.halaqa.mergedPartners.map(p => p.id));

            if (halaqaId && allowedHalaqaIds.includes(parseInt(halaqaId)) && callerStudent?.canAwardPoints) {
                // If they ask for their halaqa, return all students in their halaqa and any merged partner
                where.halaqaId = { in: allowedHalaqaIds };
            } else {
                // Students can only view their own record by default
                if (id && parseInt(id) !== userId) {
                    return NextResponse.json({ error: 'غير مصرح لك بالوصول لبيانات هذا الطالب' }, { status: 403 });
                }
                where.id = userId;
            }
        } else if (role === 'TEACHER') {
            if (id) {
                const hasAccess = await checkTeacherAccess(userId, parseInt(id));
                if (!hasAccess) {
                    return NextResponse.json({ error: 'غير مصرح لك بالوصول لبيانات هذا الطالب' }, { status: 403 });
                }
                where.id = parseInt(id);
            } else if (teacherId) {
                if (parseInt(teacherId) !== userId) {
                    return NextResponse.json({ error: 'غير مصرح لك بالوصول لطلاب معلمين آخرين' }, { status: 403 });
                }
            } else if (halaqaId) {
                const parsedHalaqaId = parseInt(halaqaId);
                const isMyHalaqa = await prisma.halaqa.findFirst({
                    where: {
                        id: parsedHalaqaId,
                        OR: [
                            { teacherId: userId },
                            { assistants: { some: { id: userId } } },
                            { mergedPartners: { some: { teacherId: userId } } },
                            { mergedPartners: { some: { assistants: { some: { id: userId } } } } },
                            { mergedWith: { teacherId: userId } },
                            { mergedWith: { assistants: { some: { id: userId } } } }
                        ]
                    }
                });
                if (!isMyHalaqa) {
                    return NextResponse.json({ error: 'غير مصرح لك بالوصول لطلاب هذه الحلقة' }, { status: 403 });
                }
                
                const halaqaWithMerge = await prisma.halaqa.findUnique({
                    where: { id: parsedHalaqaId },
                    select: {
                        id: true,
                        mergedWithId: true,
                    }
                });
                let allowedHalaqaIds = [parsedHalaqaId];
                if (!excludeMerged && halaqaWithMerge) {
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
                where.halaqaId = { in: allowedHalaqaIds };
            } else {
                // Force filter to this teacher's students if no specific filter is provided
                return NextResponse.json({ error: 'يجب تحديد معرف المعلم أو الحلقة لتصفية الطلاب' }, { status: 400 });
            }
        } else if (role !== 'SUPERVISOR') {
            return NextResponse.json({ error: 'دور غير صالح' }, { status: 403 });
        }

        // Apply filters if authorized
        if (role === 'SUPERVISOR' || (role === 'TEACHER' && !id)) {
            if (id) {
                where.id = parseInt(id);
            } else if (teacherId) {
                const parsedTeacherId = parseInt(teacherId);
                const [myHalaqas, activeEvents, specificAssignments] = await Promise.all([
                    prisma.halaqa.findMany({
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
                    }),
                    prisma.quranicEvent.findMany({
                        where: { isActive: true, teachers: { some: { id: parsedTeacherId } } },
                        include: { assignments: true }
                    }),
                    prisma.eventAssignment.findMany({
                        where: { teacherId: parsedTeacherId, event: { isActive: true } },
                        select: { studentId: true }
                    })
                ]);

                myHalaqaIds = [];
                const mergedWithIds = myHalaqas.filter(h => h.mergedWithId).map(h => h.mergedWithId);
                
                let parentHalaqas = [];
                if (mergedWithIds.length > 0) {
                    parentHalaqas = await prisma.halaqa.findMany({
                        where: { id: { in: mergedWithIds } },
                        select: { id: true, mergedPartners: { select: { id: true } } }
                    });
                }

                if (!excludeMerged) {
                    myHalaqas.forEach(h => {
                        myHalaqaIds.push(h.id);
                        if (h.mergedWithId) myHalaqaIds.push(h.mergedWithId);
                        if (h.mergedPartners) myHalaqaIds.push(...h.mergedPartners.map(p => p.id));
                    });

                    parentHalaqas.forEach(p => {
                        myHalaqaIds.push(p.id);
                        if (p.mergedPartners) myHalaqaIds.push(...p.mergedPartners.map(mp => mp.id));
                    });
                } else {
                    myHalaqas.forEach(h => {
                        myHalaqaIds.push(h.id);
                    });
                }
                
                myHalaqaIds = [...new Set(myHalaqaIds)];
                specificIds = specificAssignments.map(a => a.studentId);

                let allowedStudentIds = [...specificIds];

                activeEvents.forEach(event => {
                    if (event.allowOpenTesting) {
                        const eventStudentIds = event.assignments.map(a => a.studentId);
                        allowedStudentIds = [...new Set([...allowedStudentIds, ...eventStudentIds])];
                    }
                });

                where.OR = [
                    { halaqaId: { in: myHalaqaIds } },
                    { id: { in: allowedStudentIds } }
                ];
            } else if (halaqaId) {
                const parsedHalaqaId = parseInt(halaqaId);
                const halaqaWithMerge = await prisma.halaqa.findUnique({
                    where: { id: parsedHalaqaId },
                    select: {
                        id: true,
                        mergedWithId: true,
                    }
                });
                let allowedHalaqaIds = [parsedHalaqaId];
                if (!excludeMerged && halaqaWithMerge) {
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
                where.halaqaId = { in: allowedHalaqaIds };
            }
        }

        // Apply juzFilter
        if (juzFilter) {
            const juzWhere = {};
            if (juzFilter === 'less5') juzWhere.lt = 5;
            else if (juzFilter === '5-15') { juzWhere.gte = 5; juzWhere.lte = 15; }
            else if (juzFilter === '15-30') juzWhere.gt = 15;

            if (where.OR) {
                where = {
                    AND: [
                        { OR: where.OR },
                        { juzCount: juzWhere }
                    ]
                };
            } else {
                where.juzCount = juzWhere;
            }
        }

        const isFull = searchParams.get('full') === 'true';
        const selectFields = isFull ? undefined : {
            id: true,
            displayId: true,
            name: true,
            username: true,
            hifzProgress: true,
            currentHifzSurahId: true,
            currentHifzPage: true,
            currentHifzAyah: true,
            juzCount: true,
            dailyTargetPages: true,
            reviewPlan: true,
            halaqaId: true,
            nationalId: true,
            phone: true,
            parentPhone: true,
            parentPhone2: true,
            nationality: true,
            studentNotes: true,
            feeStatusSummer: true,
            feeStatusTerm1: true,
            feeStatusTerm2: true,
            joinDate: true,
            canAwardPoints: true,
            familyId: true,
            avatar: true,
            nfcUid: true,
            family: { select: { id: true, name: true } },
            halaqa: { select: { id: true, name: true, mergedWithId: true, streakCriteria: true } },
            sessions: {
                take: 1,
                orderBy: { date: 'desc' },
                select: { date: true }
            }
        };

        let students = await prisma.student.findMany({
            where,
            select: selectFields,
            include: isFull ? { 
                halaqa: true, 
                khayrukumCertificates: true, 
                family: { select: { id: true, name: true } },
                studentStamps: {
                    include: {
                        halaqa: { select: { id: true, name: true, logo: true } }
                    }
                },
                sessions: {
                    where: { murajaahToSurah: { not: null } },
                    orderBy: { date: 'desc' },
                    take: 1,
                    select: { murajaahToSurah: true, murajaahFromSurah: true }
                }
            } : undefined,
            orderBy: { name: 'asc' }
        });

        // Remove passwords if full data is requested and attach latest murajaahToSurah
        if (isFull) {
            students = students.map(student => {
                const { password, sessions, ...rest } = student;
                const latestMurajaah = sessions?.[0]?.murajaahToSurah || null;
                return {
                    ...rest,
                    murajaahToSurah: latestMurajaah
                };
            });
        }

        // Populate halaqa data in-memory to avoid heavy SQL JOINs/relations fetches
        if (!isFull && students.length > 0) {
            const uniqueHalaqaIds = [...new Set(students.map(s => s.halaqaId).filter(Boolean))];
            const halaqasData = await prisma.halaqa.findMany({
                where: { id: { in: uniqueHalaqaIds } },
                select: {
                    id: true,
                    name: true,
                    pointsEnabled: true,
                    meetingLink: true,
                    meetingIsActive: true,
                    teacherId: true,
                    logo: true
                }
            });
            const halaqasMap = new Map(halaqasData.map(h => [h.id, h]));

            students = students.map(student => ({
                ...student,
                halaqa: halaqasMap.get(student.halaqaId) || null
            }));
        }

        // Fetch active event assignments only for returned students to optimize query time
        if (role === 'TEACHER' && teacherId && students.length > 0) {
            const studentIds = students.map(s => s.id);
            const activeEventAssignments = await prisma.eventAssignment.findMany({
                where: {
                    studentId: { in: studentIds },
                    event: { isActive: true }
                },
                select: { studentId: true }
            });
            activeEventStudentIds = new Set(activeEventAssignments.map(a => a.studentId));

            students = students.map(student => {
                const isMyHalaqa = myHalaqaIds.includes(student.halaqaId);
                return {
                    ...student,
                    isEventGuest: !isMyHalaqa,
                    isSpecificallyAssigned: specificIds.includes(student.id),
                    isInActiveEvent: activeEventStudentIds.has(student.id)
                };
            });
        }

        return NextResponse.json(students);
    } catch (error) {
        console.error("GET Students Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const role = request.headers.get('x-user-role');
        if (role !== 'SUPERVISOR' && role !== 'TEACHER') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const body = await request.json();
        const { name, username, password, hifzProgress, currentHifzSurahId, juzCount, reviewPlan, feeStatusTerm1, feeStatusTerm2, feeStatusSummer, canAwardPoints, currentHifzPage, currentHifzAyah, isHifzLocked } = body;

        // Get next displayId
        const lastStudent = await prisma.student.findFirst({
            orderBy: { displayId: 'desc' }
        });
        const nextDisplayId = (lastStudent?.displayId || 0) + 1;

        const finalUsername = username && username.trim() !== '' 
            ? username 
            : `std_${nextDisplayId}_${Math.floor(Math.random() * 1000)}`;

        const targetMosqueId = parseInt(body.mosqueId) || Number(request.headers.get('x-mosque-id')) || 1;

        // Quota Enforcement for Students
        const { checkMosqueQuota } = await import('@/app/lib/subscription');
        const quota = await checkMosqueQuota(prisma, targetMosqueId, 'students');
        if (!quota.allowed) {
            return NextResponse.json(
                { error: `لقد بلغت الحد الأقصى للطلاب في باقتك (${quota.max} طالباً). يرجى ترقية الباقة لإضافة المزيد من الطلاب 🚀` },
                { status: 403 }
            );
        }

        const hashedPassword = await bcrypt.hash(password || '123', 10);

        const newStudent = await prisma.student.create({
            data: {
                name,
                username: finalUsername,
                displayId: nextDisplayId,
                password: hashedPassword,
                hifzProgress: hifzProgress || 'الفاتحة',
                currentHifzSurahId: parseInt(currentHifzSurahId) || 1,
                currentHifzPage: currentHifzPage ? parseInt(currentHifzPage) : null,
                currentHifzAyah: currentHifzAyah ? parseInt(currentHifzAyah) : null,
                juzCount: parseFloat(juzCount) || 0,
                reviewPlan,
                dailyTargetPages: parseFloat(body.dailyTargetPages) || 1.0,
                halaqa: body.halaqaId ? { connect: { id: parseInt(body.halaqaId) } } : undefined,
                mosque: { connect: { id: parseInt(body.mosqueId) || 1 } },
                phone: body.phone,
                parentPhone: body.parentPhone,
                parentPhone2: body.parentPhone2,
                nationalId: body.nationalId,
                nationality: body.nationality,
                studentNotes: body.studentNotes,
                feeStatusTerm1: feeStatusTerm1 || 'PENDING',
                feeStatusTerm2: feeStatusTerm2 || 'PENDING',
                feeStatusSummer: feeStatusSummer || 'PENDING',
                joinDate: body.joinDate ? new Date(body.joinDate) : undefined,
                canAwardPoints: canAwardPoints || false,
                isHifzLocked: isHifzLocked || false
            }
        });
        const { password: _pw, ...studentWithoutPassword } = newStudent;
        return NextResponse.json(studentWithoutPassword);
    } catch (error) {
        console.error('Error creating student:', error);
        if (error.code === 'P2002') {
            return NextResponse.json({ error: 'اسم المستخدم هذا مسجل مسبقاً، يرجى اختيار اسم آخر' }, { status: 400 });
        }
        return NextResponse.json({ error: error.message || 'Failed to create student' }, { status: 500 });
    }
}

export async function PUT(request) {
    try {
        const userId = parseInt(request.headers.get('x-user-id'));
        const role = request.headers.get('x-user-role');
        
        if (role !== 'SUPERVISOR' && role !== 'TEACHER' && role !== 'STUDENT') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const body = await request.json();
        
        // If the user is a STUDENT, they can update their avatar, name, username, and password
        if (role === 'STUDENT') {
            if (parseInt(body.id) !== userId) {
                 return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
            }

            const updateData = {};
            if (body.avatar !== undefined) updateData.avatar = body.avatar;
            if (body.name !== undefined) updateData.name = body.name;
            
            if (body.username !== undefined) {
                // شرط يكون ثلاثي وحروف إنجليزية (أو أرقام)
                if (!/^[a-zA-Z0-9]{3,}$/.test(body.username)) {
                    return NextResponse.json({ error: 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل، وحروف إنجليزية أو أرقام فقط' }, { status: 400 });
                }
                updateData.username = body.username;
            }
            
            if (body.password !== undefined && body.password.trim() !== '') {
                updateData.password = await bcrypt.hash(body.password, 10);
            }

            if (Object.keys(updateData).length > 0) {
                try {
                     const updatedStudent = await prisma.student.update({
                         where: { id: userId },
                         data: updateData
                     });
                     const { password: _pw, ...studentWithoutPassword } = updatedStudent;
                     return NextResponse.json(studentWithoutPassword);
                } catch(err) {
                     if (err.code === 'P2002') {
                         return NextResponse.json({ error: 'اسم المستخدم هذا مسجل مسبقاً، يرجى اختيار اسم آخر' }, { status: 400 });
                     }
                     throw err;
                }
            } else {
                 return NextResponse.json({ error: 'لا يوجد بيانات لتحديثها' }, { status: 400 });
            }
        }

        const { id, name, username, password, hifzProgress, currentHifzSurahId, juzCount, reviewPlan, halaqaId, feeStatusTerm1, feeStatusTerm2, feeStatusSummer, canAwardPoints, avatar, currentHifzPage, currentHifzAyah, isHifzLocked } = body;

        if (!id) return NextResponse.json({ error: 'Student ID required' }, { status: 400 });

        const targetStudentId = parseInt(id);

        // Security Check (IDOR validation): Verify teacher has access to the student
        if (role === 'TEACHER') {
            const hasAccess = await checkTeacherAccess(userId, targetStudentId);
            if (!hasAccess) {
                return NextResponse.json({ error: 'غير مصرح لك بتعديل بيانات هذا الطالب' }, { status: 403 });
            }
        }

        const updatedStudent = await prisma.student.update({
            where: { id: targetStudentId },
            data: {
                name,
                username,
                ...(password ? { password: await bcrypt.hash(password, 10) } : {}),
                hifzProgress,
                currentHifzSurahId: parseInt(currentHifzSurahId) || 1,
                currentHifzPage: currentHifzPage ? parseInt(currentHifzPage) : null,
                currentHifzAyah: currentHifzAyah ? parseInt(currentHifzAyah) : null,
                juzCount: parseInt(juzCount) || 0,
                reviewPlan,
                dailyTargetPages: parseFloat(body.dailyTargetPages) || 1.0,
                halaqa: body.hasOwnProperty('halaqaId') ? (halaqaId ? { connect: { id: parseInt(halaqaId) } } : { disconnect: true }) : undefined,
                phone: body.phone,
                parentPhone: body.parentPhone,
                parentPhone2: body.parentPhone2,
                nationalId: body.nationalId,
                nationality: body.nationality,
                studentNotes: body.studentNotes,
                feeStatusTerm1: feeStatusTerm1,
                feeStatusTerm2: feeStatusTerm2,
                feeStatusSummer: feeStatusSummer,
                joinDate: body.joinDate ? new Date(body.joinDate) : undefined,
                canAwardPoints: canAwardPoints !== undefined ? canAwardPoints : undefined,
                isHifzLocked: isHifzLocked !== undefined ? isHifzLocked : undefined
            }
        });

        const { password: _pw, ...studentWithoutPassword } = updatedStudent;
        return NextResponse.json(studentWithoutPassword);
    } catch (error) {
        console.error("PUT Students Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(request) {
    try {
        const role = request.headers.get('x-user-role');
        const userId = parseInt(request.headers.get('x-user-id'));

        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');

        if (!id) return NextResponse.json({ error: 'Student ID required' }, { status: 400 });

        const studentId = parseInt(id);

        if (role === 'TEACHER') {
            const hasAccess = await checkTeacherAccess(userId, studentId);
            if (!hasAccess) {
                return NextResponse.json({ error: 'غير مصرح لك بحذف هذا الطالب' }, { status: 403 });
            }
        } else if (role !== 'SUPERVISOR') {
            return NextResponse.json({ error: 'Unauthorized: Only supervisors and authorized teachers can delete student records' }, { status: 403 });
        }

        // Delete all student relations in a transaction to prevent constraint errors and improve performance
        await prisma.$transaction([
            prisma.attendance.deleteMany({ where: { studentId } }),
            prisma.session.deleteMany({ where: { studentId } }),
            prisma.exam.deleteMany({ where: { studentId } }),
            prisma.notification.deleteMany({ where: { studentId } }),
            prisma.eventAssignment.deleteMany({ where: { studentId } }),
            prisma.studyPlanEntry.deleteMany({ where: { studentId } }),
            prisma.point.deleteMany({ where: { studentId } }),
            prisma.student.delete({ where: { id: studentId } })
        ]);

        return NextResponse.json({ message: 'Deleted successfully' });
    } catch (error) {
        console.error("DELETE Students Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
