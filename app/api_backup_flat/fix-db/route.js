import { prisma } from '@/app/lib/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
    const results = [];
    try {
        // Try adding avatar to User
        try {
            await prisma.$executeRawUnsafe(`ALTER TABLE "User" ADD COLUMN "avatar" TEXT;`);
            results.push("Added avatar to User table");
        } catch (e) {
            results.push(`User table avatar check: ${e.message}`);
        }

        // Try adding avatar to Student
        try {
            await prisma.$executeRawUnsafe(`ALTER TABLE "Student" ADD COLUMN "avatar" TEXT;`);
            results.push("Added avatar to Student table");
        } catch (e) {
            results.push(`Student table avatar check: ${e.message}`);
        }

        return NextResponse.json({ success: true, details: results });
    } catch (error) {
        return NextResponse.json({ error: error.message, details: results }, { status: 500 });
    }
}
