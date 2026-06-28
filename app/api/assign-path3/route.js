import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        console.log("Starting Path 3 Assignment...");

        const path3Name = "المسار الثالث (أبي بن كعب)";
        const haroun = await prisma.user.findFirst({ where: { username: 'haroun' } });

        if (!haroun) {
            return NextResponse.json({ error: "الشيخ هارون غير موجود في النظام (username: haroun)" }, { status: 400 });
        }

        // Find or create Path 3
        let path3 = await prisma.halaqa.findFirst({ where: { name: path3Name } });
        if (!path3) {
            path3 = await prisma.halaqa.create({ data: { name: path3Name, teacherId: haroun.id } });
        } else {
            await prisma.halaqa.update({ where: { id: path3.id }, data: { teacherId: haroun.id } });
        }

        const path3Students = [
            "أحمد السعداوي", "عبدالله جمال عبداللطيف داود", "عثمان عبده عثمان شريف", "بسام ابراهيم عيد الجهني", 
            "نائل أشرف فوزي العناني", "الوليد المهيف", "فواز احمد محمد محنبي", "نور الدين محمود الديب"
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

        for (const name of path3Students) {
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
            message: `تم نقل ${assignedCount} طالب إلى ${path3Name} بنجاح!`,
            missing: missingStudents.length > 0 ? missingStudents : "لا يوجد نواقص، تم نقل الجميع!"
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
