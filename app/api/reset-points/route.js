import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request) {
    try {
        // حذف جميع النقاط لجميع الطلاب والأسر في المنصة (تصفير كامل)
        await prisma.point.deleteMany({});
        
        return NextResponse.json({ success: true, message: "تم تصفير جميع النقاط في المنصة بنجاح!" });
    } catch (error) {
        console.error("Error resetting points:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
