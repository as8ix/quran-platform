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
                isActive: false,
                customCriteria: parsedCriteria
            });
        }

        return NextResponse.json({ ...settings, customCriteria: parsedCriteria });
    } catch (error) {
        console.error('Error fetching auto points settings:', error);
        return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const body = await request.json();
        const { halaqaId, presentPoints, latePoints, absentPoints, hifzPoints, murajaahPoints, doubleMurajaahIfHifzLocked, isActive, customCriteria } = body;

        if (!halaqaId) {
            return NextResponse.json({ error: 'halaqaId is required' }, { status: 400 });
        }

        const settings = await prisma.autoPointSetting.upsert({
            where: { halaqaId: parseInt(halaqaId) },
            update: {
                presentPoints: parseInt(presentPoints),
                latePoints: parseInt(latePoints),
                absentPoints: parseInt(absentPoints),
                hifzPoints: parseInt(hifzPoints),
                murajaahPoints: parseInt(murajaahPoints),
                doubleMurajaahIfHifzLocked: doubleMurajaahIfHifzLocked !== undefined ? doubleMurajaahIfHifzLocked : false,
                isActive: isActive !== undefined ? isActive : false
            },
            create: {
                halaqaId: parseInt(halaqaId),
                presentPoints: parseInt(presentPoints),
                latePoints: parseInt(latePoints),
                absentPoints: parseInt(absentPoints),
                hifzPoints: parseInt(hifzPoints),
                murajaahPoints: parseInt(murajaahPoints),
                doubleMurajaahIfHifzLocked: doubleMurajaahIfHifzLocked !== undefined ? doubleMurajaahIfHifzLocked : false,
                isActive: isActive !== undefined ? isActive : false
            }
        });

        if (customCriteria !== undefined) {
            await prisma.halaqa.update({
                where: { id: parseInt(halaqaId) },
                data: { customCriteria: customCriteria.length > 0 ? customCriteria : null }
            });
        }

        return NextResponse.json({ ...settings, customCriteria });
    } catch (error) {
        console.error('Error saving auto points settings:', error);
        return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
    }
}
