import { NextResponse } from 'next/server';

const WA_SERVER = process.env.WA_SERVER_URL || 'http://localhost:3001';

export async function GET() {
    try {
        const res = await fetch(`${WA_SERVER}/status`);
        const data = await res.json();
        return NextResponse.json(data);
    } catch (error) {
        // WA server not running
        return NextResponse.json({ status: 'DISCONNECTED', qr: null, serverOffline: true });
    }
}
