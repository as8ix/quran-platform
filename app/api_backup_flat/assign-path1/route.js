import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        console.log("Starting Path 1 Assignment...");

        const path1Name = "المسار الأول (حذيفة بن اليمان)";
        const hamza = await prisma.user.findFirst({ where: { username: 'HamzaJ' } });

        if (!hamza) {
            return NextResponse.json({ error: "الشيخ حمزة غير موجود في النظام (username: HamzaJ)" }, { status: 400 });
        }

        // Find or create Path 1
        let path1 = await prisma.halaqa.findFirst({ where: { name: path1Name } });
        if (!path1) {
            path1 = await prisma.halaqa.create({ data: { name: path1Name, teacherId: hamza.id } });
        } else {
            await prisma.halaqa.update({ where: { id: path1.id }, data: { teacherId: hamza.id } });
        }

        const path1Students = [
            "عبدالله حسن محمد الملحاني", "عمر عيسى", "اسماعيل حسن ديريه ورسمه", "محمد الريس", "محمد زكي خليل حمادة", 
            "خليل زكي خليل حماده", "محمد حسين محمد محمود", "عبدالملك جمال", "زاهر خراط", "عبدالله فهد بن غانم", 
            "مبارك الشيزري", "وسيم السيد", "أسامة هيثم صلاح الدين قصاب", "عبدالاله هاني محمد عبدالله باحيدره", 
            "أحمد وسيم محمد غنية", "عبدالرحمن عبدالوهاب ابوعليان", "عمر هاني محمد عبدالله باحيدره", "يوسف محمد يحيى الجدره", 
            "عبدالعزيز عادل صالح بلحمر", "محمد بدر الدين محمد الذمراني", "صالح حسن باطرفي", "رائد عبدالله زكريا حافظ", 
            "خالد هيثم صلاح الدين قصاب", "أحمد طاهر", "عاصم عمرو صادق صدقة عبدالمنان", "أحمد عبدالمنعم", 
            "عبدالرحمن محمد الفران", "بندر يوسف احمد الغامدي", "عمر هيثم صلاح الدين قصاب"
        ];

        let assignedCount = 0;
        const missingStudents = [];

        // Function to find student precisely
        const getStudent = async (name) => {
            let student = await prisma.student.findFirst({ where: { name } });
            if (!student) {
                const parts = name.split(' ');
                if (parts.length > 1) {
                    student = await prisma.student.findFirst({ where: { name: { contains: parts[0] + ' ' + parts[1] } } });
                } else {
                    student = await prisma.student.findFirst({ where: { name: { contains: parts[0] } } });
                }
            }
            return student;
        };

        for (const name of path1Students) {
            const s = await getStudent(name);
            if (s) {
                await prisma.student.update({ where: { id: s.id }, data: { halaqaId: path1.id } });
                assignedCount++;
            } else {
                missingStudents.push(name);
            }
        }

        return NextResponse.json({ 
            success: true, 
            message: `تم نقل ${assignedCount} طالب إلى ${path1Name} بنجاح!`,
            missing: missingStudents.length > 0 ? missingStudents : "لا يوجد نواقص، تم نقل الجميع!"
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
