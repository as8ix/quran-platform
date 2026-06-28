const { PrismaClient } = require('@prisma/client');
const fs = require('fs');

const prisma = new PrismaClient();

async function main() {
    console.log("Starting Migration...");

    // 1. Create Teachers: سليمان التتر, عيسى عدي, and potentially حسن بابطين if not found
    const createTeacher = async (name, phone, username, password) => {
        let user = await prisma.user.findFirst({ where: { name } });
        if (!user) {
            user = await prisma.user.create({
                data: {
                    name,
                    username,
                    password,
                    role: 'TEACHER',
                    mosqueId: 1 // مسجد الحديقة is default (1)
                }
            });
            console.log(`Created teacher: ${name}`);
        } else {
            console.log(`Teacher already exists: ${name}`);
        }
        return user;
    };

    const suleiman = await createTeacher('سليمان التتر', '0500000001', 'suleiman', '123456');
    const issa = await createTeacher('عيسى عدي', '0500000002', 'issa', '123456');
    let hasan = await prisma.user.findFirst({ where: { name: { contains: 'حسن بابطين' } } });
    if (!hasan) {
        hasan = await createTeacher('حسن بابطين', '0500000003', 'hasan', '123456');
    }

    const hamza = await prisma.user.findFirst({ where: { name: { contains: 'حمزة جبريل' } } });
    const amer = await prisma.user.findFirst({ where: { name: { contains: 'عامر الحرازي' } } });
    const haroun = await prisma.user.findFirst({ where: { name: { contains: 'هارون' } } });

    // 2. Halqas setup
    // المسار الاول : ( حذيفة بن اليمان)
    let path1 = await prisma.halaqa.findFirst({ where: { name: { contains: 'حذيفة' } } });
    if (!path1) {
        path1 = await prisma.halaqa.create({ data: { name: 'المسار الأول (حذيفة بن اليمان)', teacherId: hamza.id } });
    } else {
        await prisma.halaqa.update({ where: { id: path1.id }, data: { teacherId: hamza.id } });
    }
    // Assistants for Path 1: سليمان التتر, عيسى عدي
    await prisma.halaqa.update({
        where: { id: path1.id },
        data: {
            assistants: {
                connect: [{ id: suleiman.id }, { id: issa.id }]
            }
        }
    });

    // المسار الثاني : ( عبدالله بن العباس)
    let path2 = await prisma.halaqa.findFirst({ where: { name: { contains: 'العباس' } } });
    if (!path2) {
        path2 = await prisma.halaqa.create({ data: { name: 'المسار الثاني (عبدالله بن العباس)', teacherId: amer.id } });
    } else {
        await prisma.halaqa.update({ where: { id: path2.id }, data: { teacherId: amer.id } });
    }
    
    // المسار الثالث : (أبي بن كعب)
    let path3 = await prisma.halaqa.findFirst({ where: { name: { contains: 'أُبَيّ بن كعب' } } });
    if (!path3) {
        path3 = await prisma.halaqa.findFirst({ where: { name: { contains: 'كعب' } } });
    }
    if (path3) {
        await prisma.halaqa.update({ where: { id: path3.id }, data: { name: 'المسار الثالث (أبي بن كعب)', teacherId: haroun.id } });
    }
    // Assistants for Path 3: حسن بابطين
    if (path3 && hasan) {
        await prisma.halaqa.update({
            where: { id: path3.id },
            data: { assistants: { connect: [{ id: hasan.id }] } }
        });
    }

    // 3. Backup and Delete "الجامعيين"
    const universityHalaqa = await prisma.halaqa.findFirst({ where: { name: { contains: 'الجامعيين' } } });
    if (universityHalaqa) {
        const uniStudents = await prisma.student.findMany({ where: { halaqaId: universityHalaqa.id } });
        fs.writeFileSync('university_students_backup.json', JSON.stringify(uniStudents, null, 2));
        console.log(`Backed up ${uniStudents.length} students from الجامعيين`);
        // We do NOT delete it yet, we just move students first!
    }

    // 4. Move Students
    const path3Students = [
        "نائل", "احمد السعداوي", "الوليد المهيف", "عبدالله جمال داود", "عثمان الشريف", "فواز احمد", "بسام الجهني"
    ];
    const path2Students = [
        "عادل دماري", "محمد باسودان", "عزام الغامدي", "يزن العمودي", "محمد خضر", "احمد التتر", "فهد القحطاني"
    ];
    const path1Students = [
        "عمر عيسى", "عبدالله ملحاني", "اسماعيل حسن", "وسيم سيد", "اسامه قصاب", "محمد الريس", "عبدالاله باحيدره", 
        "محمد زكي", "احمد وسيم", "خليل زكي", "عبدالرحمن ابوعليان", "عمر باحيدره", "يوسف الجدرة", "عبدالعزيز بلحمر",
        "محمد ذمراني", "صالح باطرفي", "رائد حافظ", "خالد قصاب", "احمد طاهر", "محمد حسين", "عبدالملك جمال", 
        "عاصم عبدالمنان", "زاهر", "عبدالله فهد بن غانم", "مبارك", "احمد عبدالمنعم", "عبدالرحمن فران", "بندر الغامدي", "عمر قصاب"
    ];

    const moveStudents = async (studentNames, targetHalaqaId) => {
        for (const name of studentNames) {
            const student = await prisma.student.findFirst({ where: { name: { contains: name } } });
            if (student) {
                await prisma.student.update({
                    where: { id: student.id },
                    data: { halaqaId: targetHalaqaId }
                });
                console.log(`Moved ${student.name} to Halaqa ${targetHalaqaId}`);
            } else {
                console.log(`WARNING: Student NOT FOUND -> ${name}`);
            }
        }
    };

    console.log("Moving Path 3 students...");
    await moveStudents(path3Students, path3.id);

    console.log("Moving Path 2 students...");
    await moveStudents(path2Students, path2.id);

    console.log("Moving Path 1 students...");
    await moveStudents(path1Students, path1.id);

    // Now delete الجامعيين
    if (universityHalaqa) {
        // Find if any students remain in الجامعيين
        const remaining = await prisma.student.findMany({ where: { halaqaId: universityHalaqa.id } });
        if (remaining.length > 0) {
            console.log(`WARNING: ${remaining.length} students remain in الجامعيين. Not deleting it just in case.`);
        } else {
            await prisma.halaqa.delete({ where: { id: universityHalaqa.id } });
            console.log("Deleted Halaqa الجامعيين successfully.");
        }
    }

    console.log("Migration Complete!");
}

main().catch(console.error).finally(() => process.exit(0));
