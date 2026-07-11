const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
    datasources: {
        db: {
            url: "postgres://postgres:uqPyZMahLD7KoOLqf2gPPjV5mBdpf08PXefSV13X3E80y1D43pLOdOAoMqwvE6zI@91.99.129.212:5432/postgres"
        }
    }
});

async function main() {
    console.log("Fetching data from the production database...");
    
    // Get past 90 days date
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const students = await prisma.student.findMany({
        select: {
            id: true,
            name: true,
            attendance: {
                where: {
                    date: { gte: ninetyDaysAgo }
                },
                select: {
                    status: true,
                    date: true
                }
            },
            sessions: {
                where: {
                    date: { gte: ninetyDaysAgo }
                },
                select: {
                    date: true
                }
            }
        }
    });

    console.log(`Found ${students.length} students. Calculating streaks...`);

    const studentsWithStreak = [];

    for (const student of students) {
        const attendanceLog = student.attendance;
        const sessions = student.sessions;

        if (!attendanceLog || !sessions) continue;

        const attendedDates = attendanceLog
            .filter(a => a.status === 'حاضر')
            .map(a => new Date(a.date).toDateString());

        const sessionDates = sessions
            .map(s => new Date(s.date).toDateString());

        const validDates = [...new Set(attendedDates.filter(d => sessionDates.includes(d)))]
            .sort((a, b) => new Date(b) - new Date(a));

        if (validDates.length === 0) continue;

        let streak = 0;
        let today = new Date();
        today.setHours(0, 0, 0, 0);

        let currentDate = new Date(today);

        for (let i = 0; i < 90; i++) {
            let dateStr = currentDate.toDateString();
            let dayOfWeek = currentDate.getDay();
            // Weekends: Thursday (4), Friday (5), Saturday (6)
            let isWeekend = dayOfWeek === 4 || dayOfWeek === 5 || dayOfWeek === 6;

            if (validDates.includes(dateStr)) {
                streak++;
            } else if (!isWeekend) {
                if (i !== 0) {
                    break;
                }
            }
            currentDate.setDate(currentDate.getDate() - 1);
        }

        if (streak >= 3) {
            studentsWithStreak.push({
                id: student.id,
                name: student.name,
                streak: streak
            });
        }
    }

    studentsWithStreak.sort((a, b) => b.streak - a.streak);

    console.log(`\nFound ${studentsWithStreak.length} students with active Mowazaba flame (streak >= 3):`);
    console.table(studentsWithStreak);

}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
