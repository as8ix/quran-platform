import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        console.log("Starting Final Season Setup...");

        // 1. Ensure the 3 Paths (Halaqas) exist correctly
        const path1Name = "المسار الأول (حذيفة بن اليمان)";
        const path2Name = "المسار الثاني (عبدالله بن العباس)";
        const path3Name = "المسار الثالث (أبي بن كعب)";

        const haroun = await prisma.user.findFirst({ where: { username: 'haroun' } });
        const amer = await prisma.user.findFirst({ where: { username: 'Amer' } });
        const hamza = await prisma.user.findFirst({ where: { username: 'HamzaJ' } });

        const ensureHalaqa = async (name, teacherId, mergedWithId) => {
            let h = await prisma.halaqa.findFirst({ where: { name } });
            if (!h) {
                h = await prisma.halaqa.create({ data: { name, teacherId, mergedWithId } });
            } else {
                await prisma.halaqa.update({ where: { id: h.id }, data: { teacherId, mergedWithId } });
            }
            return h;
        };

        const finalPath1 = await ensureHalaqa(path1Name, hamza?.id, null);
        const finalPath2 = await ensureHalaqa(path2Name, amer?.id, finalPath1.id);
        const finalPath3 = await ensureHalaqa(path3Name, haroun?.id, finalPath1.id);

        // 2. The EXACT Lists of Students for the 3 Paths
        const path1Students = [
            "عبدالله حسن محمد الملحاني", "عمر عيسى", "اسماعيل حسن ديريه ورسمه", "محمد الريس", "محمد زكي خليل حمادة", 
            "خليل زكي خليل حماده", "محمد حسين محمد محمود", "عبدالملك جمال", "زاهر خراط", "عبدالله فهد بن غانم", 
            "مبارك الشيزري", "وسيم السيد", "أسامة هيثم صلاح الدين قصاب", "عبدالاله هاني محمد عبدالله باحيدره", 
            "أحمد وسيم محمد غنية", "عبدالرحمن عبدالوهاب ابوعليان", "عمر هاني محمد عبدالله باحيدره", "يوسف محمد يحيى الجدره", 
            "عبدالعزيز عادل صالح بلحمر", "محمد بدر الدين محمد الذمراني", "صالح حسن باطرفي", "رائد عبدالله زكريا حافظ", 
            "خالد هيثم صلاح الدين قصاب", "أحمد طاهر", "عاصم عمرو صادق صدقة عبدالمنان", "أحمد عبدالمنعم", 
            "عبدالرحمن محمد الفران", "بندر يوسف احمد الغامدي", "عمر هيثم صلاح الدين قصاب"
        ];

        const path2Students = [
            "عادل نايف طه احمد دماري", "محمد عبدالله احمد باسودان", "يزن ماهر محمد العمودي", "أحمد طلال صالح التتر", 
            "عزام الغامدي", "محمد خضر حمدان عبدالله", "فهد القحطاني"
        ];

        const path3Students = [
            "أحمد السعداوي", "عبدالله جمال عبداللطيف داود", "عثمان عبده عثمان شريف", "بسام ابراهيم عيد الجهني", 
            "نائل أشرف فوزي العناني", "الوليد المهيف", "فواز احمد محمد محنبي"
        ];

        // Clear existing assignments for these 3 paths
        await prisma.student.updateMany({
            where: { halaqaId: { in: [finalPath1.id, finalPath2.id, finalPath3.id] } },
            data: { halaqaId: null }
        });

        // Function to find student precisely
        const getStudent = async (name) => {
            let student = await prisma.student.findFirst({ where: { name } });
            if (!student) {
                const parts = name.split(' ');
                student = await prisma.student.findFirst({ where: { name: { contains: parts[0] + ' ' + parts[1] } } });
            }
            return student;
        };

        const assignToHalaqa = async (namesList, halaqaId) => {
            for (const name of namesList) {
                const s = await getStudent(name);
                if (s) await prisma.student.update({ where: { id: s.id }, data: { halaqaId } });
            }
        };

        await assignToHalaqa(path1Students, finalPath1.id);
        await assignToHalaqa(path2Students, finalPath2.id);
        await assignToHalaqa(path3Students, finalPath3.id);

        // 3. The EXACT Lists of Families
        const families = {
            "أسرة البيان": [
                "نائل أشرف فوزي العناني", "عادل نايف طه احمد دماري", "محمد عبدالله احمد باسودان", "عبدالرحمن عبدالوهاب ابوعليان",
                "عمر هاني محمد عبدالله باحيدره", "أسامة هيثم صلاح الدين قصاب", "اسماعيل حسن ديريه ورسمه", "وسيم السيد",
                "محمد الريس", "خليل زكي خليل حماده", "عبدالله حسن محمد الملحاني", "عمر عيسى"
            ],
            "أسرة المعرفة": [
                "عيسى عدي", "عبدالله عبدالعزيز أشير", "يزن ماهر محمد العمودي", "عزام الغامدي", "محمد خضر حمدان عبدالله",
                "صالح حسن باطرفي", "محمد بدر الدين محمد الذمراني", "عبدالعزيز عادل صالح بلحمر", "الوليد المهيف",
                "محمد زكي خليل حمادة", "عبدالاله هاني محمد عبدالله باحيدره", "أحمد وسيم محمد غنية"
            ],
            "أسرة الهدى": [
                "سليمان التتر", "عثمان عبده عثمان شريف", "بسام ابراهيم عيد الجهني", "أحمد طلال صالح التتر",
                "عمر هيثم صلاح الدين قصاب", "بندر يوسف احمد الغامدي", "مبارك الشيزري", "زاهر خراط",
                "عبدالله فهد بن غانم", "عاصم عمرو صادق صدقة عبدالمنان", "أحمد السعداوي"
            ],
            "أسرة الرُشد": [
                "عبدالغني محمد عبدالغني كسحه", "خالد هيثم صلاح الدين قصاب", "فهد القحطاني", "فواز احمد محمد محنبي",
                "عبدالملك جمال", "عبدالرحمن محمد الفران", "يوسف محمد يحيى الجدره", "رائد عبدالله زكريا حافظ",
                "أحمد طاهر", "أحمد عبدالمنعم", "محمد حسين محمد محمود"
            ]
        };

        for (const [familyName, members] of Object.entries(families)) {
            let fam = await prisma.family.findFirst({ where: { name: familyName } });
            if (!fam) {
                // Connect family to Path 1 by default so it appears in the system points
                fam = await prisma.family.create({ data: { name: familyName, halaqaId: finalPath1.id } });
            } else {
                await prisma.family.update({ where: { id: fam.id }, data: { halaqaId: finalPath1.id } });
            }

            // Clear current family members
            await prisma.student.updateMany({
                where: { familyId: fam.id },
                data: { familyId: null }
            });

            // Assign new members
            for (const memberName of members) {
                const s = await getStudent(memberName);
                if (s) {
                    await prisma.student.update({ where: { id: s.id }, data: { familyId: fam.id } });
                }
            }
        }

        return NextResponse.json({ success: true, message: "تم إعداد المسارات والأسر بنجاح تام وفق القوائم النهائية!" });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
