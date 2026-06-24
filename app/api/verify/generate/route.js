import { SignJWT } from 'jose';

const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'super-secret-key-for-quran-platform');

export async function POST(req) {
    try {
        const invoice = await req.json();
        
        // Ensure minimal payload is signed
        const payload = {
            id: invoice.id,
            mosque: invoice.mosqueName,
            plan: invoice.plan,
            amount: invoice.amount,
            date: invoice.date,
            dueDate: invoice.dueDate,
            status: invoice.status,
        };

        const jwt = await new SignJWT(payload)
            .setProtectedHeader({ alg: 'HS256' })
            .setIssuedAt()
            .setExpirationTime('1y')
            .sign(secret);
            
        return Response.json({ token: jwt });
    } catch (error) {
        return Response.json({ error: 'Failed to generate token' }, { status: 500 });
    }
}
