import { NextResponse } from 'next/server';

const WA_SERVER = process.env.WA_SERVER_URL || 'http://localhost:3001';

export async function POST() {
    try {
        const res = await fetch(`${WA_SERVER}/connect`, { method: 'POST' });
        const data = await res.json();
        return NextResponse.json(data);
    } catch (error) {
        return NextResponse.json({ 
            error: 'خادم الواتساب غير مشغّل. قم بتشغيل: node scripts/whatsapp-server.mjs' 
        }, { status: 503 });
    }
}
