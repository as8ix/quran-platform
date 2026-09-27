'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { ArrowRightIcon, ArrowDownTrayIcon, ChartPieIcon, UserIcon } from '@heroicons/react/24/outline';
import Navbar from '../../../../components/Navbar';
import LoadingScreen from '../../../../components/LoadingScreen';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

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
          <button 
            onClick={exportToExcel}
            className="flex items-center gap-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-4 py-2 rounded-lg font-bold transition"
          >
            <ArrowDownTrayIcon className="w-5 h-5" />
            تصدير للإكسل
          </button>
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
