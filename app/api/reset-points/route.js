import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        // البحث عن المسارات الثلاثة فقط
        const halaqas = await prisma.halaqa.findMany({
            where: {
                name: {
                    in: [
                        "المسار الأول (حذيفة بن اليمان)",
                        "المسار الثاني (عبدالله بن العباس)",
                        "المسار الثالث (أبي بن كعب)"
                    ]
                }
            }
        });
        
        const ids = halaqas.map(h => h.id);

        if (ids.length > 0) {
            // حذف نقاط الطلاب في هذه المسارات فقط
            await prisma.point.deleteMany({ where: { student: { halaqaId: { in: ids } } } });
            // حذف نقاط الأسر في هذه المسارات فقط
            await prisma.point.deleteMany({ where: { family: { halaqaId: { in: ids } } } });
        }
        
        return NextResponse.json({ success: true, message: "تم تصفير النقاط للمسارات الثلاثة فقط بنجاح!" });
    } catch (error) {
        console.error("Error resetting points:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
