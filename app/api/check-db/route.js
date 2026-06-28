import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        const halaqas = await prisma.halaqa.findMany({
            where: {
                name: {
                    in: [
                        "المسار الأول (حذيفة بن اليمان)",
                        "المسار الثاني (عبدالله بن العباس)",
                        "المسار الثالث (أبي بن كعب)",
                        "أبي بن كعب",
                        "ابي بن كعب",
                        "العباس",
                        "الجامعيين",
                        "حذيفة"
                    ]
                }
            },
            include: {
                students: { select: { name: true } },
                teacher: { select: { name: true } }
            }
        });
        
        return NextResponse.json(halaqas);
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
