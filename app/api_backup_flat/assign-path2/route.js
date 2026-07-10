import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        console.log("Starting Path 2 Assignment...");

        const path2Name = "المسار الثاني (عبدالله بن العباس)";
        const amer = await prisma.user.findFirst({ where: { username: 'Amer' } });

        if (!amer) {
            return NextResponse.json({ error: "الشيخ عامر غير موجود في النظام (username: Amer)" }, { status: 400 });
        }

        // Find or create Path 2
        let path2 = await prisma.halaqa.findFirst({ where: { name: path2Name } });
        if (!path2) {
            path2 = await prisma.halaqa.create({ data: { name: path2Name, teacherId: amer.id } });
        } else {
            await prisma.halaqa.update({ where: { id: path2.id }, data: { teacherId: amer.id } });
        }

        const path2Students = [
            "عادل نايف طه احمد دماري", "محمد عبدالله احمد باسودان", "يزن ماهر محمد العمودي", "أحمد طلال صالح التتر", 
            "عزام الغامدي", "محمد خضر حمدان عبدالله", "فهد القحطاني"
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

        for (const name of path2Students) {
            const s = await getStudent(name);
            if (s) {
                await prisma.student.update({ where: { id: s.id }, data: { halaqaId: path2.id } });
                assignedCount++;
            } else {
                missingStudents.push(name);
            }
        }

        return NextResponse.json({ 
            success: true, 
            message: `تم نقل ${assignedCount} طالب إلى ${path2Name} بنجاح!`,
            missing: missingStudents.length > 0 ? missingStudents : "لا يوجد نواقص، تم نقل الجميع!"
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
