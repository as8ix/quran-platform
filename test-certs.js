const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const certs = await prisma.khayrukumCertificate.findMany({
        distinct: ['type'],
        select: { type: true }
    });
    console.log(certs);
}
main().catch(console.error).finally(() => prisma.$disconnect());
