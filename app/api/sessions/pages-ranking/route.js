import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const teacherId = searchParams.get('teacherId');
        const period = searchParams.get('period'); // 'daily' or null/total
        
        let familyWhere = {};
        let myHalaqaIds = [];
        
        if (teacherId) {
            const userObj = await prisma.user.findUnique({
                where: { id: parseInt(teacherId) },
                select: { role: true, mosqueId: true }
            });

            if (userObj?.role === 'SUPERVISOR') {
                const mosqueHalaqas = await prisma.halaqa.findMany({
                    where: { mosqueId: userObj.mosqueId },
                    select: { id: true }
                });
                myHalaqaIds = mosqueHalaqas.map(h => h.id);
            } else {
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
                    myHalaqaIds.push(h.id);
                    if (h.mergedWithId) myHalaqaIds.push(h.mergedWithId);
                    if (h.mergedPartners) myHalaqaIds.push(...h.mergedPartners.map(p => p.id));
                });

                parentHalaqas.forEach(p => {
                    myHalaqaIds.push(p.id);
                    if (p.mergedPartners) myHalaqaIds.push(...p.mergedPartners.map(mp => mp.id));
                });
                
                myHalaqaIds = [...new Set(myHalaqaIds)];
            }
            
            familyWhere.halaqaId = { in: myHalaqaIds };
        }

        // Use device date boundaries if provided, otherwise fallback to server start of day
        let todayStart = null;
        let todayEnd = null;
        if (period === 'daily') {
            const startDateStr = searchParams.get('startDate');
            const endDateStr = searchParams.get('endDate');
            if (startDateStr && endDateStr) {
                todayStart = new Date(startDateStr);
                todayEnd = new Date(endDateStr);
            } else {
                // Fallback (legacy)
                const now = new Date();
                todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
            }
        }
        
        const families = await prisma.family.findMany({
            where: familyWhere,
            select: {
                id: true,
                name: true,
                createdAt: true,
                students: {
                    select: {
                        id: true,
                        name: true
                    }
                }
            }
        });

        const studentIds = families.flatMap(f => f.students.map(s => s.id));

        const sessions = await prisma.session.findMany({
            where: {
                studentId: { in: studentIds },
                ...(todayStart && todayEnd ? { date: { gte: todayStart, lte: todayEnd } } : {})
            },
            select: {
                studentId: true,
                pagesCount: true,
                date: true
            }
        });

        const studentSessions = {};
        sessions.forEach(sess => {
            if (!studentSessions[sess.studentId]) {
                studentSessions[sess.studentId] = [];
            }
            studentSessions[sess.studentId].push(sess);
        });
        
        const result = families.map(f => {
            let totalPages = 0;
            const familyCreatedAt = f.createdAt;
            const students = f.students.map(s => {
                const sSessions = studentSessions[s.id] || [];
                // احتسب فقط الجلسات المرصودة بعد تاريخ إنشاء الأسرة
                const studentPages = sSessions.reduce((sum, sess) => {
                    if (new Date(sess.date) >= new Date(familyCreatedAt)) {
                        return sum + (sess.pagesCount || 0);
                    }
                    return sum;
                }, 0);
                totalPages += studentPages;
                return {
                    id: s.id,
                    name: s.name,
                    totalPages: Math.round(studentPages * 10) / 10
                };
            }).sort((a, b) => b.totalPages - a.totalPages);
            
            return {
                id: f.id,
                name: f.name,
                totalPages: Math.round(totalPages * 10) / 10,
                students
            };
        }).sort((a, b) => b.totalPages - a.totalPages);
        
        return NextResponse.json(result);
    } catch (e) {
        console.error("Pages ranking API error:", e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
