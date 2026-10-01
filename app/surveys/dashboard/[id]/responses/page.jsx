'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { ArrowRightIcon, ArrowDownTrayIcon, ChartPieIcon, UserIcon, TrashIcon } from '@heroicons/react/24/outline';
import Navbar from '../../../../components/Navbar';
import LoadingScreen from '../../../../components/LoadingScreen';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import * as htmlToImage from 'html-to-image';

const ResultCard = ({ response, survey }) => {
    const results = useMemo(() => {
        if (!survey.isScored) return null;

        let currentSectionName = 'القسم العام';
        let sections = {}; 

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
                
                const ansObj = response.answers.find(a => a.questionId === q.id);
                let ans = ansObj ? ansObj.value : undefined;
                try { if(ans) { const parsed = JSON.parse(ans); if(Array.isArray(parsed)) ans = parsed; } } catch(e) {}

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

        return { totalScore, maxScore, sectionScores };
    }, [response, survey]);

    if (!survey.isScored || !results) return null;

    const respondentName = response.user?.name || response.student?.name || response.respondentName || 'مشارك مجهول';
    const cardId = `result-card-${response.id}`;

    const downloadImage = async () => {
        const element = document.getElementById(cardId);
        if (!element) return;
        try {
            const dataUrl = await htmlToImage.toPng(element, { 
                quality: 1, 
                backgroundColor: '#ffffff',
                pixelRatio: 2
            });
            const link = document.createElement('a');
            link.href = dataUrl;
            link.download = `نتيجة_${respondentName}_${survey.title}.png`;
            link.click();
        } catch (error) {
            toast.error('حدث خطأ أثناء حفظ الصورة');
        }
    };

    return (
        <div className="mt-8 border-t pt-8 border-gray-100">
            <h4 className="text-lg font-bold mb-4 text-emerald-800">بطاقة النتيجة الخاصة بالطالب:</h4>
            <div className="max-w-xl mx-auto flex flex-col gap-4">
                <div id={cardId} className="bg-white p-8 rounded-3xl shadow-xl border-t-8 border-emerald-600 relative overflow-hidden" dir="rtl">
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
                        <p className="text-emerald-700 font-bold bg-emerald-50 inline-block px-4 py-1 rounded-full">{respondentName}</p>
                    </div>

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
                </div>

                <button 
                    onClick={downloadImage}
                    className="w-full py-4 bg-gray-900 hover:bg-gray-800 text-white rounded-2xl font-bold shadow-lg shadow-gray-200 transition-all flex items-center justify-center gap-2"
                >
                    <ArrowDownTrayIcon className="w-5 h-5" />
                    حفظ النتيجة كصورة
                </button>
            </div>
        </div>
    );
};

