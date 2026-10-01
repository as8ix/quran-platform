'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import CustomDatePicker from '../../../components/CustomDatePicker';
import * as htmlToImage from 'html-to-image';

// Simple loading spinner component for the public page
const Spinner = () => (
  <div className="flex justify-center items-center h-40">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
  </div>
);

export default function PublicSurveyPage({ params }) {
  const router = useRouter();
  const [survey, setSurvey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [results, setResults] = useState(null);
  const [errorQuestionId, setErrorQuestionId] = useState(null);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(-1);

  const groupedSections = useMemo(() => {
    if (!survey || !survey.questions) return [];
    
    const sections = [];
    let currentSection = { header: null, questions: [] };
    let questionCounter = 1;
    
    survey.questions.forEach((q) => {
      if (q.type === 'SECTION_HEADER') {
        if (currentSection.header || currentSection.questions.length > 0) {
          sections.push(currentSection);
        }
        currentSection = { header: q, questions: [] };
      } else {
        currentSection.questions.push({ ...q, displayIndex: questionCounter++ });
      }
    });
    
    if (currentSection.header || currentSection.questions.length > 0) {
      sections.push(currentSection);
    }
    
    return sections;
  }, [survey]);
  
  // Form state
  const [respondentName, setRespondentName] = useState('');
  const [respondentEmail, setRespondentEmail] = useState('');
  const [answers, setAnswers] = useState({});

  useEffect(() => {
    if (survey?.id && typeof window !== 'undefined') {
      const savedAnswers = localStorage.getItem(`survey_progress_${survey.id}`);
      if (savedAnswers) {
        try {
          setAnswers(JSON.parse(savedAnswers));
        } catch (e) {
          console.error('Failed to parse saved answers', e);
        }
      }
      
      const savedName = localStorage.getItem(`survey_name_${survey.id}`);
      if (savedName) {
        setRespondentName(savedName);
      }
    }
  }, [survey?.id]);

  useEffect(() => {
    if (survey?.id && Object.keys(answers).length > 0 && typeof window !== 'undefined') {
      localStorage.setItem(`survey_progress_${survey.id}`, JSON.stringify(answers));
    }
  }, [answers, survey?.id]);

  useEffect(() => {
    if (survey?.id && respondentName && typeof window !== 'undefined') {
      localStorage.setItem(`survey_name_${survey.id}`, respondentName);
    }
  }, [respondentName, survey?.id]);

  const downloadResultImage = async () => {
    const element = document.getElementById('result-card');
    if (!element) return;
    
    try {
      const dataUrl = await htmlToImage.toPng(element, { 
        quality: 1, 
        backgroundColor: '#ffffff',
        pixelRatio: 2
      });
      
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${survey?.title || 'survey_result'}.png`;
      link.click();
    } catch (error) {
      console.error('Error saving image:', error);
      toast.error('حدث خطأ أثناء حفظ الصورة');
    }
  };

  useEffect(() => {
    // React 19 / Next.js 15 requires awaiting params
    const unwrapParams = async () => {
      const p = await params;
      fetchSurvey(p.id);
    };
    unwrapParams();
  }, [params]);

  const fetchSurvey = async (id) => {
    try {
      const res = await fetch(`/api/surveys/${id}`);
      if (res.ok) {
        const data = await res.json();
        if (!data.isActive) {
          toast.error('هذا الاستبيان مغلق حالياً');
        }
        setSurvey(data);
      } else {
        toast.error('لم يتم العثور على الاستبيان');
      }
    } catch (error) {
      toast.error('حدث خطأ أثناء تحميل الاستبيان');
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerChange = (questionId, value) => {
    if (errorQuestionId === questionId) setErrorQuestionId(null);
    setAnswers(prev => ({
      ...prev,
      [questionId]: value
    }));
  };

  const handleCheckboxChange = (questionId, option, isChecked) => {
    if (errorQuestionId === questionId) setErrorQuestionId(null);
    setAnswers(prev => {
      const currentArr = Array.isArray(prev[questionId]) ? prev[questionId] : [];
      if (isChecked) {
        return { ...prev, [questionId]: [...currentArr, option] };
      } else {
        return { ...prev, [questionId]: currentArr.filter(o => o !== option) };
      }
    });
  };

  const validateCurrentSection = () => {
    if (!groupedSections[currentSectionIndex]) return true;
    
    for (const q of groupedSections[currentSectionIndex].questions) {
      const answer = answers[q.id];
      const isAnswerEmpty = 
         answer === undefined || 
         answer === null || 
         answer === '' || 
         (Array.isArray(answer) && answer.length === 0);

      if (q.isRequired && isAnswerEmpty) {
        setErrorQuestionId(q.id);
        const el = document.getElementById(`question-${q.id}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        toast.error('يرجى الإجابة على جميع الأسئلة المطلوبة في هذا القسم');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateCurrentSection()) {
      setErrorQuestionId(null);
      setCurrentSectionIndex(prev => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrev = () => {
    setCurrentSectionIndex(prev => Math.max(0, prev - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateCurrentSection()) return;

    setSubmitting(true);
    try {
      // Check if user is logged in
      const storedUser = localStorage.getItem('user');
      const user = storedUser ? JSON.parse(storedUser) : null;
      const isStudent = user?.role === 'STUDENT';
      
      const res = await fetch(`/api/surveys/${survey.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          respondentName: respondentName || user?.name || null,
          respondentEmail,
          userId: isStudent ? null : user?.id,
          studentId: isStudent ? user?.id : null,
          answers
        })
      });

      if (res.ok) {
        localStorage.removeItem(`survey_progress_${survey.id}`);
        localStorage.removeItem(`survey_name_${survey.id}`);

        if (survey.isScored) {
            let currentSectionName = 'القسم العام';
            let sections = {}; // key: sectionName, value: { score, maxScore }

            survey.questions.forEach(q => {
                if (q.type === 'SECTION_HEADER') {
                    currentSectionName = q.text || 'قسم بدون عنوان';
                    if (!sections[currentSectionName]) {
                        sections[currentSectionName] = { score: 0, maxScore: 0 };
                    }
                    return;
                }

                if (!sections[currentSectionName]) {
                    sections[currentSectionName] = { score: 0, maxScore: 0 };
                }

                if (['MULTIPLE_CHOICE', 'CHECKBOXES', 'DROPDOWN'].includes(q.type) && q.options) {
                    let qMax = 0;
                    let qScore = 0;
                    const ans = answers[q.id];

                    q.options.forEach(opt => {
                        const optText = typeof opt === 'object' && opt !== null ? opt.text : opt;
                        const optPoints = typeof opt === 'object' && opt !== null ? (Number(opt.points) || 0) : 0;
                        
                        if (q.type === 'CHECKBOXES') {
                            if (optPoints > 0) qMax += optPoints;
                            if (Array.isArray(ans) && ans.includes(optText)) {
                                qScore += optPoints;
                            }
                        } else {
                            if (optPoints > qMax) qMax = optPoints;
                            if (ans === optText) {
                                qScore += optPoints;
                            }
                        }
                    });

                    sections[currentSectionName].maxScore += qMax;
                    sections[currentSectionName].score += qScore;
                }
            });

            let totalScore = 0;
            let maxScore = 0;
            let sectionScores = [];

            Object.entries(sections).forEach(([name, data]) => {
                totalScore += data.score;
                maxScore += data.maxScore;
                if (data.maxScore > 0) {
                    sectionScores.push({ name, score: data.score, maxScore: data.maxScore });
                }
            });

            setResults({ totalScore, maxScore, sectionScores });
        }
        setSubmitted(true);
        toast.success('تم إرسال إجاباتك بنجاح. شكراً لك!');
      } else {
        toast.error('فشل في الإرسال');
      }
    } catch (error) {
      toast.error('حدث خطأ أثناء الإرسال');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Spinner />;

  if (!survey) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 text-center" dir="rtl">
        <h1 className="text-2xl font-bold text-gray-700">لم يتم العثور على الاستبيان</h1>
      </div>
    );
  }

  if (!survey.isActive && !submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 text-center" dir="rtl">
        <div className="bg-white p-8 rounded-xl shadow-sm max-w-md w-full">
          <div className="text-red-500 text-5xl mb-4">🔒</div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">الاستبيان مغلق</h1>
          <p className="text-gray-500">عذراً، هذا الاستبيان لم يعد يستقبل ردوداً حالياً.</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    if (survey.isScored && results) {
        const percentage = results.maxScore > 0 ? Math.round((results.totalScore / results.maxScore) * 100) : 0;
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4" dir="rtl">
                <div className="max-w-xl w-full flex flex-col gap-4">
                    <div id="result-card" className="bg-white p-8 rounded-3xl shadow-xl border-t-8 border-emerald-600 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-100 rounded-full blur-3xl opacity-50 -mr-10 -mt-10"></div>
                        <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-100 rounded-full blur-3xl opacity-50 -ml-10 -mb-10"></div>
                        
                        <div className="relative z-10 text-center mb-8">
                            <div className="inline-flex items-center justify-center w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full mb-4 shadow-inner">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                                </svg>
                            </div>
                            <h1 className="text-3xl font-black text-gray-800 mb-2">النتائج التفصيلية</h1>
                            <p className="text-gray-500 font-medium mb-4">{survey.title}</p>
                            {respondentName && <p className="text-emerald-700 font-bold bg-emerald-50 inline-block px-4 py-1 rounded-full">{respondentName}</p>}
                        </div>

                        {results.sectionScores.length > 0 ? (
                            <div className="relative z-10 space-y-4 pt-2">
                                {results.sectionScores.map((sec, idx) => {
                                    const secPercent = sec.maxScore > 0 ? Math.round((sec.score / sec.maxScore) * 100) : 0;
                                    return (
                                        <div key={idx} className="p-4 bg-gray-50/80 rounded-2xl border border-gray-100 mb-2">
                                            <div className="flex items-center justify-between mb-3">
                                                <span className="font-bold text-gray-800 leading-tight w-[70%]">{sec.name}</span>
                                                <span className="text-sm font-black text-emerald-600 bg-emerald-100 px-3 py-1 rounded-xl whitespace-nowrap">
                                                    {sec.score} / {sec.maxScore}
                                                </span>
                                            </div>
                                            <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden block">
                                                <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${secPercent}%` }}></div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="relative z-10 text-center py-8">
                                <p className="text-gray-500">تم تسجيل الرد بنجاح.</p>
                            </div>
                        )}
                    </div>

                    <button 
                        onClick={downloadResultImage}
                        className="w-full py-4 bg-gray-900 hover:bg-gray-800 text-white rounded-2xl font-bold shadow-lg shadow-gray-200 transition-all flex items-center justify-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                        حفظ النتيجة كصورة
                    </button>
                    
                    <button onClick={() => window.location.reload()} className="text-gray-500 hover:text-gray-700 underline text-sm mt-2">
                        تقديم إجابة أخرى
                    </button>
                </div>
            </div>
        );
    }

    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 text-center" dir="rtl">
        <div className="bg-white p-8 rounded-3xl shadow-sm max-w-md w-full border-t-8 border-emerald-500">
          <div className="text-emerald-500 text-6xl mb-6">✅</div>
          <h1 className="text-3xl font-black text-gray-800 mb-3">شكراً لمشاركتك!</h1>
          <p className="text-gray-500 mb-8 font-medium">تم تسجيل إجاباتك بنجاح في النظام.</p>
          <button onClick={() => window.location.reload()} className="px-6 py-3 bg-emerald-50 text-emerald-700 rounded-xl font-bold hover:bg-emerald-100 transition-colors w-full">
            تقديم رد آخر
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8" dir="rtl">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-t-xl p-8 border-t-8 border-emerald-600 shadow-sm mb-4">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">{survey.title}</h1>
          {survey.description && (
            <p className="text-gray-600 whitespace-pre-wrap">{survey.description}</p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Questions */}
          {currentSectionIndex === -1 ? (
            <div className="bg-white rounded-xl p-8 shadow-sm border-2 border-emerald-100 text-center space-y-6">
                <div className="text-emerald-500 text-6xl mb-4">🌟</div>
                <h2 className="text-3xl font-black text-gray-800">أهلاً بك في هذا المقياس</h2>
                <div className="text-gray-700 text-lg leading-relaxed space-y-4 font-medium text-right bg-emerald-50 p-6 rounded-2xl border border-emerald-200">
                    <p className="flex gap-2">
                        <span>🎯</span> 
                        <span><strong>الهدف:</strong> يهدف هذا المقياس إلى إعانتك على فهم ذاتك، ومعرفة مقومات التربية الذاتية لديك، لتبني عليها وتطورها في مسيرتك.</span>
                    </p>
                    <p className="flex gap-2">
                        <span>💡</span> 
                        <span><strong>تذكر:</strong> هذا المقياس صُمم من أجلك ولنفعك الشخصي، فليس هناك نجاح أو رسوب، بل هي نافذة لتطوير الذات والارتقاء بها.</span>
                    </p>
                    <p className="flex gap-2">
                        <span>🔍</span> 
                        <span><strong>نصيحة:</strong> تحرّى الصدق والشفافية التامة في إجاباتك، فأنت طبيب نفسك، وكلما كانت الإجابات دقيقة ومطابقة للواقع، كانت النتيجة أكثر فائدة لك في وضع خططك المستقبلية وعلاج القصور.</span>
                    </p>
                </div>

                <div className="text-right space-y-2 pt-2 pb-2">
                  <label className="block text-gray-700 font-bold mb-2">الاسم:</label>
                  <input 
                    type="text" 
                    value={respondentName}
                    onChange={(e) => setRespondentName(e.target.value)}
                    placeholder="اكتب اسمك هنا..."
                    className="w-full p-4 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-gray-50 focus:bg-white transition-all duration-200 shadow-sm text-gray-800 placeholder-gray-400 font-medium"
                    required
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!respondentName.trim()) {
                      toast.error('الرجاء كتابة اسمك للبدء في المقياس');
                      return;
                    }
                    setCurrentSectionIndex(0);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-10 py-4 rounded-xl font-bold text-lg transition-all shadow-md hover:shadow-lg w-full mt-4 inline-flex items-center justify-center gap-2"
                >
                  توكلت على الله، لنبدأ 
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 rotate-180" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
            </div>
          ) : (
          groupedSections.length > 0 && groupedSections[currentSectionIndex] && (
            <div className="space-y-6">
              {groupedSections[currentSectionIndex].header && (
                  <div className="bg-emerald-600 text-white rounded-xl p-6 shadow-sm mb-2 mt-4">
                      <h2 className="text-2xl font-bold">{groupedSections[currentSectionIndex].header.text}</h2>
                  </div>
              )}
              {groupedSections[currentSectionIndex].questions.map((q) => {
                return (
                  <div 
                    key={q.id} 
                    id={`question-${q.id}`}
                    className={`bg-white rounded-xl p-6 shadow-sm border-2 transition-all duration-300 ${errorQuestionId === q.id ? 'border-red-500 shadow-red-100' : 'border-transparent'}`}
                  >
                    <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-start gap-1">
                      <span>{q.displayIndex}.</span>
                <span>{q.text}</span>
                {q.isRequired && <span className="text-red-500" title="سؤال إلزامي">*</span>}
              </h3>
              
              {(q.type === 'SHORT_ANSWER' || q.type === 'TEXT') && (
                <input
                  type="text"
                  value={answers[q.id] || ''}
                  onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                  className="w-full p-4 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-gray-50 focus:bg-white transition-all duration-200 shadow-sm text-gray-800 placeholder-gray-400 font-medium"
                  placeholder="إجابتك القصيرة..."
                />
              )}

              {q.type === 'PARAGRAPH' && (
                <textarea
                  value={answers[q.id] || ''}
                  onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                  className="w-full p-4 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none min-h-[120px] resize-y bg-gray-50 focus:bg-white transition-all duration-200 shadow-sm text-gray-800 placeholder-gray-400 font-medium leading-relaxed"
                  placeholder="إجابتك التفصيلية..."
                />
              )}

              {q.type === 'MULTIPLE_CHOICE' && q.options && (
                <div className="space-y-2">
                  {q.options.map((optRaw, optIndex) => {
                    const optText = typeof optRaw === 'object' && optRaw !== null ? optRaw.text : optRaw;
                    return (
                    <label key={optIndex} className="flex items-center gap-3 p-2 rounded-md hover:bg-gray-50 cursor-pointer">
                      <input
                        type="radio"
                        name={`question_${q.id}`}
                        value={optText}
                        checked={answers[q.id] === optText}
                        onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                        className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 border-gray-300"
                      />
                      <span className="text-gray-700">{optText}</span>
                    </label>
                  )})}
                </div>
              )}

              {q.type === 'CHECKBOXES' && q.options && (
                <div className="space-y-2">
                  {q.options.map((optRaw, optIndex) => {
                    const optText = typeof optRaw === 'object' && optRaw !== null ? optRaw.text : optRaw;
                    return (
                    <label key={optIndex} className="flex items-center gap-3 p-2 rounded-md hover:bg-gray-50 cursor-pointer">
                      <input
                        type="checkbox"
                        name={`question_${q.id}`}
                        value={optText}
                        checked={(answers[q.id] || []).includes(optText)}
                        onChange={(e) => {
                          const currentAnswers = answers[q.id] || [];
                          if (e.target.checked) {
                            handleAnswerChange(q.id, [...currentAnswers, optText]);
                          } else {
                            handleAnswerChange(q.id, currentAnswers.filter(a => a !== optText));
                          }
                        }}
                        className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 border-gray-300"
                      />
                      <span className="text-gray-700">{optText}</span>
                    </label>
                  )})}
                </div>
              )}

              {q.type === 'DROPDOWN' && q.options && (
                <select
                  value={answers[q.id] || ''}
                  onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                  className="w-full p-3 rounded-md border border-gray-300 focus:ring-2 focus:ring-emerald-500 outline-none"
                >
                  <option value="">اختر إجابة...</option>
                  {q.options.map((optRaw, optIndex) => {
                    const optText = typeof optRaw === 'object' && optRaw !== null ? optRaw.text : optRaw;
                    return <option key={optIndex} value={optText}>{optText}</option>
                  })}
                </select>
              )}

              {q.type === 'RATING' && (
                <div className="flex gap-2 justify-center py-4 bg-gray-50 rounded-lg" dir="ltr">
                  {[1, 2, 3, 4, 5].map((rating) => {
                    const currentAns = parseInt(answers[q.id] || '0');
                    const isActive = rating <= currentAns;
                    return (
                    <label key={rating} className="cursor-pointer">
                      <input
                        type="radio"
                        name={`question_${q.id}`}
                        value={rating}
                        checked={answers[q.id] === String(rating)}
                        onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                        className="sr-only"
                      />
                      <svg 
                        className={`w-12 h-12 transition-colors ${isActive ? 'text-amber-400 fill-amber-400 drop-shadow-md' : 'text-gray-300 fill-gray-100 hover:fill-amber-200 hover:text-amber-300'}`} 
                        xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                      </svg>
                    </label>
                  )})}
                </div>
              )}

              {q.type === 'CHECKBOXES' && q.options && (
                <div className="space-y-2">
                  {q.options.map((opt, optIndex) => {
                    const isChecked = Array.isArray(answers[q.id]) && answers[q.id].includes(opt);
                    return (
                    <label key={optIndex} className="flex items-center gap-3 p-2 rounded-md hover:bg-gray-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => handleCheckboxChange(q.id, opt, e.target.checked)}
                        className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 border-gray-300"
                      />
                      <span className="text-gray-700">{opt}</span>
                    </label>
                  )})}
                </div>
              )}

              {q.type === 'DROPDOWN' && q.options && (
                <select
                  value={answers[q.id] || ''}
                  onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                  className="w-full p-3 rounded-md border border-gray-300 focus:ring-2 focus:ring-emerald-500 outline-none"
                >
                  <option value="" disabled>اختر إجابة...</option>
                  {q.options.map((opt, optIndex) => (
                    <option key={optIndex} value={opt}>{opt}</option>
                  ))}
                </select>
              )}

              {q.type === 'LINEAR_SCALE' && q.options && !Array.isArray(q.options) && (
                  <div className="flex flex-col gap-2">
                      <div className="flex justify-between text-sm text-gray-500 px-2">
                          <span>{q.options.minLabel || q.options.min}</span>
                          <span>{q.options.maxLabel || q.options.max}</span>
                      </div>
                      <div className="flex justify-between items-center bg-gray-50 p-4 rounded-lg">
                          {Array.from({length: q.options.max - q.options.min + 1}, (_, i) => q.options.min + i).map(val => (
                              <label key={val} className="flex flex-col items-center gap-2 cursor-pointer group">
                                  <input 
                                      type="radio" 
                                      name={`question_${q.id}`} 
                                      value={val}
                                      checked={answers[q.id] === String(val)}
                                      onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                                      className="w-5 h-5 text-emerald-600 focus:ring-emerald-500 border-gray-300" 
                                  />
                                  <span className="text-gray-600">{val}</span>
                              </label>
                          ))}
                      </div>
                  </div>
              )}

              {q.type === 'DATE' && (
                <div className="flex flex-row items-center justify-between gap-2 bg-white p-2 sm:p-3 rounded-2xl border border-gray-100 hover:border-emerald-500/30 w-full transition-all">
                  <div className="flex items-center gap-2 shrink-0">
                      <span className="p-2 bg-emerald-100 text-emerald-700 rounded-xl text-sm shadow-sm">📅</span>
                      <label className="text-sm font-black text-slate-700 whitespace-nowrap">اختر التاريخ</label>
                  </div>
                  <div className="relative flex-1 min-w-0">
                      <CustomDatePicker 
                          value={answers[q.id] || ''}
                          onChange={(val) => handleAnswerChange(q.id, val)}
                      />
                  </div>
                </div>
              )}

              {q.type === 'TIME' && (
                <div className="flex flex-row items-center justify-between gap-2 bg-white p-2 sm:p-3 rounded-2xl border-2 border-gray-100 hover:border-emerald-500/30 w-full transition-all">
                  <div className="flex items-center gap-2 shrink-0">
                      <span className="p-2 bg-emerald-100 text-emerald-700 rounded-xl text-sm shadow-sm">⏰</span>
                      <label className="text-sm font-black text-slate-700 whitespace-nowrap">اختر الوقت</label>
                  </div>
                  <div className="relative flex-1 min-w-0">
                      <input
                        type="time"
                        value={answers[q.id] || ''}
                        onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                        className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 focus:border-emerald-500 rounded-xl outline-none font-bold text-sm text-slate-800 shadow-inner hover:bg-white transition-all cursor-pointer text-center custom-time-picker"
                        dir="ltr"
                      />
                  </div>
                </div>
              )}
            </div>
          )})}
            </div>
          ))}

          {currentSectionIndex >= 0 && (
          <div className="pt-8 flex items-center justify-between gap-4 mt-6 border-t border-gray-200">
            {groupedSections.length > 1 && currentSectionIndex > 0 ? (
              <button
                type="button"
                onClick={handlePrev}
                className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-6 py-3 rounded-xl font-bold transition shadow-sm w-full sm:w-auto"
              >
                السابق
              </button>
            ) : <div />}

            {groupedSections.length > 1 && currentSectionIndex < groupedSections.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-3 rounded-xl font-bold transition shadow-sm w-full sm:w-auto"
              >
                التالي
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-3 rounded-xl font-bold transition shadow-sm w-full sm:w-auto disabled:opacity-50"
              >
                {submitting ? 'جاري الإرسال...' : 'إرسال الردود'}
              </button>
            )}
          </div>
          )}
        </form>
      </div>
    </div>
  );
}
