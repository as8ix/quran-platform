'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { PlusIcon, TrashIcon, ArrowRightIcon, PhotoIcon, DocumentDuplicateIcon, Bars2Icon, EyeIcon } from '@heroicons/react/24/outline';
import Navbar from '../../../../components/Navbar';
import CustomDatePicker from '../../../../../components/CustomDatePicker';

export default function EditSurveyPage() {
  const router = useRouter();
  const params = useParams();
  const { id } = params;
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [headerImage, setHeaderImage] = useState('');
  const [questions, setQuestions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [isUploadingHeader, setIsUploadingHeader] = useState(false);
  const [isScored, setIsScored] = useState(false);
  const [loading, setLoading] = useState(true);
  
  const fileInputRef = useRef(null);

  const dragItem = useRef(null);
  const dragOverItem = useRef(null);

  useEffect(() => {
    fetchSurvey();
  }, [id]);

  const fetchSurvey = async () => {
    try {
      const res = await fetch(`/api/surveys/${id}`);
      if (res.ok) {
        const data = await res.json();
        setTitle(data.title || '');
        setDescription(data.description || '');
        setHeaderImage(data.headerImage || '');
        setIsScored(data.isScored || false);
        setQuestions(data.questions || []);
      } else {
        toast.error('فشل في جلب تفاصيل الاستبيان');
      }
    } catch (error) {
      toast.error('حدث خطأ أثناء جلب البيانات');
    } finally {
      setLoading(false);
    }
  };

  const handleSort = () => {
    let _questions = [...questions];
    const draggedItemContent = _questions.splice(dragItem.current, 1)[0];
    _questions.splice(dragOverItem.current, 0, draggedItemContent);
    dragItem.current = null;
    dragOverItem.current = null;
    setQuestions(_questions);
  };

  const addQuestion = () => {
    setQuestions([...questions, { text: '', type: 'SHORT_ANSWER', isRequired: false, options: null }]);
  };

  const addSection = () => {
      setQuestions([...questions, { text: 'عنوان القسم الجديد', type: 'SECTION_HEADER', isRequired: false, options: null }]);
  }

  const removeQuestion = (index) => {
    const newQ = [...questions];
    newQ.splice(index, 1);
    setQuestions(newQ);
  };

  const duplicateQuestion = (index) => {
    const newQ = [...questions];
    newQ.splice(index + 1, 0, JSON.parse(JSON.stringify(newQ[index])));
    setQuestions(newQ);
  }

  const updateQuestion = (index, field, value) => {
    const newQ = [...questions];
    newQ[index][field] = value;
    
    // Reset options when changing type
    if (field === 'type') {
      if (['MULTIPLE_CHOICE', 'CHECKBOXES', 'DROPDOWN'].includes(value)) {
        newQ[index].options = ['خيار 1'];
      } else if (value === 'LINEAR_SCALE') {
        newQ[index].options = { min: 1, max: 5, minLabel: '', maxLabel: '' };
      } else {
        newQ[index].options = null;
      }
    }
    
    setQuestions(newQ);
  };

  const addOption = (qIndex) => {
    const newQ = [...questions];
    const newOptionText = `خيار ${newQ[qIndex].options.length + 1}`;
    newQ[qIndex].options.push(isScored ? { text: newOptionText, points: 0 } : newOptionText);
    setQuestions(newQ);
  };

  const updateOption = (qIndex, oIndex, value) => {
    const newQ = [...questions];
    if (typeof newQ[qIndex].options[oIndex] === 'object' && newQ[qIndex].options[oIndex] !== null) {
      newQ[qIndex].options[oIndex].text = value;
    } else {
      newQ[qIndex].options[oIndex] = value;
    }
    setQuestions(newQ);
  };

  const updateOptionPoints = (qIndex, oIndex, pointsValue) => {
    const newQ = [...questions];
    const parsedPoints = Number(pointsValue) || 0;
    if (typeof newQ[qIndex].options[oIndex] === 'object' && newQ[qIndex].options[oIndex] !== null) {
      newQ[qIndex].options[oIndex].points = parsedPoints;
    } else {
      newQ[qIndex].options[oIndex] = { text: newQ[qIndex].options[oIndex], points: parsedPoints };
    }
    setQuestions(newQ);
  };

  const removeOption = (qIndex, oIndex) => {
    const newQ = [...questions];
    newQ[qIndex].options.splice(oIndex, 1);
    setQuestions(newQ);
  };

  const updateLinearScale = (qIndex, field, value) => {
      const newQ = [...questions];
      newQ[qIndex].options = { ...newQ[qIndex].options, [field]: value };
      setQuestions(newQ);
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title) return toast.error('يرجى إدخال عنوان الاستبيان');
    
    // Validate questions
    for (let q of questions) {
      if (!q.text) return toast.error('جميع الحقول والأسئلة يجب أن تحتوي على نص');
      if (['MULTIPLE_CHOICE', 'CHECKBOXES', 'DROPDOWN'].includes(q.type) && (!q.options || q.options.some(opt => !opt?.text && !opt?.trim?.()))) {
        return toast.error('يرجى تعبئة جميع الخيارات أو حذف الفارغ منها');
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/surveys/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          headerImage,
          isScored,
          questions
        })
      });

      if (res.ok) {
        toast.success('تم تحديث الاستبيان بنجاح');
        router.push('/surveys/dashboard');
      } else {
        toast.error('فشل في التحديث');
      }
    } catch (error) {
      toast.error('حدث خطأ أثناء التحديث');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHeaderUpload = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      setIsUploadingHeader(true);
      const loadingToast = toast.loading('جاري رفع صورة الغلاف...');
      try {
          const urlRes = await fetch('/api/upload-url', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ filename: `survey-header-${Date.now()}-${file.name}`, contentType: file.type })
          });
          if (!urlRes.ok) throw new Error('فشل في طلب رابط الرفع');
          const { uploadUrl, publicUrl } = await urlRes.json();
          
          const uploadRes = await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
          if (!uploadRes.ok) throw new Error('فشل في رفع الصورة.');

          setHeaderImage(publicUrl);
          toast.success('تم الرفع بنجاح', { id: loadingToast });
      } catch (error) {
          console.error(error);
          toast.error(error.message || 'حدث خطأ أثناء الرفع', { id: loadingToast });
      } finally {
          setIsUploadingHeader(false);
          if (e.target) e.target.value = '';
      }
  };

  if (loading) {
    return <div className="min-h-screen bg-gray-50 flex justify-center items-center">جاري التحميل...</div>;
  }

  if (isPreviewMode) {
    return (
      <div className="fixed inset-0 z-50 bg-gray-100 dark:bg-gray-900 overflow-y-auto py-12 px-4 sm:px-6 lg:px-8" dir="rtl">
        <style>{`
            .custom-time-picker::-webkit-calendar-picker-indicator {
                background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="%2310b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>');
                background-size: contain;
                background-repeat: no-repeat;
                background-position: center;
                width: 22px;
                height: 22px;
                opacity: 0.8;
                cursor: pointer;
                transition: opacity 0.2s;
            }
            .custom-time-picker::-webkit-calendar-picker-indicator:hover {
                opacity: 1;
            }
        `}</style>
        <div className="max-w-2xl mx-auto relative">
          <button onClick={() => setIsPreviewMode(false)} className="absolute -top-10 left-0 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white bg-white dark:bg-gray-800 px-4 py-1 rounded-full shadow-sm text-sm font-bold flex items-center gap-2">
            إغلاق المعاينة <ArrowRightIcon className="w-4 h-4" />
          </button>
          
          {headerImage && (
             <div className="w-full h-48 bg-gray-200 mb-0 rounded-t-xl overflow-hidden">
                <img src={headerImage} alt="Header" className="w-full h-full object-cover" />
             </div>
          )}

          <div className={`bg-white dark:bg-gray-800 p-8 shadow-sm mb-4 ${headerImage ? 'rounded-b-xl' : 'rounded-t-xl border-t-8 border-emerald-600'}`}>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">{title || 'استبيان بدون عنوان'}</h1>
            {description && (
              <p className="text-gray-600 dark:text-gray-300 whitespace-pre-wrap">{description}</p>
            )}
          </div>

          <div className="space-y-4 pb-20">
            {/* Mock Questions */}
            {questions.map((q, index) => {
                if (q.type === 'SECTION_HEADER') {
                    return (
                        <div key={index} className="bg-emerald-600 text-white rounded-xl p-6 shadow-sm mt-8">
                            <h2 className="text-2xl font-bold">{q.text || 'قسم بدون عنوان'}</h2>
                        </div>
                    );
                }

                return (
                <div key={index} className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm">
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-start gap-1">
                    <span>{q.text || 'سؤال بدون عنوان'}</span>
                    {q.isRequired && <span className="text-red-500">*</span>}
                  </h3>
                  
                  {/* Mock renders for question types */}
                  {(q.type === 'SHORT_ANSWER' || q.type === 'TEXT') && (
                    <input disabled placeholder="نص إجابة قصيرة" className="w-full p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-200 font-medium shadow-sm" />
                  )}
                  {q.type === 'PARAGRAPH' && (
                    <textarea disabled placeholder="نص إجابة طويلة" rows={3} className="w-full p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-200 font-medium shadow-sm resize-none leading-relaxed" />
                  )}

                  {q.type === 'MULTIPLE_CHOICE' && q.options && (
                    <div className="space-y-2">
                      {q.options.map((opt, oIndex) => (
                        <label key={oIndex} className="flex items-center gap-3 p-2 rounded-md">
                          <input disabled type="radio" className="w-4 h-4 text-emerald-600" />
                          <span className="text-gray-700 dark:text-gray-300">
                              {typeof opt === 'object' && opt !== null ? opt.text : opt}
                          </span>
                          {isScored && typeof opt === 'object' && opt !== null && opt.points > 0 && (
                            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold">
                                {opt.points} نقطة
                            </span>
                          )}
                        </label>
                      ))}
                    </div>
                  )}

                  {q.type === 'CHECKBOXES' && q.options && (
                    <div className="space-y-2">
                      {q.options.map((opt, oIndex) => (
                        <label key={oIndex} className="flex items-center gap-3 p-2 rounded-md">
                          <input disabled type="checkbox" className="w-4 h-4 text-emerald-600 rounded" />
                          <span className="text-gray-700 dark:text-gray-300">
                              {typeof opt === 'object' && opt !== null ? opt.text : opt}
                          </span>
                          {isScored && typeof opt === 'object' && opt !== null && opt.points > 0 && (
                            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold">
                                {opt.points} نقطة
                            </span>
                          )}
                        </label>
                      ))}
                    </div>
                  )}

                  {q.type === 'DROPDOWN' && q.options && (
                    <select disabled className="w-full p-3 rounded-md border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700">
                      <option>اختر إجابة...</option>
                      {q.options.map((opt, oIndex) => (
                          <option key={oIndex}>{typeof opt === 'object' && opt !== null ? opt.text : opt}</option>
                      ))}
                    </select>
                  )}

                  {q.type === 'RATING' && (
                      <div className="flex gap-2 justify-center py-4 bg-gray-50 dark:bg-gray-700/30 rounded-lg" dir="ltr">
                      {[1, 2, 3, 4, 5].map((rating) => (
                          <div key={rating} className="flex items-center justify-center">
                            <svg 
                                className="w-12 h-12 text-gray-300 fill-gray-100 dark:text-gray-600 dark:fill-gray-700" 
                                xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                            </svg>
                          </div>
                      ))}
                      </div>
                  )}

                  {q.type === 'LINEAR_SCALE' && q.options && (
                      <div className="flex flex-col gap-2">
                          <div className="flex justify-between text-sm text-gray-500 px-2">
                              <span>{q.options.minLabel || q.options.min}</span>
                              <span>{q.options.maxLabel || q.options.max}</span>
                          </div>
                          <div className="flex justify-between items-center bg-gray-50 dark:bg-gray-700/30 p-4 rounded-lg">
                              {Array.from({length: q.options.max - q.options.min + 1}, (_, i) => q.options.min + i).map(val => (
                                  <label key={val} className="flex flex-col items-center gap-2">
                                      <input disabled type="radio" className="w-5 h-5 text-emerald-600" />
                                      <span className="text-gray-600 dark:text-gray-400">{val}</span>
                                  </label>
                              ))}
                          </div>
                      </div>
                  )}

                  {q.type === 'DATE' && (
                    <div className="flex flex-row items-center justify-between gap-2 bg-white dark:bg-gray-800 p-2 sm:p-3 rounded-2xl border-2 border-gray-100 dark:border-gray-700 hover:border-emerald-500/30 w-full transition-all">
                      <div className="flex items-center gap-2 shrink-0">
                          <span className="p-2 bg-emerald-100 text-emerald-700 rounded-xl text-sm shadow-sm">📅</span>
                          <label className="text-sm font-black text-slate-700 dark:text-gray-300 whitespace-nowrap">اختر التاريخ</label>
                      </div>
                      <div className="relative flex-1 min-w-0">
                          <CustomDatePicker disabled={true} />
                      </div>
                    </div>
                  )}
                  {q.type === 'TIME' && (
                    <div className="flex flex-row items-center justify-between gap-2 bg-white dark:bg-gray-800 p-2 sm:p-3 rounded-2xl border-2 border-gray-100 dark:border-gray-700 hover:border-emerald-500/30 w-full transition-all">
                      <div className="flex items-center gap-2 shrink-0">
                          <span className="p-2 bg-emerald-100 text-emerald-700 rounded-xl text-sm shadow-sm">⏰</span>
                          <label className="text-sm font-black text-slate-700 dark:text-gray-300 whitespace-nowrap">اختر الوقت</label>
                      </div>
                      <div className="relative flex-1 min-w-0">
                          <input disabled type="time" className="w-full px-4 py-2.5 bg-slate-50 dark:bg-gray-700 border-2 border-slate-200 dark:border-gray-600 rounded-xl outline-none font-bold text-sm text-slate-800 dark:text-white text-center custom-time-picker" dir="ltr" />
                      </div>
                    </div>
                  )}

                </div>
            )})}
            <div className="pt-4 flex justify-end">
                <button disabled className="bg-emerald-600 opacity-50 text-white px-8 py-3 rounded-lg font-bold shadow-sm w-full sm:w-auto">
                إرسال الردود (وضع المعاينة)
                </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white pb-20" dir="rtl">
      <Navbar title="تعديل الاستبيان" />
      
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 mt-16">
        <button onClick={() => router.push('/surveys/dashboard')} className="flex items-center gap-2 text-gray-500 hover:text-emerald-600 mb-6 transition">
          <ArrowRightIcon className="w-4 h-4" />
          <span>العودة</span>
        </button>

        <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm mb-4 border-t-8 border-emerald-600">
            {headerImage && (
              <div className="mb-4 relative w-full h-48 rounded-xl overflow-hidden group">
                 <img src={headerImage} alt="Header Preview" className="w-full h-full object-cover" />
                 <button onClick={() => setHeaderImage('')} className="absolute top-2 right-2 bg-red-500/80 hover:bg-red-600 text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                    <TrashIcon className="w-5 h-5" />
                 </button>
              </div>
            )}
            
            {/* isScored Toggle inside a fancy card */}
            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm flex items-center justify-between transition-colors hover:border-emerald-500/50">
              <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <span className="text-2xl">🎯</span> نظام التقييم والدرجات
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">تفعيل هذا الخيار يتيح لك تعيين نقاط لكل إجابة وحساب النتيجة النهائية آلياً.</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" checked={isScored} onChange={(e) => {
                    setIsScored(e.target.checked);
                    // Convert options if needed
                    const newQ = [...questions];
                    newQ.forEach(q => {
                        if (['MULTIPLE_CHOICE', 'CHECKBOXES', 'DROPDOWN'].includes(q.type) && Array.isArray(q.options)) {
                            q.options = q.options.map(opt => {
                                if (e.target.checked && typeof opt === 'string') return { text: opt, points: 0 };
                                if (!e.target.checked && typeof opt === 'object' && opt !== null) return opt.text;
                                return opt;
                            });
                        }
                    });
                    setQuestions(newQ);
                }} className="sr-only peer" />
                <div className="w-14 h-7 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-emerald-300 dark:peer-focus:ring-emerald-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:-translate-x-1 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all dark:border-gray-600 peer-checked:bg-emerald-600"></div>
              </label>
            </div>

            <input 
              type="file" 
              accept="image/*" 
              className="hidden" 
              ref={fileInputRef} 
              onChange={handleHeaderUpload} 
            />
            {!headerImage && (
              <button 
                type="button"
                onClick={() => fileInputRef.current?.click()} 
                disabled={isUploadingHeader}
                className="w-full p-6 mb-4 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl flex flex-col items-center justify-center text-gray-500 hover:text-emerald-600 hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition cursor-pointer"
              >
                 <PhotoIcon className="w-8 h-8 mb-2" />
                 <span className="font-medium">{isUploadingHeader ? 'جاري الرفع لـ Cloudflare...' : 'إضافة صورة غلاف (اختياري)'}</span>
                 <span className="text-xs text-gray-400 mt-1">يُنصح بصورة مستطيلة (Landscape)</span>
              </button>
            )}

          <div className="p-8">
            <div className="space-y-6">
                {!headerImage && (
                    <div>
                        <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                            <PhotoIcon className="w-5 h-5 text-gray-400" /> رابط صورة الغلاف (اختياري)
                        </label>
                        <input
                            type="url"
                            value={headerImage}
                            onChange={(e) => setHeaderImage(e.target.value)}
                            className="w-full p-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 focus:ring-2 focus:ring-emerald-500"
                            placeholder="https://example.com/image.jpg"
                        />
                    </div>
                )}
                
                <hr className="border-gray-100 dark:border-gray-700" />

                <div>
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full p-2 text-3xl font-bold bg-transparent border-b-2 border-transparent hover:border-gray-200 focus:border-emerald-500 outline-none transition"
                        placeholder="عنوان الاستبيان"
                    />
                </div>
                <div>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full p-2 text-gray-600 dark:text-gray-300 bg-transparent border-b-2 border-transparent hover:border-gray-200 focus:border-emerald-500 outline-none transition resize-none"
                        placeholder="وصف الاستبيان..."
                        rows={2}
                    />
                </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {questions.map((q, qIndex) => (
            <div 
              key={qIndex}
              className={`pt-10 p-6 rounded-xl border shadow-sm relative transition ${q.type === 'SECTION_HEADER' ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'}`}
            >
              {/* Drag Handle */}
              <div 
                  draggable
                  onDragStart={(e) => (dragItem.current = qIndex)}
                  onDragEnter={(e) => (dragOverItem.current = qIndex)}
                  onDragEnd={handleSort}
                  onDragOver={(e) => e.preventDefault()}
                  className="absolute top-0 left-0 right-0 h-10 flex items-center justify-center cursor-grab active:cursor-grabbing text-gray-400 hover:text-emerald-600 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-t-xl transition group"
              >
                  <Bars2Icon className="w-6 h-6 opacity-50 group-hover:opacity-100 transition rotate-90" />
              </div>
              
              {q.type === 'SECTION_HEADER' ? (
                 <div className="mb-2">
                     <span className="bg-emerald-600 text-white px-3 py-1 rounded-full text-xs font-bold mb-4 inline-block">قسم جديد</span>
                     <input
                      type="text"
                      value={q.text}
                      onChange={(e) => updateQuestion(qIndex, 'text', e.target.value)}
                      className="w-full p-2 text-xl font-bold bg-transparent border-b-2 border-emerald-200 focus:border-emerald-600 outline-none transition"
                      placeholder="عنوان القسم..."
                    />
                 </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-4">
                    <div className="md:col-span-2">
                    <input
                        type="text"
                        value={q.text}
                        onChange={(e) => updateQuestion(qIndex, 'text', e.target.value)}
                        className="w-full p-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 font-medium focus:ring-2 focus:ring-emerald-500"
                        placeholder="السؤال"
                    />
                    </div>
                    <div>
                    <div className="relative">
                        <select
                            value={q.type}
                            onChange={(e) => updateQuestion(qIndex, 'type', e.target.value)}
                            className="appearance-none w-full p-3 pl-10 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 font-medium focus:ring-2 focus:ring-emerald-500 outline-none transition cursor-pointer"
                        >
                            <option value="SHORT_ANSWER">إجابة قصيرة</option>
                            <option value="PARAGRAPH">فقرة</option>
                            <option value="MULTIPLE_CHOICE">خيارات متعددة</option>
                            <option value="CHECKBOXES">مربعات اختيار</option>
                            <option value="DROPDOWN">قائمة منسدلة</option>
                            <option value="LINEAR_SCALE">مقياس خطي</option>
                            <option value="RATING">تقييم بالنجوم</option>
                            <option value="DATE">تاريخ</option>
                            <option value="TIME">وقت</option>
                        </select>
                        <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-gray-400">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                        </div>
                    </div>
                    </div>
                </div>
              )}

              {/* Options renderer based on type */}
              {['MULTIPLE_CHOICE', 'CHECKBOXES', 'DROPDOWN'].includes(q.type) && q.options && Array.isArray(q.options) && (
                <div className="mt-4 space-y-3 pl-2">
                  {q.options.map((opt, oIndex) => {
                      const optText = typeof opt === 'object' && opt !== null ? opt.text : opt;
                      const optPoints = typeof opt === 'object' && opt !== null ? opt.points : 0;
                      return (
                    <div key={oIndex} className="flex gap-3 items-center">
                      <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex-shrink-0" style={{ borderRadius: q.type === 'CHECKBOXES' ? '4px' : '50%' }}></div>
                      <input
                        type="text"
                        value={optText}
                        onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                        className="flex-1 p-2 border-b border-gray-200 dark:border-gray-600 bg-transparent focus:border-emerald-500 outline-none transition"
                        placeholder={`خيار ${oIndex + 1}`}
                      />
                      {isScored && (
                         <div className="flex items-center gap-1 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-1 rounded-lg border border-emerald-100 dark:border-emerald-800">
                             <span className="text-xs text-emerald-700 dark:text-emerald-400 font-bold">النقاط:</span>
                             <input 
                                type="number" 
                                min="0" 
                                value={optPoints} 
                                onChange={(e) => updateOptionPoints(qIndex, oIndex, e.target.value)}
                                className="w-16 p-1 text-sm text-center bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded focus:border-emerald-500 outline-none"
                             />
                         </div>
                      )}
                      {q.options.length > 1 && (
                        <button onClick={() => removeOption(qIndex, oIndex)} className="text-gray-400 hover:text-red-500 p-2">
                          <TrashIcon className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  )})}
                  <button onClick={() => addOption(qIndex)} type="button" className="text-sm text-blue-600 hover:text-blue-800 mt-2 flex items-center gap-1">
                    إضافة خيار
                  </button>
                </div>
              )}

              {q.type === 'LINEAR_SCALE' && q.options && !Array.isArray(q.options) && (
                  <div className="mt-4 flex items-center gap-4 bg-gray-50 dark:bg-gray-700/30 p-4 rounded-lg">
                      <select value={q.options.min} onChange={(e) => updateLinearScale(qIndex, 'min', parseInt(e.target.value))} className="p-2 border rounded">
                          <option value="0">0</option>
                          <option value="1">1</option>
                      </select>
                      <span>إلى</span>
                      <select value={q.options.max} onChange={(e) => updateLinearScale(qIndex, 'max', parseInt(e.target.value))} className="p-2 border rounded">
                          {[2,3,4,5,6,7,8,9,10].map(n => <option key={n} value={n}>{n}</option>)}
                      </select>

                      <div className="flex-1 flex flex-col gap-2 ml-4 border-r-2 border-gray-200 pr-4">
                          <div className="flex items-center gap-2">
                              <span className="text-gray-500 text-sm w-4">{q.options.min}</span>
                              <input type="text" value={q.options.minLabel} onChange={(e) => updateLinearScale(qIndex, 'minLabel', e.target.value)} placeholder="تسمية (اختياري)" className="flex-1 p-1 border-b bg-transparent" />
                          </div>
                          <div className="flex items-center gap-2">
                              <span className="text-gray-500 text-sm w-4">{q.options.max}</span>
                              <input type="text" value={q.options.maxLabel} onChange={(e) => updateLinearScale(qIndex, 'maxLabel', e.target.value)} placeholder="تسمية (اختياري)" className="flex-1 p-1 border-b bg-transparent" />
                          </div>
                      </div>
                  </div>
              )}

              {q.type === 'SHORT_ANSWER' && (
                  <div className="mt-4 w-full p-4 rounded-xl border border-dashed border-gray-300 dark:border-gray-600 bg-gray-50/50 dark:bg-gray-800/50">
                      <span className="text-gray-400 dark:text-gray-500 font-medium">نص إجابة قصيرة</span>
                  </div>
              )}

              {q.type === 'PARAGRAPH' && (
                  <div className="mt-4 w-full p-4 rounded-xl border border-dashed border-gray-300 dark:border-gray-600 bg-gray-50/50 dark:bg-gray-800/50 min-h-[100px]">
                      <span className="text-gray-400 dark:text-gray-500 font-medium">نص إجابة طويلة</span>
                  </div>
              )}

              {q.type === 'RATING' && (
                  <div className="mt-4 flex gap-2" dir="ltr">
                      {[1,2,3,4,5].map(i => (
                          <svg key={i}
                                className="w-10 h-10 text-gray-300 fill-gray-100 dark:text-gray-600 dark:fill-gray-700" 
                                xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                          </svg>
                      ))}
                  </div>
              )}

              {q.type === 'DATE' && (
                  <div className="mt-4 border-b border-dotted border-gray-300 dark:border-gray-600 pb-2 flex items-center gap-2 text-gray-400">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                      <span>يوم / شهر / سنة</span>
                  </div>
              )}

              {q.type === 'TIME' && (
                  <div className="mt-4 border-b border-dotted border-gray-300 dark:border-gray-600 pb-2 flex items-center gap-2 text-gray-400">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                      <span>الوقت</span>
                  </div>
              )}

              <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-700 flex justify-end items-center gap-4">
                  <button onClick={() => duplicateQuestion(qIndex)} className="text-gray-400 hover:text-gray-600" title="تكرار">
                      <DocumentDuplicateIcon className="w-5 h-5" />
                  </button>
                  <button onClick={() => removeQuestion(qIndex)} className="text-gray-400 hover:text-red-500" title="حذف">
                      <TrashIcon className="w-5 h-5" />
                  </button>
                  <div className="w-px h-6 bg-gray-200 dark:bg-gray-600"></div>
                  {q.type !== 'SECTION_HEADER' && (
                    <div className="flex items-center gap-3">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">مطلوب</span>
                        <button
                            type="button"
                            onClick={() => updateQuestion(qIndex, 'isRequired', !q.isRequired)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${q.isRequired ? 'bg-emerald-600' : 'bg-gray-300 dark:bg-gray-600'}`}
                            dir="ltr"
                        >
                            <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${q.isRequired ? 'translate-x-6' : 'translate-x-1'}`}
                            />
                        </button>
                    </div>
                  )}
              </div>
            </div>
          ))}
        </div>

        {/* Floating action menu */}
        <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 bg-white dark:bg-gray-800 shadow-xl border border-gray-200 dark:border-gray-700 rounded-full px-6 py-3 flex gap-6 items-center z-10">
             <button onClick={addQuestion} className="flex flex-col items-center text-gray-600 hover:text-emerald-600 transition" title="إضافة سؤال">
                 <PlusIcon className="w-6 h-6" />
             </button>
             <button onClick={addSection} className="flex flex-col items-center text-gray-600 hover:text-blue-600 transition" title="إضافة قسم">
                 <div className="w-6 h-6 flex flex-col justify-center gap-1 items-center">
                     <div className="w-5 h-1 bg-current rounded-full"></div>
                     <div className="w-5 h-1 bg-current rounded-full"></div>
                 </div>
             </button>
             <div className="w-px h-8 bg-gray-200 dark:bg-gray-700"></div>
             <button
              onClick={() => setIsPreviewMode(true)}
              className="flex items-center gap-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 px-6 py-2 rounded-full font-bold transition whitespace-nowrap"
            >
              <EyeIcon className="w-5 h-5" />
              معاينة
            </button>
             <button
              onClick={handleSubmit}
              disabled={submitting}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-6 py-2 rounded-full font-bold transition whitespace-nowrap"
            >
              {submitting ? 'جاري التحديث...' : 'تحديث'}
            </button>
        </div>
      </div>
    </div>
  );
}
