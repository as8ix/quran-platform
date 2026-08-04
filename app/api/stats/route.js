import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const revalidate = 60; // Cache for 60 seconds

export async function GET() {
    try {
        const [studentsCount, teachersCount, halaqatCount, totalJuzAgg, students] = await Promise.all([
            prisma.student.count(),
            prisma.user.count({ where: { role: 'TEACHER' } }),
            prisma.halaqa.count(),
            prisma.student.aggregate({
                _sum: {
                    juzCount: true
                }
            }),
            prisma.student.findMany({ select: { createdAt: true } })
        ]);

        const totalJuz = totalJuzAgg._sum.juzCount || 0;

        // Calculate actual monthly growth for the last 6 months
        const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
        const now = new Date();
        const monthlyGrowth = [];
        
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const monthName = months[d.getMonth()];
            
            // Cumulative count of students registered on or before this month
            const value = students.filter(s => {
                const sd = new Date(s.createdAt);
                return sd.getFullYear() < d.getFullYear() || (sd.getFullYear() === d.getFullYear() && sd.getMonth() <= d.getMonth());
            }).length;
            
            monthlyGrowth.push({ month: monthName, value });
        }

        const maxVal = Math.max(...monthlyGrowth.map(m => m.value), 1);
        const monthlyGrowthData = monthlyGrowth.map(m => ({
            ...m,
            height: Math.max(Math.round((m.value / maxVal) * 100), 10) // minimum 10% height for visibility
        }));

        return NextResponse.json({
            studentsCount,
            teachersCount,
            totalJuz: Number(totalJuz.toFixed(1)),
            halaqatCount,
            monthlyGrowthData
        });
    } catch (error) {
        console.error('Stats API Error:', error);
        return NextResponse.json(
            { error: error.message },
            { status: 500 }
        );
    }
}
