'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../../components/Navbar';
import BackButton from '../../components/BackButton';
import { quranData } from '../../data/quranData';
import { pageAyahMap } from '../../data/pageAyahMap';

const buildGroups = (entries, daysLimit) => {
    const map = {};
    entries.forEach(e => {
        const d = e.date.split('T')[0];
        if(!map[d]) map[d] = { date: d, hifzEntries: [], reviewEntries: [], isCompleted: e.isCompleted || false };
        if(e.type === 'HIFZ') map[d].hifzEntries.push(e);
        if(e.type === 'MURAJAAH' || e.type === 'REVIEW') map[d].reviewEntries.push(e);
    });
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const sorted = Object.values(map)
        .filter(g => new Date(g.date) >= today)
        .sort((a,b) => new Date(a.date) - new Date(b.date));
        
    return daysLimit ? sorted.slice(0, daysLimit) : sorted;
};

const qNames = {
    1:'الفاتحة',2:'البقرة',3:'آل عمران',4:'النساء',5:'المائدة',6:'الأنعام',7:'الأعراف',8:'الأنفال',9:'التوبة',10:'يونس',
    11:'هود',12:'يوسف',13:'الرعد',14:'إبراهيم',15:'الحجر',16:'النحل',17:'الإسراء',18:'الكهف',19:'مريم',20:'طه',
    21:'الأنبياء',22:'الحج',23:'المؤمنون',24:'النور',25:'الفرقان',26:'الشعراء',27:'النمل',28:'القصص',29:'العنكبوت',30:'الروم',
    31:'لقمان',32:'السجدة',33:'الأحزاب',34:'سبأ',35:'فاطر',36:'يس',37:'الصافات',38:'ص',39:'الزمر',40:'غافر',
    41:'فصلت',42:'الشورى',43:'الزخرف',44:'الدخان',45:'الجاثية',46:'الأحقاف',47:'محمد',48:'الفتح',49:'الحجرات',50:'ق',
    51:'الذاريات',52:'الطور',53:'النجم',54:'القمر',55:'الرحمن',56:'الواقعة',57:'الحديد',58:'المجادلة',59:'الحشر',60:'الممتحنة',
    61:'الصف',62:'الجمعة',63:'المنافقون',64:'التغابن',65:'الطلاق',66:'التحريم',67:'الملك',68:'القلم',69:'الحاقة',70:'المعارج',
    71:'نوح',72:'الجن',73:'المزمل',74:'المدثر',75:'القيامة',76:'الإنسان',77:'المرسلات',78:'النبأ',79:'النازعات',80:'عبس',
    81:'التكوير',82:'الانفطار',83:'المطففين',84:'الانشقاق',85:'البروج',86:'الطارق',87:'الأعلى',88:'الغاشية',89:'الفجر',90:'البلد',
    91:'الشمس',92:'الليل',93:'الضحى',94:'الشرح',95:'التين',96:'العلق',97:'القدر',98:'البينة',99:'الزلزلة',100:'العاديات',
    101:'القارعة',102:'التكاثر',103:'العصر',104:'الهمزة',105:'الفيل',106:'قريش',107:'الماعون',108:'الكوثر',109:'الكافرون',110:'النصر',
    111:'المسد',112:'الإخلاص',113:'الفلق',114:'الناس'
};

const formatHijriStr = (dateStr) => {
    try {
        const d = new Date(dateStr);
        return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
            day: 'numeric',
            month: 'short'
        }).format(d);
    } catch { return dateStr; }
};

const getDayName = (dateStr) => {
    try {
        const entryDate = new Date(dateStr);
        return new Intl.DateTimeFormat('ar-SA', { weekday: 'long' }).format(entryDate);
    } catch { return ''; }
};

const getHifzText = (entries, backward) => {
    if (!entries || entries.length === 0) return null;
    const sortedH = [...entries].sort((a, b) => backward ? b.surahId - a.surahId : a.surahId - b.surahId);
    return sortedH.map(h => {
        const sName = qNames[h.surahId] || h.surahId;
        return `سورة ${sName} (الآيات:\u00A0${h.fromAyah}\u00A0\u2011\u00A0${h.toAyah})`;
    }).join(' و ');
};

