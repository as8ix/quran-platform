import { PrismaClient } from '@prisma/client';
import { headers } from 'next/headers';
import { cache } from 'react';

const globalForPrisma = global;

// ✅ KEY FIX: cache() memoizes per-request in Next.js App Router.
// headers() is now called ONCE per HTTP request, not once per Prisma query.
// Old behavior: 7 queries = 7 async headers() calls
// New behavior: 7 queries = 1 async headers() call (cached)
const getRequestContext = cache(async () => {
    try {
        const headersList = await headers();
        return {
            role:     headersList.get('x-user-role'),
            mosqueId: headersList.get('x-mosque-id'),
        };
    } catch {
        // Outside a request context (build time, scripts, etc.)
        return { role: null, mosqueId: null };
    }
});

const globalModels = ['Mosque', 'Subscription', 'Invoice'];
const writeOps     = ['create', 'createMany'];
const readWriteOps = ['findUnique', 'findFirst', 'findMany', 'count', 'update', 'updateMany', 'delete', 'deleteMany'];

const createPrismaClient = () => {
    const client = new PrismaClient({ log: ['error', 'warn'] });

    return client.$extends({
        query: {
            $allModels: {
                async $allOperations({ model, operation, args, query }) {
                    const { role, mosqueId } = await getRequestContext();

                    if (mosqueId && role !== 'DEVELOPER' && !globalModels.includes(model)) {
                        const parsedMosqueId = parseInt(mosqueId);
                        args = args || {};

                        if (readWriteOps.includes(operation)) {
                            args.where = { ...args.where, mosqueId: parsedMosqueId };
                        } else if (writeOps.includes(operation)) {
                            const injectMosque = (d) => {
                                if (model === 'Family') {
                                    return { ...d, mosque: { connect: { id: parsedMosqueId } } };
                                }
                                return { ...d, mosqueId: parsedMosqueId };
                            };
                            if (Array.isArray(args.data)) {
                                args.data = args.data.map(injectMosque);
                            } else if (args.data) {
                                if (model === 'Family') {
                                    args.data.mosque = { connect: { id: parsedMosqueId } };
                                } else {
                                    args.data.mosqueId = parsedMosqueId;
                                }
                            }
                        }
                    }

                    return query(args);
                }
            }
        }
    });
};

export const prisma = (process.env.NODE_ENV === 'production') 
    ? (globalForPrisma.prisma || createPrismaClient()) 
    : createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prisma;
} else {
    globalForPrisma.prisma = globalForPrisma.prisma || prisma;
}

