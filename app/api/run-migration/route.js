import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        console.log("Starting Migration on LIVE Database...");

        // 1. Create Teachers
        const hash = await bcrypt.hash('123456', 10);
        await prisma.user.upsert({
            where: { username: 'issa' },
            update: { password: hash },
            create: { name: 'عيسى عدي', username: 'issa', password: hash, role: 'TEACHER', mosqueId: 1 }
        });
        await prisma.user.upsert({
            where: { username: 'suleiman' },
            update: { password: hash },
            create: { name: 'سليمان التتر', username: 'suleiman', password: hash, role: 'TEACHER', mosqueId: 1 }
        });
        await prisma.user.upsert({
            where: { username: 'hasan' },
            update: { password: hash },
            create: { name: 'حسن بابطين', username: 'hasan', password: hash, role: 'TEACHER', mosqueId: 1 }
        });

        const issa = await prisma.user.findFirst({ where: { username: 'issa' } });
        const suleiman = await prisma.user.findFirst({ where: { username: 'suleiman' } });
        const hasan = await prisma.user.findFirst({ where: { username: 'hasan' } });
        const hamza = await prisma.user.findFirst({ where: { username: 'HamzaJ' } });
        const amer = await prisma.user.findFirst({ where: { username: 'Amer' } });
        const haroun = await prisma.user.findFirst({ where: { username: 'haroun' } });

        // 2. Rename & Create Halaqas
        const halaqat1Name = "المسار الأول (حذيفة بن اليمان)";
        const halaqat2Name = "المسار الثاني (عبدالله بن العباس)";
        const halaqat3Name = "المسار الثالث (أبي بن كعب)";

        // Try to find old Halaqa 1 (حذيفة)
        let path1 = await prisma.halaqa.findFirst({ where: { name: { contains: 'حذيفة' } } });
        if (path1) {
            await prisma.halaqa.update({
                where: { id: path1.id },
                data: {
                    name: halaqat1Name,
                    teacherId: hamza?.id,
                    assistants: { connect: [{ id: suleiman?.id }, { id: issa?.id }] }
                }
            });
        } else {
            path1 = await prisma.halaqa.create({
                data: {
                    name: halaqat1Name,
                    teacherId: hamza?.id,
                    assistants: { connect: [{ id: suleiman?.id }, { id: issa?.id }] }
                }
            });
        }

        let path2 = await prisma.halaqa.findFirst({ where: { name: { contains: 'العباس' } } });
        if (!path2) {
            path2 = await prisma.halaqa.create({
                data: {
                    name: halaqat2Name,
                    teacherId: amer?.id,
                    mergedWithId: path1.id
                }
            });
        } else {
            await prisma.halaqa.update({ where: { id: path2.id }, data: { mergedWithId: path1.id } });
        }

        let path3 = await prisma.halaqa.findFirst({ where: { name: { contains: 'أبي بن كعب' } } });
        if (!path3) {
            path3 = await prisma.halaqa.create({
                data: {
                    name: halaqat3Name,
                    teacherId: haroun?.id,
                    assistants: { connect: [{ id: hasan?.id }] },
                    mergedWithId: path1.id
                }
            });
        } else {
            await prisma.halaqa.update({ where: { id: path3.id }, data: { mergedWithId: path1.id } });
        }

        // 3. Move Students
        const path3Students = [
            "عبد الملك جمال", "عاصم عمرو صادق صد", "أحمد وسيم محمد غنية", "سليمان التتر"
        ];
        const path2Students = [
            "عبدالله حسن محمد الملحاني", "عبدالرحمن عبدالوهاب ابوعليان", "يوسف محمد يحيى الجدره", "أسامة هيثم صلاح الدين قصاب"
        ];
        const path1Students = [
            "عبدالاله هاني محمد عبدالله باحيدره", "عمر هاني محمد عبدالله باحيدره", "عبدالله عبدالعزيز أشير",
            "صالح حسن باطرفي", "اسماعيل حسن ديريه ورسمه", "عبدالله فهد بن غانم", "عبدالعزيز عادل صالح بلحمر",
            "بسام ابراهيم عيد الجهني", "محمد بدر الدين محمد الذمراني", "أحمد طاهر", "خالد هيثم صلاح الدين قصاب",
            "عادل محمد العشيبي", "وسيم السيد", "أحمد السعداوي", "نائل محمد يونس", "رائد عبدالله زكريا حافظ", "عمر العشيبي"
        ];

        const moveStudents = async (studentNames, targetHalaqaId) => {
            if (!targetHalaqaId) return;
            for (const name of studentNames) {
                // Find student by partial match to handle exact string issues
                let student = await prisma.student.findFirst({ where: { name } });
                if (!student) {
                     const parts = name.split(' ');
                     student = await prisma.student.findFirst({ where: { name: { contains: parts[0] } } });
                }
                if (student) {
                    await prisma.student.update({
                        where: { id: student.id },
                        data: { halaqaId: targetHalaqaId }
                    });
                }
            }
        };

        await moveStudents(path3Students, path3?.id);
        await moveStudents(path2Students, path2?.id);
        await moveStudents(path1Students, path1?.id);

        // 4. Update Permissions
        const authorizedStudents = [
            'عبدالله عبدالعزيز أشير', 'اسماعيل حسن ديريه ورسمه', 'عبد الملك جمال',
            'سليمان التتر', 'عبدالرحمن عبدالوهاب ابوعليان', 'عبدالله فهد بن غانم'
        ];
        
        await prisma.student.updateMany({
            where: { halaqaId: { in: [path1.id, path2.id, path3.id] } },
            data: { canAwardPoints: false }
        });

        for (const name of authorizedStudents) {
            let student = await prisma.student.findFirst({ where: { name } });
            if (!student) {
                const parts = name.split(' ');
                student = await prisma.student.findFirst({ where: { name: { contains: parts[0] } } });
            }
            if (student) {
                await prisma.student.update({
                    where: { id: student.id },
                    data: { canAwardPoints: true }
                });
            }
        }

        // 5. Zero out points
        const ids = [path1.id, path2.id, path3.id];
        await prisma.point.deleteMany({ where: { student: { halaqaId: { in: ids } } } });
        await prisma.point.deleteMany({ where: { family: { halaqaId: { in: ids } } } });

        // 6. Delete الجامعيين
        const universityHalaqa = await prisma.halaqa.findFirst({ where: { name: { contains: 'الجامعيين' } } });
        if (universityHalaqa) {
            const remaining = await prisma.student.findMany({ where: { halaqaId: universityHalaqa.id } });
            if (remaining.length === 0) {
                await prisma.halaqa.delete({ where: { id: universityHalaqa.id } });
            } else {
                // Force move remaining to Path 1
                await prisma.student.updateMany({
                    where: { halaqaId: universityHalaqa.id },
                    data: { halaqaId: path1.id }
                });
                await prisma.halaqa.delete({ where: { id: universityHalaqa.id } });
            }
        }

        return NextResponse.json({ success: true, message: "Migration completed on LIVE DB." });

    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
