import { PrismaClient } from '@prisma/client';
import { headers } from 'next/headers';

const globalForPrisma = global;

const createPrismaClient = () => {
    const client = new PrismaClient({ log: ['error', 'warn'] });

    return client.$extends({
        query: {
            $allModels: {
                async $allOperations({ model, operation, args, query }) {
                    try {
                        // Try to extract context if we are in a Next.js request lifecycle
                        const headersList = await headers();
                        const role = headersList.get('x-user-role');
                        const mosqueId = headersList.get('x-mosque-id');

                        // Global models that are not scoped to a mosque
                        const globalModels = ['Mosque', 'Subscription', 'Invoice'];

                        if (mosqueId && role !== 'DEVELOPER' && !globalModels.includes(model)) {
                            const parsedMosqueId = parseInt(mosqueId);
                            args = args || {};

                            if (['findUnique', 'findFirst', 'findMany', 'count', 'update', 'updateMany', 'delete', 'deleteMany'].includes(operation)) {
                                args.where = { ...args.where, mosqueId: parsedMosqueId };
                            } else if (['create', 'createMany'].includes(operation)) {
                                if (Array.isArray(args.data)) {
                                    args.data = args.data.map(d => ({ ...d, mosqueId: parsedMosqueId }));
                                } else if (args.data) {
                                    if (operation === 'create') {
                                        args.data.mosque = { connect: { id: parsedMosqueId } };
                                    } else {
                                        args.data.mosqueId = parsedMosqueId;
                                    }
                                }
                            }
                        }
                    } catch (err) {
                        // Execution is outside a Request context (e.g., build time, scripts, etc.), safely ignore
                    }

                    return query(args);
                }
            }
        }
    });
};

export const prisma = globalForPrisma.prisma || createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prisma;
}