const getCombinedReviewText = (entries) => {
    if (!entries || entries.length === 0) return null;
    if (entries.length === 1) return getReviewRangeText(entries[0]);

    const firstE = entries[0];
    const lastE = entries[entries.length - 1];

    const formatPoint = (page, surahId, isEnd) => {
        const mapping = pageAyahMap[page.toString()];
        if (!mapping) return `صفحة ${page}`;
        
        let sId = surahId;
        if (!sId || !mapping[sId.toString()]) {
            const sIds = Object.keys(mapping).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(Number).sort((a,b)=>a-b);
            if (sIds.length === 0) return `صفحة ${page}`;
            sId = sIds[sIds.length - 1];
        }

        const surah = quranData.find(s => s.id === sId);
        const ayah = isEnd ? mapping[sId.toString()].end : mapping[sId.toString()].start;
        
        if (!surah) return `صفحة ${page}`;
        if (isEnd && ayah === surah.ayahs) return `سورة ${surah.name}`;
        if (!isEnd && ayah === 1) return `سورة ${surah.name}`;
        
        return `سورة ${surah.name} (آية ${ayah})`;
    };

    const startText = formatPoint(firstE.fromAyah, firstE.surahId, false);
    const endText = formatPoint(lastE.toAyah, lastE.surahId, true);

    return `من ${startText} إلى ${endText}`;
};

const getReviewRangeText = (r) => {
    const fromPage = r.fromAyah;
    const toPage = r.toAyah;
    if (!fromPage || !toPage || fromPage <= 0 || toPage <= 0) {
        return `مراجعة عامة (${r.toAyah}) صفحات`;
    }
    
    const minP = Math.min(fromPage, toPage);
    const maxP = Math.max(fromPage, toPage);

    const minMapping = pageAyahMap[minP.toString()];
    const maxMapping = pageAyahMap[maxP.toString()];
    
    if (!minMapping || !maxMapping) return `مراجعة صفحات (${minP} - ${maxP})`;

    if (r.surahId) {
        if (minMapping[r.surahId.toString()] && maxMapping[r.surahId.toString()]) {
            const surah = quranData.find(s => s.id === r.surahId);
            if (surah) {
                const startAyah = minMapping[r.surahId.toString()].start;
                const endAyah = maxMapping[r.surahId.toString()].end;
                if (startAyah === 1 && endAyah === surah.ayahs) {
                    return `سورة ${surah.name}`;
                }
                return `سورة ${surah.name} (الآيات: ${startAyah} - ${endAyah})`;
            }
        }
    }

    // Smart Format: Priority to manually saved surahs, fallback to guessing from pages
    const sIdsMin = Object.keys(minMapping).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(Number).sort((a, b) => a - b);
    const sIdsMax = Object.keys(maxMapping).filter(k => k !== 'totalWeight' && !isNaN(parseInt(k))).map(Number).sort((a, b) => a - b);
    
    if (sIdsMin.length === 0 || sIdsMax.length === 0) return `مراجعة صفحات (${minP} - ${maxP})`;

    let firstSId = r.surahId && sIdsMin.includes(r.surahId) ? r.surahId : sIdsMin[0];
    let lastSId = r.toSurahId && sIdsMax.includes(r.toSurahId) ? r.toSurahId : sIdsMax[sIdsMax.length - 1];
    
    // If the user explicitly provided both but they aren't on the pages, still respect them
    if (r.surahId) firstSId = r.surahId;
    if (r.toSurahId) lastSId = r.toSurahId;

    const firstSurah = quranData.find(s => s.id === firstSId);
    const lastSurah = quranData.find(s => s.id === lastSId);
    if (!firstSurah || !lastSurah) return `مراجعة صفحات (${minP} - ${maxP})`;

    // Fallback ayahs if the mapped ayahs aren't found for the explicit surahs
    const firstAyah = minMapping[firstSId.toString()]?.start || 1;
    const lastAyah = maxMapping[lastSId.toString()]?.end || lastSurah.ayahs;

    if (firstSId === lastSId) {
        if (firstAyah === 1 && lastAyah === lastSurah.ayahs) {
            return `سورة ${firstSurah.name}`;
        }
        return `سورة ${firstSurah.name} (من صفحة ${minP} - ${maxP})`;
    }

    // Highest Surah (Top text) - Meaning larger Surah ID (e.g. Nas = 114)
    let topSurah = firstSId > lastSId ? firstSurah : lastSurah;
    let bottomSurah = firstSId < lastSId ? firstSurah : lastSurah;
    let topPage = firstSId > lastSId ? minP : maxP;
    let bottomPage = firstSId < lastSId ? minP : maxP;

    let topText = `سورة ${topSurah.name}`;
    let bottomText = `سورة ${bottomSurah.name}`;

    // Determine order based on input direction
    const isReverseDirection = fromPage > toPage;
    
    if (isReverseDirection) {
        return `من ${topText} (صفحة ${topPage}) إلى ${bottomText} (صفحة ${bottomPage})`;
    } else {
        return `من ${bottomText} (صفحة ${bottomPage}) إلى ${topText} (صفحة ${topPage})`;
    }
};

