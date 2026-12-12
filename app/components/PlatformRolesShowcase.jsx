'use client';

import { useState, useRef } from 'react';

const ROLES_DATA = [
  {
    id: 'student',
    title: 'لوحة الطالب',
    roleName: 'الطالب وولي الأمر',
    badge: 'تتبع وتنافس تحفيزي',
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    accentColor: 'from-amber-500 to-orange-500',
    cardBorder: 'hover:border-amber-400 dark:hover:border-amber-600',
    iconBg: 'bg-amber-50 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400',
    summary: 'واجهة تشجيعية جذابة تُشعل حماس الطالب لمواصلة الحفظ وتمنحه نافذة حية لمتابعة ورده اليومي ونتائج اختباراته ونقاطه.',
    statsHighlight: 'لوحة صدارة، اختبارات، وبنك نقاط',
    screens: [
      {
        id: 'main',
        title: 'اللوحة الرئيسية والخطة',
        subtitle: 'متابعة الورد اليومي ومسار الحفظ والختم',
        url: 'mueen.app/student',
        image: '/images/showcase/student-main.png'
      },
      {
        id: 'leaderboard',
        title: 'المنافسة وسلسلة الالتزام',
        subtitle: 'شعلة الالتزام (Streak) وقائمة المتصدرين',
        url: 'mueen.app/student/leaderboard',
        image: '/images/showcase/student-leaderboard.png'
      }
    ],
    features: [
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
        ),
        title: 'الورد اليومي ومتابعة الخطة',
        desc: 'معرفة المقرر اليومي بدقة من حفظ جديد ومراجعة صغرى وكبرى مع توضيح السور والآيات.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        ),
        title: 'سجل ونتائج الاختبارات القرآنية',
        desc: 'متابعة درجات اختبارات الأجزاء وفروع الحفظ وملاحظات المعلم والشهادات المكتسبة فور صدورها.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
        title: 'بنك النقاط والمكافآت التفاعلي',
        desc: 'تتبع رصيد النقاط المحصودة من الحضور والتسميع المتقن والمشاركات واستبدالها بالمكافآت التشجيعية.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
          </svg>
        ),
        title: 'لوحات الصدارة الفردية والأسرية',
        desc: 'منافسة شريفة ومحفزة بين طلاب الحلقة ومتابعة ترتيب الأسر في قائمة الشرف العامة.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        ),
        title: 'مؤشر الإنجاز والمسار نحو الختم',
        desc: 'رسم بياني يوضح عدد الأجزاء والصفحات المتقنة بدقة والنسبة المتبقية لإتمام المصحف كاملاً.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z" />
          </svg>
        ),
        title: 'سلسلة الالتزام (Streak)',
        desc: 'عداد تفاعلي يرصد أيام الحضور والتسميع المتتالية لتشجيع الطالب على الاستمرارية والمواظبة.'
      }
    ],
    tags: ['الورد اليومي', 'الاختبارات القرآنية', 'بنك النقاط', 'لوحات الصدارة', 'سلسلة الالتزام']
  },
  {
    id: 'teacher',
    title: 'لوحة المعلم',
    roleName: 'المعلم والمحفّظ',
    badge: 'إدارة وتسميع ذكي',
    badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    accentColor: 'from-emerald-600 to-teal-600',
    cardBorder: 'hover:border-emerald-400 dark:hover:border-emerald-600',
    iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400',
    summary: 'بيئة عمل رقمية مرنة ومصممة خصيصاً لاختصار وقت المعلم في التحضير والتسميع وإجراء الاختبارات وإصدار التقارير ورصد النقاط.',
    statsHighlight: 'تسميع واختبارات وتقارير ونقاط NFC',
    screens: [
      {
        id: 'main',
        title: 'اللوحة الرئيسية وإدارة الحلقة',
        subtitle: 'رصد فوري لطلاب الحلقة وتصنيف الحفظ والأدوات السريعة',
        url: 'mueen.app/teacher',
        image: '/images/showcase/teacher-main.png'
      },
      {
        id: 'exams',
        title: 'نظام اختبارات الأجزاء',
        subtitle: 'إنشاء اختبار أجزاء جديد بمصحف تفاعلي وتقييم فوري',
        url: 'mueen.app/teacher/exams',
        image: '/images/showcase/teacher-exams.png'
      },
      {
        id: 'recitation',
        title: 'جلسة التسميع والتقارير',
        subtitle: 'بدء جلسة جديدة، تفقيط الأخطاء، وطباعة كشوفات الإنجاز',
        url: 'mueen.app/teacher/recitation',
        image: '/images/showcase/teacher-recitation.png'
      }
    ],
    features: [
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        ),
        title: 'رصد الحفظ والتسميع السريع',
        desc: 'تسجيل الحفظ الجديد والمراجعة بدقة، مع تفقيط الأخطاء والتنبيهات وحساب الدرجة تلقائياً.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        ),
        title: 'نظام الاختبارات القرآنية المتكامل',
        desc: 'إنشاء وإجراء اختبارات الأجزاء وفروع الحفظ بمصحف اختبار تفاعلي وأسئلة تجويد وتقييم فوري.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        ),
        title: 'تقارير إنجاز الحلقة والطلاب',
        desc: 'استخراج كشوفات وتقارير شاملة عن أداء طلاب الحلقة ونسب الحفظ والحضور قابلة للطباعة والتصدير.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
          </svg>
        ),
        title: 'نظام النقاط الذكي عبر بطاقات NFC',
        desc: 'منح وشحن نقاط التميز والسلوك للطلاب بلمسة بطاقة NFC الذكية مع سجل فوري للرصيد.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
        title: 'تحضير يومي مرن وسريع',
        desc: 'رصد الحضور والغياب والاستئذان والتأخر لجميع طلاب الحلقة بنقرة زر واحدة وبكل سهولة.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        ),
        title: 'عجلة الحظ التفاعلية للطلاب',
        desc: 'إشعال روح المنافسة في الحلقة بالاختيار العشوائي للطلاب للتسميع أو لمنح مكافآت الحماس.'
      }
    ],
    tags: ['تسميع إلكتروني', 'اختبارات قرآنية', 'تقارير الحلقة', 'نقاط NFC الذكية', 'تحضير يومي', 'عجلة الحظ']
  },
  {
    id: 'supervisor',
    title: 'لوحة المشرف',
    roleName: 'المشرف العام والإدارة',
    badge: 'قيادة وإشراف شامل',
    badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    accentColor: 'from-indigo-600 to-blue-600',
    cardBorder: 'hover:border-indigo-400 dark:hover:border-indigo-600',
    iconBg: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-400',
    summary: 'نظام متكامل للمشرفين لمتابعة الحلقات والمعلمين وإحصائيات المجمع القرآني لحظة بلحظة وبدقة عالية.',
    statsHighlight: 'إدارة مركزية لجميع الحلقات والكوادر',
    screens: [
      {
        id: 'main',
        title: 'لوحة القيادة والمؤشرات المركزية',
        subtitle: 'إحصائيات مباشرة لجميع الحلقات والطلاب والمعلمين',
        url: 'mueen.app/supervisor',
        image: '/images/showcase/supervisor-main.png'
      },
      {
        id: 'management',
        title: 'إدارة الكوادر والإجازات والربط',
        subtitle: 'بوابة إشعارات الواتساب، مزامنة Google Sheets، والأيام القرآنية',
        url: 'mueen.app/supervisor/management',
        image: '/images/showcase/supervisor-management.png'
      }
    ],
    features: [
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        ),
        title: 'لوحة قيادة وإحصائيات مركزية',
        desc: 'مؤشرات لحظية لأعداد الحلقات والطلاب ونسب الحضور اليومي ومعدلات الحفظ الشهرية.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        ),
        title: 'إدارة الحلقات والكوادر ودمجها',
        desc: 'توزيع الطلاب، تعيين المعلمين والمساعدين، وخاصية الدمج الذكي للحلقات عند غياب المعلم.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        ),
        title: 'متابعة نتائج الاختبارات القرآنية',
        desc: 'تقارير شاملة عن مستويات الطلاب في اختبارات الأجزاء ونسب الاجتياز والتفوق في المجمع.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        ),
        title: 'بوابة إشعارات الواتساب',
        desc: 'ربط الحساب وإدارة بوابة الواتساب ومتابعة إرسال الرسائل والتنبيهات وحالة الاتصال.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
        ),
        title: 'الربط التلقائي وتصدير Excel',
        desc: 'مزامنة سحابية حية مع Google Sheets وتصدير كشوفات الإنجاز والحضور بضغطة زر.'
      },
      {
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
          </svg>
        ),
        title: 'الأيام القرآنية والمسابقات العامة',
        desc: 'إطلاق فعاليات الحفظ المكثف وتحديد معايير النقاط ولوائح الصدارة على مستوى المجمع.'
      }
    ],
    tags: ['Google Sheets', 'دمج الحلقات', 'بوابة WhatsApp', 'نتائج الاختبارات', 'تقارير Excel']
  }
];

