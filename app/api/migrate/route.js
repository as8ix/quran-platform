import { NextResponse } from 'next/server';
import { exec } from 'child_process';
import util from 'util';

const execPromise = util.promisify(exec);

export const dynamic = 'force-dynamic';

export async function GET(request) {
    // Only allow manual trigger via a secret query param to prevent abuse
    const { searchParams } = new URL(request.url);
    const secret = searchParams.get('secret');
    
    if (secret !== 'mueen_migrate_123') {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const { stdout, stderr } = await execPromise('npx prisma db push --accept-data-loss');
        return NextResponse.json({ success: true, stdout, stderr });
    } catch (error) {
        return NextResponse.json({ success: false, error: error.message, stdout: error.stdout, stderr: error.stderr }, { status: 500 });
    }
}
