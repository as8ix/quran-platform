import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        console.log("Starting Extra Path 3 Assignment...");

        const path3Name = "المسار الثالث (أبي بن كعب)";
        const haroun = await prisma.user.findFirst({ where: { username: 'Haron' } });

        if (!haroun) {
            return NextResponse.json({ error: "الشيخ هارون غير موجود في النظام (username: Haron)" }, { status: 400 });
        }

        // Find Path 3
        let path3 = await prisma.halaqa.findFirst({ where: { name: path3Name } });
        if (!path3) {
            path3 = await prisma.halaqa.create({ data: { name: path3Name, teacherId: haroun.id } });
        }

        const extraStudents = [
            "عبدالله عبدالعزيز أشير", 
            "عبدالغني محمد كسحة", 
            "عيسى عدي", 
            "سليمان التتر", 
            "عبدالله صالح"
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

        for (const name of extraStudents) {
            const s = await getStudent(name);
            if (s) {
                await prisma.student.update({ where: { id: s.id }, data: { halaqaId: path3.id } });
                assignedCount++;
            } else {
                missingStudents.push(name);
            }
        }

        return NextResponse.json({ 
            success: true, 
            message: `تم نقل ${assignedCount} طلاب إضافيين إلى ${path3Name} بنجاح!`,
            missing: missingStudents.length > 0 ? missingStudents : "لا يوجد نواقص، تم نقل الجميع!"
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
