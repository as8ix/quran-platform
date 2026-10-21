import Link from 'next/link';
import { prisma } from '@/app/lib/prisma';
import ScrollRevealInit from '@/app/components/ScrollRevealInit';
import AnimatedCounter from '@/app/components/AnimatedCounter';
import LandingNavLinks from '@/app/components/LandingNavLinks';
import ThemeToggleBtn from '@/app/components/ThemeToggleBtn';

export const revalidate = 3600; // إحصائيات الصفحة الرئيسية تُحدَّث كل ساعة

const WHATSAPP_NUMBER = '966509762389';

export default async function LandingPage() {
  const [studentsCount, teachersCount, halaqatCount, totalJuzAgg] = await Promise.all([
    prisma.student.count(),
    prisma.user.count({ where: { role: 'TEACHER' } }),
    prisma.halaqa.count(),
    prisma.student.aggregate({ _sum: { juzCount: true } })
  ]);

  const stats = {
    studentsCount,
    teachersCount,
    halaqatCount,
    totalJuz: totalJuzAgg._sum.juzCount || 0
  };

  const features = [
    {
      icon: '📊',
      title: 'تتبع الحفظ والمراجعة',
      description: 'سجل يومي شامل لكل طالب يتضمن الحفظ الجديد والمراجعة مع تقييم دقيق من المعلم'
    },
    {
      icon: '👥',
      title: 'إدارة الحلقات والطلاب',
      description: 'نظام متكامل لإدارة الحلقات والمعلمين والطلاب بكل سهولة وفعالية'
    },
    {
      icon: '📈',
      title: 'تقارير وإحصائيات تفصيلية',
      description: 'رسوم بيانية تفاعلية توضح تقدم الطالب ومستوى الأداء بشكل مرئي'
    },
    {
      icon: '🏆',
      title: 'الأيام القرآنية والمسابقات',
      description: 'تنظيم فعاليات ومسابقات قرآنية لتحفيز الطلاب وتشجيعهم على المنافسة الإيجابية'
    }
  ];

  const pricingPlans = [
    {
      name: 'الأساسية',
      price: '150',
      period: 'شهرياً',
      yearlyPrice: '1,500',
      color: 'from-slate-600 to-slate-700',
      borderColor: 'border-slate-200 dark:border-slate-700',
      bgCard: 'bg-white dark:bg-slate-900',
      features: [
        'حلقة واحدة',
        'حتى 30 طالب',
        'تسجيل الحفظ والمراجعة',
        'تقارير أساسية',
        'لوحة تحكم المعلم',
        'دعم فني عبر الواتساب',
      ],
      notIncluded: ['إشعارات WhatsApp', 'نظام النقاط', 'الأيام القرآنية'],
      badge: null,
      whatsappMsg: 'السلام عليكم، أرغب في الاشتراك في الباقة الأساسية لمنصة مُعِين (150 ر.س/شهر)',
    },
    {
      name: 'المتقدمة',
      price: '400',
      period: 'شهرياً',
      yearlyPrice: '4,000',
      color: 'from-emerald-600 to-teal-600',
      borderColor: 'border-emerald-300 dark:border-emerald-700',
      bgCard: 'bg-emerald-50/50 dark:bg-emerald-950/30',
      features: [
        'حتى 5 حلقات',
        'حتى 150 طالب',
        'جميع ميزات الأساسية',
        'إشعارات WhatsApp تلقائية',
        'تقارير متقدمة + تصدير Excel',
        'نظام النقاط التحفيزي',
        'لوحة المشرف الكاملة',
      ],
      notIncluded: ['الأيام القرآنية'],
      badge: null,
      whatsappMsg: 'السلام عليكم، أرغب في الاشتراك في الباقة المتقدمة لمنصة مُعِين (400 ر.س/شهر)',
    },
    {
      name: 'الاحترافية',
      price: '800',
      period: 'شهرياً',
      yearlyPrice: '8,000',
      color: 'from-amber-500 to-orange-600',
      borderColor: 'border-amber-300 dark:border-amber-700',
      bgCard: 'bg-amber-50/30 dark:bg-amber-950/20',
      features: [
        'حلقات غير محدودة',
        'طلاب غير محدودين',
        'جميع ميزات المتقدمة',
        'الأيام القرآنية والمسابقات',
        'شهادات خيركم',
        'تقارير PDF + Excel مخصصة',
        'دعم أولوية',
      ],
      notIncluded: [],
      badge: '👑 الأكمل',
      whatsappMsg: 'السلام عليكم، أرغب في الاشتراك في الباقة الاحترافية لمنصة مُعِين (800 ر.س/شهر)',
    },
  ];

  const missionPoints = [
    {
      icon: '🕌',
      title: 'خدمة كتاب الله',
      description: 'تسخير التقنية الحديثة لخدمة حلقات تحفيظ القرآن الكريم وتسهيل عمل المعلمين والمشرفين'
    },
    {
      icon: '📱',
      title: 'رقمنة التعليم القرآني',
      description: 'تحويل العمليات اليدوية إلى نظام رقمي متكامل يوفر الوقت والجهد ويرفع مستوى الدقة'
    },
    {
      icon: '🌍',
      title: 'الوصول للجميع',
      description: 'منصة سهلة الاستخدام متاحة من أي جهاز، لكل حلقة تحفيظ في أي مكان بالعالم'
    },
  ];

  return (
    <div id="landing-page-root" className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-white transition-colors duration-300 relative" suppressHydrationWarning>
      <ScrollRevealInit />
      {/* Islamic Background Pattern Overlay */}
      <div 
        className="fixed inset-0 pointer-events-none z-0 islamic-bg-pattern" 
        aria-hidden="true"
      />
      {/* Navbar */}
      <nav className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <img src="/logo.svg" alt="شعار منصة مُعِين" className="w-10 h-10 object-contain inline-block dark:hidden" />
            <img src="/logo-dark.png" alt="شعار منصة مُعِين" className="w-10 h-10 object-contain hidden dark:inline-block" />
            <span className="font-amiri text-2xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
              منصة مُعِين
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <ThemeToggleBtn />
            <LandingNavLinks />
            <Link
              href="/login"
              className="px-5 sm:px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl font-bold hover:shadow-lg hover:shadow-emerald-200 dark:hover:shadow-none transition-all duration-300 transform hover:-translate-y-0.5 text-sm sm:text-base"
            >
              تسجيل الدخول
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-20 md:py-32 reveal">
        {/* Background Decorations */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute w-96 h-96 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-full opacity-10 dark:opacity-5 blur-3xl -top-48 -right-48 animate-float"></div>
          <div className="absolute w-80 h-80 bg-gradient-to-br from-blue-400 to-cyan-500 rounded-full opacity-10 dark:opacity-5 blur-3xl -bottom-40 -left-40 animate-float" style={{ animationDelay: '-3s' }}></div>
        </div>

        <div className="max-w-7xl mx-auto px-6 text-center relative z-10">
          <div className="inline-block mb-6 px-6 py-2 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded-full text-sm font-bold">
            منصتكم المتكاملة لحفظ كتاب الله
          </div>

          <h1 className="font-amiri text-5xl md:text-7xl font-black text-slate-800 dark:text-white mb-6 leading-tight">
            نحو حفظ متقن
            <br />
            <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 bg-clip-text text-transparent">
              وإنجاز مستمر
            </span>
          </h1>

          <p className="text-xl md:text-2xl text-slate-600 dark:text-slate-400 mb-10 max-w-3xl mx-auto leading-relaxed">
            منصة شاملة لإدارة حلقات تحفيظ القرآن الكريم مع أدوات متقدمة لتتبع التقدم والإحصائيات
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Link
              href="#pricing"
              className="px-8 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl font-bold text-lg hover:shadow-2xl hover:shadow-emerald-200 dark:hover:shadow-none transition-all duration-300 transform hover:-translate-y-1 flex items-center gap-2"
            >
              <span>اشترك الآن</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <Link
              href="/login"
              className="px-8 py-4 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 rounded-2xl font-bold text-lg border-2 border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-600 transition-all duration-300 transform hover:-translate-y-1 flex items-center gap-2"
            >
              <span>تسجيل الدخول</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm reveal">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 rounded-3xl p-8 text-center shadow-lg border border-blue-200 dark:border-blue-900/30 hover:shadow-2xl hover:shadow-blue-100 dark:hover:shadow-none transition-all duration-300 transform hover:-translate-y-1">
                  <div className="text-5xl font-black text-blue-600 dark:text-blue-400 mb-2">
                    <AnimatedCounter value={stats?.studentsCount || 0} />
                  </div>
                  <div className="text-blue-700 dark:text-blue-300 font-bold">طالب</div>
                </div>

                <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-900/20 dark:to-emerald-800/20 rounded-3xl p-8 text-center shadow-lg border border-emerald-200 dark:border-emerald-900/30 hover:shadow-2xl hover:shadow-emerald-100 dark:hover:shadow-none transition-all duration-300 transform hover:-translate-y-1">
                  <div className="text-5xl font-black text-emerald-600 dark:text-emerald-400 mb-2">
                    <AnimatedCounter value={stats?.teachersCount || 0} />
                  </div>
                  <div className="text-emerald-700 dark:text-emerald-300 font-bold">معلم</div>
                </div>

                <div className="bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-900/20 dark:to-amber-800/20 rounded-3xl p-8 text-center shadow-lg border border-amber-200 dark:border-amber-900/30 hover:shadow-2xl hover:shadow-amber-100 dark:hover:shadow-none transition-all duration-300 transform hover:-translate-y-1">
                  <div className="text-5xl font-black text-amber-600 dark:text-amber-400 mb-2">
                    <AnimatedCounter value={stats?.totalJuz || 0} />
                  </div>
                  <div className="text-amber-700 dark:text-amber-300 font-bold">جزء محفوظ</div>
                </div>

                <div className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20 rounded-3xl p-8 text-center shadow-lg border border-purple-200 dark:border-purple-900/30 hover:shadow-2xl hover:shadow-purple-100 dark:hover:shadow-none transition-all duration-300 transform hover:-translate-y-1">
                  <div className="text-5xl font-black text-purple-600 dark:text-purple-400 mb-2">
                    <AnimatedCounter value={stats?.halaqatCount || 0} />
                  </div>
                  <div className="text-purple-700 dark:text-purple-300 font-bold">حلقة نشطة</div>
                </div>
          </div>
        </div>
      </section>

      {/* About Us Section */}
      <section id="about" className="py-20 reveal">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            {/* Text Side */}
            <div className="order-2 md:order-1">
              <div className="inline-block mb-4 px-5 py-2 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded-full text-sm font-bold">
                من نحن؟
              </div>
              <h2 className="font-amiri text-4xl md:text-5xl font-black text-slate-800 dark:text-white mb-6 leading-tight">
                منصة <span className="bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">مُعِين</span>
              </h2>
              <p className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
                منصة مُعِين هي نظام رقمي متكامل صُمّم خصيصاً لخدمة حلقات تحفيظ القرآن الكريم. نؤمن بأن التقنية يجب أن تكون أداةً لتسهيل حفظ كتاب الله، لا عائقاً أمامه.
              </p>
              <p className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed mb-8">
                بدأنا من حاجة حقيقية داخل الحلقات — معلمون يبحثون عن طريقة أسهل لمتابعة طلابهم، ومشرفون يريدون رؤية شاملة لأداء حلقاتهم. فبنينا مُعِين ليكون الحل المتكامل الذي يجمع كل ذلك في مكان واحد.
              </p>
              <div className="flex flex-wrap gap-4">
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900 px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <span className="text-2xl">☁️</span>
                  <span className="font-bold text-sm text-slate-700 dark:text-slate-300">سحابي بالكامل</span>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900 px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <span className="text-2xl">📱</span>
                  <span className="font-bold text-sm text-slate-700 dark:text-slate-300">يعمل على كل الأجهزة</span>
                </div>
              </div>
            </div>
            {/* Visual Side */}
            <div className="order-1 md:order-2 relative">
              <div className="relative">
                <div className="absolute -inset-4 bg-gradient-to-br from-emerald-400/20 to-teal-400/20 rounded-[3rem] blur-2xl"></div>
                <div className="relative bg-gradient-to-br from-emerald-600 to-teal-700 rounded-[2.5rem] p-10 md:p-14 text-center shadow-2xl shadow-emerald-500/20">
                  <div className="text-7xl md:text-8xl mb-6">📖</div>
                  <h3 className="font-amiri text-3xl md:text-4xl font-black text-white mb-3 leading-relaxed md:leading-[1.6]">
                    ﴿ خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ ﴾
                  </h3>
                  <p className="text-emerald-100 text-lg font-bold mt-4">رواه البخاري</p>
                  <div className="mt-8 flex justify-center gap-6 text-emerald-100">
                    <div className="text-center">
                      <div className="text-3xl font-black text-white"><AnimatedCounter value={stats?.studentsCount || 0} /></div>
                      <div className="text-sm font-bold mt-1">طالب مسجّل</div>
                    </div>
                    <div className="w-px bg-emerald-400/30"></div>
                    <div className="text-center">
                      <div className="text-3xl font-black text-white"><AnimatedCounter value={stats?.halaqatCount || 0} /></div>
                      <div className="text-sm font-bold mt-1">حلقة نشطة</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Mission Section */}
      <section id="mission" className="py-20 bg-slate-50 dark:bg-slate-900/40 reveal">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <div className="inline-block mb-4 px-5 py-2 bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-400 rounded-full text-sm font-bold">
              رسالتنا
            </div>
            <h2 className="font-amiri text-4xl md:text-5xl font-black text-slate-800 dark:text-white mb-4">
              هدفنا
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-400 max-w-3xl mx-auto">
              نسعى لأن تكون منصة مُعِين الخيار الأول لكل حلقة تحفيظ تبحث عن التميز والاحترافية
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 mb-16">
            {missionPoints.map((point, index) => (
              <div
                key={index}
                className="relative group reveal"
                style={{ transitionDelay: `${index * 150}ms` }}
              >
                <div className="absolute -inset-1 bg-gradient-to-br from-emerald-400/20 to-teal-400/20 rounded-[2rem] blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                <div className="relative bg-white dark:bg-slate-900 rounded-[2rem] p-8 shadow-lg border border-slate-100 dark:border-slate-800 h-full hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1">
                  <div className="w-16 h-16 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-900/40 dark:to-teal-900/40 rounded-2xl flex items-center justify-center text-4xl mb-6 group-hover:scale-110 transition-transform duration-300">
                    {point.icon}
                  </div>
                  <h3 className="text-xl font-black text-slate-800 dark:text-white mb-3">
                    {point.title}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {point.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Vision Statement */}
          <div className="relative">
            <div className="absolute -inset-2 bg-gradient-to-r from-emerald-400/10 via-teal-400/10 to-cyan-400/10 rounded-[2.5rem] blur-xl"></div>
            <div className="relative bg-white dark:bg-slate-900 rounded-[2.5rem] p-10 md:p-14 shadow-xl border border-slate-100 dark:border-slate-800 text-center">
              <div className="text-5xl mb-6">🎯</div>
              <h3 className="font-amiri text-2xl md:text-3xl font-black text-slate-800 dark:text-white mb-4">
                رؤيتنا
              </h3>
              <p className="text-lg md:text-xl text-slate-600 dark:text-slate-400 leading-relaxed max-w-4xl mx-auto">
                أن تصبح منصة مُعِين المرجع الرقمي الأول لحلقات القرآن الكريم، من خلال تقديم تجربة تقنية استثنائية تجمع بين سهولة الاستخدام وعمق الميزات — لنُعين كل معلم ومشرف وطالب على تحقيق أهدافه في حفظ كتاب الله.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 reveal">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="font-amiri text-4xl md:text-5xl font-black text-slate-800 dark:text-white mb-4">
              كل ما تحتاجه في مكان واحد
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-400">
              أدوات متكاملة لإدارة وتتبع حفظ القرآن الكريم
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className="premium-glass rounded-3xl p-8 shadow-lg border border-slate-100 dark:border-slate-700 hover:shadow-2xl hover:shadow-emerald-50 dark:hover:shadow-none transition-all duration-300 transform hover:-translate-y-1 group reveal"
                style={{ transitionDelay: `${index * 150}ms` }}
              >
                <div className="text-6xl mb-4 group-hover:scale-110 transition-transform duration-300">
                  {feature.icon}
                </div>
                <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-3">
                  {feature.title}
                </h3>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Platform Screenshots Section */}
      <section className="py-20 bg-slate-50 dark:bg-slate-900/40 reveal">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="font-amiri text-4xl md:text-5xl font-black text-slate-800 dark:text-white mb-4">
              من داخل المنصة
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-400">
              تعرّف على واجهة المنصة وأدواتها المتقدمة
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Student Dashboard Screenshot */}
            <div className="premium-glass rounded-3xl p-6 shadow-lg border border-slate-100 dark:border-slate-700 hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 reveal">
              <div className="mb-4 rounded-2xl overflow-hidden border-2 border-slate-200 dark:border-slate-700">
                <img
                  src="/images/student-dashboard.png"
                  alt="لوحة الطالب"
                  className="w-full h-auto"
                />
              </div>
              <h3 className="text-xl font-black text-slate-800 dark:text-white mb-2">لوحة الطالب</h3>
              <p className="text-slate-600 dark:text-slate-400 text-sm">
                تتبع تقدمك في الحفظ والمراجعة مع إحصائيات تفصيلية
              </p>
            </div>

            {/* Teacher Dashboard Screenshot */}
            <div className="premium-glass rounded-3xl p-6 shadow-lg border border-slate-100 dark:border-slate-700 hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 reveal reveal-delay-1">
              <div className="mb-4 rounded-2xl overflow-hidden border-2 border-slate-200 dark:border-slate-700">
                <img
                  src="/images/teacher-dashboard.png"
                  alt="لوحة المعلم"
                  className="w-full h-auto"
                />
              </div>
              <h3 className="text-xl font-black text-slate-800 dark:text-white mb-2">لوحة المعلم</h3>
              <p className="text-slate-600 dark:text-slate-400 text-sm">
                إدارة الطلاب ومتابعة تقدمهم بكل سهولة
              </p>
            </div>

            {/* Recording Session Screenshot */}
            <div className="premium-glass rounded-3xl p-6 shadow-lg border border-slate-100 dark:border-slate-700 hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 reveal reveal-delay-2">
              <div className="mb-4 rounded-2xl overflow-hidden border-2 border-slate-200 dark:border-slate-700">
                <img
                  src="/images/recording-session.png"
                  alt="لوحة المشرف"
                  className="w-full h-auto"
                />
              </div>
              <h3 className="text-xl font-black text-slate-800 dark:text-white mb-2">لوحة المشرف</h3>
              <p className="text-slate-600 dark:text-slate-400 text-sm">
                نظام متكامل للمشرفين لمتابعة الحلقات والمعلمين وإحصائيات الجامع بشكل شامل
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 reveal">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <div className="inline-block mb-4 px-5 py-2 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 rounded-full text-sm font-bold">
              باقات مرنة تناسب الجميع
            </div>
            <h2 className="font-amiri text-4xl md:text-5xl font-black text-slate-800 dark:text-white mb-4">
              اختر الباقة المناسبة لحلقتك
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-400 max-w-3xl mx-auto">
              جميع الباقات تشمل فترة تجريبية مجانية لمدة 14 يوماً لتجربة كافة الميزات دون أي التزام
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 items-stretch">
            {pricingPlans.map((plan, index) => (
              <div
                key={index}
                className={`relative group reveal rounded-[2.5rem] ${plan.bgCard} border-2 ${plan.borderColor} shadow-lg hover:shadow-2xl transition-all duration-500 transform flex flex-col overflow-hidden ${index === 1 ? 'md:scale-105 md:z-10' : ''}`}
                style={{ transitionDelay: `${index * 150}ms` }}
              >
                {/* Overlay for individual card (no backdrop-blur to prevent navbar overlap bug) */}
                <div className="absolute inset-0 z-20 rounded-[2.5rem] flex items-center justify-center bg-white/80 dark:bg-slate-950/80">
                  <div className="bg-slate-900 dark:bg-slate-800 text-white px-6 py-3 rounded-2xl font-black text-xl shadow-2xl border border-slate-700 transform -rotate-3">
                    مرحلة التطوير 🚧
                  </div>
                </div>

                {/* Card Content (blurred out) */}
                <div className="p-8 md:p-10 flex flex-col flex-1 opacity-50 pointer-events-none select-none blur-[2px]">
                {plan.badge && (
                  <div className={`absolute -top-4 left-1/2 -translate-x-1/2 px-6 py-2 bg-gradient-to-r ${plan.color} text-white rounded-full text-sm font-black shadow-lg whitespace-nowrap`}>
                    {plan.badge}
                  </div>
                )}

                <div className="p-8 md:p-10 flex flex-col flex-1">
                  {/* Plan Name */}
                  <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">
                    {plan.name}
                  </h3>

                  {/* Price */}
                  <div className="mb-6">
                    <div className="flex items-baseline gap-1">
                      <span className={`text-5xl font-black bg-gradient-to-r ${plan.color} bg-clip-text text-transparent`}>
                        {plan.price}
                      </span>
                      <span className="text-lg font-bold text-slate-500 dark:text-slate-400">ر.س</span>
                      <span className="text-sm text-slate-400 dark:text-slate-500">/ {plan.period}</span>
                    </div>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 font-bold">
                      أو {plan.yearlyPrice} ر.س سنوياً (خصم شهرين)
                    </p>
                  </div>

                  {/* Divider */}
                  <div className="w-full h-px bg-slate-200 dark:bg-slate-800 mb-6"></div>

                  {/* Features */}
                  <ul className="space-y-3 mb-8 flex-1">
                    {plan.features.map((feature, fIndex) => (
                      <li key={fIndex} className="flex items-start gap-3">
                        <svg className="w-5 h-5 text-emerald-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{feature}</span>
                      </li>
                    ))}
                    {plan.notIncluded.map((feature, fIndex) => (
                      <li key={`no-${fIndex}`} className="flex items-start gap-3 opacity-40">
                        <svg className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        <span className="text-sm font-bold text-slate-400 dark:text-slate-600 line-through">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {/* CTA Button */}
                  <a
                    href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(plan.whatsappMsg)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full py-4 px-6 bg-gradient-to-r ${plan.color} text-white rounded-2xl font-black text-center transition-all duration-300 hover:shadow-xl hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-3`}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    <span>اشترك عبر واتساب</span>
                  </a>

                  {/* Free Trial Button */}
                  <a
                    href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`السلام عليكم، أرغب في بدء فترة تجريبية مجانية لمدة 14 يوماً لباقة ${plan.name} لمنصة مُعِين`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full mt-3 py-3 px-6 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-2xl font-bold text-center text-sm transition-all duration-300 flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500"
                  >
                    <span>🎁 ابدأ تجربة مجانية 14 يوماً</span>
                  </a>
                </div>
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-br from-emerald-600 to-teal-600 relative overflow-hidden reveal">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0" style={{
            backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)',
            backgroundSize: '30px 30px'
          }}></div>
        </div>

        <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
          <h2 className="font-amiri text-4xl md:text-5xl font-black text-white mb-6">
            هل أنت مستعد لبدء رحلتك
            <br />
            في حفظ كتاب الله؟
          </h2>
          <p className="text-xl text-emerald-50 mb-10">
            انضم الآن وابدأ في تتبع تقدمك نحو حفظ القرآن الكريم
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('السلام عليكم، أرغب في الاشتراك في منصة مُعِين')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-3 px-10 py-5 bg-white text-emerald-600 rounded-2xl font-black text-xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1"
            >
              <span>اشترك الآن</span>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" />
              </svg>
            </a>
            <Link
              href="/login"
              className="inline-flex items-center gap-3 px-10 py-5 bg-emerald-700/50 text-white border-2 border-white/30 rounded-2xl font-black text-xl hover:bg-emerald-700 transition-all duration-300 transform hover:-translate-y-1"
            >
              <span>تسجيل الدخول</span>
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}
