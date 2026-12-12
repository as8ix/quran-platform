import { prisma } from '../../../lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const teacherId = searchParams.get('teacherId');
        const startDateStr = searchParams.get('startDate');
        const endDateStr = searchParams.get('endDate');

        if (!teacherId || !startDateStr || !endDateStr) {
            return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
        }

        const startDate = new Date(startDateStr);
        startDate.setHours(0, 0, 0, 0);

        const endDate = new Date(endDateStr);
        endDate.setHours(23, 59, 59, 999);

        // Find the teacher's direct halaqas and their merged partners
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

        let allowedHalaqaIds = [];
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

        // Find the halaqas matching allowed IDs
        const halaqas = await prisma.halaqa.findMany({
            where: {
                id: { in: allowedHalaqaIds }
            },
            select: {
                name: true,
                logo: true,
                students: {
                    select: {
                        id: true,
                        name: true,
                        displayId: true,
                        juzCount: true,
                        hifzProgress: true,
                        halaqaId: true,
                        reviewPlan: true,
                        dailyTargetPages: true,
                        attendance: {
                            where: {
                                date: {
                                    gte: startDate,
                                    lte: endDate
                                }
                            },
                            select: {
                                status: true,
                                date: true
                            }
                        },
                        sessions: {
                            where: {
                                date: {
                                    gte: startDate,
                                    lte: endDate
                                }
                            },
                            select: {
                                pagesCount: true,
                                resultString: true,
                                date: true,
                                hifzSurah: true,
                                hifzFromAyah: true,
                                hifzToAyah: true,
                                hifzFromPage: true,
                                hifzToPage: true,
                                murajaahFromSurah: true,
                                murajaahFromAyah: true,
                                murajaahToSurah: true,
                                murajaahToAyah: true,
                                minorMurajaahFromSurah: true,
                                minorMurajaahFromAyah: true,
                                minorMurajaahToSurah: true,
                                minorMurajaahToAyah: true,
                                stations: true,
                                errorsCount: true,
                                alertsCount: true,
                                cleanPagesCount: true,
                                hifzErrors: true,
                                hifzAlerts: true,
                                hifzCleanPages: true,
                                minorErrorsCount: true,
                                minorAlertsCount: true,
                                minorCleanPagesCount: true,
                                notes: true
                            }
                        }
                    }
                }
            }
        });

        // Combine all students from all matching halaqas (mostly 1)
        const allStudents = [];
        halaqas.forEach(h => {
            h.students.forEach(s => {
                // Avoid duplicates if a student is somehow in multiple halaqas
                if (!allStudents.some(stu => stu.id === s.id)) {
                    allStudents.push({ 
                        ...s, 
                        halaqaName: h.name,
                        halaqaLogo: h.logo
                    });
                }
            });
        });

        return NextResponse.json(allStudents);
    } catch (error) {
        console.error("Weekly Report Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
