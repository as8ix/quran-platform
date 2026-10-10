import { prisma } from '../../lib/prisma';
import { NextResponse } from 'next/server';

export async function GET(request) {
    try {
        const branches = await prisma.quranExamBranch.findMany({
            where: { isActive: true },
            orderBy: { id: 'asc' }
        });
        return NextResponse.json(branches);
    } catch (error) {
        console.error("Error fetching Quran Exam Branches:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
