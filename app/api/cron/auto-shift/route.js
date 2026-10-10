import { NextResponse } from 'next/server';

/**
 * (معطّل) الترحيل التلقائي للخطط.
 *
 * سابقاً كان هذا الـ CRON ينقل كل بنود الخطة غير المنجزة إلى اليوم التالي
 * (مثلاً خطة الأحد تنتقل للاثنين)، وهذا خاطئ:
 * - خطة كل يوم يجب أن تبقى في تاريخها الأصلي.
 * - إن لم تُنجز تظهر "لم يُسمّع"، وإن أُنجزت لاحقاً تظهر "متأخر" مع تاريخ الإنجاز الفعلي (actualDate).
 * - عدد الأيام المتأخرة يُحسب مباشرة من البنود الماضية غير المنجزة.
 *
 * أبقينا الـ endpoint حتى لا يفشل أي مُجدوِل خارجي ما زال يستدعيه، لكنه لا يعدّل أي بيانات.
 */
export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const secret = searchParams.get('secret');
    const expectedSecret = process.env.CRON_SECRET || 'quran-platform-secret-123';

    if (secret !== expectedSecret) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    return NextResponse.json({
        success: true,
        message: 'الترحيل التلقائي معطّل: خطة كل يوم تبقى في تاريخها الأصلي.',
        results: { studentsProcessed: 0, entriesShifted: 0 }
    });
}
