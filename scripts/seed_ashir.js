const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  let student = await prisma.student.findFirst({
    where: { username: 'ashir' }
  });

  if (student) {
    const today = new Date();
    today.setHours(0,0,0,0);
    
    const delAttendance = await prisma.attendance.deleteMany({
      where: { 
        studentId: student.id, 
        date: { gte: today } 
      }
    });
    
    const delSession = await prisma.session.deleteMany({
      where: { 
        studentId: student.id, 
        date: { gte: today } 
      }
    });
    
    console.log("Deleted " + delAttendance.count + " attendance records and " + delSession.count + " session records for ashir.");
  } else {
    console.log("Student not found");
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
