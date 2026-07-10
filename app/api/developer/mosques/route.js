import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

function isDeveloper(request) {
    const role = request.headers.get('x-user-role');
    return role === 'DEVELOPER';
}

export async function GET(request) {
    if (!isDeveloper(request)) {
        return NextResponse.json({ error: 'Unauthorized: Developer access required' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const details = searchParams.get('details') === 'true';

    try {
        const mosques = await prisma.mosque.findMany({
            orderBy: { id: 'asc' },
            select: details ? {
                id: true,
                name: true,
                halaqas: {
                    select: { 
                        id: true, 
                        name: true, 
                        teacherId: true,
                        students: {
                            select: { id: true, name: true, username: true }
                        },
                        mergedPartners: {
                            select: { id: true, name: true }
                        }
                    }
                },
                users: {
                    select: { id: true, name: true, role: true, username: true }
                },
                _count: {
                    select: { students: true, halaqas: true, users: true }
                }
            } : {
                id: true,
                name: true,
                _count: {
                    select: { students: true, halaqas: true, users: true }
                }
            }
        });
        return NextResponse.json(mosques);
    } catch (error) {
        console.error("GET Developer Mosques Error:", error);
        return NextResponse.json({ error: 'Failed to fetch mosques' }, { status: 500 });
    }
}

export async function POST(request) {
    if (!isDeveloper(request)) {
        return NextResponse.json({ error: 'Unauthorized: Developer access required' }, { status: 403 });
    }

    try {
        const body = await request.json();
        const { name } = body;

        if (!name) {
            return NextResponse.json({ error: 'اسم المسجد مطلوب' }, { status: 400 });
        }

        const newMosque = await prisma.mosque.create({
            data: {
                name
            }
        });

        return NextResponse.json(newMosque);
    } catch (error) {
        console.error("POST Developer Mosque Error:", error);
        return NextResponse.json({ error: 'فشل في إضافة المسجد' }, { status: 500 });
    }
}
