// lib/subscription.js - محرك إدارة الاشتراكات والتحقق من الصلاحيات والحدود

export const SUBSCRIPTION_PLANS = {
  BASIC: {
    id: 'BASIC',
    name: 'الأساسية',
    monthlyPrice: 150,
    yearlyPrice: 1500,
    maxHalaqat: 1,
    maxStudents: 30,
    allowsStudentLogin: false,
    allowsSupervisorAccount: false,
    allowsPoints: false,
    allowsAutoPoints: false,
    allowsNfc: false,
    allowsExams: false,
    allowsQuranicDays: false,
    allowsKhayrukumCertificates: false,
    allowsSurveys: false,
    allowsExcelExport: false,
    allowsQuranicPlans: true, // الخطط القرآنية للجميع
  },
  ADVANCED: {
    id: 'ADVANCED',
    name: 'المتقدمة',
    monthlyPrice: 300,
    yearlyPrice: 3000,
    maxHalaqat: 5,
    maxStudents: 150,
    allowsStudentLogin: true,
    allowsSupervisorAccount: true,
    allowsPoints: true,
    allowsAutoPoints: true,
    allowsNfc: true,
    allowsExams: false,
    allowsQuranicDays: false,
    allowsKhayrukumCertificates: false,
    allowsSurveys: false,
    allowsExcelExport: true,
    allowsQuranicPlans: true,
  },
  PRO: {
    id: 'PRO',
    name: 'الاحترافية',
    monthlyPrice: 600,
    yearlyPrice: 6000,
    maxHalaqat: Infinity,
    maxStudents: Infinity,
    allowsStudentLogin: true,
    allowsSupervisorAccount: true,
    allowsPoints: true,
    allowsAutoPoints: true,
    allowsNfc: true,
    allowsExams: true,
    allowsQuranicDays: true,
    allowsKhayrukumCertificates: true,
    allowsSurveys: true,
    allowsExcelExport: true,
    allowsQuranicPlans: true,
  },
};

/**
 * الحصول على اشتراك المسجد وميزاته
 * ملاحظة: الجامع الرئيسي الافتراضي (id: 1) جامع الحديقة يكون دائماً على الباقة الاحترافية PRO لضمان عدم توقف أي بيانات
 */
export async function getMosqueSubscription(prisma, mosqueId = 1) {
  const mId = Number(mosqueId) || 1;

  try {
    const sub = await prisma.subscription.findUnique({
      where: { mosqueId: mId },
    });

    if (sub) {
      const now = new Date();
      const isExpired = sub.status === 'EXPIRED' || (sub.endDate && new Date(sub.endDate) < now);
      const planKey = (sub.plan || 'BASIC').toUpperCase();
      const planDetails = SUBSCRIPTION_PLANS[planKey] || SUBSCRIPTION_PLANS.BASIC;

      return {
        ...sub,
        planDetails,
        isExpired,
        isPro: planKey === 'PRO',
      };
    }

    // إذا لم يوجد سجل اشتراك بعد في قاعدة البيانات:
    // الجامع الأساسي (id: 1) جامع الحديقة يكون افتراضياً على الباقة الاحترافية
    if (mId === 1) {
      return {
        mosqueId: 1,
        plan: 'PRO',
        status: 'ACTIVE',
        billingCycle: 'YEARLY',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2099-12-31'),
        planDetails: SUBSCRIPTION_PLANS.PRO,
        isExpired: false,
        isPro: true,
      };
    }

    // للمساجد الأخرى: تجربة 14 يوماً للباقة المتقدمة
    return {
      mosqueId: mId,
      plan: 'ADVANCED',
      status: 'TRIAL',
      billingCycle: 'MONTHLY',
      startDate: new Date(),
      endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      planDetails: SUBSCRIPTION_PLANS.ADVANCED,
      isExpired: false,
      isPro: false,
    };
  } catch (error) {
    console.error('Error in getMosqueSubscription:', error);
    return {
      mosqueId: mId,
      plan: 'PRO',
      status: 'ACTIVE',
      planDetails: SUBSCRIPTION_PLANS.PRO,
      isExpired: false,
      isPro: true,
    };
  }
}

/**
 * فحص هل ميزة معينة متاحة للمسجد
 */
export async function canAccessFeature(prisma, mosqueId, featureKey) {
  const sub = await getMosqueSubscription(prisma, mosqueId);
  if (sub.isPro) return true;
  if (sub.isExpired) return false;
  return Boolean(sub.planDetails?.[featureKey]);
}

/**
 * فحص حدود سعة المسجد (عدد الحلقات أو عدد الطلاب)
 */
export async function checkMosqueQuota(prisma, mosqueId, type = 'halaqat') {
  const sub = await getMosqueSubscription(prisma, mosqueId);
  const mId = Number(mosqueId) || 1;

  if (sub.isPro) {
    return { allowed: true, current: 0, max: Infinity, remaining: Infinity };
  }

  if (type === 'halaqat') {
    const count = await prisma.halaqa.count({ where: { mosqueId: mId } });
    const max = sub.planDetails.maxHalaqat;
    return {
      allowed: count < max,
      current: count,
      max,
      remaining: Math.max(0, max - count),
      planName: sub.planDetails.name,
    };
  }

  if (type === 'students') {
    const count = await prisma.student.count({ where: { mosqueId: mId } });
    const max = sub.planDetails.maxStudents;
    return {
      allowed: count < max,
      current: count,
      max,
      remaining: Math.max(0, max - count),
      planName: sub.planDetails.name,
    };
  }

  return { allowed: true };
}
