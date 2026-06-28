import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        console.log("Starting Migration on LIVE Database - v2...");

        // 1. Create Teachers
        const hash = await bcrypt.hash('123456', 10);
        await prisma.user.upsert({ where: { username: 'issa' }, update: { password: hash }, create: { name: 'عيسى عدي', username: 'issa', password: hash, role: 'TEACHER', mosqueId: 1 } });
        await prisma.user.upsert({ where: { username: 'suleiman' }, update: { password: hash }, create: { name: 'سليمان التتر', username: 'suleiman', password: hash, role: 'TEACHER', mosqueId: 1 } });
        await prisma.user.upsert({ where: { username: 'hasan' }, update: { password: hash }, create: { name: 'حسن بابطين', username: 'hasan', password: hash, role: 'TEACHER', mosqueId: 1 } });

        const issa = await prisma.user.findFirst({ where: { username: 'issa' } });
        const suleiman = await prisma.user.findFirst({ where: { username: 'suleiman' } });
        const hasan = await prisma.user.findFirst({ where: { username: 'hasan' } });
        const hamza = await prisma.user.findFirst({ where: { username: 'HamzaJ' } });
        const amer = await prisma.user.findFirst({ where: { username: 'Amer' } });
        const haroun = await prisma.user.findFirst({ where: { username: 'haroun' } });

        // Fetch all halaqas to manually find duplicates
        const allHalaqas = await prisma.halaqa.findMany();

        const getHalaqasByKeywords = (keywords) => {
            return allHalaqas.filter(h => keywords.some(k => h.name.includes(k)));
        };

        const path1Matches = getHalaqasByKeywords(['حذيفة']);
        const path2Matches = getHalaqasByKeywords(['العباس']);
        const path3Matches = getHalaqasByKeywords(['أبي بن كعب', 'ابي بن كعب']);
        const universityMatches = getHalaqasByKeywords(['الجامعيين']);

        const unifyHalaqas = async (matches, correctName, teacherId, assistantsIds, mergedWithId) => {
            if (matches.length === 0) {
                // Create
                const assistantsConnect = assistantsIds.filter(id => id).map(id => ({ id }));
                const data = { name: correctName, teacherId, mergedWithId };
                if (assistantsConnect.length > 0) data.assistants = { connect: assistantsConnect };
                return await prisma.halaqa.create({ data });
            } else {
                // Use the first match as the main one, update it, and delete the rest after moving students
                const mainHalaqa = matches[0];
                const duplicates = matches.slice(1);

                const assistantsConnect = assistantsIds.filter(id => id).map(id => ({ id }));
                const updateData = { name: correctName, teacherId, mergedWithId };
                if (assistantsConnect.length > 0) updateData.assistants = { connect: assistantsConnect };

                await prisma.halaqa.update({ where: { id: mainHalaqa.id }, data: updateData });

                for (const dup of duplicates) {
                    await prisma.student.updateMany({ where: { halaqaId: dup.id }, data: { halaqaId: mainHalaqa.id } });
                    // delete duplicates points just in case to avoid constraint errors
                    await prisma.point.deleteMany({ where: { student: { halaqaId: dup.id } }});
                    await prisma.point.deleteMany({ where: { family: { halaqaId: dup.id } }});
                    await prisma.halaqa.delete({ where: { id: dup.id } });
                }
                return mainHalaqa;
            }
        };

        const finalPath1 = await unifyHalaqas(path1Matches, "المسار الأول (حذيفة بن اليمان)", hamza?.id, [suleiman?.id, issa?.id], null);
        const finalPath2 = await unifyHalaqas(path2Matches, "المسار الثاني (عبدالله بن العباس)", amer?.id, [], finalPath1.id);
        const finalPath3 = await unifyHalaqas(path3Matches, "المسار الثالث (أبي بن كعب)", haroun?.id, [hasan?.id], finalPath1.id);

        // Move remaining university students to Path 1 and delete
        for (const univ of universityMatches) {
            await prisma.student.updateMany({ where: { halaqaId: univ.id }, data: { halaqaId: finalPath1.id } });
            await prisma.point.deleteMany({ where: { student: { halaqaId: univ.id } }});
            await prisma.point.deleteMany({ where: { family: { halaqaId: univ.id } }});
            await prisma.halaqa.delete({ where: { id: univ.id } });
        }

        // Move specific students to their correct paths
        const path3Students = ["عبد الملك جمال", "عاصم عمرو صادق صد", "أحمد وسيم محمد غنية", "سليمان التتر"];
        const path2Students = ["عبدالله حسن محمد الملحاني", "عبدالرحمن عبدالوهاب ابوعليان", "يوسف محمد يحيى الجدره", "أسامة هيثم صلاح الدين قصاب"];
        const path1Students = [
            "عبدالاله هاني محمد عبدالله باحيدره", "عمر هاني محمد عبدالله باحيدره", "عبدالله عبدالعزيز أشير",
            "صالح حسن باطرفي", "اسماعيل حسن ديريه ورسمه", "عبدالله فهد بن غانم", "عبدالعزيز عادل صالح بلحمر",
            "بسام ابراهيم عيد الجهني", "محمد بدر الدين محمد الذمراني", "أحمد طاهر", "خالد هيثم صلاح الدين قصاب",
            "عادل محمد العشيبي", "وسيم السيد", "أحمد السعداوي", "نائل محمد يونس", "رائد عبدالله زكريا حافظ", "عمر العشيبي"
        ];

        const moveStudents = async (studentNames, targetHalaqaId) => {
            if (!targetHalaqaId) return;
            for (const name of studentNames) {
                let student = await prisma.student.findFirst({ where: { name } });
                if (!student) {
                     const parts = name.split(' ');
                     student = await prisma.student.findFirst({ where: { name: { contains: parts[0] } } });
                }
                if (student) {
                    await prisma.student.update({ where: { id: student.id }, data: { halaqaId: targetHalaqaId } });
                }
            }
        };

        await moveStudents(path3Students, finalPath3.id);
        await moveStudents(path2Students, finalPath2.id);
        await moveStudents(path1Students, finalPath1.id);

        // Update Permissions
        const authorizedStudents = [
            'عبدالله عبدالعزيز أشير', 'اسماعيل حسن ديريه ورسمه', 'عبد الملك جمال',
            'سليمان التتر', 'عبدالرحمن عبدالوهاب ابوعليان', 'عبدالله فهد بن غانم'
        ];
        
        await prisma.student.updateMany({
            where: { halaqaId: { in: [finalPath1.id, finalPath2.id, finalPath3.id] } },
            data: { canAwardPoints: false }
        });

        for (const name of authorizedStudents) {
            let student = await prisma.student.findFirst({ where: { name } });
            if (!student) {
                const parts = name.split(' ');
                student = await prisma.student.findFirst({ where: { name: { contains: parts[0] } } });
            }
            if (student) {
                await prisma.student.update({ where: { id: student.id }, data: { canAwardPoints: true } });
            }
        }

        // Zero out points
        const ids = [finalPath1.id, finalPath2.id, finalPath3.id];
        await prisma.point.deleteMany({ where: { student: { halaqaId: { in: ids } } } });
        await prisma.point.deleteMany({ where: { family: { halaqaId: { in: ids } } } });

        return NextResponse.json({ success: true, message: "Migration v2 completed perfectly on LIVE DB." });

    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
