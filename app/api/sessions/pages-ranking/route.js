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
                
                myHalaqas.forEach(h => {
                    myHalaqaIds.push(h.id);
                    if (h.mergedWithId) myHalaqaIds.push(h.mergedWithId);
                    if (h.mergedPartners) myHalaqaIds.push(...h.mergedPartners.map(p => p.id));
                });
            }
            
            familyWhere.halaqaId = { in: myHalaqaIds };
        }

        // حساب بداية اليوم بتوقيت السعودية
        let todayStart = null;
        if (period === 'daily') {
            const nowSA = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Riyadh' }));
            todayStart = new Date(nowSA.getFullYear(), nowSA.getMonth(), nowSA.getDate());
            // تحويل الوقت المحلي السعودي إلى UTC لمقارنته مع قاعدة البيانات
            const offsetMs = 3 * 60 * 60 * 1000; // UTC+3
            todayStart = new Date(todayStart.getTime() - offsetMs);
        }
        
        const families = await prisma.family.findMany({
            where: familyWhere,
            include: {
                students: {
                    include: {
                        sessions: {
                            select: {
                                pagesCount: true,
                                date: true
                            },
                            ...(todayStart ? { where: { date: { gte: todayStart } } } : {})
                        }
                    }
                }
            }
        });
        
        const result = families.map(f => {
            let totalPages = 0;
            const familyCreatedAt = f.createdAt;
            const students = f.students.map(s => {
                // احتسب فقط الجلسات المرصودة بعد تاريخ إنشاء الأسرة
                const studentPages = s.sessions.reduce((sum, sess) => {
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