export default function PlatformRolesShowcase() {
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'supervisor' | 'teacher' | 'student'
  const [activeScreenIndex, setActiveScreenIndex] = useState({
    student: 0,
    teacher: 0,
    supervisor: 0
  });
  const [modalPreview, setModalPreview] = useState(null); // { role, screenIndex }
  const sectionRef = useRef(null);

  const activeRoleData = ROLES_DATA.find((r) => r.id === activeTab);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    if (sectionRef.current) {
      const yOffset = -90; // offset to stay clearly below fixed navbar
      const y = sectionRef.current.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  const handleScreenChange = (roleId, screenIdx, e) => {
    if (e) e.stopPropagation();
    setActiveScreenIndex((prev) => ({ ...prev, [roleId]: screenIdx }));
  };

  const openModal = (role, screenIdx = null) => {
    const idx = screenIdx !== null ? screenIdx : activeScreenIndex[role.id] || 0;
    setModalPreview({ role, screenIndex: idx });
  };

  return (
    <div ref={sectionRef} className="w-full">
      {/* Header Badge & Title */}
      <div className="text-center max-w-3xl mx-auto mb-10">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold text-xs md:text-sm border border-emerald-500/20 mb-4">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
          </svg>
          <span>منظومة متكاملة لخدمة أطراف الحلقة</span>
        </div>

        <h2 className="text-3xl md:text-5xl font-black text-slate-800 dark:text-white tracking-tight mb-4">
          لوحات مخصصة لكل طرف، بإمكانيات تلبي تطلعاته
        </h2>

        <p className="text-base md:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
          صُممت المنصة لتلبي احتياجات <span className="font-bold text-slate-800 dark:text-white">المشرف والمعلم والطالب</span> في بيئة عمل واحدة مترابطة ومباشرة، مع لقطات حية لأبرز الشاشات والأدوات المتاحة لكل دور.
        </p>
      </div>

      {/* Role Navigation Switcher Tabs */}
      <div className="flex justify-center mb-10">
        <div className="inline-flex p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 shadow-inner max-w-full overflow-x-auto">
          <button
            onClick={() => handleTabChange('all')}
            className={`px-4 md:px-6 py-2.5 rounded-xl font-bold text-xs md:text-sm transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-md'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
            استعراض الأطراف الثلاثة معاً
          </button>

          {ROLES_DATA.map((role) => (
            <button
              key={role.id}
              onClick={() => handleTabChange(role.id)}
              className={`px-4 md:px-6 py-2.5 rounded-xl font-bold text-xs md:text-sm transition-all flex items-center gap-2 whitespace-nowrap ${
                activeTab === role.id
                  ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-md'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              {role.id === 'student' && (
                <svg className="w-4 h-4 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                </svg>
              )}
              {role.id === 'teacher' && (
                <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z" />
                </svg>
              )}
              {role.id === 'supervisor' && (
                <svg className="w-4 h-4 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              )}
              {role.title}
            </button>
          ))}
        </div>
      </div>

      {/* VIEW MODE 1: ALL 3 ROLES SIDE-BY-SIDE */}
      {activeTab === 'all' && (
        <div className="grid md:grid-cols-3 gap-8 items-stretch">
          {ROLES_DATA.map((role) => {
            const currentScreenIdx = activeScreenIndex[role.id] || 0;
            const currentScreen = role.screens[currentScreenIdx] || role.screens[0];

            return (
              <div
                key={role.id}
                className={`premium-glass rounded-[2rem] p-6 shadow-xl border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between transition-all duration-300 transform hover:-translate-y-1.5 hover:shadow-2xl ${role.cardBorder}`}
              >
                <div>
                  {/* Header Badge */}
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-black border ${role.badgeColor}`}>
                      {role.badge}
                    </span>
                    <span className="text-xs font-bold text-slate-400 dark:text-slate-500">
                      {role.statsHighlight}
                    </span>
                  </div>

                  {/* Screenshot in Device Frame with Multi-Screen Selector */}
                  <div
                    onClick={() => openModal(role, currentScreenIdx)}
                    className="group relative mb-3 rounded-2xl overflow-hidden border-2 border-slate-200 dark:border-slate-700 bg-slate-900/10 cursor-pointer shadow-inner"
                    title="انقر لتكبير اللقطة ومعاينة الشاشة بحجم كامل"
                  >
                    {/* Browser Bar Mockup */}
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-400"></span>
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400 truncate max-w-[170px]" dir="ltr">
                        {currentScreen.url}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                        {currentScreenIdx + 1}/{role.screens.length}
                      </span>
                    </div>

                    <div className="relative overflow-hidden aspect-[16/10] bg-slate-950">
                      <img
                        key={currentScreen.image}
                        src={currentScreen.image}
                        alt={currentScreen.title}
                        className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105 animate-in fade-in duration-300"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/40 transition-colors duration-300 flex items-center justify-center">
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 px-4 py-2 bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-white rounded-xl text-xs font-bold shadow-lg flex items-center gap-1.5">
                          <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
                          </svg>
                          معاينة بالحجم الكامل
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Screen Selector Pills */}
                  <div className="flex items-center gap-1.5 mb-5 overflow-x-auto pb-1">
                    {role.screens.map((sc, scIdx) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={(e) => handleScreenChange(role.id, scIdx, e)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all flex items-center gap-1 whitespace-nowrap ${
                          currentScreenIdx === scIdx
                            ? 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                        title={sc.subtitle}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${currentScreenIdx === scIdx ? 'bg-emerald-400' : 'bg-slate-300 dark:bg-slate-600'}`}></span>
                        {sc.title}
                      </button>
                    ))}
                  </div>

                  {/* Role Titles */}
                  <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2 flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full bg-gradient-to-r ${role.accentColor}`}></span>
                    {role.title}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed mb-6">
                    {role.summary}
                  </p>

                  {/* What's Available Checklist */}
                  <div className="mb-6">
                    <div className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                      </svg>
                      <span>أبرز ما يتاح له في المنصة:</span>
                    </div>

                    <div className="space-y-3">
                      {role.features.map((feat, fIndex) => (
                        <div
                          key={fIndex}
                          className="flex items-start gap-3 p-2.5 rounded-xl bg-white/60 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/80 hover:bg-white dark:hover:bg-slate-900/80 transition-colors"
                        >
                          <div className={`p-2 rounded-lg shrink-0 ${role.iconBg}`}>
                            {feat.icon}
                          </div>
                          <div className="text-right">
                            <h4 className="text-xs md:text-sm font-black text-slate-800 dark:text-slate-100 mb-0.5">
                              {feat.title}
                            </h4>
                            <p className="text-[12px] text-slate-500 dark:text-slate-400 leading-normal">
                              {feat.desc}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bottom Tags & Action */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {role.tags.map((tag, tIndex) => (
                      <span
                        key={tIndex}
                        className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-lg text-[11px] font-bold"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>

                  <button
                    onClick={() => handleTabChange(role.id)}
                    className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
                  >
                    <span>استعراض شاشات وتفاصيل {role.title}</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW MODE 2: SINGLE ROLE DETAILED EXPANDED VIEW */}
      {activeTab !== 'all' && activeRoleData && (
        <div className="premium-glass rounded-[2.5rem] p-6 md:p-10 border border-slate-200 dark:border-slate-800 shadow-2xl">
          {(() => {
            const currentScreenIdx = activeScreenIndex[activeRoleData.id] || 0;
            const currentScreen = activeRoleData.screens[currentScreenIdx] || activeRoleData.screens[0];

            return (
              <div className="flex flex-col lg:flex-row gap-10 items-stretch">
                {/* Left Column: Interactive Screen Viewer & Thumbnails */}
                <div className="w-full lg:w-1/2 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-black border ${activeRoleData.badgeColor}`}>
                        {activeRoleData.badge}
                      </span>
                      <span className="text-xs font-bold text-slate-400">
                        انقر على الشاشة لمعاينتها بالحجم الكامل
                      </span>
                    </div>

                    {/* Main Mockup View */}
                    <div
                      onClick={() => openModal(activeRoleData, currentScreenIdx)}
                      className="group relative rounded-2xl overflow-hidden border-2 border-slate-200 dark:border-slate-700 bg-slate-900 cursor-pointer shadow-2xl"
                    >
                      {/* Browser topbar */}
                      <div className="flex items-center justify-between px-4 py-3 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                        <div className="flex items-center gap-1.5">
                          <span className="w-3 h-3 rounded-full bg-red-400"></span>
                          <span className="w-3 h-3 rounded-full bg-amber-400"></span>
                          <span className="w-3 h-3 rounded-full bg-emerald-400"></span>
                        </div>
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400" dir="ltr">
                          https://{currentScreen.url}
                        </span>
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          {currentScreen.title}
                        </span>
                      </div>

                      <div className="relative aspect-[16/10] overflow-hidden bg-slate-950">
                        <img
                          key={currentScreen.image}
                          src={currentScreen.image}
                          alt={currentScreen.title}
                          className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105 animate-in fade-in duration-300"
                        />
                        <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/30 transition-colors flex items-center justify-center">
                          <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 px-5 py-2.5 bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-white rounded-xl text-sm font-black shadow-xl flex items-center gap-2">
                            <svg className="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
                            </svg>
                            معاينة الشاشة بحجم كامل
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Gallery Thumbnails */}
                    <div className="mt-4">
                      <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
                        الشاشات المتوفرة لهذه اللوحة (انقر للتبديل):
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {activeRoleData.screens.map((sc, sIdx) => (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={(e) => handleScreenChange(activeRoleData.id, sIdx, e)}
                            className={`p-2 rounded-xl text-right transition-all border ${
                              currentScreenIdx === sIdx
                                ? 'bg-emerald-500/10 border-emerald-500 text-emerald-600 dark:text-emerald-300 ring-2 ring-emerald-500/30'
                                : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <span className="block text-xs font-black truncate mb-0.5">
                              {sc.title}
                            </span>
                            <span className="block text-[11px] text-slate-400 truncate">
                              {sc.subtitle}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Tag Badges */}
                    <div className="flex flex-wrap gap-2 mt-5">
                      {activeRoleData.tags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold border border-slate-200/60 dark:border-slate-700"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column: Full Feature Showcase */}
                <div className="w-full lg:w-1/2 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <span className={`w-4 h-4 rounded-full bg-gradient-to-r ${activeRoleData.accentColor}`}></span>
                      <h3 className="text-3xl md:text-4xl font-black text-slate-800 dark:text-white">
                        {activeRoleData.title}
                      </h3>
                    </div>
                    <h4 className="text-lg font-bold text-slate-500 dark:text-slate-400 mb-4">
                      {activeRoleData.roleName}
                    </h4>

                    <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed mb-8 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                      {activeRoleData.summary}
                    </p>

                    <div className="mb-8">
                      <h4 className="text-base font-black text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                        <span className="p-1 rounded bg-emerald-500 text-white text-xs">✓</span>
                        جميع الأدوات والميزات المتاحة في هذه اللوحة:
                      </h4>

                      <div className="grid sm:grid-cols-2 gap-4">
                        {activeRoleData.features.map((feat, fIndex) => (
                          <div
                            key={fIndex}
                            className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow"
                          >
                            <div className="flex items-center gap-3 mb-2">
                              <div className={`p-2 rounded-xl shrink-0 ${activeRoleData.iconBg}`}>
                                {feat.icon}
                              </div>
                              <h5 className="text-sm font-black text-slate-800 dark:text-white">
                                {feat.title}
                              </h5>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                              {feat.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Navigation Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-slate-100 dark:border-slate-800">
                    <button
                      onClick={() => handleTabChange('all')}
                      className="px-6 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm transition-colors flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                      </svg>
                      الرجوع للمقارنة الشاملة
                    </button>

                    <div className="flex items-center gap-2">
                      {ROLES_DATA.filter((r) => r.id !== activeRoleData.id).map((other) => (
                        <button
                          key={other.id}
                          onClick={() => handleTabChange(other.id)}
                          className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 transition-colors"
                        >
                          الانتقال إلى {other.title}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* FULLSCREEN PREVIEW MODAL WITH SCREEN THUMBNAILS */}
      {modalPreview && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 md:p-6 animate-in fade-in duration-200"
          onClick={() => setModalPreview(null)}
        >
          <div
            className="relative max-w-5xl w-full bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[95vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            {(() => {
              const currentScreen = modalPreview.role.screens[modalPreview.screenIndex] || modalPreview.role.screens[0];
              return (
                <>
                  <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90">
                    <div className="flex items-center gap-3">
                      <span className={`px-3 py-1 rounded-full text-xs font-black border ${modalPreview.role.badgeColor}`}>
                        {modalPreview.role.badge}
                      </span>
                      <div>
                        <h3 className="text-base md:text-lg font-black text-slate-800 dark:text-white">
                          {modalPreview.role.title} — {currentScreen.title}
                        </h3>
                        <p className="text-xs text-slate-400">
                          {currentScreen.subtitle}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setModalPreview(null)}
                      className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:scale-110 transition-transform flex items-center justify-center font-bold"
                      aria-label="إغلاق"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>

                  {/* Modal Image View */}
                  <div className="p-4 md:p-6 overflow-y-auto flex-1 bg-slate-950/5 dark:bg-slate-950/50">
                    <div className="rounded-2xl overflow-hidden border-2 border-slate-200 dark:border-slate-800 shadow-xl bg-slate-950">
                      <img
                        key={currentScreen.image}
                        src={currentScreen.image}
                        alt={currentScreen.title}
                        className="w-full h-auto object-contain max-h-[60vh] mx-auto"
                      />
                    </div>

                    {/* Modal Screen Switcher Tabs */}
                    <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
                      {modalPreview.role.screens.map((sc, scIdx) => (
                        <button
                          key={sc.id}
                          onClick={() => setModalPreview({ ...modalPreview, screenIndex: scIdx })}
                          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                            modalPreview.screenIndex === scIdx
                              ? 'bg-emerald-600 text-white shadow-md'
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${modalPreview.screenIndex === scIdx ? 'bg-white' : 'bg-slate-400'}`}></span>
                          {sc.title}
                        </button>
                      ))}
                    </div>

                    {/* Modal Micro-Features Summary */}
                    <div className="mt-4 p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/60">
                      <h4 className="text-xs font-black text-slate-800 dark:text-white mb-2">
                        الأدوات الرئيسية المتاحة في {modalPreview.role.title}:
                      </h4>
                      <div className="grid sm:grid-cols-3 gap-3">
                        {modalPreview.role.features.slice(0, 3).map((f, i) => (
                          <div key={i} className="text-right">
                            <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 block mb-0.5">
                              • {f.title}
                            </span>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal">
                              {f.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
