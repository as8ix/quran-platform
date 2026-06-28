import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        const allHalaqas = await prisma.halaqa.findMany();
        
        const correctNames = [
            "المسار الأول (حذيفة بن اليمان)",
            "المسار الثاني (عبدالله بن العباس)",
            "المسار الثالث (أبي بن كعب)"
        ];
        
        let target1 = allHalaqas.find(h => h.name === correctNames[0]);
        let target2 = allHalaqas.find(h => h.name === correctNames[1]);
        let target3 = allHalaqas.find(h => h.name === correctNames[2]);

        const haroun = await prisma.user.findFirst({ where: { username: 'haroun' } });
        const amer = await prisma.user.findFirst({ where: { username: 'Amer' } });
        const hamza = await prisma.user.findFirst({ where: { username: 'HamzaJ' } });
        
        if (!target1) target1 = await prisma.halaqa.create({ data: { name: correctNames[0], teacherId: hamza?.id } });
        if (!target2) target2 = await prisma.halaqa.create({ data: { name: correctNames[1], teacherId: amer?.id, mergedWithId: target1.id } });
        if (!target3) target3 = await prisma.halaqa.create({ data: { name: correctNames[2], teacherId: haroun?.id, mergedWithId: target1.id } });

        const old1 = allHalaqas.filter(h => h.id !== target1.id && h.name.includes('حذيفة'));
        const old2 = allHalaqas.filter(h => h.id !== target2.id && h.name.includes('العباس'));
        const old3 = allHalaqas.filter(h => h.id !== target3.id && (h.name.includes('أبي بن كعب') || h.name.includes('ابي بن كعب')));
        const oldUniv = allHalaqas.filter(h => h.name.includes('الجامعيين'));

        const deleteOld = async (olds, targetId) => {
            for (const old of olds) {
                if (targetId) {
                    await prisma.family.updateMany({ where: { halaqaId: old.id }, data: { halaqaId: targetId } });
                } else {
                    await prisma.family.updateMany({ where: { halaqaId: old.id }, data: { halaqaId: null } });
                }
                
                await prisma.student.updateMany({ where: { halaqaId: old.id }, data: { halaqaId: null } });
                await prisma.holiday.deleteMany({ where: { halaqaId: old.id } });
                
                try {
                    await prisma.halaqa.delete({ where: { id: old.id } });
                } catch (e) {
                    console.log(`Could not delete old halaqa ${old.id}:`, e.message);
                }
            }
        };

        await deleteOld(old1, target1.id);
        await deleteOld(old2, target2.id);
        await deleteOld(old3, target3.id);
        await deleteOld(oldUniv, null);

        return NextResponse.json({ success: true, message: "تم تنظيف الحلقات القديمة ونقل الأسر للمسارات الجديدة بنجاح!" });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
