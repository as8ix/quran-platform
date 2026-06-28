const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log("Starting Migration Part 2...");

    // 1. Get Halqas
    const path1 = await prisma.halaqa.findFirst({ where: { name: { contains: 'حذيفة' } } });
    const path2 = await prisma.halaqa.findFirst({ where: { name: { contains: 'العباس' } } });
    const path3 = await prisma.halaqa.findFirst({ where: { name: { contains: 'أبي بن كعب' } } });

    // 2. Define Student Maps (New exact names)
    const path3Students = [
        "أحمد السعداوي",
        "عبدالله جمال عبداللطيف داود",
        "عثمان عبده عثمان شريف",
        "بسام ابراهيم عيد الجهني"
    ];

    const path2Students = [
        "ادل نايف طه احمد دماري",
        "محمد عبدالله احمد باسودان",
        "يزن ماهر محمد العمودي",
        "أحمد طلال صالح التتر"
    ];

    const path1Students = [
        "عبدالله حسن محمد الملحاني",
        "وسيم السيد",
        "أسامة هيثم صلاح الدين قصاب",
        "عبدالاله هاني محمد عبدالله باحيدره",
        "أحمد وسيم محمد غنية",
        "عبدالرحمن عبدالوهاب ابوعليان",
        "عمر هاني محمد عبدالله باحيدره",
        "يوسف محمد يحيى الجدره",
        "عبدالعزيز عادل صالح بلحمر",
        "محمد بدر الدين محمد الذمراني",
        "صالح حسن باطرفي",
        "رائد عبدالله زكريا حافظ",
        "خالد هيثم صلاح الدين قصاب",
        "أحمد طاهر",
        "عاصم عمرو صادق صدقة عبدالمنان",
        "أحمد عبدالمنعم",
        "عبدالرحمن محمد الفران",
        "بندر يوسف احمد الغامدي",
        "عمر هيثم صلاح الدين قصاب"
    ];

    const moveStudents = async (studentNames, targetHalaqaId) => {
        if (!targetHalaqaId) return;
        for (const name of studentNames) {
            const student = await prisma.student.findFirst({ where: { name } });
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

    console.log("Moving remaining Path 3 students...");
    await moveStudents(path3Students, path3?.id);

    console.log("Moving remaining Path 2 students...");
    await moveStudents(path2Students, path2?.id);

    console.log("Moving remaining Path 1 students...");
    await moveStudents(path1Students, path1?.id);

    // 3. Delete "الجامعيين"
    const universityHalaqa = await prisma.halaqa.findFirst({ where: { name: { contains: 'الجامعيين' } } });
    if (universityHalaqa) {
        const remaining = await prisma.student.findMany({ where: { halaqaId: universityHalaqa.id } });
        if (remaining.length > 0) {
            console.log(`WARNING: ${remaining.length} students remain in الجامعيين. Not deleting it just in case.`);
            console.log(remaining.map(s => s.name));
        } else {
            await prisma.halaqa.delete({ where: { id: universityHalaqa.id } });
            console.log("Deleted Halaqa الجامعيين successfully.");
        }
    }

    console.log("Migration Complete!");
}

main().catch(console.error).finally(() => process.exit(0));
