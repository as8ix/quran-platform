'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { PlusIcon, TrashIcon, ChartBarIcon, LinkIcon, ArrowRightOnRectangleIcon, PencilSquareIcon } from '@heroicons/react/24/outline';
import Navbar from '../../components/Navbar';
import LoadingScreen from '../../components/LoadingScreen';
import PlanLockScreen from '../../components/PlanLockScreen';

export default function SurveysDashboardPage() {
  const router = useRouter();
  const [surveys, setSurveys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [subscription, setSubscription] = useState(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      router.push('/surveys/login');
      return;
    }
    const parsedUser = JSON.parse(storedUser);
    if (parsedUser.role !== 'SUPERVISOR' && parsedUser.role !== 'ADMIN' && parsedUser.role !== 'DEVELOPER') {
        toast.error('ليس لديك صلاحية للدخول');
        router.push('/surveys/login');
        return;
    }
    setUser(parsedUser);
    fetchSurveys();

    fetch('/api/subscription')
      .then(res => res.json())
      .then(data => {
        if (data?.subscription) setSubscription(data.subscription);
      })
      .catch(console.error);
  }, [router]);

  const fetchSurveys = async () => {
    try {
      const res = await fetch('/api/surveys');
      if (res.ok) {
        const data = await res.json();
        setSurveys(data);
      } else {
        toast.error('فشل في جلب الاستبيانات');
      }
    } catch (error) {
      toast.error('حدث خطأ');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('هل أنت متأكد من حذف هذا الاستبيان؟')) return;
    
    try {
      const res = await fetch(`/api/surveys/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('تم حذف الاستبيان');
        fetchSurveys();
      } else {
        toast.error('فشل في الحذف');
      }
    } catch (error) {
      toast.error('حدث خطأ');
    }
  };

  const copyLink = (id) => {
    const link = `${window.location.origin}/surveys/${id}`;
    navigator.clipboard.writeText(link);
    toast.success('تم نسخ الرابط');
  };

  const logout = () => {
      localStorage.removeItem('user');
      router.push('/surveys/login');
  }

  if (loading || !user) return <LoadingScreen />;

  if (subscription && subscription.plan !== 'PRO') {
    return (
      <PlanLockScreen
        plan="PRO"
        featureTitle="نظام الاستبيانات والتقييمات التربوية 📋"
        featureDescription="إنشاء الاستبيانات وتوزيعها على الطلاب والمعلمين وأولياء الأمور وتحليل استجاباتهم متاح حصرياً للباقة الاحترافية."
        backUrl="/supervisor"
        backLabel="العودة للوحة الإشراف"
        userType="supervisor"
        userName={user?.name}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white" dir="rtl">
      <Navbar title="إدارة الاستبيانات" />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 mt-16">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">الاستبيانات الخاصة بالفريق</h1>
          <div className="flex gap-4">
              <button
                onClick={() => router.push('/surveys/dashboard/create')}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition shadow-sm"
              >
                <PlusIcon className="w-5 h-5" />
                <span>إنشاء استبيان جديد</span>
              </button>
              <button
                onClick={logout}
                className="bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 px-4 py-2 rounded-lg flex items-center gap-2 transition"
              >
                <ArrowRightOnRectangleIcon className="w-5 h-5" />
                <span>تسجيل الخروج</span>
              </button>
          </div>
        </div>

        {surveys.length === 0 ? (
          <div className="text-center py-10 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
            <p className="text-gray-500 dark:text-gray-400 mb-4">لا يوجد استبيانات حتى الآن</p>
            <button
                onClick={() => router.push('/surveys/dashboard/create')}
                className="bg-emerald-100 text-emerald-700 px-4 py-2 rounded-lg inline-flex items-center gap-2"
              >
                <PlusIcon className="w-5 h-5" />
                <span>إنشاء أول استبيان</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {surveys.map(survey => (
              <div key={survey.id} className="bg-white dark:bg-gray-800 rounded-xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col hover:shadow-md transition">
                {survey.headerImage ? (
                   <div className="w-full h-32 bg-gray-200">
                       <img src={survey.headerImage} alt="Header" className="w-full h-full object-cover" />
                   </div>
                ) : (
                    <div className="w-full h-3 bg-emerald-500"></div>
                )}
                
                <div className="p-5 flex-1 flex flex-col">
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="font-bold text-lg truncate" title={survey.title}>{survey.title}</h3>
                      <span className={`px-2 py-1 text-xs rounded-full ${survey.isActive ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'}`}>
                        {survey.isActive ? 'نشط' : 'مغلق'}
                      </span>
                    </div>
                    
                    <p className="text-gray-500 dark:text-gray-400 text-sm mb-4 line-clamp-2 flex-1">
                      {survey.description || 'لا يوجد وصف'}
                    </p>
                    
                    <div className="flex justify-between items-center text-sm text-gray-500 dark:text-gray-400 mb-4 border-t border-gray-100 dark:border-gray-700 pt-4">
                      <span>الردود: <strong className="text-emerald-600 dark:text-emerald-400">{survey._count?.responses || 0}</strong></span>
                      <span>{new Date(survey.createdAt).toLocaleDateString('ar-EG')}</span>
                    </div>

                    <div className="flex justify-between gap-2 mt-auto">
                      <button onClick={() => router.push(`/surveys/dashboard/${survey.id}/responses`)} className="flex-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 py-2 rounded-lg flex items-center justify-center gap-1 transition text-sm font-medium">
                        <ChartBarIcon className="w-4 h-4" />
                        النتائج
                      </button>
                      <button onClick={() => copyLink(survey.id)} className="bg-blue-100 hover:bg-blue-200 text-blue-700 dark:bg-blue-900 dark:text-blue-200 dark:hover:bg-blue-800 p-2 rounded-lg transition" title="نسخ رابط المشاركة العام">
                        <LinkIcon className="w-5 h-5" />
                      </button>
                      <button onClick={() => router.push(`/surveys/dashboard/${survey.id}/edit`)} className="bg-amber-100 hover:bg-amber-200 text-amber-700 dark:bg-amber-900 dark:text-amber-200 dark:hover:bg-amber-800 p-2 rounded-lg transition" title="تعديل الاستبيان">
                        <PencilSquareIcon className="w-5 h-5" />
                      </button>
                      <button onClick={() => handleDelete(survey.id)} className="bg-red-100 hover:bg-red-200 text-red-700 dark:bg-red-900 dark:text-red-200 dark:hover:bg-red-800 p-2 rounded-lg transition" title="حذف">
                        <TrashIcon className="w-5 h-5" />
                      </button>
                    </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
