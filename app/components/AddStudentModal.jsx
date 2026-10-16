import { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { quranData } from '../data/quranData';
import { nationalities } from '../data/nationalities';
import { getSurahPages } from '../utils/quranUtils';
import { pageAyahMap } from '../data/pageAyahMap';

export default function AddStudentModal({ isOpen, onClose, onAdd, student, halaqaId }) {
    const [name, setName] = useState('');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [hifzProgress, setHifzProgress] = useState('');
    const [currentHifzPage, setCurrentHifzPage] = useState('');
    const [currentHifzAyah, setCurrentHifzAyah] = useState('');
    const [isHifzLocked, setIsHifzLocked] = useState(false);
    const [juzCount, setJuzCount] = useState(0);
    const [reviewPlan, setReviewPlan] = useState('');
    const [dailyTargetPages, setDailyTargetPages] = useState('1');
    const [hifzPlanType, setHifzPlanType] = useState('1');
    const [loading, setLoading] = useState(false);
    const [phone, setPhone] = useState('');
    const [parentPhone, setParentPhone] = useState('');
    const [parentPhone2, setParentPhone2] = useState('');
    const [nationalId, setNationalId] = useState('');
    const [nationality, setNationality] = useState('');
    const [studentNotes, setStudentNotes] = useState('');
    const [joinDate, setJoinDate] = useState('');
    const [feeStatusTerm1, setFeeStatusTerm1] = useState('PENDING');
    const [feeStatusTerm2, setFeeStatusTerm2] = useState('PENDING');
    const [feeStatusSummer, setFeeStatusSummer] = useState('PENDING');
    const [canAwardPoints, setCanAwardPoints] = useState(false);

    // Custom UI States
    const [isNationalityOpen, setIsNationalityOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [showSecondaryFields, setShowSecondaryFields] = useState(false);
    const [userRole, setUserRole] = useState(null);
    const [allHalaqas, setAllHalaqas] = useState([]);
    const [selectedHalaqaId, setSelectedHalaqaId] = useState('');
    const [isAyahDropdownOpen, setIsAyahDropdownOpen] = useState(false);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const user = JSON.parse(storedUser);
            setUserRole(user.role);
        }
    }, []);

    useEffect(() => {
        if (userRole) {
            fetch('/api/halaqas')
                .then(res => res.json())
                .then(data => {
                    if (Array.isArray(data)) setAllHalaqas(data);
                })
                .catch(err => console.error("Error fetching halaqas:", err));
        }
    }, [userRole, isOpen]);

    useEffect(() => {
        if (student) {
            setSelectedHalaqaId(student.halaqaId ? student.halaqaId.toString() : '');
            setName(student.name || '');
            setUsername(student.username || '');
            setPassword(student.password || '');
            setHifzProgress(student.hifzProgress || '');
            setIsHifzLocked(student.isHifzLocked || false);
            setCurrentHifzPage(student.currentHifzPage || '');
            setCurrentHifzAyah(student.currentHifzAyah || '');
            setJuzCount(student.juzCount || 0);
            setReviewPlan(student.reviewPlan || '');
            const target = String(student.dailyTargetPages || '1');
            setDailyTargetPages(target);

            // Map target to preset or custom
            if (['0.5', '1', '2'].includes(target)) {
                setHifzPlanType(target);
            } else {
                setHifzPlanType('custom');
            }

            // Set secondary fields
            setPhone(student.phone || '');
            setParentPhone(student.parentPhone || '');
            setParentPhone2(student.parentPhone2 || '');
            setNationalId(student.nationalId || '');
            setNationality(student.nationality || '');
            setStudentNotes(student.studentNotes || '');
            setFeeStatusTerm1(student.feeStatusTerm1 || 'PENDING');
            setFeeStatusTerm2(student.feeStatusTerm2 || 'PENDING');
            setFeeStatusSummer(student.feeStatusSummer || 'PENDING');
            setJoinDate(student.joinDate ? new Date(student.joinDate).toISOString().split('T')[0] : (student.createdAt ? new Date(student.createdAt).toISOString().split('T')[0] : ''));
            setCanAwardPoints(student.canAwardPoints || false);
        } else {
            setName('');
            setUsername('');
            setPassword('');
            setHifzProgress('');
            setIsHifzLocked(false);
            setCurrentHifzPage('');
            setCurrentHifzAyah('');
            setJuzCount(0);
            setReviewPlan('');
            setDailyTargetPages('1');
            setHifzPlanType('1');

            // Reset secondary fields
            setPhone('');
            setParentPhone('');
            setParentPhone2('');
            setNationalId('');
            setNationality('');
            setStudentNotes('');
            setFeeStatusTerm1('PENDING');
            setFeeStatusTerm2('PENDING');
            setFeeStatusSummer('PENDING');
            setJoinDate(new Date().toISOString().split('T')[0]);
            setSelectedHalaqaId(halaqaId ? halaqaId.toString() : '');
            setCanAwardPoints(false);
        }
    }, [student, isOpen, halaqaId]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (isNationalityOpen && !event.target.closest('.nationality-dropdown-container')) {
                setIsNationalityOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isNationalityOpen]);

    if (!isOpen) return null;

    const handleSurahChange = (surahName) => {
        setHifzProgress(surahName);
        setCurrentHifzPage('');
        setCurrentHifzAyah('');
        const surah = quranData.find(s => s.name === surahName);
        if (surah) {
            // Calculate exact juz based on pages (604 pages total)
            const pagesMemorized = 605 - surah.startPage;
            let exactJuz = Math.floor(pagesMemorized / 20);
            // Reaching Surah An-Nisaa (<= 4) means Al-Ma'idah is completed (25 juz)
            if (surah.id <= 4 && exactJuz < 25) exactJuz = 25;
            if (exactJuz > 30) exactJuz = 30;
            setJuzCount(exactJuz);
        }
    };

    const handleSubmit = async () => {
        if (!name) {
            toast.error("يرجى إدخال اسم الطالب");
            return;
        }

        const method = student ? 'PUT' : 'POST';
        const bodyData = {
            name,
            username,
            password,
            hifzProgress: hifzProgress || 'الفاتحة',
            currentHifzSurahId: selectedSurah ? selectedSurah.id : 1,
            isHifzLocked: isHifzLocked,
            currentHifzPage: currentHifzPage ? parseInt(currentHifzPage) : null,
            currentHifzAyah: currentHifzAyah ? parseInt(currentHifzAyah) : null,
            juzCount: parseInt(juzCount) || 0,
            reviewPlan,
            dailyTargetPages: parseFloat(dailyTargetPages),
            halaqaId: userRole === 'SUPERVISOR' 
                ? (selectedHalaqaId ? parseInt(selectedHalaqaId) : null)
                : (halaqaId ? parseInt(halaqaId) : null),
            phone,
            parentPhone,
            parentPhone2,
            nationalId,
            nationality,
            studentNotes,
            feeStatusTerm1,
            feeStatusTerm2,
            feeStatusSummer,
            joinDate: joinDate ? new Date(joinDate).toISOString() : undefined,
            canAwardPoints
        };

        if (student) {
            bodyData.id = student.id;
        }

        setLoading(true);
        try {
            const response = await fetch('/api/students', {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bodyData)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to save student');
            }

            setLoading(false);
            toast.success(student ? "تم التعديل بنجاح" : "تم إضافة الطالب بنجاح!", { icon: '🎉' });
            onAdd();
        } catch (error) {
            console.error("Error saving student:", error);
            toast.error(error.message || "حدث خطأ أثناء الحفظ");
            setLoading(false);
        }
    };

    const selectedSurah = quranData.find(s => s.name === hifzProgress);
    const allowedPages = selectedSurah ? getSurahPages(selectedSurah.id) : [];

    return (
        <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xl flex items-center justify-center p-4 z-[10000] animate-fadeIn overflow-hidden"
            onClick={onClose}
        >
            <div
                className="modal-content max-w-xl w-full bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden animate-slideUp border border-white/20"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Premium Header */}
                <div className="bg-gradient-to-br from-emerald-600 via-emerald-500 to-teal-500 p-8 text-white relative overflow-hidden flex-shrink-0 text-right">
                    <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
                    <div className="absolute top-0 right-0 p-8 opacity-20 pointer-events-none transform translate-x-4 -translate-y-4">
                        <span className="text-9xl">🕌</span>
                    </div>
                    <div className="flex justify-between items-center relative z-10">
                        <div className="text-right">
                            <h3 className="text-3xl sm:text-4xl font-black font-noto text-white mb-2 drop-shadow-lg leading-tight">{student ? 'تعديل بيانات الطالب' : 'إضافة طالب جديد'}</h3>
                            <p className="text-emerald-50 opacity-90 font-bold text-lg">{student ? 'تعديل معلومات الطالب وتعقب الإنجاز' : 'قم بتعبئة بيانات الطالب للبدء في تتبعه'}</p>
                        </div>
                        <button
                            onClick={onClose}
                            className="w-12 h-12 bg-white/20 rounded-2xl hover:bg-white/40 transition-all flex items-center justify-center text-2xl backdrop-blur-md border border-white/30 shadow-xl"
                        >
                            ✕
                        </button>
                    </div>
                </div>

                {/* Modal Body */}
                <div className="p-8 space-y-6 overflow-y-auto custom-scrollbar flex-1 bg-white dark:bg-slate-800 transition-colors text-right" dir="rtl">
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2 mr-1">اسم الطالب الرباعي</label>
                            <input
                                type="text"
                                className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none text-lg dark:text-white font-bold"
                                placeholder="مثال: محمد بن خالد العتيبي"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                            />
                        </div>

                        {/* Halaqa Dropdown for Supervisor */}
                        {userRole === 'SUPERVISOR' && (
                            <div>
                                <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2 mr-1">الحلقة المنتسب إليها الطالب</label>
                                <div className="relative">
                                    <select
                                        className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none appearance-none dark:text-white font-bold"
                                        value={selectedHalaqaId}
                                        onChange={(e) => setSelectedHalaqaId(e.target.value)}
                                    >
                                        <option value="" className="dark:bg-slate-800">بدون حلقة (غير محدد)</option>
                                        {allHalaqas.map(h => (
                                            <option key={h.id} value={h.id} className="dark:bg-slate-800">{h.name}</option>
                                        ))}
                                    </select>
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                                        </svg>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2 mr-1">اسم المستخدم (للدخول)</label>
                                <input
                                    type="text"
                                    dir="ltr"
                                    className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none text-left dark:text-white font-bold"
                                    placeholder="username"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2 mr-1">كلمة المرور</label>
                                <input
                                    type="text"
                                    dir="ltr"
                                    className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none text-left font-mono dark:text-white font-bold"
                                    placeholder="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                />
                            </div>
                        </div>
                        {!student && (
                            <p className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500 mt-1 mr-1">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-slate-400 shrink-0">
                                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clipRule="evenodd" />
                                </svg>
                                اتركهما فارغَين وسيتم إنشاؤهما تلقائياً من اسم الطالب
                            </p>
                        )}

                        {/* Khatim Toggle */}
                        <div 
                            className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between ${hifzProgress === 'خاتم' ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-500 shadow-sm' : 'bg-slate-50 dark:bg-slate-900 border-transparent hover:border-slate-200 dark:hover:border-slate-700'}`}
                            onClick={() => {
                                if (hifzProgress === 'خاتم') {
                                    handleSurahChange('');
                                    setJuzCount('');
                                } else {
                                    handleSurahChange('خاتم');
                                    setJuzCount('30');
                                    setCurrentHifzPage('');
                                    setCurrentHifzAyah('');
                                }
                            }}
                        >
                            <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl transition-all ${hifzProgress === 'خاتم' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}`}>
                                    👑
                                </div>
                                <div>
                                    <h4 className={`font-black ${hifzProgress === 'خاتم' ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>
                                        الطالب خاتم للقرآن الكريم
                                    </h4>
                                    <p className="text-[10px] text-slate-500 font-bold mt-1">تفعيل هذا الخيار سيجعل وعاء المراجعة يشمل المصحف كاملاً</p>
                                </div>
                            </div>
                            
                            {/* Toggle Switch */}
                            <div className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${hifzProgress === 'خاتم' ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${hifzProgress === 'خاتم' ? '-translate-x-1' : '-translate-x-6'}`} />
                            </div>
                        </div>

                        {/* Lock Hifz Toggle */}
                        <div 
                            className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between ${isHifzLocked ? 'bg-amber-50 dark:bg-amber-900/30 border-amber-500 shadow-sm' : 'bg-slate-50 dark:bg-slate-900 border-transparent hover:border-slate-200 dark:hover:border-slate-700'}`}
                            onClick={() => setIsHifzLocked(!isHifzLocked)}
                        >
                            <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl transition-all ${isHifzLocked ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/30' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}`}>
                                    🔒
                                </div>
                                <div>
                                    <h4 className={`font-black ${isHifzLocked ? 'text-amber-700 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'}`}>
                                        إيقاف تحديث الحفظ
                                    </h4>
                                    <p className="text-[10px] text-slate-500 font-bold mt-1">تفعيل هذا الخيار سيمنع تعديل حفظ الطالب تلقائياً من التسميع</p>
                                </div>
                            </div>
                            
                            <div className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${isHifzLocked ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isHifzLocked ? '-translate-x-1' : '-translate-x-6'}`} />
                            </div>
                        </div>

                        <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 transition-all duration-500 ${hifzProgress === 'خاتم' ? 'opacity-50 pointer-events-none grayscale' : 'opacity-100'}`}>
                            <div>
                                <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2 mr-1">وين واصل في الحفظ؟</label>
                                <div className="relative">
                                    <select
                                        className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none appearance-none dark:text-white font-bold"
                                        value={hifzProgress}
                                        onChange={(e) => handleSurahChange(e.target.value)}
                                    >
                                        <option value="" className="dark:bg-slate-800">اختر السورة...</option>
                                        {quranData.map(s => (
                                            <option key={s.id} value={s.name} className="dark:bg-slate-800">{s.name}</option>
                                        ))}
                                    </select>
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                                        </svg>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2 mr-1">عدد الأجزاء المحفوظة</label>
                                <input
                                    type="number"
                                    className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none dark:text-white font-bold text-center"
                                    value={juzCount}
                                    onChange={(e) => setJuzCount(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Optional Page and Ayah Inputs (Animated) */}
                        <div className={`grid grid-cols-2 gap-4 transition-all duration-500 ease-in-out ${hifzProgress && hifzProgress !== 'خاتم' ? 'max-h-40 opacity-100 mt-4' : 'max-h-0 opacity-0 mt-0'} ${isAyahDropdownOpen ? 'overflow-visible' : 'overflow-hidden'}`}>
                            <div>
                                <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2 mr-1">رقم الصفحة (اختياري)</label>
                                <div className="relative">
                                    <select
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 rounded-xl transition-all outline-none appearance-none dark:text-white font-bold cursor-pointer text-center"
                                        value={currentHifzPage}
                                        onChange={(e) => {
                                            const selectedPage = e.target.value;
                                            setCurrentHifzPage(selectedPage);
                                            // Auto-set ayah to the first ayah of this surah on this page
                                            if (selectedPage && selectedSurah) {
                                                const pageData = pageAyahMap[selectedPage]?.[String(selectedSurah.id)];
                                                if (pageData) {
                                                    const firstAyah = typeof pageData === 'object' ? pageData.start : pageData;
                                                    setCurrentHifzAyah(firstAyah);
                                                } else {
                                                    setCurrentHifzAyah('');
                                                }
                                            } else {
                                                setCurrentHifzAyah('');
                                            }
                                        }}
                                    >
                                        <option value="" className="dark:bg-slate-800">اختر الصفحة...</option>
                                        {allowedPages.map(p => (
                                            <option key={p} value={p} className="dark:bg-slate-800">صفحة {p}</option>
                                        ))}
                                    </select>
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                                        </svg>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2 mr-1">رقم الآية (اختياري)</label>
                                <div className="relative">
                                    <div
                                        className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus-within:border-emerald-500 focus-within:bg-white dark:focus-within:bg-slate-800 rounded-xl transition-all"
                                        onClick={() => {
                                            if (selectedSurah) setIsAyahDropdownOpen(!isAyahDropdownOpen);
                                        }}
                                    >
                                        <input
                                            type="number"
                                            className="w-full bg-transparent outline-none dark:text-white font-bold text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                            placeholder="اختر أو اكتب..."
                                            value={currentHifzAyah}
                                            onChange={(e) => {
                                                let val = e.target.value;
                                                if (val !== '') {
                                                    const parsed = parseInt(val);
                                                    const maxAyahs = selectedSurah ? selectedSurah.ayahs : 286;
                                                    if (parsed > maxAyahs) {
                                                        val = maxAyahs;
                                                    } else {
                                                        val = parsed;
                                                    }
                                                }
                                                setCurrentHifzAyah(val);
                                            }}
                                            disabled={!selectedSurah}
                                        />
                                        <div className="text-slate-400 cursor-pointer pl-1">
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                                            </svg>
                                        </div>
                                    </div>
                                    
                                    {isAyahDropdownOpen && selectedSurah && (
                                        <>
                                            <div className="fixed inset-0 z-40" onClick={() => setIsAyahDropdownOpen(false)}></div>
                                            <div className="absolute z-50 left-0 right-0 mt-2 max-h-48 overflow-y-auto custom-scrollbar bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl shadow-xl py-2">
                                                {(() => {
                                                    let startAyah = 1;
                                                    let endAyah = selectedSurah.ayahs;
                                                    if (currentHifzPage && pageAyahMap[currentHifzPage]) {
                                                        const surahDataOnPage = pageAyahMap[currentHifzPage][String(selectedSurah.id)];
                                                        if (surahDataOnPage) {
                                                            startAyah = typeof surahDataOnPage === 'object' ? surahDataOnPage.start : 1;
                                                            endAyah = typeof surahDataOnPage === 'object' ? surahDataOnPage.end : surahDataOnPage;
                                                        }
                                                    }
                                                    return Array.from({ length: endAyah - startAyah + 1 }, (_, i) => i + startAyah).map(a => (
                                                        <div
                                                            key={a}
                                                            className="px-4 py-2 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 cursor-pointer font-bold text-center dark:text-white transition-colors"
                                                            onClick={() => {
                                                                setCurrentHifzAyah(a);
                                                                setIsAyahDropdownOpen(false);
                                                            }}
                                                        >
                                                            آية {a}
                                                        </div>
                                                    ));
                                                })()}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 space-y-6">
                            <div className="flex items-center gap-2 mb-2">
                                <div className="w-1.5 h-6 bg-emerald-500 rounded-full"></div>
                                <h4 className="font-black text-slate-800 dark:text-white">الخطة اليومية</h4>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-emerald-600 dark:text-emerald-400 mb-3 mr-1 flex items-center gap-2">
                                    <span>🔄</span>
                                    خطة المراجعة (للمراجعة الكبرى والصغرى)
                                </label>
                                <div className="relative">
                                    <select
                                        className="w-full px-5 py-4 bg-white dark:bg-slate-800 border-2 border-transparent focus:border-emerald-500 rounded-2xl transition-all outline-none appearance-none dark:text-white font-bold shadow-sm"
                                        value={['10', '20', '40', '60'].includes(reviewPlan) ? reviewPlan : (reviewPlan ? 'custom' : '')}
                                        onChange={(e) => {
                                            if (e.target.value === 'custom') setReviewPlan('1');
                                            else setReviewPlan(e.target.value);
                                        }}
                                    >
                                        <option value="">اختر مقدار المراجعة...</option>
                                        <option value="10">10 صفحات (نصف جزء)</option>
                                        <option value="20">20 صفحة (جزء كامل)</option>
                                        <option value="40">40 صفحة (جزئين)</option>
                                        <option value="60">60 صفحة (ثلاثة أجزاء)</option>
                                        <option value="custom">تحديد مخصص (عدد الصفحات)...</option>
                                    </select>
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-emerald-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                                        </svg>
                                    </div>
                                </div>

                                {/* Custom Review Amount */}
                                {reviewPlan && !['10', '20', '40', '60'].includes(reviewPlan) && (
                                    <div className="mt-3 animate-fadeIn">
                                        <input
                                            type="number"
                                            className="w-full px-5 py-3 bg-white dark:bg-slate-800 border-2 border-emerald-100 dark:border-emerald-900/30 focus:border-emerald-500 rounded-2xl outline-none dark:text-white font-bold text-center"
                                            placeholder="أدخل عدد الصفحات (مثلاً: 5)"
                                            value={reviewPlan}
                                            onChange={(e) => setReviewPlan(e.target.value)}
                                        />
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-teal-600 dark:text-teal-400 mb-3 mr-1 flex items-center gap-2">
                                    <span>📖</span>
                                    خطة الحفظ (لمقدار الحفظ الجديد)
                                </label>
                                <div className="relative">
                                    <select
                                        className="w-full px-5 py-4 bg-white dark:bg-slate-800 border-2 border-transparent focus:border-emerald-500 rounded-2xl transition-all outline-none appearance-none dark:text-white font-bold shadow-sm"
                                        value={hifzPlanType}
                                        onChange={(e) => {
                                            setHifzPlanType(e.target.value);
                                            if (e.target.value !== 'custom') setDailyTargetPages(e.target.value);
                                        }}
                                    >
                                        <option value="0.5">نصف صفحة</option>
                                        <option value="1">صفحة واحدة</option>
                                        <option value="2">صفحتين</option>
                                        <option value="custom">تحديد مخصص...</option>
                                    </select>
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-teal-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                                        </svg>
                                    </div>
                                </div>

                                {hifzPlanType === 'custom' && (
                                    <div className="mt-3 animate-fadeIn">
                                        <input
                                            type="number"
                                            step="0.5"
                                            className="w-full px-5 py-3 bg-white dark:bg-slate-800 border-2 border-emerald-100 dark:border-emerald-900/30 focus:border-emerald-500 rounded-2xl outline-none dark:text-white font-bold text-center"
                                            placeholder="عدد الأوجه..."
                                            value={dailyTargetPages}
                                            onChange={(e) => setDailyTargetPages(e.target.value)}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Secondary/Optional Data Section */}
                        <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => setShowSecondaryFields(!showSecondaryFields)}
                                className="w-full flex items-center justify-between group py-2"
                            >
                                <h4 className="text-sm font-black text-slate-400 group-hover:text-emerald-500 transition-colors uppercase tracking-[0.2em] flex items-center gap-2">
                                    <span className="w-6 h-0.5 bg-slate-200 dark:bg-slate-800 group-hover:bg-emerald-200"></span>
                                    بيانات إضافية (اختياري)
                                    <span className="w-6 h-0.5 bg-slate-200 dark:bg-slate-800 group-hover:bg-emerald-200"></span>
                                </h4>
                                <div className={`w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center transition-all ${showSecondaryFields ? 'rotate-180 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600' : 'text-slate-400'}`}>
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" className="w-4 h-4">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                                    </svg>
                                </div>
                            </button>

                            {showSecondaryFields && (
                                <div className="mt-6 space-y-6 animate-fadeIn">

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">رقم جوال الطالب</label>
                                            <input
                                                type="text"
                                                dir="ltr"
                                                className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none text-left dark:text-white font-bold"
                                                placeholder="05xxxxxxxx"
                                                value={phone}
                                                onChange={(e) => setPhone(e.target.value)}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">رقم جوال ولي الأمر (1)</label>
                                            <input
                                                type="text"
                                                dir="ltr"
                                                className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none text-left dark:text-white font-bold"
                                                placeholder="05xxxxxxxx"
                                                value={parentPhone}
                                                onChange={(e) => setParentPhone(e.target.value)}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">رقم جوال ولي الأمر (2)</label>
                                            <input
                                                type="text"
                                                dir="ltr"
                                                className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none text-left dark:text-white font-bold"
                                                placeholder="05xxxxxxxx"
                                                value={parentPhone2}
                                                onChange={(e) => setParentPhone2(e.target.value)}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">رقم الهوية / الإقامة</label>
                                            <input
                                                type="text"
                                                className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none dark:text-white font-bold"
                                                placeholder="1xxxxxxxxx"
                                                value={nationalId}
                                                onChange={(e) => setNationalId(e.target.value)}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">الجنسية</label>
                                            <div className="relative nationality-dropdown-container">
                                                <button
                                                    type="button"
                                                    onClick={() => setIsNationalityOpen(!isNationalityOpen)}
                                                    className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 bg-white dark:bg-slate-900 rounded-2xl transition-all outline-none dark:text-white font-bold flex justify-between items-center shadow-sm"
                                                >
                                                    <span className={nationality ? 'text-slate-900 dark:text-white' : 'text-slate-400'}>
                                                        {nationality || 'اختر الجنسية...'}
                                                    </span>
                                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className={`w-4 h-4 transition-transform duration-300 ${isNationalityOpen ? 'rotate-180' : ''}`}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                                                    </svg>
                                                </button>

                                                {isNationalityOpen && (
                                                    <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-[2rem] shadow-2xl z-[100] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                                                        <div className="p-3 border-b border-slate-50 dark:border-slate-700">
                                                            <input
                                                                type="text"
                                                                placeholder="ابحث عن جنسية..."
                                                                className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-900 rounded-xl outline-none text-sm font-bold dark:text-white"
                                                                value={searchQuery}
                                                                onChange={(e) => setSearchQuery(e.target.value)}
                                                                onClick={(e) => e.stopPropagation()}
                                                                autoFocus
                                                            />
                                                        </div>
                                                        <div className="max-h-[300px] overflow-y-auto custom-scrollbar p-2">
                                                            {(() => {
                                                                const normalizeArabic = (text) => {
                                                                    if (!text) return '';
                                                                    return text
                                                                        .replace(/[أإآ]/g, 'ا')
                                                                        .replace(/ى/g, 'ي')
                                                                        .replace(/ة/g, 'ه')
                                                                        .replace(/[\u064B-\u0652]/g, ''); // Remove Tashkeel
                                                                };

                                                                const arabicMatch = (source, query) => {
                                                                    const s = source.toLowerCase();
                                                                    const q = query.toLowerCase();
                                                                    if (s.includes(q)) return true;

                                                                    const hasSpecificChars = /[أإآةى]/.test(q);
                                                                    if (hasSpecificChars) {
                                                                        // If user typed specific chars, don't normalize those out
                                                                        return s.includes(q);
                                                                    } else {
                                                                        // If user typed generic chars, use normalization
                                                                        return normalizeArabic(s).includes(normalizeArabic(q));
                                                                    }
                                                                };

                                                                const query = searchQuery;

                                                                return ['arab', 'islamic', 'other'].map(group => {
                                                                    const groupItems = nationalities.filter(n => {
                                                                        return n.group === group && (arabicMatch(n.label, query) || arabicMatch(n.value, query));
                                                                    });

                                                                    if (groupItems.length === 0) return null;

                                                                    return (
                                                                        <div key={group} className="mb-2">
                                                                            <div className="px-3 py-1 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                                                {group === 'arab' ? 'الدول العربية' : group === 'islamic' ? 'الدول الإسلامية' : 'دول أخرى'}
                                                                            </div>
                                                                            {groupItems.map(n => (
                                                                                <button
                                                                                    key={n.value}
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        setNationality(n.value);
                                                                                        setIsNationalityOpen(false);
                                                                                        setSearchQuery('');
                                                                                    }}
                                                                                    className={`w-full text-right px-4 py-3 rounded-xl text-sm font-bold transition-colors flex items-center justify-between group ${nationality === n.value ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400' : 'hover:bg-slate-50 dark:hover:bg-slate-900/50 text-slate-700 dark:text-slate-300'}`}
                                                                                >
                                                                                    <span>{n.label}</span>
                                                                                    {nationality === n.value && <span className="text-indigo-500">✓</span>}
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    );
                                                                });
                                                            })()}
                                                            {nationalities.filter(n => {
                                                                const normalizeArabic = (text) => {
                                                                    if (!text) return '';
                                                                    return text.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[\u064B-\u0652]/g, '');
                                                                };
                                                                const arabicMatch = (source, query) => {
                                                                    const s = source.toLowerCase();
                                                                    const q = query.toLowerCase();
                                                                    if (s.includes(q)) return true;
                                                                    const hasSpecificChars = /[أإآةى]/.test(q);
                                                                    if (hasSpecificChars) return s.includes(q);
                                                                    return normalizeArabic(s).includes(normalizeArabic(q));
                                                                };
                                                                return arabicMatch(n.label, searchQuery);
                                                            }).length === 0 && (
                                                                    <div className="p-4 text-center text-sm text-slate-400 font-bold italic">لا يوجد نتائج</div>
                                                                )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        {userRole === 'SUPERVISOR' && (
                                            <>
                                                <div>
                                                    <label className="block text-[10px] font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">
                                                        رسوم الترم الأول
                                                    </label>
                                                    <div className="relative">
                                                        <select
                                                            className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none appearance-none dark:text-white font-bold text-xs"
                                                            value={feeStatusTerm1}
                                                            onChange={(e) => setFeeStatusTerm1(e.target.value)}
                                                        >
                                                            <option value="PENDING">❌ لم يتم الدفع</option>
                                                            <option value="PAID">✅ تم الدفع</option>
                                                        </select>
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">
                                                        رسوم الترم الثاني
                                                    </label>
                                                    <div className="relative">
                                                        <select
                                                            className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none appearance-none dark:text-white font-bold text-xs"
                                                            value={feeStatusTerm2}
                                                            onChange={(e) => setFeeStatusTerm2(e.target.value)}
                                                        >
                                                            <option value="PENDING">❌ لم يتم الدفع</option>
                                                            <option value="PAID">✅ تم الدفع</option>
                                                        </select>
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">
                                                        رسوم الدورة الصيفية
                                                    </label>
                                                    <div className="relative">
                                                        <select
                                                            className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none appearance-none dark:text-white font-bold text-xs"
                                                            value={feeStatusSummer}
                                                            onChange={(e) => setFeeStatusSummer(e.target.value)}
                                                        >
                                                            <option value="PENDING">❌ لم يتم الدفع</option>
                                                            <option value="PAID">✅ تم الدفع</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">تاريخ الالتحاق بالحلقة</label>
                                            <input
                                                type="date"
                                                className="w-full px-5 py-4 bg-slate-100 dark:bg-slate-800/50 border-2 border-transparent rounded-2xl outline-none text-slate-500 dark:text-slate-400 font-bold cursor-not-allowed opacity-80"
                                                value={joinDate}
                                                readOnly
                                                disabled
                                            />
                                        </div>
                                    </div>
                                    
                                    {allHalaqas.find(h => h.id.toString() === (halaqaId || student?.halaqaId || selectedHalaqaId)?.toString())?.allowPeerPointsDelegation && (
                                        <div className="col-span-1 md:col-span-2 mt-4 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/30 rounded-2xl transition-all">
                                            <label className="flex items-center gap-4 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={canAwardPoints}
                                                    onChange={(e) => setCanAwardPoints(e.target.checked)}
                                                    className="w-6 h-6 text-emerald-600 rounded-md focus:ring-emerald-500 bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 transition-all cursor-pointer"
                                                />
                                                <div>
                                                    <span className="block text-sm font-bold text-emerald-800 dark:text-emerald-400 mb-1">تفويض الطالب لرصد النقاط (الطالب المفوض)</span>
                                                    <span className="block text-xs text-emerald-600 dark:text-emerald-500">عند تفعيل هذا الخيار، سيتمكن الطالب من منح زملائه في الحلقة نقاطاً للتنافس.</span>
                                                </div>
                                            </label>
                                        </div>
                                    )}

                                    <div>
                                        <label className="block text-[10px] font-black text-slate-500 dark:text-slate-400 mb-2 mr-1">ملاحظات إضافية</label>
                                        <textarea
                                            className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 rounded-2xl transition-all outline-none dark:text-white font-bold resize-none min-h-[100px]"
                                            placeholder="أي ملاحظات تتعلق بحالة الطالب أو احتياجاته..."
                                            value={studentNotes}
                                            onChange={(e) => setStudentNotes(e.target.value)}
                                        ></textarea>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="p-8 border-t border-slate-100 dark:border-slate-700 flex gap-4 flex-shrink-0 bg-slate-50/50 dark:bg-slate-800/50">
                    <button
                        onClick={onClose}
                        className="flex-1 py-4 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-black hover:bg-slate-300 dark:hover:bg-slate-600 transition-all active:scale-95"
                    >
                        إلغاء
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={loading}
                        className="flex-[2] py-4 bg-emerald-500 text-white rounded-2xl font-black hover:bg-emerald-600 transition-all active:scale-95 shadow-lg shadow-emerald-100 dark:shadow-none flex items-center justify-center gap-2"
                    >
                        {loading ? (
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        ) : (
                            <>
                                <span>{student ? 'حفظ التعديلات' : 'إضافة الطالب'}</span>
                                <span>✨</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
