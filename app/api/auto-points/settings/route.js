import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const halaqaId = searchParams.get('halaqaId');

        if (!halaqaId) {
            return NextResponse.json({ error: 'halaqaId is required' }, { status: 400 });
        }

        const [settings, halaqa] = await Promise.all([
            prisma.autoPointSetting.findUnique({ where: { halaqaId: parseInt(halaqaId) } }),
            prisma.halaqa.findUnique({ where: { id: parseInt(halaqaId) }, select: { customCriteria: true } })
        ]);

        let parsedCriteria = [];
        if (halaqa && halaqa.customCriteria) {
            try {
                parsedCriteria = typeof halaqa.customCriteria === 'string' ? JSON.parse(halaqa.customCriteria) : halaqa.customCriteria;
            } catch (e) {
                parsedCriteria = [];
            }
        }

        // Return default settings if none exist
        if (!settings) {
            return NextResponse.json({
                halaqaId: parseInt(halaqaId),
                presentPoints: 1,
                latePoints: 0,
                absentPoints: -1,
                hifzPoints: 2,
                murajaahPoints: 1,
                doubleMurajaahIfHifzLocked: false,
                isActive: false,
                isMergedWithPoints: false,
                customCriteria: parsedCriteria
            });
        }

        return NextResponse.json({
            ...settings,
            isMergedWithPoints: settings.isMergedWithPoints ?? false,
            customCriteria: parsedCriteria
        });
    } catch (error) {
        console.error('Error fetching auto points settings:', error);
        return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const body = await request.json();
        const {
            halaqaId,
            presentPoints,
            latePoints,
            absentPoints,
            hifzPoints,
            murajaahPoints,
            doubleMurajaahIfHifzLocked,
            isActive,
            isMergedWithPoints,
            customCriteria
        } = body;

        if (!halaqaId) {
            return NextResponse.json({ error: 'halaqaId is required' }, { status: 400 });
        }

        const parsedHalaqaId = parseInt(halaqaId);
        const newIsMerged = isMergedWithPoints !== undefined ? Boolean(isMergedWithPoints) : false;

        const settings = await prisma.autoPointSetting.upsert({
            where: { halaqaId: parsedHalaqaId },
            update: {
                presentPoints: parseInt(presentPoints ?? 1),
                latePoints: parseInt(latePoints ?? 0),
                absentPoints: parseInt(absentPoints ?? -1),
                hifzPoints: parseInt(hifzPoints ?? 2),
                murajaahPoints: parseInt(murajaahPoints ?? 1),
                doubleMurajaahIfHifzLocked: doubleMurajaahIfHifzLocked !== undefined ? doubleMurajaahIfHifzLocked : false,
                isActive: isActive !== undefined ? isActive : false,
                isMergedWithPoints: newIsMerged
            },
            create: {
                halaqaId: parsedHalaqaId,
                presentPoints: parseInt(presentPoints ?? 1),
                latePoints: parseInt(latePoints ?? 0),
                absentPoints: parseInt(absentPoints ?? -1),
                hifzPoints: parseInt(hifzPoints ?? 2),
                murajaahPoints: parseInt(murajaahPoints ?? 1),
                doubleMurajaahIfHifzLocked: doubleMurajaahIfHifzLocked !== undefined ? doubleMurajaahIfHifzLocked : false,
                isActive: isActive !== undefined ? isActive : false,
                isMergedWithPoints: newIsMerged
            }
        });

        if (customCriteria !== undefined) {
            await prisma.halaqa.update({
                where: { id: parsedHalaqaId },
                data: { customCriteria: customCriteria.length > 0 ? customCriteria : null }
            });
        }

        // ==========================================
        // SYNC / UN-SYNC LOGIC BETWEEN AUTO & STANDARD
        // ==========================================
        if (newIsMerged) {
            // المعلم فعّل الدمج: ندمج نقاط النظام التلقائي الحالية داخل نظام النقاط
            const autoPoints = await prisma.autoPoint.findMany({
                where: {
                    student: { halaqaId: parsedHalaqaId },
                    point: null // النقاط غير المربوطة بسجل في جدول Point
                },
                include: {
                    student: { select: { halaqaId: true, familyId: true, mosqueId: true } }
                }
            });

            for (const ap of autoPoints) {
                let category = 'ATTENDANCE';
                if (ap.reason?.includes('حفظ') || ap.reason?.includes('مراجعة')) {
                    category = 'QURAN';
                } else if (ap.reason?.includes('تقييم مخصص') || ap.reason?.includes('مخصص')) {
                    category = 'BEHAVIOR';
                }

                const studentFamilyId = ap.student?.familyId || null;

                // التحقق مما إذا كان هناك سجل سابق غير مربوط (لتفادي التكرار)
                const existingPoint = await prisma.point.findFirst({
                    where: {
                        studentId: ap.studentId,
                        amount: ap.amount,
                        reason: ap.reason,
                        autoPointId: null
                    }
                });

                if (existingPoint) {
                    await prisma.point.update({
                        where: { id: existingPoint.id },
                        data: {
                            autoPointId: ap.id,
                            familyId: studentFamilyId || existingPoint.familyId || null
                        }
                    });
                } else {
                    await prisma.point.create({
                        data: {
                            studentId: ap.studentId,
                            familyId: studentFamilyId,
                            amount: ap.amount,
                            reason: ap.reason,
                            category,
                            teacherId: ap.teacherId,
                            createdAt: ap.createdAt,
                            mosqueId: ap.mosqueId || ap.student?.mosqueId || 1,
                            autoPointId: ap.id
                        }
                    });
                }
            }
        } else {
            // المعلم ألغى الدمج (مستقل): حذف جميع النقاط التلقائية من جدول Point لهذه الحلقة
            await prisma.point.deleteMany({
                where: {
                    OR: [
                        { autoPoint: { student: { halaqaId: parsedHalaqaId } } },
                        {
                            student: { halaqaId: parsedHalaqaId },
                            OR: [
                                { reason: { contains: 'رصد آلي' } },
                                { reason: { contains: 'تقييم مخصص' } }
                            ]
                        }
                    ]
                }
            });
        }

        return NextResponse.json({ ...settings, customCriteria });
    } catch (error) {
        console.error('Error saving auto points settings:', error);
        return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
    }
}
