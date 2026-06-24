const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const teachers = await prisma.user.findMany({
    include: {
      teacherHalaqas: {
        include: {
          students: true
        }
      }
    }
  });
  
  const matchedTeachers = teachers.filter(t => t.name.includes('أشير') || t.name.includes('عبدالعزيز') || t.name.includes('عبدالله'));
  
  if (matchedTeachers.length > 0) {
     console.log(`Found ${matchedTeachers.length} matches:`);
     matchedTeachers.forEach(teacher => {
         console.log("----");
         console.log("ID:", teacher.id);
         console.log("Name:", teacher.name);
         console.log("Username:", teacher.username);
         console.log("Role:", teacher.role);
         console.log("Halaqas Count:", teacher.teacherHalaqas?.length);
         teacher.teacherHalaqas?.forEach(h => {
            console.log(`- Halaqa: ${h.name} (Students: ${h.students?.length})`);
         });
     });
  } else {
     console.log("Teacher not found");
  }
}

main().finally(() => prisma.$disconnect());
