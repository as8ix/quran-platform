require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    const username = 'Ashir';
    const rawPassword = '!Abdalla6691628';
    const name = 'المطور عبدالله';
    const role = 'DEVELOPER';

    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    const existingUser = await prisma.user.findUnique({
        where: { username }
    });

    if (existingUser) {
        await prisma.user.update({
            where: { username },
            data: {
                password: hashedPassword,
                name: name,
                role: role
            }
        });
        console.log(`User ${username} updated successfully to DEVELOPER!`);
    } else {
        await prisma.user.create({
            data: {
                username,
                password: hashedPassword,
                name,
                role
            }
        });
        console.log(`User ${username} created successfully as DEVELOPER!`);
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