export default function SurveyResponsesPage({ params }) {
  const router = useRouter();
  const [surveyId, setSurveyId] = useState(null);
  const [survey, setSurvey] = useState(null);
  const [responses, setResponses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unwrapParams = async () => {
      const p = await params;
      setSurveyId(p.id);
      fetchSurveyData(p.id);
    };
    unwrapParams();
  }, [params]);

  const [activeTab, setActiveTab] = useState('summary'); // 'summary' or 'individuals'
  const [expandedResponseId, setExpandedResponseId] = useState(null);
  const [expandedSummarySections, setExpandedSummarySections] = useState({});

  const groupedSummarySections = useMemo(() => {
    if (!survey || !survey.questions) return [];
    
    const sections = [];
    let currentSection = { header: null, questions: [] };
    
    survey.questions.forEach((q) => {
      if (q.type === 'SECTION_HEADER') {
        if (currentSection.header || currentSection.questions.length > 0) {
          sections.push(currentSection);
        }
        currentSection = { header: q, questions: [] };
      } else {
        currentSection.questions.push(q);
      }
    });
    
    if (currentSection.header || currentSection.questions.length > 0) {
      sections.push(currentSection);
    }
    
    return sections;
  }, [survey]);

  // Expand all sections by default when sections are loaded
  useEffect(() => {
      if (groupedSummarySections.length > 0 && Object.keys(expandedSummarySections).length === 0) {
          const initialExpanded = {};
          groupedSummarySections.forEach((_, index) => {
              initialExpanded[index] = true;
          });
          setExpandedSummarySections(initialExpanded);
      }
  }, [groupedSummarySections]);

  const toggleSummarySection = (index) => {
      setExpandedSummarySections(prev => ({
          ...prev,
          [index]: !prev[index]
      }));
  };

  const fetchSurveyData = async (id) => {
    try {
      const [surveyRes, responsesRes] = await Promise.all([
        fetch(`/api/surveys/${id}`),
        fetch(`/api/surveys/${id}/responses`)
      ]);

      if (surveyRes.ok && responsesRes.ok) {
        const surveyData = await surveyRes.json();
        const responsesData = await responsesRes.json();
        setSurvey(surveyData);
        setResponses(responsesData);
      } else {
        toast.error('فشل في جلب البيانات');
      }
    } catch (error) {
      toast.error('حدث خطأ أثناء تحميل البيانات');
    } finally {
      setLoading(false);
    }
  };

  // Process data for charts
  const chartData = useMemo(() => {
    if (!survey || !responses) return {};
    
    const aggregated = {};
    
    survey.questions.forEach(q => {
      if (['MULTIPLE_CHOICE', 'CHECKBOXES', 'DROPDOWN', 'RATING', 'LINEAR_SCALE'].includes(q.type)) {
        const counts = {};
        
        responses.forEach(res => {
          const answerObj = res.answers.find(a => a.questionId === q.id);
          if (!answerObj) return;
          
          let val = answerObj.value;
          try {
            const parsed = JSON.parse(val);
            if (Array.isArray(parsed)) {
              parsed.forEach(v => {
                counts[v] = (counts[v] || 0) + 1;
              });
              return;
            }
          } catch(e) {}
          
          counts[val] = (counts[val] || 0) + 1;
        });

        aggregated[q.id] = Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
      } else if (q.type === 'SHORT_ANSWER' || q.type === 'PARAGRAPH') {
        const texts = [];
        responses.forEach(res => {
          const answerObj = res.answers.find(a => a.questionId === q.id);
          if (answerObj && answerObj.value.trim() !== '') {
            texts.push(answerObj.value);
          }
        });
        aggregated[q.id] = texts;
      }
    });

    return aggregated;
  }, [survey, responses]);

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#14b8a6'];

  const exportToExcel = async () => {
    if (!survey || !responses) return;
    
    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('ردود الاستبيان', {
        views: [{ rightToLeft: true }] // RTL for Arabic UI
      });

      // Define columns
      const columns = [
        { header: 'تاريخ الرد', key: 'date', width: 20 },
        { header: 'اسم المشارك', key: 'name', width: 25 },
        { header: 'البريد الإلكتروني', key: 'email', width: 25 }
      ];
      
      const validQuestions = survey.questions.filter(q => q.type !== 'SECTION_HEADER');
      validQuestions.forEach(q => {
          columns.push({ header: q.text, key: `q_${q.id}`, width: 35 });
      });

      worksheet.columns = columns;

      // Style Headers
      const headerRow = worksheet.getRow(1);
      headerRow.font = { name: 'Arial', family: 4, size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF059669' } // Emerald-600
      };
      headerRow.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      headerRow.height = 30;

      // Freeze top row
      worksheet.views = [
        { state: 'frozen', xSplit: 0, ySplit: 1, rightToLeft: true }
      ];

      // Add Data Rows
      responses.forEach(res => {
          const rowData = {
              date: new Date(res.createdAt).toLocaleString('ar-EG'),
              name: res.user?.name || res.student?.name || res.respondentName || 'مجهول',
              email: res.respondentEmail || ''
          };
          
          validQuestions.forEach(q => {
              const ans = res.answers.find(a => a.questionId === q.id);
              let val = ans ? ans.value : '';
              try {
                  const parsed = JSON.parse(val);
                  if (Array.isArray(parsed)) {
                      val = parsed.join(' ، ');
                  }
              } catch(e) {}
              rowData[`q_${q.id}`] = val;
          });
          
          const addedRow = worksheet.addRow(rowData);
          addedRow.alignment = { vertical: 'top', horizontal: 'right', wrapText: true };
      });

      // Generate Buffer and Save
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      saveAs(blob, `نتائج_${survey.title}.xlsx`);
      
    } catch (error) {
      toast.error('حدث خطأ أثناء تصدير الملف');
    }
  };

  const deleteResponse = async (responseId, e) => {
    if (e) e.stopPropagation();
    if (!confirm('هل أنت متأكد من حذف هذا الرد؟')) return;
    
    try {
      const res = await fetch(`/api/surveys/${surveyId}/responses?responseId=${responseId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        toast.success('تم حذف الرد بنجاح');
        setResponses(prev => prev.filter(r => r.id !== responseId));
      } else {
        toast.error('فشل في حذف الرد');
      }
    } catch (error) {
      toast.error('حدث خطأ أثناء الحذف');
    }
  };

  const deleteAllResponses = async () => {
    if (!confirm('تحذير: هل أنت متأكد من حذف جميع الردود نهائياً؟')) return;
    
    try {
      const res = await fetch(`/api/surveys/${surveyId}/responses`, {
        method: 'DELETE'
      });
      if (res.ok) {
        toast.success('تم حذف جميع الردود بنجاح');
        setResponses([]);
      } else {
        toast.error('فشل في حذف الردود');
      }
    } catch (error) {
      toast.error('حدث خطأ أثناء الحذف');
    }
  };

  if (loading) return <LoadingScreen />;
  if (!survey) return <div className="text-center py-20">لم يتم العثور على الاستبيان</div>;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white" dir="rtl">
      <Navbar title={`نتائج الاستبيان: ${survey.title}`} />
      
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 mt-16">
        <button onClick={() => router.push('/surveys/dashboard')} className="flex items-center gap-2 text-gray-500 hover:text-emerald-600 mb-6 transition">
          <ArrowRightIcon className="w-4 h-4" />
          <span>العودة للاستبيانات</span>
        </button>

        <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-100 dark:border-gray-700 mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold mb-2">{survey.title}</h1>
            <p className="text-gray-500 dark:text-gray-400">إجمالي الردود: <span className="font-bold text-emerald-600">{responses.length}</span> رد</p>
          </div>
          <div className="flex gap-2">
            <button 
                onClick={deleteAllResponses}
                disabled={responses.length === 0}
                className="flex items-center gap-2 bg-red-50 text-red-700 hover:bg-red-100 px-4 py-2 rounded-lg font-bold transition disabled:opacity-50"
            >
                <TrashIcon className="w-5 h-5" />
                حذف جميع الردود
            </button>
            <button 
              onClick={exportToExcel}
              className="flex items-center gap-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-4 py-2 rounded-lg font-bold transition"
            >
              <ArrowDownTrayIcon className="w-5 h-5" />
              تصدير للإكسل
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 dark:border-gray-700 mb-8">
            <button 
                onClick={() => setActiveTab('summary')}
                className={`flex items-center gap-2 py-3 px-6 font-bold border-b-2 transition-all ${activeTab === 'summary' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
                <ChartPieIcon className="w-5 h-5" />
                الملخص
            </button>
            <button 
                onClick={() => setActiveTab('individuals')}
                className={`flex items-center gap-2 py-3 px-6 font-bold border-b-2 transition-all ${activeTab === 'individuals' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
                <UserIcon className="w-5 h-5" />
                الردود الفردية
            </button>
        </div>

        {responses.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm">
            <p className="text-gray-500">لا يوجد أي ردود على هذا الاستبيان حتى الآن.</p>
          </div>
        ) : (
          <div>
            {activeTab === 'summary' && (
                <div className="space-y-6">
                    {groupedSummarySections.map((section, sectionIndex) => {
                        const isExpanded = expandedSummarySections[sectionIndex];
                        const headerText = section.header ? section.header.text : (sectionIndex === 0 ? 'معلومات عامة' : `قسم ${sectionIndex + 1}`);

                        return (
                            <div key={sectionIndex} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
                                <button 
                                    onClick={() => toggleSummarySection(sectionIndex)}
                                    className="w-full flex justify-between items-center p-6 bg-emerald-50/50 hover:bg-emerald-50 transition-colors border-b border-gray-100 dark:border-gray-700"
                                >
                                    <h2 className="text-xl font-bold text-emerald-800">{headerText}</h2>
                                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 text-emerald-600 transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                
                                {isExpanded && (
                                    <div className="p-6 space-y-8">
                                        {section.questions.map((q, qIndex) => {
                                            const data = chartData[q.id];

                                            return (
                                                <div key={q.id} className="bg-gray-50/50 dark:bg-gray-800/50 rounded-xl p-6 border border-gray-100 dark:border-gray-700">
                                                    <h3 className="text-lg font-medium text-gray-900 mb-6">{q.text}</h3>
                                                    
                                                    {['MULTIPLE_CHOICE', 'DROPDOWN'].includes(q.type) && data && data.length > 0 && (
                                                        <div className="flex flex-col md:flex-row items-center gap-8">
                                                            <div className="w-full md:w-1/2 h-64">
                                                                <ResponsiveContainer width="100%" height="100%">
                                                                    <PieChart>
                                                                        <Pie isAnimationActive={false} data={data} cx="50%" cy="50%" outerRadius={80} fill="#8884d8" dataKey="value" labelLine={false}>
                                                                            {data.map((entry, index) => (
                                                                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                                                            ))}
                                                                        </Pie>
                                                                        <RechartsTooltip />
                                                                    </PieChart>
                                                                </ResponsiveContainer>
                                                            </div>
                                                            <div className="w-full md:w-1/2 space-y-2">
                                                                {data.map((entry, index) => (
                                                                    <div key={index} className="flex items-center justify-between">
                                                                        <div className="flex items-center gap-2">
                                                                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                                                                            <span className="text-gray-700 text-sm">{entry.name}</span>
                                                                        </div>
                                                                        <span className="font-bold text-gray-900">{entry.value} ({Math.round((entry.value/responses.length)*100)}%)</span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {['CHECKBOXES', 'RATING', 'LINEAR_SCALE'].includes(q.type) && data && data.length > 0 && (
                                                        <div className="w-full h-72">
                                                            <ResponsiveContainer width="100%" height="100%">
                                                                <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }} layout="vertical">
                                                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                                                                    <XAxis type="number" />
                                                                    <YAxis dataKey="name" type="category" width={150} tick={{fontSize: 12}} />
                                                                    <RechartsTooltip />
                                                                    <Bar isAnimationActive={false} dataKey="value" fill="#10b981" radius={[0, 4, 4, 0]} barSize={30}>
                                                                        {data.map((entry, index) => (
                                                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                                                        ))}
                                                                    </Bar>
                                                                </BarChart>
                                                            </ResponsiveContainer>
                                                        </div>
                                                    )}

                                                    {['SHORT_ANSWER', 'PARAGRAPH'].includes(q.type) && data && data.length > 0 && (
                                                        <div className="bg-white rounded-xl p-4 max-h-64 overflow-y-auto space-y-2 border border-gray-200">
                                                            {data.map((text, i) => (
                                                                <div key={i} className="bg-gray-50 p-3 rounded text-sm text-gray-700">
                                                                    {text}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                        {section.questions.length === 0 && (
                                            <p className="text-gray-500 text-center py-4">لا توجد أسئلة في هذا القسم.</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {activeTab === 'individuals' && (
                <div className="space-y-4">
                    {responses.map((response, index) => (
                    <div key={response.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
                        <button 
                            onClick={() => setExpandedResponseId(expandedResponseId === response.id ? null : response.id)}
                            className="w-full flex justify-between items-center p-6 bg-gray-50/50 hover:bg-gray-50 transition-colors"
                        >
                            <div className="text-right">
                                <h3 className="font-bold text-lg text-emerald-700">رد رقم #{index + 1}</h3>
                                <p className="text-sm text-gray-500 mt-1 font-medium">
                                {response.user?.name || response.student?.name || response.respondentName || 'مشارك مجهول'}
                                {response.respondentEmail && ` (${response.respondentEmail})`}
                                </p>
                            </div>
                            <div className="flex items-center gap-4">
                                <span className="text-sm text-gray-400 font-medium">
                                    {new Date(response.createdAt).toLocaleString('ar-EG')}
                                </span>
                                <button
                                    onClick={(e) => deleteResponse(response.id, e)}
                                    className="p-2 text-red-500 hover:bg-red-100 rounded-lg transition-colors"
                                    title="حذف هذا الرد"
                                >
                                    <TrashIcon className="w-5 h-5" />
                                </button>
                                <svg xmlns="http://www.w3.org/2000/svg" className={`h-5 w-5 text-gray-400 transition-transform ${expandedResponseId === response.id ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                                </svg>
                            </div>
                        </button>
                        
                        {expandedResponseId === response.id && (
                            <div className="p-6 border-t border-gray-100 space-y-6">
                            {survey.questions.map((q) => {
                                if (q.type === 'SECTION_HEADER') return null;
                                const answer = response.answers.find(a => a.questionId === q.id);
                                let displayValue = answer ? answer.value : 'لم يُجب';
                                try {
                                    const parsed = JSON.parse(displayValue);
                                    if (Array.isArray(parsed)) {
                                        displayValue = parsed.join(' ، ');
                                    }
                                } catch(e) {}

                                return (
                                    <div key={q.id} className="bg-gray-50/50 p-4 rounded-xl border border-gray-100">
                                        <p className="text-sm font-bold text-gray-500 mb-2">{q.text}</p>
                                        <p className="text-gray-900 font-medium">{displayValue}</p>
                                    </div>
                                );
                            })}
                            <ResultCard response={response} survey={survey} />
                            </div>
                        )}
                    </div>
                    ))}
                </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
