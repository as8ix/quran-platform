import { jwtVerify } from 'jose';

const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'super-secret-key-for-quran-platform');

export async function POST(req) {
    try {
        const { token, invoiceId } = await req.json();
        
        if (!token || !invoiceId) {
            return Response.json({ error: 'بيانات مفقودة' }, { status: 400 });
        }

        const { payload } = await jwtVerify(token, secret);
        
        if (payload.id !== invoiceId) {
            return Response.json({ error: 'بيانات الفاتورة غير متطابقة مع الرمز.' }, { status: 400 });
        }
        
        return Response.json({ data: payload });
    } catch (e) {
        return Response.json({ error: 'الرمز غير صالح أو منتهي الصلاحية.' }, { status: 400 });
    }
}
