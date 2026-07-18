import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Bulk operations: delete multiple students or update review plan for multiple students
export async function POST(request) {
    try {
        const body = await request.json();
        const { action, studentIds, reviewPlan } = body;

        if (!studentIds || !Array.isArray(studentIds) || studentIds.length === 0) {
            return NextResponse.json({ error: 'يجب تحديد طالب واحد على الأقل' }, { status: 400 });
        }

        const ids = studentIds.map(id => parseInt(id)).filter(id => !isNaN(id));

        if (action === 'delete') {
            // Delete all selected students and their relations in a transaction
            const deleteOps = [];
            for (const studentId of ids) {
                deleteOps.push(
                    prisma.attendance.deleteMany({ where: { studentId } }),
                    prisma.session.deleteMany({ where: { studentId } }),
                    prisma.exam.deleteMany({ where: { studentId } }),
                    prisma.notification.deleteMany({ where: { studentId } }),
                    prisma.eventAssignment.deleteMany({ where: { studentId } }),
                    prisma.studyPlanEntry.deleteMany({ where: { studentId } }),
                    prisma.point.deleteMany({ where: { studentId } }),
                    prisma.student.delete({ where: { id: studentId } })
                );
            }
            await prisma.$transaction(deleteOps);
            return NextResponse.json({ message: `تم حذف ${ids.length} طالب بنجاح` });

        } else if (action === 'updateReviewPlan') {
            if (reviewPlan === undefined || reviewPlan === null) {
                return NextResponse.json({ error: 'يجب تحديد خطة المراجعة' }, { status: 400 });
            }

            await prisma.student.updateMany({
                where: { id: { in: ids } },
                data: { reviewPlan: reviewPlan.toString() }
            });

            return NextResponse.json({ message: `تم تحديث خطة المراجعة لـ ${ids.length} طالب بنجاح` });

        } else {
            return NextResponse.json({ error: 'عملية غير صالحة' }, { status: 400 });
        }

    } catch (error) {
        console.error('Bulk operation error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
