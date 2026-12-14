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

const globalModels = [
    'Mosque',
    'Subscription',
    'Invoice',
    'StudentStamp',
    'QuranExamQuestion',
    'QuranExamError',
    'QuranExamBranch',
    'SelfRecordingConfig',
    'RecitationQueueConfig',
    'RecitationQueueEntry'
];
const writeOps     = ['create', 'createMany'];
const whereOps     = ['findFirst', 'findMany', 'count', 'updateMany', 'deleteMany'];
const whereUniqueOps = ['findUnique', 'update', 'delete'];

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

                        if (whereOps.includes(operation)) {
                            args.where = { ...args.where, mosqueId: parsedMosqueId };
                        } else if (writeOps.includes(operation)) {
                            const injectMosque = (d, isCreateMany = false) => {
                                // Skip if mosque is already set (via relation or scalar)
                                if (d.mosque || d.mosqueId !== undefined) return d;
                                if (isCreateMany) {
                                    return { ...d, mosqueId: parsedMosqueId };
                                }
                                
                                // Determine if we should use checked (mosque: {connect}) or unchecked (mosqueId) input.
                                // If the payload contains any nested relational operations (like connect, create), it's a Checked input.
                                // Otherwise, Prisma infers Unchecked input (which is required when passing scalar foreign keys like studentId).
                                const hasNestedRelation = Object.values(d).some(val => 
                                    val !== null && 
                                    typeof val === 'object' && 
                                    !Array.isArray(val) && 
                                    (val.connect || val.create || val.connectOrCreate || val.set || val.update)
                                );

                                if (hasNestedRelation) {
                                    return { ...d, mosque: { connect: { id: parsedMosqueId } } };
                                } else {
                                    return { ...d, mosqueId: parsedMosqueId };
                                }
                            };

                            if (Array.isArray(args.data) || operation === 'createMany') {
                                // For createMany, args.data might be an array or a single object, but we must use isCreateMany = true
                                if (Array.isArray(args.data)) {
                                    args.data = args.data.map(item => injectMosque(item, true));
                                } else if (args.data) {
                                    args.data = injectMosque(args.data, true);
                                }
                            } else if (args.data) {
                                args.data = injectMosque(args.data, false);
                            }
                        }
                    }

                    return query(args);
                }
            }
        }
    });
};

export const prisma = globalForPrisma.prisma3 || createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma3 = prisma;
}