export default function PlansPrintPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [printing, setPrinting] = useState(false);
    
    const [halaqas, setHalaqas] = useState([]);
    const [students, setStudents] = useState([]);
    const [daysLimit, setDaysLimit] = useState(14); // الافتراضي أسبوعين

    const [bulkPrintData, setBulkPrintData] = useState(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        } else {
            router.push('/login');
        }
    }, [router]);

    useEffect(() => {
        if (user) {
            fetchData();
        }
    }, [user]);

    const fetchData = async () => {
        setLoading(true);
        try {
            // Fetch halaqas
            const hRes = await fetch(`/api/halaqas?teacherId=${user.id}`);
            if (!hRes.ok) throw new Error('فشل جلب الحلقات');
            const hData = await hRes.json();
            setHalaqas(hData);

            // Fetch students
            const sRes = await fetch(`/api/students?teacherId=${user.id}`);
            if (!sRes.ok) throw new Error('فشل جلب الطلاب');
            let sData = await sRes.json();
            
            // Set all returned students directly
            setStudents(sData);
            
        } catch (error) {
            toast.error(error.message || 'حدث خطأ أثناء جلب البيانات');
        } finally {
            setLoading(false);
        }
    };

    const handlePrintAll = async () => {
        if (students.length === 0) {
            toast.error('لا يوجد طلاب نشطين في حَلَقَتِك للطباعة.');
            return;
        }

        setPrinting(true);
        try {
            const withPlans = [];
            
            toast.loading(`بدأ التحديث والطباعة الشاملة...`, { id: 'print-progress' });
            
            // Sequentially generate to prevent SQLite lock, while showing progress
            for (let i = 0; i < students.length; i++) {
                const s = students[i];
                toast.loading(`جاري تحديث وتجهيز خطة الطالب (${i + 1}/${students.length})`, { id: 'print-progress' });
                try {
                    const reviewPlanText = s.reviewPlan || '';
                    const isKhatimPlan = s.juzCount === 30 || s.dailyTargetPages === 0 || reviewPlanText.includes('خاتم') || reviewPlanText.includes('مراجعة فقط');
                    
                    const reqBody = {
                        action: isKhatimPlan ? 'generate_review_only' : 'generate',
                        studentId: s.id,
                        startDate: new Date(),
                    };

                    if (isKhatimPlan) {
                        reqBody.days = 30;
                        reqBody.direction = 'forward'; // البقرة → الناس
                    } else {
                        reqBody.startSurahId = s.currentHifzSurahId || 114;
                        reqBody.planDays = 30;
                        reqBody.resetReviewToNas = false;
                    }

                    // Generate new plan (this automatically deletes the old one in route.js)
                    const genRes = await fetch('/api/students/plan', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(reqBody)
                    });

                    if (genRes.ok) {
                        // Fetch the newly generated plan
                        const res = await fetch(`/api/students/plan?studentId=${s.id}`);
                        if (res.ok) {
                            const entries = await res.json();
                            if (entries && entries.length > 0) {
                                withPlans.push({ student: s, plan: entries });
                            }
                        }
                    }
                } catch (e) {
                    console.error("Error generating/fetching for student", s.id, e);
                }
            }

            toast.dismiss('print-progress');

            if (withPlans.length === 0) {
                toast.error('لم يتم العثور على أي خطط مسجلة للطلاب.');
                setPrinting(false);
                return;
            }

            const today = new Date().toLocaleDateString('ar-SA');

            const printDataObjects = withPlans.map(({ student, plan }) => {
                const groups = buildGroups(plan, daysLimit);
                const backward = (student.currentHifzSurahId || 114) > 1;
                const studentHalaqa = halaqas.find(h => h.id === student.halaqaId) || halaqas[0] || {};
                const halaqaName = studentHalaqa.name || student.halaqa?.name || 'الحلقة القرآنية';
                const halaqaLogo = studentHalaqa.logo || '';

                return { student, groups, backward, halaqaName, halaqaLogo };
            });

            setBulkPrintData({
                today,
                studentsData: printDataObjects
            });

        } catch (err) {
            console.error(err);
            toast.error('حدث خطأ أثناء إعداد الخطط للطباعة');
            setPrinting(false);
        }
    };

    useEffect(() => {
        if (bulkPrintData) {
            const originalTitle = document.title;
            document.title = 'طباعة الخطط المجمعة - منصة معين';
            
            const timer = setTimeout(() => {
                window.print();
                setTimeout(() => {
                    document.title = originalTitle;
                    setBulkPrintData(null);
                    setPrinting(false);
                }, 1000);
            }, 500);
            return () => {
                clearTimeout(timer);
                document.title = originalTitle;
            };
        }
    }, [bulkPrintData]);

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-900 rtl">
                <Navbar user={user} />
                <div className="flex justify-center items-center h-[60vh]">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600"></div>
                </div>
            </div>
        );
    }

    const studentsWithoutPlan = students.filter(s => 
        !s.currentHifzSurahId || 
        !s.dailyTargetPages || 
        s.hifzProgress === 'البداية' || 
        s.hifzProgress === 'بداية الحفظ'
    );

    return (
        <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] font-noto rtl relative overflow-hidden" dir="rtl">
            <div className="print:hidden">
                <Navbar userType="teacher" userName={user ? `أستاذ ${user.name}` : ''} />
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-12 sm:pb-16">
                    <div className="flex items-center justify-between mb-8">
                        <BackButton />
                        <h1 className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                            <span className="text-3xl">🖨️</span>
                            طباعة الخطط للحلقة
                        </h1>
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-10 shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="mb-8">
                            <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-2">إعدادات الطباعة</h2>
                            <p className="text-slate-500 dark:text-slate-400 text-sm">حدد المدة المطلوبة لاستخراج الخطط الخاصة بجميع الطلاب.</p>
                        </div>

                        <div className="max-w-sm mb-10">
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                                المدة المطلوبة (بالأيام)
                            </label>
                            <input 
                                type="number" 
                                min="1" 
                                max="365"
                                value={daysLimit}
                                onChange={(e) => setDaysLimit(parseInt(e.target.value) || 14)}
                                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800 dark:text-white font-bold"
                            />
                            <p className="text-xs text-slate-400 mt-2">القيمة الافتراضية: 14 يوماً (أسبوعين)</p>
                        </div>

                        <div className="flex flex-col gap-6 pt-6 border-t border-slate-100 dark:border-slate-700">
                            {studentsWithoutPlan.length > 0 ? (
                                <div className="p-5 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-2xl">
                                    <div className="flex items-center gap-3 mb-3">
                                        <span className="text-2xl">⚠️</span>
                                        <h3 className="text-lg font-bold text-rose-700 dark:text-rose-400">لا يمكن الطباعة - يوجد طلاب بدون خطة</h3>
                                    </div>
                                    <p className="text-sm text-rose-600 dark:text-rose-300 font-medium leading-relaxed mb-3">
                                        يرجى إعداد خطة قرآنية للطلاب التالية أسماؤهم لتتمكن من طباعة خطط الحلقة:
                                    </p>
                                    <ul className="list-disc list-inside text-sm text-rose-700 dark:text-rose-200 font-bold pr-2">
                                        {studentsWithoutPlan.map(s => (
                                            <li key={s.id}>{s.name}</li>
                                        ))}
                                    </ul>
                                </div>
                            ) : null}

                            <div className="flex items-center gap-4">
                                <button
                                    onClick={handlePrintAll}
                                    disabled={printing || studentsWithoutPlan.length > 0 || students.length === 0}
                                    className="px-8 py-4 bg-teal-600 hover:bg-teal-700 text-white rounded-2xl font-black text-lg transition-all shadow-lg hover:shadow-teal-500/30 flex items-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {printing ? (
                                        <>
                                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                            جاري جلب الخطط وتجهيزها...
                                        </>
                                    ) : (
                                        <>
                                            <span>🖨️</span> طباعة خطط لـ {students.length} طالب
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div> {/* End print:hidden wrapper */}

            {/* Print Container with exact JSX from single print view */}
            {bulkPrintData && bulkPrintData.studentsData && (
                <div className="hidden print:block w-full bg-white text-black rtl relative z-0 print:m-0 print:p-0" dir="rtl">
                    {bulkPrintData.studentsData.map(({ student, groups, backward, halaqaName, halaqaLogo }, index) => {
                        const { today } = bulkPrintData;
                        
                        return (
                            <div key={student.id} className="w-full relative z-0" style={{ pageBreakAfter: 'always', minHeight: '100vh' }}>
                                {/* Elegant Islamic Watermark Background */}

                                {/* Premium Teal Header Bar */}
                                <div className="h-4 bg-teal-600 w-full mb-8"></div>

                                <div className="px-10 pb-10">
                                    {/* Print Header Profile */}
                                    <div className="flex justify-between items-center mb-10 border-b-2 border-teal-600/20 pb-8">
                                        <div className="flex items-center gap-6">
                                            {halaqaLogo && (
                                                <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-teal-50 shadow-sm flex-shrink-0">
                                                    <img src={halaqaLogo} alt="شعار الحلقة" className="w-full h-full object-cover" />
                                                </div>
                                            )}
                                            <div>
                                                <h1 className="text-2xl font-black text-teal-700 mb-1">{halaqaName}</h1>
                                                <p className="text-base font-bold text-slate-800">الاسم: {student?.name}</p>
                                            </div>
                                        </div>
                                        <div className="text-left bg-teal-50/80 p-3 rounded-xl border border-teal-100">
                                            <div className="text-xs font-bold text-teal-800 mb-1">المقدار اليومي المعتمد</div>
                                            <div className="text-base font-black text-teal-900">
                                                {student?.dailyTargetPages || '1'} حفظ / {student?.reviewPlan || '0'} مراجعة
                                            </div>
                                            <div className="text-xs font-bold text-teal-600 mt-2">تاريخ الإصدار: {today}</div>
                                        </div>
                                    </div>

                                    {/* Print Table */}
                                    {groups.length > 0 ? (
                                        <div className="rounded-2xl overflow-hidden border-2 border-teal-600">
                                            <table className="w-full border-collapse text-xs text-right">
                                                <thead>
                                                    <tr className="bg-teal-600 text-white">
                                                        <th className="px-3 py-2 font-black border-l border-teal-500/50 w-24">التاريخ</th>
                                                        <th className="px-3 py-2 font-black border-l border-teal-500/50 w-20">اليوم</th>
                                                        <th className="px-3 py-2 font-black border-l border-teal-500/50">الحفظ المقرر</th>
                                                        <th className="px-3 py-2 font-black border-l border-teal-500/50">المراجعة</th>
                                                        <th className="px-3 py-2 font-black w-20 text-center">الإنجاز</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-teal-100">
                                                    {groups.map((group, idx) => {
                                                        const hifzText = getHifzText(group.hifzEntries, backward);

                                                        return (
                                                            <tr key={group.date} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-teal-50/40'} break-inside-avoid text-slate-800`}>
                                                                <td className="px-3 py-2 font-bold border-l border-teal-100">{formatHijriStr(group.date)}</td>
                                                                <td className="px-3 py-2 font-bold border-l border-teal-100">{getDayName(group.date)}</td>
                                                                <td className="px-3 py-2 border-l border-teal-100">
                                                                    {hifzText ? (
                                                                        <div className="font-bold text-xs leading-relaxed">{hifzText}</div>
                                                                    ) : (
                                                                        <span className="text-[10px] text-slate-400 font-bold italic">-</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2 border-l border-teal-100">
                                                                    {group.reviewEntries.length > 0 ? (
                                                                        <div className="space-y-1">
                                                                            {group.reviewEntries.length > 0 && (
                                                                                <div className="font-bold text-xs leading-relaxed">
                                                                                    {getCombinedReviewText(group.reviewEntries)}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    ) : (
                                                                        <span className="text-[10px] text-slate-400 font-bold italic">-</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2 text-center">
                                                                    {group.isCompleted ? (
                                                                        <div className="flex flex-col items-center justify-center gap-1">
                                                                            <div className="w-5 h-5 rounded border border-teal-500 bg-teal-50 text-teal-600 flex items-center justify-center font-black text-sm">
                                                                                ✓
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="w-5 h-5 rounded border border-slate-300 mx-auto"></div>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className="text-center p-10 text-slate-500 font-bold text-xl">لا توجد خطة مطبوعة حالياً</div>
                                    )}

                                    {/* Footer */}
                                    <div className="mt-12 text-center text-slate-400 text-xs font-bold border-t border-slate-200 pt-6">
                                        تم إنشاء هذه الخطة تلقائياً بواسطة منصة مُعِين - جميع الحقوق محفوظة
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
