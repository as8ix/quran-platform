import { PrismaClient } from '@prisma/client';
import { NextResponse } from 'next/server';

const prisma = new PrismaClient();

// GET /api/mistakes?studentId=1
export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const studentId = searchParams.get('studentId');

    if (!studentId) {
        return NextResponse.json({ error: 'Missing studentId' }, { status: 400 });
    }

    try {
        const mistakes = await prisma.mistake.findMany({
            where: {
                studentId: parseInt(studentId),
                status: 'ACTIVE'
            }
        });
        return NextResponse.json(mistakes);
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

// POST /api/mistakes
export async function POST(request) {
    try {
        const body = await request.json();
        const { studentId, teacherId, pageNumber, surahNumber, ayahNumber, wordIndex, type, action } = body;

        // action can be 'UPSERT', 'DELETE', or 'INCREMENT_PASSES'
        if (action === 'DELETE') {
            await prisma.mistake.deleteMany({
                where: {
                    studentId: parseInt(studentId),
                    pageNumber: parseInt(pageNumber),
                    surahNumber: parseInt(surahNumber),
                    ayahNumber: parseInt(ayahNumber),
                    wordIndex: parseInt(wordIndex)
                }
            });
            return NextResponse.json({ success: true, message: 'Mistake deleted' });
        }
        
        if (action === 'INCREMENT_PASSES') {
            const { fromPage, toPage } = body;
            
            // 1. Increment correctPasses for all ACTIVE mistakes in this page range
            await prisma.mistake.updateMany({
                where: {
                    studentId: parseInt(studentId),
                    status: 'ACTIVE',
                    pageNumber: {
                        gte: parseInt(fromPage),
                        lte: parseInt(toPage)
                    }
                },
                data: {
                    correctPasses: {
                        increment: 1
                    }
                }
            });
            
            // 2. Resolve mistakes that reached 3 passes
            await prisma.mistake.updateMany({
                where: {
                    studentId: parseInt(studentId),
                    status: 'ACTIVE',
                    correctPasses: {
                        gte: 3
                    }
                },
                data: {
                    status: 'RESOLVED'
                }
            });
            
            return NextResponse.json({ success: true, message: 'Passes incremented' });
        }

        // Action is UPSERT
        const existing = await prisma.mistake.findFirst({
            where: {
                studentId: parseInt(studentId),
                pageNumber: parseInt(pageNumber),
                surahNumber: parseInt(surahNumber),
                ayahNumber: parseInt(ayahNumber),
                wordIndex: parseInt(wordIndex)
            }
        });

        if (existing) {
            // Update type and reset correctPasses, ensure it's ACTIVE
            const updated = await prisma.mistake.update({
                where: { id: existing.id },
                data: {
                    type,
                    status: 'ACTIVE',
                    correctPasses: 0,
                    teacherId: parseInt(teacherId) // update to last teacher who modified it
                }
            });
            return NextResponse.json(updated);
        } else {
            // Create new
            const created = await prisma.mistake.create({
                data: {
                    studentId: parseInt(studentId),
                    teacherId: parseInt(teacherId),
                    pageNumber: parseInt(pageNumber),
                    surahNumber: parseInt(surahNumber),
                    ayahNumber: parseInt(ayahNumber),
                    wordIndex: parseInt(wordIndex),
                    type, // 'ALERT' or 'MISTAKE'
                    status: 'ACTIVE'
                }
            });
            return NextResponse.json(created);
        }

    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
