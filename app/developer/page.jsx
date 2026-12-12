'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Navbar from '../components/Navbar';
import StatsCard from '../components/StatsCard';
import LoadingScreen from '../components/LoadingScreen';
import ResetPasswordModal from '../components/ResetPasswordModal';
import { useTheme } from '../components/ThemeProvider';
import { QRCodeSVG } from 'qrcode.react';

// Note: generateInvoiceToken has been moved to API for JWT security

// Formatting helpers ensuring pure Western digits (1234567890) on all environments
function formatStandardDate(dateInput) {
    if (!dateInput) return '-';
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return '-';
    const day = d.getDate();
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
}

function formatStandardTime(dateInput) {
    if (!dateInput) return '';
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return '';
    let hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'م' : 'ص';
    hours = hours % 12 || 12;
    return `${hours}:${minutes} ${ampm}`;
}

function formatStandardDateTime(dateInput) {
    if (!dateInput) return '-';
    return `${formatStandardDate(dateInput)}، ${formatStandardTime(dateInput)}`;
}

function convertReceiptToInvoice(rec) {
    if (!rec) return null;
    const d = new Date(rec.reviewedAt || rec.createdAt);
    const dateStr = formatStandardDate(d);
    const year = d.getFullYear() || 2026;
    const invNumber = `INV-${year}-${String(rec.id).padStart(3, '0')}`;

    return {
        id: invNumber,
        receiptId: rec.id,
        subscriptionId: rec.subscriptionId,
        mosqueId: rec.mosqueId,
        mosqueName: rec.mosque?.name || `مسجد #${rec.mosqueId}`,
        plan: rec.planRequested, // 'BASIC', 'ADVANCED', 'PRO'
        billingCycle: rec.billingCycle || 'MONTHLY',
        amount: Number(rec.amount) || 0,
        date: dateStr,
        dueDate: dateStr,
        status: 'PAID',
        paymentMethod: 'BANK_TRANSFER',
        senderName: rec.senderName || '',
        senderBank: rec.senderBank || '',
        adminNote: rec.adminNote || '',
        isFromApprovedReceipt: true,
    };
}


export default function DeveloperDashboard() {
    const router = useRouter();
    const { mounted } = useTheme();

    const [user, setUser] = useState(null);
    const [stats, setStats] = useState({ studentsCount: 0, teachersCount: 0, totalJuz: 0, halaqatCount: 0 });
    const [users, setUsers] = useState([]);
    const [mosques, setMosques] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    // Active Sidebar Tab State (default to 'overview')
    const [activeTab, setActiveTab] = useState('overview');
    const [openMosques, setOpenMosques] = useState({});

    const toggleMosque = (id) => {
        setOpenMosques(prev => ({ ...prev, [id]: !prev[id] }));
    };

    // Dynamic financial and subscription states
    const [subscriptions, setSubscriptions] = useState([
        { id: 1, name: 'جامع الحديقة', neighborhood: 'حي السلامة', plan: 'Advanced', fee: 400, status: 'ACTIVE', renewalDate: '2026-07-01', contactPhone: '+966 50 123 4567' }
    ]);

    const [invoices, setInvoices] = useState([]);
    const [invoiceSearch, setInvoiceSearch] = useState('');
    const filteredInvoices = invoices.filter(inv =>
        inv.id.toLowerCase().includes(invoiceSearch.toLowerCase()) ||
        inv.mosqueName.toLowerCase().includes(invoiceSearch.toLowerCase())
    );

    const [userSearch, setUserSearch] = useState('');
    const filteredUsers = users.filter(u =>
        u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.username.toLowerCase().includes(userSearch.toLowerCase())
    );

    const [subscriptionSearch, setSubscriptionSearch] = useState('');
    const filteredSubscriptions = subscriptions.filter(sub =>
        sub.name.toLowerCase().includes(subscriptionSearch.toLowerCase()) ||
        sub.neighborhood.toLowerCase().includes(subscriptionSearch.toLowerCase())
    );

    const [promoCodes, setPromoCodes] = useState([
        { code: 'WELCOME20', discount: 20, desc: 'خصم 20% للمساجد الجديدة' },
        { code: 'HADEQAH50', discount: 50, desc: 'خصم 50% خاص لجامع الحديقة' }
    ]);

    // Modal state for adding a subscription
    const [showSubModal, setShowSubModal] = useState(false);
    const [newSub, setNewSub] = useState({ name: '', neighborhood: 'حي السلامة', plan: 'Advanced', status: 'ACTIVE', contactPhone: '' });

    // State for viewing invoice receipt modal
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [secureToken, setSecureToken] = useState(null);
    const [invoiceToDelete, setInvoiceToDelete] = useState(null);
    const [deletingInvoice, setDeletingInvoice] = useState(false);
    const [subConfirmModal, setSubConfirmModal] = useState({ isOpen: false, sub: null, actionType: null });

    // Bank transfer receipts state
    const [receipts, setReceipts] = useState([]);
    const [receiptFilter, setReceiptFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'

    const displayedReceipts = receipts.filter(rec => {
        if (receiptFilter === 'PENDING') return rec.status === 'PENDING';
        if (receiptFilter === 'APPROVED') return rec.status === 'APPROVED';
        if (receiptFilter === 'REJECTED') return rec.status === 'REJECTED';
        return true;
    });
    const pendingReceiptsCount = receipts.filter(r => r.status === 'PENDING').length;
    const [selectedReceiptForReview, setSelectedReceiptForReview] = useState(null);
    const [adminReviewNote, setAdminReviewNote] = useState('');
    const [reviewSubmitting, setReviewSubmitting] = useState(false);


    const handleViewInvoice = async (inv) => {
        setSelectedInvoice(inv);
        setSecureToken(null); // Show loading spinner until generated
        try {
            const res = await fetch('/api/verify/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(inv)
            });
            if (res.ok) {
                const data = await res.json();
                setSecureToken(data.token);
            } else {
                toast.error("فشل في توليد رمز التحقق الآمن");
            }
        } catch (error) {
            console.error('Error generating secure token', error);
            toast.error("حدث خطأ في الاتصال");
        }
    };

    // Manual Invoice state
    const [showManualInvoiceModal, setShowManualInvoiceModal] = useState(false);
    const [newManualInvoice, setNewManualInvoice] = useState({
        mosqueId: '',
        mosqueName: '',
        plan: 'ADVANCED',
        billingCycle: 'MONTHLY',
        amount: 400,
        date: new Date().toISOString().split('T')[0],
        paymentMethod: 'BANK_TRANSFER'
    });

    // State for promo code generator
    const [newPromo, setNewPromo] = useState({ code: '', discount: 10, desc: '' });

    // Modal state for adding/editing users
    const [showUserModal, setShowUserModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editUserId, setEditUserId] = useState(null);
    const [newUser, setNewUser] = useState({ name: '', username: '', password: '', role: 'SUPERVISOR', mosqueId: '' });

    // Reset password modal state
    const [resetModalConfig, setResetModalConfig] = useState({ isOpen: false, targetId: null, targetName: '', role: '' });

    // Chart Data for student registration growth over the last 6 months (fetched from API)
    const monthlyGrowthData = stats.monthlyGrowthData || [
        { month: '-', value: 0, height: 10 },
        { month: '-', value: 0, height: 10 },
        { month: '-', value: 0, height: 10 },
        { month: '-', value: 0, height: 10 },
        { month: '-', value: 0, height: 10 },
        { month: '-', value: 0, height: 10 }
    ];


    const handleReviewReceipt = async (receiptId, action) => {
        try {
            setReviewSubmitting(true);
            const res = await fetch('/api/admin/subscription/review', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    receiptId,
                    action,
                    adminNote: adminReviewNote,
                }),
            });
            const resJson = await res.json();
            if (!res.ok) throw new Error(resJson.error || 'فشل اتخاذ الإجراء');

            if (action === 'APPROVE') {
                const approvedRec = resJson.receipt;
                const newInv = convertReceiptToInvoice({
                    ...approvedRec,
                    mosque: selectedReceiptForReview?.mosque || { name: `مسجد #${approvedRec?.mosqueId}` },
                });

                if (newInv) {
                    setInvoices(prev => [newInv, ...prev.filter(i => i.id !== newInv.id)]);
                }

                toast.success(
                    `تم اعتماد الحوالة وتفعيل الباقة فوراً! وتم إصدار سند قبض إلكتروني (${newInv?.id || 'جديد'}) في سجل الفواتير والمستندات المالية 🧾🎉`,
                    { duration: 5000 }
                );
            } else {
                toast.error('تم رفض الإيصال وتسجيل الملاحظة للمشرف.');
            }

            setSelectedReceiptForReview(null);
            setAdminReviewNote('');
            fetchAllData();
        } catch (err) {
            toast.error(err.message || 'حدث خطأ أثناء المراجعة');
        } finally {
            setReviewSubmitting(false);
        }
    };

    const handleRequestToggleSubStatus = (sub) => {
        const isPausing = sub.status === 'ACTIVE';
        setSubConfirmModal({
            isOpen: true,
            sub,
            actionType: isPausing ? 'PAUSE' : 'ACTIVATE'
        });
    };

    const handleRequestCancelSub = (sub) => {
        setSubConfirmModal({
            isOpen: true,
            sub,
            actionType: 'CANCEL'
        });
    };

    const handleExecuteSubAction = () => {
        if (!subConfirmModal.sub || !subConfirmModal.actionType) return;
        const { sub, actionType } = subConfirmModal;

        if (actionType === 'PAUSE') {
            setSubscriptions(prev => prev.map(s => s.id === sub.id ? { ...s, status: 'SUSPENDED' } : s));
            toast.success(`تم إيقاف اشتراك ${sub.name} مؤقتاً ⏸️`);
        } else if (actionType === 'ACTIVATE') {
            setSubscriptions(prev => prev.map(s => s.id === sub.id ? { ...s, status: 'ACTIVE' } : s));
            toast.success(`تم تفعيل اشتراك ${sub.name} واستئناف الخدمات بنجاح ▶️`);
        } else if (actionType === 'CANCEL') {
            setSubscriptions(prev => prev.filter(s => s.id !== sub.id));
            toast.error(`تم إلغاء اشتراك ${sub.name} نهائياً 🛑`);
        }

        setSubConfirmModal({ isOpen: false, sub: null, actionType: null });
    };

    const fetchAllData = useCallback(async () => {
        setLoading(true);
        try {
            const [statsRes, usersRes, mosquesRes, receiptsRes] = await Promise.all([
                fetch('/api/stats'),
                fetch('/api/developer/users'),
                fetch('/api/developer/mosques'),
                fetch('/api/admin/subscription/review', {
                    headers: { 'x-client-role': 'DEVELOPER', 'x-user-role': 'DEVELOPER' }
                })
            ]);
            if (statsRes.ok) setStats(await statsRes.json());
            if (usersRes.ok) setUsers(await usersRes.json());
            if (mosquesRes.ok) setMosques(await mosquesRes.json());
            if (receiptsRes && receiptsRes.ok) {
                const recJson = await receiptsRes.json();
                const fetchedReceipts = recJson.receipts || [];
                setReceipts(fetchedReceipts);

                const approvedInvoices = fetchedReceipts
                    .filter(r => r.status === 'APPROVED')
                    .map(convertReceiptToInvoice)
                    .filter(Boolean);

                setInvoices(approvedInvoices);
            }
        } catch (error) {
            console.error("Error fetching developer data:", error);
            toast.error("فشل في تحميل البيانات");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) {
            router.push('/login');
            return;
        }
        const userObj = JSON.parse(storedUser);
        if (userObj.role !== 'DEVELOPER') {
            router.push('/login');
            return;
        }
        setUser(userObj);
        fetchAllData();
    }, [router, fetchAllData]);

    const handleExportInvoices = () => {
        const headers = ['رقم الفاتورة', 'المسجد', 'المبلغ', 'التاريخ', 'الباقة', 'الحالة'];
        const rows = invoices.map(inv => [
            inv.id,
            inv.mosqueName,
            inv.amount,
            inv.date,
            inv.plan,
            inv.status === 'PAID' ? 'مدفوعة' : inv.status
        ]);

        let csvContent = "data:text/csv;charset=utf-8,\uFEFF"
            + headers.join(",") + "\n"
            + rows.map(e => e.join(",")).join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "invoices_export.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success('تم تصدير الفواتير بنجاح');
    };

    const handleCreateManualInvoice = async (e) => {
        e.preventDefault();
        if (!newManualInvoice.mosqueId || !newManualInvoice.amount) {
            toast.error("الرجاء اختيار المسجد وتحديد المبلغ");
            return;
        }

        try {
            const selectedMosque = mosques.find(m => String(m.id) === String(newManualInvoice.mosqueId));
            const mosqueName = selectedMosque?.name || newManualInvoice.mosqueName || `مسجد #${newManualInvoice.mosqueId}`;

            const res = await fetch('/api/admin/subscription/review', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-client-role': 'DEVELOPER',
                    'x-user-role': 'DEVELOPER',
                },
                body: JSON.stringify({
                    action: 'CREATE_MANUAL',
                    mosqueId: Number(newManualInvoice.mosqueId),
                    mosqueName,
                    amount: Number(newManualInvoice.amount),
                    plan: newManualInvoice.plan || 'ADVANCED',
                    billingCycle: newManualInvoice.billingCycle || 'MONTHLY',
                    paymentMethod: newManualInvoice.paymentMethod || 'BANK_TRANSFER',
                }),
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'فشل تسجيل الدفعة في قاعدة البيانات');

            toast.success(`تم تسجيل الدفعة وتفعيل اشتراك (${mosqueName}) بنجاح! 🧾🎉`);
            setShowManualInvoiceModal(false);
            setNewManualInvoice({
                mosqueId: '',
                mosqueName: '',
                plan: 'ADVANCED',
                billingCycle: 'MONTHLY',
                amount: 400,
                date: new Date().toISOString().split('T')[0],
                paymentMethod: 'BANK_TRANSFER'
            });
            fetchAllData();
        } catch (err) {
            toast.error(err.message || "حدث خطأ أثناء تسجيل الدفعة");
        }
    };

    const handleCreateUser = async (e) => {
        e.preventDefault();
        if (!newUser.name || !newUser.username || (!isEditing && !newUser.password)) {
            toast.error("الرجاء تعبئة جميع الحقول المطلوبة");
            return;
        }

        setSubmitting(true);
        try {
            const url = '/api/developer/users';
            const method = isEditing ? 'PUT' : 'POST';
            const body = isEditing ? { ...newUser, id: editUserId } : newUser;

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (res.ok) {
                toast.success(isEditing ? 'تم تعديل الحساب بنجاح' : 'تم إضافة الحساب بنجاح');
                setShowUserModal(false);
                setNewUser({ name: '', username: '', password: '', role: 'SUPERVISOR', mosqueId: '' });
                setIsEditing(false);
                setEditUserId(null);
                fetchAllData();
            } else {
                const data = await res.json();
                toast.error(data.error || 'خطأ في العملية');
            }
        } catch (error) {
            toast.error('حدث خطأ في الاتصال بالسيرفر');
        } finally {
            setSubmitting(false);
        }
    };

    const openEditModal = (targetUser) => {
        setNewUser({
            name: targetUser.name,
            username: targetUser.username,
            password: '',
            role: targetUser.role,
            mosqueId: targetUser.mosque?.id || ''
        });
        setIsEditing(true);
        setEditUserId(targetUser.id);
        setShowUserModal(true);
    };

    const handleDeleteUser = (id, name) => {
        toast((t) => (
            <div className="premium-glass p-6 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col gap-4 min-w-[300px]" style={{ direction: 'rtl' }}>
                <div className="font-bold text-slate-800 dark:text-white text-lg">
                    هل أنت متأكد من حذف حساب &quot;{name}&quot;؟
                    <div className="text-sm text-red-500 mt-2 font-medium">سيتم حذفه نهائياً من النظام.</div>
                </div>
                <div className="flex gap-3 mt-2">
                    <button
                        onClick={() => { toast.dismiss(t.id); performDeleteUser(id); }}
                        className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700 transition-colors shadow-lg"
                    >
                        نعم، حذف
                    </button>
                    <button
                        onClick={() => toast.dismiss(t.id)}
                        className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl text-sm font-bold"
                    >
                        إلغاء
                    </button>
                </div>
            </div>
        ), { duration: 5000, position: 'top-center' });
    };

    const performDeleteUser = async (id) => {
        setDeletingId(id);
        try {
            const res = await fetch(`/api/developer/users?id=${id}`, { method: 'DELETE' });
            if (res.ok) {
                toast.success('تم حذف الحساب بنجاح');
                fetchAllData();
            } else {
                const data = await res.json();
                toast.error(data.error || 'لم يتم الحذف');
            }
        } catch {
            toast.error('حدث خطأ أثناء الاتصال بالسيرفر');
        } finally {
            setDeletingId(null);
        }
    };

    // Helper to generate fee based on subscription plan
    const getPlanFee = (planName) => {
        switch (planName) {
            case 'Basic': return 200;
            case 'Advanced': return 400;
            case 'Premium': return 600;
            case 'Enterprise': return 1000;
            default: return 0;
        }
    };

    const handleAddSubscription = async (e) => {
        e.preventDefault();
        if (!newSub.name) {
            toast.error("الرجاء مراجعة البيانات المدخلة (اسم المسجد مطلوب)");
            return;
        }

        try {
            const res = await fetch('/api/developer/mosques', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: newSub.name })
            });

            if (res.ok) {
                const createdMosque = await res.json();
                setMosques([...mosques, createdMosque]);

                // Keep the fake subscriptions state updated just for UI demonstration of the finance tab if needed
                const newId = subscriptions.length + 1;
                const fee = getPlanFee(newSub.plan);
                const nextRenewal = new Date();
                nextRenewal.setMonth(nextRenewal.getMonth() + 1);
                const renewalStr = nextRenewal.toISOString().split('T')[0];

                const createdSub = {
                    id: newId,
                    name: newSub.name,
                    neighborhood: newSub.neighborhood,
                    plan: newSub.plan,
                    fee,
                    status: newSub.status,
                    renewalDate: renewalStr,
                    contactPhone: newSub.contactPhone
                };

                setSubscriptions([...subscriptions, createdSub]);

                if (newSub.status === 'ACTIVE') {
                    const invoiceId = `INV-2026-${String(invoices.length + 1).padStart(3, '0')}`;
                    const newInvoice = {
                        id: invoiceId,
                        subscriptionId: newId,
                        mosqueName: newSub.name,
                        plan: newSub.plan,
                        amount: fee,
                        date: new Date().toISOString().split('T')[0],
                        dueDate: renewalStr,
                        status: 'PAID'
                    };
                    setInvoices([newInvoice, ...invoices]);
                }

                setShowSubModal(false);
                setNewSub({ name: '', neighborhood: 'حي السلامة', plan: 'Advanced', status: 'ACTIVE', contactPhone: '' });
                toast.success("تم إضافة المسجد بنجاح!");
            } else {
                const data = await res.json();
                toast.error(data.error || 'خطأ أثناء إضافة المسجد');
            }
        } catch (error) {
            toast.error('حدث خطأ في الاتصال بالسيرفر');
        }
    };

    const handleCreatePromoCode = (e) => {
        e.preventDefault();
        if (!newPromo.code || !newPromo.discount) {
            toast.error("الرجاء إدخال كود ونسبة خصم صالحة");
            return;
        }
        const formattedCode = newPromo.code.toUpperCase().replace(/\s+/g, '');
        // check if code exists
        if (promoCodes.some(p => p.code === formattedCode)) {
            toast.error("هذا الكود موجود بالفعل");
            return;
        }

        setPromoCodes([
            ...promoCodes,
            {
                code: formattedCode,
                discount: Number(newPromo.discount),
                desc: newPromo.desc || `خصم %${newPromo.discount} للمستفيدين`
            }
        ]);
        setNewPromo({ code: '', discount: 10, desc: '' });
        toast.success("تم إنشاء كود الخصم بنجاح!");
    };

    const confirmDeleteInvoice = (invOrId) => {
        const invObj = typeof invOrId === 'object' ? invOrId : invoices.find(i => i.id === invOrId);
        setInvoiceToDelete(invObj || invOrId);
    };

    const executeDeleteInvoice = async () => {
        if (!invoiceToDelete) return;
        const targetInv = typeof invoiceToDelete === 'object'
            ? invoiceToDelete
            : invoices.find(i => i.id === invoiceToDelete);

        setDeletingInvoice(true);
        try {
            const rId = targetInv?.receiptId || (typeof targetInv?.id === 'string' && targetInv.id.startsWith('INV-') ? parseInt(targetInv.id.split('-').pop(), 10) : targetInv?.id);

            if (rId) {
                const res = await fetch(`/api/admin/subscription/review?receiptId=${rId}`, {
                    method: 'DELETE',
                    headers: {
                        'x-client-role': 'DEVELOPER',
                        'x-user-role': 'DEVELOPER',
                    },
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || 'فشل حذف السند من السيرفر');
            }

            const targetId = targetInv?.id || invoiceToDelete;
            setInvoices(prev => prev.filter(inv => inv.id !== targetId));
            if (selectedInvoice?.id === targetId) {
                setSelectedInvoice(null);
            }
            toast.success("تم حذف السند المالي نهائياً من قاعدة البيانات 🗑️");
            setInvoiceToDelete(null);
            fetchAllData();
        } catch (err) {
            console.error("Error deleting invoice:", err);
            toast.error(err.message || "حدث خطأ أثناء حذف السند");
        } finally {
            setDeletingInvoice(false);
        }
    };

    const handleToggleSubStatus = (id) => {
        setSubscriptions(subscriptions.map(sub => {
            if (sub.id === id) {
                const nextStatus = sub.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
                toast.success(`تم تحديث حالة اشتراك ${sub.name}`);
                return { ...sub, status: nextStatus };
            }
            return sub;
        }));
    };

    if (!mounted || loading) return <LoadingScreen />;

    return (
        <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] font-noto rtl transition-colors duration-300 relative overflow-hidden print:bg-white print:text-black print:overflow-visible" dir="rtl">
            {/* Global Print Isolation Styles */}
            <style jsx global>{`
                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 10mm;
                    }
                    body, html {
                        background: #ffffff !important;
                        color: #000000 !important;
                        padding: 0 !important;
                        margin: 0 !important;
                    }
                    .no-print, [class*="print:hidden"] {
                        display: none !important;
                    }
                }
            `}</style>

            {/* Background Decorations */}
            <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden print:hidden">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/10 dark:bg-blue-500/5 rounded-full blur-[120px] animate-pulse"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500/10 dark:bg-indigo-500/5 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '2s' }}></div>
            </div>

            <div className="print:hidden">
                <Navbar userType="developer" userName={user?.name || 'المطور'} onLogout={() => router.push('/login')} displayId={user?.displayId} />
            </div>

            <div className="max-w-7xl mx-auto px-4 pt-28 pb-12 md:px-6 lg:px-8 relative z-10 print:hidden">
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                    {/* Sidebar navigation */}
                    <div className="lg:col-span-1">
                        <div className="premium-glass rounded-[2rem] p-6 border border-slate-100 dark:border-slate-800 flex flex-col gap-2 sticky top-28">
                            <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-3 mb-2">قائمة التحكم</h3>

                            <button
                                onClick={() => setActiveTab('overview')}
                                className={`w-full text-right px-4 py-3 rounded-xl font-bold transition-all flex items-center gap-3 ${activeTab === 'overview'
                                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                            >
                                <span className="text-lg">📊</span>
                                <span>الرئيسية والرسوم البيانية</span>
                            </button>

                            <button
                                onClick={() => setActiveTab('users')}
                                className={`w-full text-right px-4 py-3 rounded-xl font-bold transition-all flex items-center gap-3 ${activeTab === 'users'
                                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                            >
                                <span className="text-lg">👥</span>
                                <span>إدارة حسابات النظام</span>
                            </button>

                            <button
                                onClick={() => setActiveTab('finance')}
                                className={`w-full text-right px-4 py-3 rounded-xl font-bold transition-all flex items-center gap-3 ${activeTab === 'finance'
                                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                            >
                                <span className="text-lg">💰</span>
                                <span className="flex-1 text-right">الإدارة المالية والاشتراكات</span>
                                {pendingReceiptsCount > 0 && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500 text-white font-black animate-pulse shadow-sm">
                                        {pendingReceiptsCount} طلب
                                    </span>
                                )}
                            </button>

                            <button
                                onClick={() => setActiveTab('system')}
                                className={`w-full text-right px-4 py-3 rounded-xl font-bold transition-all flex items-center gap-3 ${activeTab === 'system'
                                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                            >
                                <span className="text-lg">⚙️</span>
                                <span>حالة الخوادم والنظام</span>
                            </button>
                        </div>
                    </div>

                    {/* Main Content Pane */}
                    <div className="lg:col-span-3">
                        {activeTab === 'overview' && (
                            <div className="space-y-8 animate-fade-in">
                                {/* Header */}
                                <div>
                                    <h1 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-3">
                                        نظرة عامة على <span className="text-blue-600 dark:text-blue-400 font-amiri text-5xl">المنصة</span>
                                    </h1>
                                    <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">تتبع أداء المنصة، نمو أعداد الطلاب، ومعدلات نشاط الحلقات</p>
                                </div>

                                {/* Platform Overview Cards */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <StatsCard label="المساجد المشتركة" value={subscriptions.length} icon="🏛️" color="from-purple-500 to-pink-600" trend={`${subscriptions.filter(s => s.status === 'ACTIVE').length} نشط حالياً`} />
                                    <StatsCard label="إجمالي الطلاب بالمنصة" value={stats.studentsCount} icon="👥" color="from-orange-500 to-amber-600" trend="نشطين في الحلقات" />
                                    <StatsCard label="المعلمون المسجلون" value={stats.teachersCount} icon="👨‍🏫" color="from-emerald-500 to-teal-600" trend="موزعين على الحلقات" />
                                    <StatsCard label="الدخل الشهري المتوقع" value={`${subscriptions.reduce((acc, sub) => sub.status === 'ACTIVE' ? acc + sub.fee : acc, 0)} ر.س`} icon="💰" color="from-blue-500 to-indigo-600" trend="بناءً على الباقات المفعلة" />
                                </div>

                                {/* Graphs & Charts Section */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <StatsCard
                                        label="طلبات بانتظار الاعتماد"
                                        value={`${pendingReceiptsCount} طلب`}
                                        icon="⏳"
                                        color="from-amber-500 to-orange-600"
                                        trend={pendingReceiptsCount > 0 ? "طلبات معلمين ومشرفين جديدة" : "لا توجد طلبات معلقة"}
                                    />
                                    {/* Monthly Student Growth Bar Chart */}
                                    <div className="md:col-span-2 premium-glass rounded-[2rem] p-6 border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
                                        <div>
                                            <h3 className="font-black text-lg text-slate-800 dark:text-white mb-1">نمو المشتركين والطلاب</h3>
                                            <p className="text-xs text-slate-400 dark:text-slate-500 mb-6">معدل نمو الطلاب المسجلين بالمنصة خلال الـ 6 أشهر الماضية</p>
                                        </div>

                                        {/* Chart body */}
                                        <div className="flex items-end justify-around gap-2 h-48 px-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                                            {monthlyGrowthData.map((item, index) => (
                                                <div key={index} className="flex-1 h-full flex flex-col justify-end items-center gap-2">
                                                    <div
                                                        className="w-full max-w-[40px] bg-gradient-to-t from-blue-600 to-cyan-500 rounded-t-xl hover:shadow-lg transition-all duration-300 relative group cursor-pointer"
                                                        style={{ height: `${item.height}%` }}
                                                    >
                                                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] py-1 px-2 rounded font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-20">
                                                            {item.value} طالب
                                                        </div>
                                                    </div>
                                                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">{item.month}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Platform Resources Usage */}
                                    <div className="md:col-span-1 premium-glass rounded-[2rem] p-6 border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
                                        <div>
                                            <h3 className="font-black text-lg text-slate-800 dark:text-white mb-1">استهلاك الموارد</h3>
                                            <p className="text-xs text-slate-400 dark:text-slate-500 mb-6">معدل استهلاك الموارد المتاحة وحسابات المشرفين</p>
                                        </div>

                                        <div className="space-y-4">
                                            {/* Students quota */}
                                            <div>
                                                <div className="flex justify-between text-xs font-bold mb-1">
                                                    <span className="text-slate-500">حسابات الطلاب</span>
                                                    <span className="text-blue-600 dark:text-blue-400">{stats.studentsCount} / 500</span>
                                                </div>
                                                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                                    <div className="bg-gradient-to-r from-blue-600 to-cyan-500 h-full rounded-full" style={{ width: `${Math.min(100, (stats.studentsCount / 500) * 100)}%` }}></div>
                                                </div>
                                            </div>

                                            {/* Teachers quota */}
                                            <div>
                                                <div className="flex justify-between text-xs font-bold mb-1">
                                                    <span className="text-slate-500">حسابات المعلمين</span>
                                                    <span className="text-emerald-600 dark:text-emerald-400">{stats.teachersCount} / 50</span>
                                                </div>
                                                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                                    <div className="bg-gradient-to-r from-emerald-600 to-teal-500 h-full rounded-full" style={{ width: `${Math.min(100, (stats.teachersCount / 50) * 100)}%` }}></div>
                                                </div>
                                            </div>

                                            {/* Halaqas quota */}
                                            <div>
                                                <div className="flex justify-between text-xs font-bold mb-1">
                                                    <span className="text-slate-500">الحلقات النشطة</span>
                                                    <span className="text-purple-600 dark:text-purple-400">{stats.halaqatCount} / 30</span>
                                                </div>
                                                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                                    <div className="bg-gradient-to-r from-purple-600 to-indigo-500 h-full rounded-full" style={{ width: `${Math.min(100, (stats.halaqatCount / 30) * 100)}%` }}></div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Jeddah Neighborhoods Geographic Distribution */}
                                <div className="premium-glass rounded-[2rem] p-8 border border-slate-100 dark:border-slate-800">
                                    <div className="flex items-center justify-between mb-6">
                                        <div>
                                            <h3 className="font-black text-lg text-slate-800 dark:text-white flex items-center gap-2">
                                                <span>📍</span> خريطة انتشار المساجد (جدة)
                                            </h3>
                                            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">تتبع التوسع الجغرافي للمنصة في أحياء مدينة جدة</p>
                                        </div>
                                        <span className="px-3 py-1 bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 rounded-full text-xs font-black">
                                            المنطقة الغربية 🇸🇦
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
                                        {[
                                            { name: 'حي السلامة', key: 'حي السلامة', desc: 'المقر الأول للمنصة' },
                                            { name: 'حي النعيم', key: 'حي النعيم', desc: 'مستهدف قريباً' },
                                            { name: 'حي الزهراء', key: 'حي الزهراء', desc: 'مستهدف قريباً' },
                                            { name: 'حي الروضة', key: 'حي الروضة', desc: 'مستهدف قريباً' },
                                            { name: 'حي المحمدية', key: 'حي المحمدية', desc: 'مستهدف قريباً' }
                                        ].map((n, idx) => {
                                            const activeMosquesInN = subscriptions.filter(s => s.neighborhood === n.key && s.status === 'ACTIVE');
                                            const count = activeMosquesInN.length;
                                            if (count > 0) {
                                                return (
                                                    <div key={idx} className="bg-emerald-500/[0.03] dark:bg-emerald-500/[0.01] border-2 border-emerald-500/30 rounded-2xl p-5 flex flex-col justify-between hover:scale-[1.02] transition-all relative overflow-hidden">
                                                        <div className="absolute top-0 right-0 w-12 h-12 bg-emerald-500/10 rounded-bl-full flex items-center justify-center">
                                                            <span className="text-emerald-600 dark:text-emerald-400 font-bold text-[10px]">نشط</span>
                                                        </div>
                                                        <div>
                                                            <h4 className="font-black text-slate-800 dark:text-white text-lg">{n.name}</h4>
                                                            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{n.desc}</p>
                                                        </div>
                                                        <div className="mt-6 flex items-baseline justify-between">
                                                            <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{count}</span>
                                                            <span className="text-xs font-bold text-slate-400">{activeMosquesInN.map(m => m.name).join('، ')} 🕌</span>
                                                        </div>
                                                    </div>
                                                );
                                            } else {
                                                return (
                                                    <div key={idx} className="bg-slate-500/[0.01] border border-slate-200/50 dark:border-slate-800/50 rounded-2xl p-5 flex flex-col justify-between hover:border-blue-500/30 transition-all opacity-60">
                                                        <div>
                                                            <h4 className="font-bold text-slate-700 dark:text-slate-300">{n.name}</h4>
                                                            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{n.desc}</p>
                                                        </div>
                                                        <div className="mt-6 flex items-baseline justify-between">
                                                            <span className="text-3xl font-bold text-slate-400">0</span>
                                                            <span className="text-xs text-slate-400">مسجد</span>
                                                        </div>
                                                    </div>
                                                );
                                            }
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'system' && (
                            <div className="space-y-8 animate-fade-in">
                                {/* Header */}
                                <div>
                                    <h1 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">
                                        حالة <span className="text-blue-600 dark:text-blue-400 font-amiri text-5xl">الخوادم والنظام</span>
                                    </h1>
                                    <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">مراقبة استهلاك الموارد وحالة الاتصال بقواعد البيانات وتجديد النطاقات</p>
                                </div>

                                {/* System DB Status Alert */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div className="p-6 premium-glass rounded-[2rem] border-2 border-emerald-500/30 dark:border-emerald-500/20 bg-emerald-500/[0.03] hover:scale-[1.02] transition-all flex flex-col justify-between">
                                        <div className="flex items-start gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center relative">
                                                <span className="w-4 h-4 bg-emerald-500 rounded-full animate-ping absolute"></span>
                                                <span className="w-3 h-3 bg-emerald-500 rounded-full relative z-10"></span>
                                            </div>
                                            <div>
                                                <h3 className="font-black text-slate-800 dark:text-white text-lg">قاعدة البيانات (Neon)</h3>
                                                <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-1">متصل وتعمل بكفاءة ممتازة</p>
                                            </div>
                                        </div>
                                        <div className="mt-6 p-4 bg-white/50 dark:bg-slate-900/50 rounded-xl border border-emerald-500/10">
                                            <div className="flex justify-between items-center text-xs font-bold text-slate-500 mb-2">
                                                <span>الاستجابة</span>
                                                <span className="text-emerald-600">~45ms</span>
                                            </div>
                                            <div className="w-full h-1.5 bg-emerald-500/20 rounded-full overflow-hidden">
                                                <div className="w-full h-full bg-emerald-500 rounded-full"></div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-6 premium-glass rounded-[2rem] border border-slate-200 dark:border-slate-800 hover:scale-[1.02] transition-all flex flex-col justify-between">
                                        <div className="flex items-start gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                                <span className="text-2xl">🖥️</span>
                                            </div>
                                            <div>
                                                <h3 className="font-black text-slate-800 dark:text-white text-lg">الخادم (Hetzner VPS)</h3>
                                                <p className="text-xs font-bold text-slate-500 mt-1">يُجدد في اليوم الرابع من كل شهر</p>
                                            </div>
                                        </div>
                                        <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3">
                                            <div>
                                                <div className="flex justify-between items-center text-xs font-bold text-slate-500 mb-1">
                                                    <span>CPU استهلاك</span>
                                                    <span>12%</span>
                                                </div>
                                                <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                    <div className="w-[12%] h-full bg-blue-500 rounded-full"></div>
                                                </div>
                                            </div>
                                            <div>
                                                <div className="flex justify-between items-center text-xs font-bold text-slate-500 mb-1">
                                                    <span>الذاكرة RAM</span>
                                                    <span>1.2GB / 4GB</span>
                                                </div>
                                                <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                    <div className="w-[30%] h-full bg-indigo-500 rounded-full"></div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-6 premium-glass rounded-[2rem] border-2 border-blue-500/20 dark:border-blue-500/10 hover:scale-[1.02] transition-all flex flex-col justify-between">
                                        <div className="flex items-start gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center">
                                                <span className="text-2xl">🌐</span>
                                            </div>
                                            <div>
                                                <h3 className="font-black text-slate-800 dark:text-white text-lg">صلاحية النطاق (Cloudflare)</h3>
                                                <p className="text-xs font-bold text-slate-500 mt-1">تشفير SSL نشط (آمن)</p>
                                            </div>
                                        </div>
                                        <div className="mt-6 p-4 bg-blue-50/50 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800/50 text-center">
                                            <p className="text-xs font-bold text-slate-500 mb-1">موعد التجديد القادم</p>
                                            <p className="text-xl font-black text-blue-600 dark:text-blue-400">1 يونيو 2027</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'users' && (
                            <div className="space-y-8 animate-fade-in">
                                {/* Header */}
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                    <div>
                                        <h1 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">
                                            إدارة <span className="text-blue-600 dark:text-blue-400 font-amiri text-5xl">الحسابات</span>
                                        </h1>
                                        <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">إدارة وتعديل صلاحيات المشرفين والمعلمين في النظام</p>
                                    </div>
                                    <div>
                                        <button
                                            onClick={() => {
                                                setIsEditing(false);
                                                setEditUserId(null);
                                                setNewUser({ name: '', username: '', password: '', role: 'SUPERVISOR', mosqueId: '' });
                                                setShowUserModal(true);
                                            }}
                                            className="flex items-center gap-2 px-6 py-3 bg-blue-600 dark:bg-blue-500 text-white rounded-2xl font-bold shadow-lg shadow-blue-200 dark:shadow-none hover:bg-blue-700 transition-all active:scale-95"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                                            </svg>
                                            إنشاء حساب جديد
                                        </button>
                                    </div>
                                </div>

                                {/* User Search Bar */}
                                <div className="relative mb-6">
                                    <input
                                        type="text"
                                        placeholder="ابحث بالاسم أو اسم المستخدم..."
                                        value={userSearch}
                                        onChange={(e) => setUserSearch(e.target.value)}
                                        className="w-full px-4 py-3 pr-10 bg-white dark:bg-slate-800/50 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold placeholder-slate-400 shadow-sm"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
                                </div>

                                {/* Collapsible Mosque Accordions */}
                                {Object.entries(
                                    filteredUsers.reduce((acc, user) => {
                                        const mosqueId = user.mosque?.id || 'unassigned';
                                        const mosqueName = user.mosque?.name || 'غير محدد (إدارة النظام)';
                                        if (!acc[mosqueId]) acc[mosqueId] = { name: mosqueName, users: [] };
                                        acc[mosqueId].users.push(user);
                                        return acc;
                                    }, {})
                                ).map(([mosqueId, group]) => (
                                    <div key={mosqueId} className="premium-glass rounded-[2rem] border border-slate-100 dark:border-slate-800 overflow-hidden mb-6">
                                        {/* Accordion Header */}
                                        <div
                                            onClick={() => toggleMosque(mosqueId)}
                                            className="p-6 bg-slate-500/[0.02] flex items-center justify-between cursor-pointer hover:bg-slate-500/[0.05] transition-all"
                                        >
                                            <div className="flex items-center gap-3">
                                                <span className="text-2xl">{mosqueId === 'unassigned' ? '🛡️' : '🕌'}</span>
                                                <div>
                                                    <h3 className="font-black text-slate-800 dark:text-white">{group.name}</h3>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <p className="text-xs text-slate-400 dark:text-slate-500">{group.users.length} حسابات مسجلة</p>
                                                        {mosqueId !== 'unassigned' && (
                                                            <>
                                                                <span className="text-slate-300 dark:text-slate-600">•</span>
                                                                {(() => {
                                                                    const sub = subscriptions.find(s => s.name === group.name) || { plan: 'Basic', status: 'ACTIVE' };
                                                                    const isAdvanced = sub.plan === 'Advanced';
                                                                    const isCustom = sub.plan === 'Custom';
                                                                    const planName = isAdvanced ? 'الباقة المتقدمة' : isCustom ? 'باقة مخصصة' : 'الباقة الأساسية';
                                                                    const isActive = sub.status === 'ACTIVE';

                                                                    return (
                                                                        <div className="flex items-center gap-1.5">
                                                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${isAdvanced ? 'bg-amber-100/50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' :
                                                                                    isCustom ? 'bg-purple-100/50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800' :
                                                                                        'bg-slate-100/80 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                                                                                }`}>
                                                                                {isAdvanced ? '👑' : isCustom ? '✨' : '📦'} {planName}
                                                                            </span>
                                                                            <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${isActive ? 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800/50' :
                                                                                    'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-900/20 dark:text-rose-400 dark:border-rose-800/50'
                                                                                }`}>
                                                                                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                                                                                {isActive ? 'نشط' : 'متوقف'}
                                                                            </span>
                                                                        </div>
                                                                    );
                                                                })()}
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <svg
                                                className={`w-5 h-5 text-slate-400 transition-transform duration-300 ${openMosques[mosqueId] ? 'rotate-180' : ''}`}
                                                fill="none" stroke="currentColor" viewBox="0 0 24 24"
                                            >
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </div>

                                        {/* Accordion Content */}
                                        {openMosques[mosqueId] && (
                                            <div className="p-8 border-t border-slate-100 dark:border-slate-800 animate-slide-down">
                                                <div className="overflow-x-auto">
                                                    <table className="w-full text-right border-collapse">
                                                        <thead>
                                                            <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 text-sm">
                                                                <th className="pb-4 font-bold">الاسم</th>
                                                                <th className="pb-4 font-bold">اسم المستخدم</th>
                                                                <th className="pb-4 font-bold">المسجد</th>
                                                                <th className="pb-4 font-bold">الدور والصلاحيات</th>
                                                                <th className="pb-4 font-bold">تاريخ الإنشاء</th>
                                                                <th className="pb-4 font-bold text-center">العمليات والتحكم</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {group.users.map((targetUser) => (
                                                                <tr key={targetUser.id} className="border-b border-slate-100/50 dark:border-slate-800/50 hover:bg-slate-500/[0.01] transition-colors">
                                                                    <td className="py-4 font-bold text-slate-800 dark:text-white flex items-center gap-3">
                                                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white bg-gradient-to-br ${targetUser.role === 'DEVELOPER' ? 'from-indigo-500 to-blue-600' :
                                                                                targetUser.role === 'SUPERVISOR' ? 'from-purple-500 to-pink-600' : 'from-emerald-400 to-teal-500'
                                                                            }`}>
                                                                            {targetUser.name.charAt(0)}
                                                                        </div>
                                                                        {targetUser.name}
                                                                    </td>
                                                                    <td className="py-4 font-semibold text-slate-500 dark:text-slate-400">{targetUser.username}</td>
                                                                    <td className="py-4 font-bold text-slate-700 dark:text-slate-300 text-sm">
                                                                        🕌 {targetUser.mosque?.name || 'غير محدد'}
                                                                    </td>
                                                                    <td className="py-4">
                                                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${targetUser.role === 'DEVELOPER' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400' :
                                                                                targetUser.role === 'SUPERVISOR' ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400' :
                                                                                    'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                                                            }`}>
                                                                            {targetUser.role === 'DEVELOPER' ? 'مطور المنصة' :
                                                                                targetUser.role === 'SUPERVISOR' ? 'مشرف عام' : 'معلم حلقة'}
                                                                        </span>
                                                                    </td>
                                                                    <td className="py-4 text-sm text-slate-400 dark:text-slate-500">{new Date(targetUser.createdAt).toLocaleDateString('ar-EG')}</td>
                                                                    <td className="py-4">
                                                                        <div className="flex items-center justify-center gap-2">
                                                                            <button
                                                                                onClick={() => openEditModal(targetUser)}
                                                                                className="px-3 py-1.5 bg-slate-100 hover:bg-blue-50 hover:text-blue-600 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold transition-all"
                                                                            >
                                                                                تعديل
                                                                            </button>
                                                                            <button
                                                                                onClick={() => setResetModalConfig({ isOpen: true, targetId: targetUser.id, targetName: targetUser.name, role: targetUser.role })}
                                                                                className="px-3 py-1.5 bg-slate-100 hover:bg-amber-50 hover:text-amber-600 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold transition-all"
                                                                            >
                                                                                كلمة المرور
                                                                            </button>
                                                                            {targetUser.role !== 'DEVELOPER' && (
                                                                                <button
                                                                                    onClick={() => handleDeleteUser(targetUser.id, targetUser.name)}
                                                                                    disabled={deletingId === targetUser.id}
                                                                                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold transition-all disabled:opacity-50"
                                                                                >
                                                                                    حذف
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}

                        {activeTab === 'finance' && (
                            <div className="space-y-8 animate-fade-in">
                                {/* Header */}
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                    <div>
                                        <h1 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">
                                            الإدارة <span className="text-blue-600 dark:text-blue-400 font-amiri text-5xl">المالية</span>
                                        </h1>
                                        <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">متابعة الفواتير، الاشتراكات الفعالة، والتحصيلات التلقائية للمنصة</p>
                                    </div>
                                    <div>
                                        <button
                                            onClick={() => setShowSubModal(true)}
                                            className="flex items-center gap-2 px-6 py-3 bg-blue-600 dark:bg-blue-500 text-white rounded-2xl font-bold shadow-lg shadow-blue-200 dark:shadow-none hover:bg-blue-700 transition-all active:scale-95 text-sm"
                                        >
                                            <span>➕</span> إضافة مسجد مشترك
                                        </button>
                                    </div>
                                </div>

                                {/* Financial Summary */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <StatsCard
                                        label="الدخل الشهري المتكرر (MRR)"
                                        value={`${subscriptions.reduce((acc, s) => s.status === 'ACTIVE' ? acc + s.fee : acc, 0)} ر.س`}
                                        icon="📈"
                                        color="from-blue-600 to-indigo-600"
                                        trend="بناءً على المشتركين النشطين حالياً"
                                    />
                                    <StatsCard
                                        label="إجمالي التحصيلات (المحصل)"
                                        value={`${invoices.filter(inv => inv.status === 'PAID').reduce((acc, inv) => acc + inv.amount, 0)} ر.س`}
                                        icon="💰"
                                        color="from-emerald-500 to-teal-600"
                                        trend="القيمة الإجمالية للفواتير المدفوعة"
                                    />
                                    <StatsCard
                                        label="الاشتراكات الموقوفة مؤقتاً"
                                        value={`${subscriptions.reduce((acc, s) => s.status === 'SUSPENDED' ? acc + s.fee : acc, 0)} ر.س`}
                                        icon="⏳"
                                        color="from-rose-500 to-red-600"
                                        trend="إجمالي قيمة الاشتراكات الموقوفة"
                                    />
                                </div>

                                {/* Bank Transfer Requests & Upgrade Applications */}
                                <div className="premium-glass rounded-[2.5rem] p-8 border border-slate-100 dark:border-slate-800">
                                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                                        <div>
                                            <div className="flex items-center gap-3">
                                                <h3 className="text-xl font-black text-slate-800 dark:text-white">طلبات التحويل البنكي وتجديد/ترقية الاشتراكات</h3>
                                                {pendingReceiptsCount > 0 && (
                                                    <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-500 text-white animate-pulse shadow-sm">
                                                        {pendingReceiptsCount} طلب بانتظار الاعتماد
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                طلبات تجديد وترقية الباقات الواردة من معلمي الباقة الأساسية ومشرفي المجمعات مع إيصالات التحويل.
                                            </p>
                                        </div>

                                        {/* Filters */}
                                        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs font-bold flex-wrap">
                                            <button
                                                type="button"
                                                onClick={() => setReceiptFilter('ALL')}
                                                className={`px-3 py-1.5 rounded-xl transition-all ${receiptFilter === 'ALL' ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm font-black' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'}`}
                                            >
                                                الكل ({receipts.length})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setReceiptFilter('PENDING')}
                                                className={`px-3 py-1.5 rounded-xl transition-all ${receiptFilter === 'PENDING' ? 'bg-amber-500 text-white shadow-sm font-black' : 'text-amber-600 dark:text-amber-400 hover:text-amber-700'}`}
                                            >
                                                قيد المراجعة ({receipts.filter(r => r.status === 'PENDING').length})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setReceiptFilter('APPROVED')}
                                                className={`px-3 py-1.5 rounded-xl transition-all ${receiptFilter === 'APPROVED' ? 'bg-emerald-600 text-white shadow-sm font-black' : 'text-emerald-600 hover:text-emerald-700'}`}
                                            >
                                                المعتمدة ({receipts.filter(r => r.status === 'APPROVED').length})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setReceiptFilter('REJECTED')}
                                                className={`px-3 py-1.5 rounded-xl transition-all ${receiptFilter === 'REJECTED' ? 'bg-rose-600 text-white shadow-sm font-black' : 'text-rose-600 hover:text-rose-700'}`}
                                            >
                                                المرفوضة ({receipts.filter(r => r.status === 'REJECTED').length})
                                            </button>
                                        </div>
                                    </div>

                                    {displayedReceipts.length === 0 ? (
                                        <div className="text-center py-12 text-slate-400 font-bold text-sm bg-slate-50/50 dark:bg-slate-900/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                                            لا توجد طلبات تحويل مطابقة للفلتر المحدد حالياً.
                                        </div>
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-right border-collapse text-xs">
                                                <thead>
                                                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500">
                                                        <th className="pb-3 font-bold">رقم الطلب</th>
                                                        <th className="pb-3 font-bold">الجهة / مقدم الطلب</th>
                                                        <th className="pb-3 font-bold">الباقة المطلوبة</th>
                                                        <th className="pb-3 font-bold">المبلغ</th>
                                                        <th className="pb-3 font-bold">المحول والبنك</th>
                                                        <th className="pb-3 font-bold">تاريخ الإرسال</th>
                                                        <th className="pb-3 font-bold">الحالة</th>
                                                        <th className="pb-3 font-bold text-center">الإجراء</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                                    {displayedReceipts.map((rec) => {
                                                        const isTeacherReq = rec.senderName?.includes('معلم') || rec.adminNote?.includes('معلم') || rec.planRequested === 'BASIC' || rec.mosque?.halaqas?.some(h => h.name?.includes('أساسية'));
                                                        return (
                                                            <tr key={rec.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                                                                <td className="py-3.5 font-mono font-bold text-slate-500">#{rec.id}</td>
                                                                <td className="py-3.5">
                                                                    <div className="font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                                                                        <span>🕌</span>
                                                                        <span>{rec.mosque?.name || `مسجد #${rec.mosqueId}`}</span>
                                                                    </div>
                                                                    <div className="flex items-center gap-1.5 mt-1">
                                                                        {isTeacherReq ? (
                                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                                                                                🧑‍🏫 طلب معلم (باقة أساسية)
                                                                            </span>
                                                                        ) : (
                                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                                                                                👔 طلب مشرف مجمع
                                                                            </span>
                                                                        )}
                                                                        {rec.mosque?.halaqas?.[0]?.name && (
                                                                            <span className="text-[10px] text-slate-400 font-bold">
                                                                                • {rec.mosque.halaqas[0].name}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                                <td className="py-3.5">
                                                                    <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black ${
                                                                        rec.planRequested === 'PRO'
                                                                            ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400'
                                                                            : rec.planRequested === 'ADVANCED'
                                                                                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400'
                                                                                : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400'
                                                                    }`}>
                                                                        {rec.planRequested === 'PRO' ? 'الاحترافية 👑' : rec.planRequested === 'ADVANCED' ? 'المتقدمة 🚀' : 'الأساسية'}
                                                                    </span>
                                                                    <span className="block text-[10px] text-slate-400 font-bold mt-0.5">
                                                                        {rec.billingCycle === 'YEARLY' ? 'سنوي (12 شهراً)' : 'شهري (30 يوماً)'}
                                                                    </span>
                                                                </td>
                                                                <td className="py-3.5 font-black text-sm text-emerald-600 dark:text-emerald-400">
                                                                    {rec.amount} <span className="text-[10px] text-slate-400 font-normal">ر.س</span>
                                                                </td>
                                                                <td className="py-3.5">
                                                                    <div className="font-bold text-slate-700 dark:text-slate-300">{rec.senderName || '-'}</div>
                                                                    <div className="text-[10px] text-slate-400 font-medium">{rec.senderBank || '-'}</div>
                                                                </td>
                                                                <td className="py-3.5 font-mono text-[11px] text-slate-500">
                                                                    {formatStandardDateTime(rec.createdAt)}
                                                                </td>
                                                                <td className="py-3.5">
                                                                    {rec.status === 'PENDING' ? (
                                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800 animate-pulse">
                                                                            <span>⏳</span> قيد المراجعة
                                                                        </span>
                                                                    ) : rec.status === 'APPROVED' ? (
                                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                                                                            <span>✓</span> معتمد ومفعل
                                                                        </span>
                                                                    ) : (
                                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800">
                                                                            <span>✕</span> مرفوض
                                                                        </span>
                                                                    )}
                                                                </td>
                                                                <td className="py-3.5 text-center">
                                                                    <div className="flex items-center justify-center gap-2">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setSelectedReceiptForReview(rec)}
                                                                            className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-600 hover:text-white transition-all font-black text-xs flex items-center gap-1 shadow-sm active:scale-95"
                                                                        >
                                                                            <span>🔍</span>
                                                                            <span>مراجعة الإيصال</span>
                                                                        </button>
                                                                        {rec.status === 'APPROVED' && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleViewInvoice(convertReceiptToInvoice(rec))}
                                                                                className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-all font-bold text-xs"
                                                                                title="عرض سند القبض المعتمد"
                                                                            >
                                                                                📄 سند
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>

                                {/* Mosque Subscriptions List */}
                                <div className="premium-glass rounded-[2.5rem] p-8 border border-slate-100 dark:border-slate-800">
                                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                                        <h3 className="text-xl font-black text-slate-800 dark:text-white">قائمة الاشتراكات النشطة والتجريبية</h3>
                                        <div className="relative w-full md:w-64">
                                            <input
                                                type="text"
                                                placeholder="ابحث باسم المسجد أو الحي..."
                                                value={subscriptionSearch}
                                                onChange={(e) => setSubscriptionSearch(e.target.value)}
                                                className="w-full px-4 py-2 pr-10 bg-slate-50 dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 rounded-xl focus:border-blue-500 outline-none transition-all text-sm font-bold placeholder-slate-400"
                                            />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-right border-collapse">
                                            <thead>
                                                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 text-sm">
                                                    <th className="pb-4 font-bold">اسم المسجد / الحي</th>
                                                    <th className="pb-4 font-bold">الباقة الحالية</th>
                                                    <th className="pb-4 font-bold">الاشتراك الشهري</th>
                                                    <th className="pb-4 font-bold">تاريخ التجديد القادم</th>
                                                    <th className="pb-4 font-bold">التواصل</th>
                                                    <th className="pb-4 font-bold text-center">الحالة</th>
                                                    <th className="pb-4 font-bold text-center">التحكم</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredSubscriptions.map(sub => (
                                                    <tr key={sub.id} className="border-b border-slate-100/50 dark:border-slate-800/50 hover:bg-slate-500/[0.01] transition-colors">
                                                        <td className="py-4">
                                                            <div className="font-bold text-slate-800 dark:text-white">🕌 {sub.name}</div>
                                                            <div className="text-xs text-slate-400 mt-0.5">{sub.neighborhood}</div>
                                                        </td>
                                                        <td className="py-4 font-semibold text-slate-500 dark:text-slate-400">
                                                            {sub.plan === 'Basic' ? 'الباقة الأساسية' :
                                                                sub.plan === 'Advanced' ? 'الباقة المتقدمة' :
                                                                    sub.plan === 'Premium' ? 'الباقة الاحترافية' : 'باقة المؤسسات'}
                                                        </td>
                                                        <td className="py-4 font-bold text-slate-800 dark:text-white">{sub.fee} ر.س / شهر</td>
                                                        <td className="py-4 text-sm text-slate-400 dark:text-slate-500">{sub.renewalDate}</td>
                                                        <td className="py-4 text-sm">
                                                            <a
                                                                href={`https://wa.me/${sub.contactPhone.replace(/[^0-9]/g, '')}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-700 font-bold transition-colors"
                                                            >
                                                                <span>💬</span> الواتساب
                                                            </a>
                                                        </td>
                                                        <td className="py-4 text-center">
                                                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${sub.status === 'ACTIVE'
                                                                    ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                                                                    : 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400'
                                                                }`}>
                                                                {sub.status === 'ACTIVE' ? 'نشط 🟢' : 'موقوف 🔴'}
                                                            </span>
                                                        </td>
                                                        <td className="py-4 text-center">
                                                            <div className="flex gap-2 justify-center">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRequestToggleSubStatus(sub)}
                                                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${sub.status === 'ACTIVE'
                                                                            ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/20'
                                                                            : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950/20'
                                                                        }`}
                                                                >
                                                                    {sub.status === 'ACTIVE' ? 'إيقاف مؤقت' : 'تفعيل'}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRequestCancelSub(sub)}
                                                                    className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer"
                                                                >
                                                                    إلغاء الاشتراك
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Billing History & Invoices */}
                                <div className="premium-glass rounded-[2.5rem] p-8 border border-slate-100 dark:border-slate-800">
                                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                                        <div className="flex flex-wrap items-center gap-3">
                                            <h3 className="text-xl font-black text-slate-800 dark:text-white">سجل الفواتير والمستندات المالية</h3>
                                            <button
                                                onClick={handleExportInvoices}
                                                className="px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-colors flex items-center gap-1"
                                                title="تصدير إلى Excel/CSV"
                                            >
                                                <span>📥</span> تصدير
                                            </button>
                                            <button
                                                onClick={() => setShowManualInvoiceModal(true)}
                                                className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-xl text-xs font-bold hover:bg-blue-100 transition-colors flex items-center gap-1"
                                                title="إضافة دفعة يدوية"
                                            >
                                                <span>➕</span> تسجيل دفعة
                                            </button>
                                        </div>
                                        <div className="relative w-full md:w-64">
                                            <input
                                                type="text"
                                                placeholder="ابحث برقم الفاتورة أو اسم المسجد..."
                                                value={invoiceSearch}
                                                onChange={(e) => setInvoiceSearch(e.target.value)}
                                                className="w-full px-4 py-2 pr-10 bg-slate-50 dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 rounded-xl focus:border-blue-500 outline-none transition-all text-sm font-bold placeholder-slate-400"
                                            />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-right border-collapse">
                                            <thead>
                                                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 text-sm">
                                                    <th className="pb-4 font-bold">رقم الفاتورة</th>
                                                    <th className="pb-4 font-bold">اسم المسجد / الجهة</th>
                                                    <th className="pb-4 font-bold">الباقة المشترك بها</th>
                                                    <th className="pb-4 font-bold">المبلغ المدفوع</th>
                                                    <th className="pb-4 font-bold">تاريخ الدفع</th>
                                                    <th className="pb-4 font-bold text-center">الحالة</th>
                                                    <th className="pb-4 font-bold text-center">المستند</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredInvoices.length === 0 ? (
                                                    <tr>
                                                        <td colSpan={7} className="py-12 text-center text-slate-400 dark:text-slate-500 text-sm">
                                                            <div className="flex flex-col items-center justify-center gap-2">
                                                                <span className="text-3xl">🧾</span>
                                                                <span className="font-bold">لا توجد فواتير أو مستندات مالية مسجلة حالياً</span>
                                                                <span className="text-xs text-slate-400">تنشأ السندات الرسمية وتظهر هنا تلقائياً بمجرد اعتماد الحوالات أو تسجيل دفعة</span>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    filteredInvoices.map(inv => (
                                                        <tr key={inv.id} className="border-b border-slate-100/50 dark:border-slate-800/50 hover:bg-slate-500/[0.01] transition-colors">
                                                            <td className="py-4 font-mono font-bold text-slate-600 dark:text-slate-400">{inv.id}</td>
                                                            <td className="py-4 font-bold text-slate-800 dark:text-white">
                                                                <span>🕌</span> {inv.mosqueName}
                                                            </td>
                                                            <td className="py-4 font-semibold text-slate-500 dark:text-slate-400">
                                                                {inv.plan === 'Basic' || inv.plan === 'BASIC' ? 'الباقة الأساسية' :
                                                                    inv.plan === 'Advanced' || inv.plan === 'ADVANCED' ? 'الباقة المتقدمة' :
                                                                        inv.plan === 'Premium' || inv.plan === 'PRO' ? 'الباقة الاحترافية' : inv.plan || 'باقة المنصة'}
                                                                {inv.billingCycle && (
                                                                    <span className="text-[11px] text-slate-400 block font-normal">
                                                                        ({inv.billingCycle === 'YEARLY' ? 'سنوي' : 'شهري'})
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="py-4 font-bold text-slate-800 dark:text-white">{inv.amount} ر.س</td>
                                                            <td className="py-4 text-sm text-slate-400 dark:text-slate-500">{inv.date}</td>
                                                            <td className="py-4 text-center">
                                                                <span className="px-3 py-1 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 rounded-full text-xs font-bold border border-emerald-200 dark:border-emerald-800 inline-flex items-center gap-1">
                                                                    <span>🟢</span>
                                                                    <span>مدفوع</span>
                                                                    {inv.isFromApprovedReceipt && (
                                                                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal">(حوالة معتمدة)</span>
                                                                    )}
                                                                </span>
                                                            </td>
                                                            <td className="py-4 text-center">
                                                                <div className="flex justify-center gap-2">
                                                                    <button
                                                                        onClick={() => handleViewInvoice(inv)}
                                                                        className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-xl text-xs font-bold hover:bg-blue-100 transition-colors"
                                                                    >
                                                                        عرض سند القبض 📄
                                                                    </button>
                                                                    <button
                                                                        onClick={() => confirmDeleteInvoice(inv)}
                                                                        className="px-3 py-1.5 bg-rose-50 text-rose-600 rounded-xl text-xs font-bold hover:bg-rose-100 transition-colors"
                                                                        title="حذف السند"
                                                                    >
                                                                        🗑️
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Promo Codes Generator */}
                                <div className="premium-glass rounded-[2rem] p-8 border border-slate-100 dark:border-slate-800">
                                    <div className="flex items-center justify-between mb-6">
                                        <div>
                                            <h3 className="text-xl font-black text-slate-800 dark:text-white">أكواد الخصم والترويج (Promo Codes)</h3>
                                            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">توليد كوبونات خصم للمساجد والجمعيات الكبيرة</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-4 border border-slate-100 dark:border-slate-800 p-5 rounded-2xl bg-slate-500/[0.01]">
                                            <h4 className="font-bold text-slate-700 dark:text-slate-300 text-sm">كوبونات الخصم النشطة</h4>
                                            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                                                {promoCodes.map((p, idx) => (
                                                    <div key={idx} className="flex justify-between items-center bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                                                        <div className="flex flex-col">
                                                            <span className="font-mono font-bold text-sm bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-2.5 py-1 rounded-lg w-max">{p.code}</span>
                                                            <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{p.desc}</span>
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            <span className="text-xs text-slate-500 font-bold">خصم %{p.discount}</span>
                                                            <button
                                                                onClick={() => handleDeletePromoCode(p.code)}
                                                                className="text-red-500 hover:text-red-600 text-xs font-bold"
                                                            >
                                                                حذف ❌
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <form onSubmit={handleCreatePromoCode} className="space-y-3 border border-slate-100 dark:border-slate-800 p-5 rounded-2xl bg-slate-500/[0.01] flex flex-col justify-between">
                                            <h4 className="font-bold text-slate-700 dark:text-slate-300 text-sm">إنشاء كود خصم جديد</h4>
                                            <div className="space-y-2">
                                                <input
                                                    type="text"
                                                    placeholder="كود الخصم (مثال: SAAS30)"
                                                    value={newPromo.code}
                                                    onChange={(e) => setNewPromo({ ...newPromo, code: e.target.value })}
                                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold font-mono text-sm focus:border-blue-500"
                                                    required
                                                />
                                                <div className="flex gap-2">
                                                    <input
                                                        type="number"
                                                        placeholder="نسبة الخصم %"
                                                        value={newPromo.discount}
                                                        onChange={(e) => setNewPromo({ ...newPromo, discount: e.target.value })}
                                                        min="1"
                                                        max="100"
                                                        className="w-1/3 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-sm focus:border-blue-500"
                                                        required
                                                    />
                                                    <input
                                                        type="text"
                                                        placeholder="الوصف (اختياري)"
                                                        value={newPromo.desc}
                                                        onChange={(e) => setNewPromo({ ...newPromo, desc: e.target.value })}
                                                        className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-medium text-xs focus:border-blue-500"
                                                    />
                                                </div>
                                            </div>
                                            <button type="submit" className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-lg transition-all active:scale-95">
                                                توليد وتفعيل الكود
                                            </button>
                                        </form>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ── User Add/Edit Modal ── */}
            {showUserModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-scale-up" style={{ direction: 'rtl' }}>
                        <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-6">
                            {isEditing ? 'تعديل بيانات الحساب' : 'إنشاء حساب جديد'}
                        </h3>
                        <form onSubmit={handleCreateUser} className="space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">الاسم الكامل</label>
                                <input
                                    type="text"
                                    value={newUser.name}
                                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                    placeholder="أدخل الاسم الكامل"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">اسم المستخدم</label>
                                <input
                                    type="text"
                                    value={newUser.username}
                                    onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                    placeholder="أدخل اسم المستخدم بالإنجليزية"
                                />
                            </div>
                            {!isEditing && (
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">كلمة المرور</label>
                                    <input
                                        type="password"
                                        value={newUser.password}
                                        onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                        placeholder="أدخل كلمة المرور"
                                    />
                                </div>
                            )}
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">الصلاحية</label>
                                <select
                                    value={newUser.role}
                                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                >
                                    <option value="SUPERVISOR">مشرف عام (Supervisor)</option>
                                    <option value="TEACHER">معلم (Teacher)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">المسجد / الجهة</label>
                                <select
                                    value={newUser.mosqueId}
                                    onChange={(e) => setNewUser({ ...newUser, mosqueId: e.target.value })}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                    required
                                >
                                    <option value="" disabled>-- اختر المسجد --</option>
                                    {mosques.map(m => (
                                        <option key={m.id} value={m.id}>{m.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex gap-4 pt-4">
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-lg transition-colors disabled:opacity-50"
                                >
                                    {submitting ? 'جاري الحفظ...' : 'حفظ البيانات'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowUserModal(false);
                                        setIsEditing(false);
                                    }}
                                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl font-bold transition-colors"
                                >
                                    إلغاء
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── Invoice Receipt Modal ── */}
            {selectedInvoice && (
                <div
                    className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 print:p-0 print:static print:bg-white print:overflow-visible overflow-y-auto cursor-pointer"
                    onClick={() => setSelectedInvoice(null)}
                >
                    <div
                        className="bg-white text-slate-800 rounded-3xl sm:rounded-[2.5rem] p-4 sm:p-6 md:p-8 max-w-xl w-full shadow-2xl border border-slate-100 relative print:border-none print:shadow-none print:p-0 print:m-0 print:max-w-none print:max-h-none print:overflow-visible my-auto max-h-[92dvh] overflow-y-auto cursor-default flex flex-col justify-between"
                        style={{ direction: 'rtl' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Close button (no-print) */}
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setSelectedInvoice(null);
                            }}
                            className="absolute top-4 left-4 sm:top-6 sm:left-6 z-30 w-9 h-9 sm:w-10 sm:h-10 bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-sm print:hidden no-print cursor-pointer"
                            aria-label="إغلاق"
                        >
                            ✕
                        </button>

                        <div>
                            {/* Receipt Header */}
                            <div className="text-center border-b-2 border-slate-100 pb-3 sm:pb-4 mb-3 sm:mb-4">
                                <img src="/logo-text.png" alt="شعار مُعين" className="h-8 sm:h-10 mx-auto mb-2" />
                                <div className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest">منصة معين لإدارة حلقات القرآن الكريم</div>
                                <h2 className="text-lg sm:text-xl font-black text-slate-800 mt-1 sm:mt-2">سند قبض إلكتروني</h2>
                                <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5">سند مالي رسمي معتمد صادر من المنصة</p>
                            </div>

                            {/* Receipt Details Grid */}
                            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mb-3 sm:mb-4 text-xs sm:text-[13px]">
                                <div>
                                    <span className="text-slate-400 block font-bold text-[11px]">رقم المستند:</span>
                                    <span className="font-mono font-bold text-slate-700">{selectedInvoice.id}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block font-bold text-[11px]">تاريخ الإصدار والدفع:</span>
                                    <span className="font-bold text-slate-700">{selectedInvoice.date}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block font-bold text-[11px]">المستفيد (الجهة):</span>
                                    <span className="font-bold text-slate-700">🕌 {selectedInvoice.mosqueName}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block font-bold text-[11px]">الباقة المفعلة:</span>
                                    <span className="font-bold text-slate-700">
                                        {selectedInvoice.plan === 'Basic' || selectedInvoice.plan === 'BASIC' ? 'الباقة الأساسية' :
                                            selectedInvoice.plan === 'Advanced' || selectedInvoice.plan === 'ADVANCED' ? 'الباقة المتقدمة' :
                                                selectedInvoice.plan === 'Premium' || selectedInvoice.plan === 'PRO' ? 'الباقة الاحترافية' : selectedInvoice.plan || 'باقة المنصة'}
                                        {selectedInvoice.billingCycle && (
                                            <span className="text-[11px] text-slate-400 block font-normal mt-0.5">
                                                ({selectedInvoice.billingCycle === 'YEARLY' ? 'دفع سنوي - 12 شهراً' : 'دفع شهري - 30 يوماً'})
                                            </span>
                                        )}
                                    </span>
                                </div>
                            </div>

                            {/* Financial Breakdown Table */}
                            <div className="bg-slate-50 rounded-2xl p-3 sm:p-4 mb-3 sm:mb-4 border border-slate-100">
                                <div className="flex justify-between border-b border-slate-200/60 pb-2 sm:pb-3 mb-2 sm:mb-3 text-xs sm:text-sm font-bold text-slate-500">
                                    <span>البند / الخدمة</span>
                                    <span>المبلغ</span>
                                </div>
                                <div className="flex justify-between text-xs sm:text-sm font-bold text-slate-800 mb-2 sm:mb-3">
                                    <span>
                                        اشتراك {selectedInvoice.billingCycle === 'YEARLY' ? 'سنوي (12 شهراً)' : 'شهري (30 يوماً)'} في منصة مُعين
                                    </span>
                                    <span className="whitespace-nowrap">{selectedInvoice.amount} ر.س</span>
                                </div>
                                <div className="flex justify-between border-t border-slate-200 pt-2 sm:pt-3 text-base sm:text-lg font-black text-slate-900">
                                    <span>إجمالي المبلغ المدفوع</span>
                                    <span className="text-blue-600 whitespace-nowrap">{selectedInvoice.amount} ر.س</span>
                                </div>
                            </div>

                            {/* Seal & Compliance representation */}
                            <div className="flex justify-between items-center border-t-2 border-slate-100 pt-3 sm:pt-4">
                                <div className="text-right">
                                    <div className="text-[11px] sm:text-xs font-black text-emerald-600 flex items-center gap-1.5 mb-1">
                                        <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full inline-block"></span>
                                        حالة الفاتورة: مدفوعة إلكترونياً
                                    </div>
                                    <div className="text-[10px] text-slate-400 font-bold">
                                        طريقة السداد: {selectedInvoice.paymentMethod === "BANK_TRANSFER" ? "تحويل بنكي معتمد" : "مدى / بطاقة ائتمانية"}
                                    </div>
                                </div>

                                {/* Secure Verification QR Code */}
                                <div className="flex flex-col items-center gap-1">
                                    <div className="bg-white p-1 rounded-xl border border-slate-200 flex items-center justify-center min-w-[76px] min-h-[76px] sm:min-w-[96px] sm:min-h-[96px]">
                                        {secureToken ? (
                                            <QRCodeSVG
                                                value={typeof window !== 'undefined'
                                                    ? `${window.location.origin}/verify/${selectedInvoice.id}?token=${secureToken}`
                                                    : `/verify/${selectedInvoice.id}`
                                                }
                                                size={68}
                                                bgColor="#ffffff"
                                                fgColor="#0f172a"
                                                level="M"
                                                includeMargin={true}
                                            />
                                        ) : (
                                            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                                        )}
                                    </div>
                                    <span className="text-[8px] sm:text-[9px] text-slate-400 font-bold">امسح للتحقق</span>
                                </div>
                            </div>
                        </div>

                        {/* Actions (no-print) */}
                        <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-4 mt-4 sm:mt-6 print:hidden no-print pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setSelectedInvoice(null)}
                                className="w-full sm:flex-1 py-3 sm:py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs sm:text-sm transition-all active:scale-95 cursor-pointer text-center"
                            >
                                إغلاق النافذة
                            </button>
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="w-full sm:flex-1 py-3 sm:py-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs sm:text-sm transition-all shadow-lg flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
                            >
                                <span>🖨️</span>
                                <span className="whitespace-nowrap">طباعة السند / PDF</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Add Manual Invoice & Activate Subscription Modal ── */}
            {showManualInvoiceModal && (
                <div 
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 cursor-pointer overflow-y-auto"
                    onClick={() => setShowManualInvoiceModal(false)}
                >
                    <div 
                        className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-scale-up cursor-default my-auto max-h-[92dvh] overflow-y-auto" 
                        style={{ direction: 'rtl' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex justify-between items-center mb-6 pb-3 border-b border-slate-100 dark:border-slate-800">
                            <div>
                                <h3 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                                    <span>💰</span>
                                    <span>تسجيل دفعة وتفعيل اشتراك</span>
                                </h3>
                                <p className="text-xs text-slate-400 mt-1">
                                    اختر المسجد من النظام ليتم إصدار سند القبض وتحديث باقة المسجد فوراً
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowManualInvoiceModal(false)}
                                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleCreateManualInvoice} className="space-y-4">
                            {/* 1. Mosque Selector */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                                    اختر المسجد / الجهة المستفيدة *
                                </label>
                                <select
                                    value={newManualInvoice.mosqueId}
                                    onChange={(e) => {
                                        const mId = e.target.value;
                                        const mObj = mosques.find(m => String(m.id) === String(mId));
                                        setNewManualInvoice(prev => ({
                                            ...prev,
                                            mosqueId: mId,
                                            mosqueName: mObj ? mObj.name : ''
                                        }));
                                    }}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold text-sm text-slate-900 dark:text-white"
                                    required
                                >
                                    <option value="">-- اختر المسجد من قائمة المساجد المسجلة --</option>
                                    {mosques.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            🕌 {m.name} (#{m.id})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* 2. Plan and Billing Cycle */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                                        الباقة المراد تفعيلها *
                                    </label>
                                    <select
                                        value={newManualInvoice.plan}
                                        onChange={(e) => {
                                            const p = e.target.value;
                                            const cycle = newManualInvoice.billingCycle;
                                            let fee = 400;
                                            if (p === 'BASIC') fee = cycle === 'YEARLY' ? 1500 : 150;
                                            else if (p === 'PRO') fee = cycle === 'YEARLY' ? 7000 : 700;
                                            else fee = cycle === 'YEARLY' ? 4000 : 400;

                                            setNewManualInvoice(prev => ({
                                                ...prev,
                                                plan: p,
                                                amount: fee
                                            }));
                                        }}
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold text-sm text-slate-900 dark:text-white"
                                    >
                                        <option value="ADVANCED">الباقة المتقدمة (الأكثر طلباً)</option>
                                        <option value="BASIC">الباقة الأساسية (معلم فردي)</option>
                                        <option value="PRO">الباقة الاحترافية (شاملة الاختبارات)</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                                        دورة الاشتراك *
                                    </label>
                                    <select
                                        value={newManualInvoice.billingCycle}
                                        onChange={(e) => {
                                            const cycle = e.target.value;
                                            const p = newManualInvoice.plan;
                                            let fee = 400;
                                            if (p === 'BASIC') fee = cycle === 'YEARLY' ? 1500 : 150;
                                            else if (p === 'PRO') fee = cycle === 'YEARLY' ? 7000 : 700;
                                            else fee = cycle === 'YEARLY' ? 4000 : 400;

                                            setNewManualInvoice(prev => ({
                                                ...prev,
                                                billingCycle: cycle,
                                                amount: fee
                                            }));
                                        }}
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold text-sm text-slate-900 dark:text-white"
                                    >
                                        <option value="MONTHLY">دفع شهري (تغطية 30 يوماً)</option>
                                        <option value="YEARLY">دفع سنوي (تغطية 12 شهراً)</option>
                                    </select>
                                </div>
                            </div>

                            {/* 3. Amount and Payment Method */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                                        المبلغ المدفوع (ر.س) *
                                    </label>
                                    <input
                                        type="number"
                                        value={newManualInvoice.amount}
                                        onChange={(e) => setNewManualInvoice(prev => ({ ...prev, amount: e.target.value }))}
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold text-sm text-slate-900 dark:text-white"
                                        placeholder="مثال: 400"
                                        min="1"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                                        طريقة السداد *
                                    </label>
                                    <select
                                        value={newManualInvoice.paymentMethod}
                                        onChange={(e) => setNewManualInvoice(prev => ({ ...prev, paymentMethod: e.target.value }))}
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold text-sm text-slate-900 dark:text-white"
                                    >
                                        <option value="BANK_TRANSFER">تحويل بنكي معتمد</option>
                                        <option value="CASH">نقدي (كاش)</option>
                                        <option value="CREDIT">مدى / بطاقة ائتمانية</option>
                                    </select>
                                </div>
                            </div>

                            {/* 4. Payment Date */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                                    تاريخ الدفع *
                                </label>
                                <input
                                    type="date"
                                    value={newManualInvoice.date}
                                    onChange={(e) => setNewManualInvoice(prev => ({ ...prev, date: e.target.value }))}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold text-sm text-slate-900 dark:text-white"
                                    required
                                />
                            </div>

                            {/* Actions */}
                            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setShowManualInvoiceModal(false)}
                                    className="flex-1 py-3.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl font-bold text-sm transition-all cursor-pointer"
                                >
                                    إلغاء
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-black text-sm shadow-lg shadow-blue-500/20 hover:scale-[1.01] active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
                                >
                                    <span>✓</span>
                                    <span>تسجيل الدفعة وتفعيل الاشتراك</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── Add Subscription Modal ── */}
            {showSubModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-scale-up" style={{ direction: 'rtl' }}>
                        <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-6">
                            تسجيل مسجد مشترك جديد
                        </h3>
                        <form onSubmit={handleAddSubscription} className="space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">اسم المسجد / الجهة</label>
                                <input
                                    type="text"
                                    value={newSub.name}
                                    onChange={(e) => setNewSub({ ...newSub, name: e.target.value })}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                    placeholder="مثال: جامع السلام"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">الحي السكني (جدة)</label>
                                <select
                                    value={newSub.neighborhood}
                                    onChange={(e) => setNewSub({ ...newSub, neighborhood: e.target.value })}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                >
                                    <option value="حي السلامة">حي السلامة</option>
                                    <option value="حي النعيم">حي النعيم</option>
                                    <option value="حي الزهراء">حي الزهراء</option>
                                    <option value="حي الروضة">حي الروضة</option>
                                    <option value="حي المحمدية">حي المحمدية</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">باقة الاشتراك</label>
                                <select
                                    value={newSub.plan}
                                    onChange={(e) => setNewSub({ ...newSub, plan: e.target.value })}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                >
                                    <option value="Basic">الباقة الأساسية (200 ر.س / شهر)</option>
                                    <option value="Advanced">الباقة المتقدمة (400 ر.س / شهر)</option>
                                    <option value="Premium">الباقة الاحترافية (600 ر.س / شهر)</option>
                                    <option value="Enterprise">باقة المؤسسات (1000 ر.س / شهر)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">رقم الجوال للتواصل والواتساب</label>
                                <input
                                    type="text"
                                    value={newSub.contactPhone}
                                    onChange={(e) => setNewSub({ ...newSub, contactPhone: e.target.value })}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                    placeholder="مثال: +966 50 000 0000"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">حالة الاشتراك المبدئية</label>
                                <select
                                    value={newSub.status}
                                    onChange={(e) => setNewSub({ ...newSub, status: e.target.value })}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl focus:border-blue-500 outline-none transition-all font-bold"
                                >
                                    <option value="ACTIVE">نشط (فعال ومفوتر)</option>
                                    <option value="SUSPENDED">موقوف مؤقتاً</option>
                                </select>
                            </div>

                            <div className="flex gap-4 pt-4">
                                <button
                                    type="submit"
                                    className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-lg transition-colors"
                                >
                                    حفظ وتأكيد الاشتراك
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowSubModal(false)}
                                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl font-bold transition-colors"
                                >
                                    إلغاء
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── Delete Confirmation Modal ── */}
            {invoiceToDelete && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 cursor-pointer"
                    onClick={() => !deletingInvoice && setInvoiceToDelete(null)}
                >
                    <div
                        className="bg-white dark:bg-slate-900 rounded-3xl p-8 max-w-sm w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-scale-up text-center cursor-default"
                        style={{ direction: 'rtl' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                            🗑️
                        </div>
                        <h3 className="text-xl font-black text-slate-800 dark:text-white mb-2">تأكيد الحذف</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                            هل أنت متأكد من حذف سند القبض هذا نهائياً من قاعدة البيانات؟ لا يمكن التراجع عن هذا الإجراء.
                        </p>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                disabled={deletingInvoice}
                                onClick={executeDeleteInvoice}
                                className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl font-bold transition-all shadow-lg shadow-rose-200 dark:shadow-none active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                            >
                                {deletingInvoice ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                        <span>جاري الحذف...</span>
                                    </>
                                ) : (
                                    <span>نعم، احذف</span>
                                )}
                            </button>
                            <button
                                type="button"
                                disabled={deletingInvoice}
                                onClick={() => setInvoiceToDelete(null)}
                                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-700 dark:text-slate-300 rounded-xl font-bold transition-all active:scale-95 cursor-pointer"
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Subscription Action Confirmation Modal (Pause/Activate/Cancel) ── */}
            {subConfirmModal.isOpen && subConfirmModal.sub && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 cursor-pointer"
                    onClick={() => setSubConfirmModal({ isOpen: false, sub: null, actionType: null })}
                >
                    <div
                        className="bg-white dark:bg-slate-900 rounded-3xl p-8 max-w-sm w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-scale-up text-center cursor-default"
                        style={{ direction: 'rtl' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl shadow-inner ${subConfirmModal.actionType === 'CANCEL'
                                ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                                : subConfirmModal.actionType === 'PAUSE'
                                    ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                                    : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                            }`}>
                            {subConfirmModal.actionType === 'CANCEL' ? '🛑' : subConfirmModal.actionType === 'PAUSE' ? '⏸️' : '▶️'}
                        </div>

                        <h3 className="text-xl font-black text-slate-800 dark:text-white mb-2">
                            {subConfirmModal.actionType === 'CANCEL'
                                ? 'تأكيد إلغاء الاشتراك'
                                : subConfirmModal.actionType === 'PAUSE'
                                    ? 'تأكيد إيقاف الاشتراك مؤقتاً'
                                    : 'تأكيد تفعيل الاشتراك'}
                        </h3>

                        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
                            {subConfirmModal.actionType === 'CANCEL' && (
                                <>
                                    هل أنت متأكد من إلغاء اشتراك <strong className="text-slate-800 dark:text-white">({subConfirmModal.sub.name})</strong> نهائياً؟ سيتم إنهاء تفعيل الباقة وحذفها من القائمة النشطة.
                                </>
                            )}
                            {subConfirmModal.actionType === 'PAUSE' && (
                                <>
                                    هل أنت متأكد من إيقاف اشتراك <strong className="text-slate-800 dark:text-white">({subConfirmModal.sub.name})</strong> مؤقتاً؟ سيتعذر على منسوبي المسجد الاستفادة من ميزات الباقة حتى إعادة التفعيل.
                                </>
                            )}
                            {subConfirmModal.actionType === 'ACTIVATE' && (
                                <>
                                    هل ترغب في إعادة تفعيل اشتراك <strong className="text-slate-800 dark:text-white">({subConfirmModal.sub.name})</strong> واستئناف خدمات وميزات الباقة للمسجد فوراً؟
                                </>
                            )}
                        </p>

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={handleExecuteSubAction}
                                className={`flex-1 py-3 text-white rounded-xl font-bold transition-all shadow-lg active:scale-95 cursor-pointer ${subConfirmModal.actionType === 'CANCEL'
                                        ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-200 dark:shadow-none'
                                        : subConfirmModal.actionType === 'PAUSE'
                                            ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-200 dark:shadow-none'
                                            : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200 dark:shadow-none'
                                    }`}
                            >
                                {subConfirmModal.actionType === 'CANCEL'
                                    ? 'نعم، إلغاء الاشتراك'
                                    : subConfirmModal.actionType === 'PAUSE'
                                        ? 'نعم، إيقاف مؤقت'
                                        : 'نعم، تفعيل الآن'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setSubConfirmModal({ isOpen: false, sub: null, actionType: null })}
                                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold transition-all active:scale-95 cursor-pointer"
                            >
                                تراجع
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Review Bank Transfer Receipt Modal ── */}
            {selectedReceiptForReview && (
                <div
                    className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in cursor-pointer"
                    onClick={() => setSelectedReceiptForReview(null)}
                >
                    <div
                        className="bg-white dark:bg-slate-900 text-slate-800 dark:text-white rounded-3xl sm:rounded-[2.5rem] p-4 sm:p-6 md:p-8 max-w-2xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 relative my-auto max-h-[92dvh] overflow-y-auto cursor-default"
                        style={{ direction: 'rtl' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Decorative Background Glow */}
                        <div className={`absolute -top-24 -right-24 w-60 h-60 rounded-full blur-3xl opacity-20 pointer-events-none ${selectedReceiptForReview.planRequested === 'PRO' ? 'bg-amber-500' : selectedReceiptForReview.planRequested === 'ADVANCED' ? 'bg-emerald-500' : 'bg-blue-500'
                            }`} />

                        {/* Close Button */}
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setSelectedReceiptForReview(null);
                            }}
                            className="absolute top-4 left-4 sm:top-6 sm:left-6 z-30 w-9 h-9 sm:w-10 sm:h-10 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-sm cursor-pointer"
                            aria-label="إغلاق"
                        >
                            ✕
                        </button>

                        {/* Modal Header */}
                        <div className="mb-6 relative z-10">
                            <div className="flex items-center gap-2 mb-2">
                                <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${selectedReceiptForReview.planRequested === 'PRO'
                                        ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800'
                                        : selectedReceiptForReview.planRequested === 'ADVANCED'
                                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800'
                                            : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400 border border-blue-300 dark:border-blue-800'
                                    }`}>
                                    طلب ترقية إلى {selectedReceiptForReview.planRequested === 'PRO' ? 'الباقة الاحترافية 👑' : selectedReceiptForReview.planRequested === 'ADVANCED' ? 'الباقة المتقدمة 🚀' : 'الباقة الأساسية'}
                                </span>
                                <span className="text-xs text-slate-400 font-mono">
                                    #{selectedReceiptForReview.id}
                                </span>
                            </div>

                            <h2 className="text-2xl sm:text-3xl font-black font-amiri text-slate-900 dark:text-white">
                                تأكيد تحويل {selectedReceiptForReview.mosque?.name || `مسجد #${selectedReceiptForReview.mosqueId}`}
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                طابق بيانات الإيصال البنكي مع الحساب الرسمي واعتمد تفعيل الباقة مباشرة في النظام.
                            </p>
                        </div>

                        {/* Transfer Details Grid */}
                        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs mb-6">
                            <div>
                                <span className="text-slate-400 dark:text-slate-500 block font-bold mb-1">المسجد المستفيد:</span>
                                <span className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1">
                                    <span>🕌</span>
                                    <span>{selectedReceiptForReview.mosque?.name || `مسجد #${selectedReceiptForReview.mosqueId}`}</span>
                                </span>
                            </div>

                            <div>
                                <span className="text-slate-400 dark:text-slate-500 block font-bold mb-1">المبلغ المحول:</span>
                                <span className="font-black text-lg text-emerald-600 dark:text-emerald-400">
                                    {selectedReceiptForReview.amount} <span className="text-xs font-bold text-slate-400">ر.س</span>
                                </span>
                            </div>

                            <div>
                                <span className="text-slate-400 dark:text-slate-500 block font-bold mb-1">دورة الدفع:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200">
                                    {selectedReceiptForReview.billingCycle === 'YEARLY' ? 'دفع سنوي (تغطية 12 شهراً)' : 'دفع شهري (تغطية 30 يوماً)'}
                                </span>
                            </div>

                            <div>
                                <span className="text-slate-400 dark:text-slate-500 block font-bold mb-1">صاحب الحساب المحول:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200">
                                    {selectedReceiptForReview.senderName || 'غير مسجل'}
                                </span>
                            </div>

                            <div>
                                <span className="text-slate-400 dark:text-slate-500 block font-bold mb-1">البنك المرسل منه:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200">
                                    {selectedReceiptForReview.senderBank || 'غير مسجل'}
                                </span>
                            </div>

                            <div>
                                <span className="text-slate-400 dark:text-slate-500 block font-bold mb-1">تاريخ ووقت الرفع:</span>
                                <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">
                                    {formatStandardDateTime(selectedReceiptForReview.createdAt)}
                                </span>
                            </div>
                        </div>

                        {/* Receipt Image Display */}
                        <div className="mb-6">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                    <span>📄</span>
                                    <span>صورة إيصال التحويل المرفقة:</span>
                                </span>
                                {selectedReceiptForReview.receiptUrl && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const w = window.open('');
                                            if (w) {
                                                w.document.write(`<img src="${selectedReceiptForReview.receiptUrl}" style="max-width:100%; height:auto;" />`);
                                            }
                                        }}
                                        className="text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1"
                                    >
                                        <span>عرض الصورة بالحجم الكامل</span>
                                        <span>↗</span>
                                    </button>
                                )}
                            </div>
                            <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800 text-center max-h-72 overflow-auto flex items-center justify-center shadow-inner">
                                {selectedReceiptForReview.receiptUrl ? (
                                    <img
                                        src={selectedReceiptForReview.receiptUrl}
                                        alt="إيصال التحويل البنكي"
                                        className="max-h-64 rounded-xl object-contain shadow-lg cursor-pointer hover:scale-[1.02] transition-transform"
                                        onClick={() => {
                                            const w = window.open('');
                                            if (w) {
                                                w.document.write(`<img src="${selectedReceiptForReview.receiptUrl}" style="max-width:100%; height:auto;" />`);
                                            }
                                        }}
                                        title="انقر لفتح الصورة بحجم أكبر"
                                    />
                                ) : (
                                    <span className="text-xs text-slate-500">لا توجد صورة إيصال مرفقة</span>
                                )}
                            </div>
                        </div>

                        {/* Admin Note Input with Quick Chips */}
                        <div className="mb-6">
                            <div className="flex justify-between items-center mb-1.5">
                                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                    رسالة وملاحظة للمشرف (تظهر له في صفحة الفوترة):
                                </label>
                                <span className="text-[11px] text-slate-400">انقر لتعبئة سريعة ↓</span>
                            </div>

                            {/* Quick reply chips */}
                            <div className="flex flex-wrap gap-1.5 mb-2.5">
                                <button
                                    type="button"
                                    onClick={() => setAdminReviewNote('تم التحقق من الحوالة وتفعيل الباقة بنجاح، جزاكم الله خيراً')}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition-colors"
                                >
                                    ✓ تم التحقق والتفعيل
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAdminReviewNote('المبلغ المحول في الإيصال غير مطابق لسعر الباقة المختارة، يرجى التواصل معنا للتعديل.')}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition-colors"
                                >
                                    ⚠️ المبلغ غير مطابق
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAdminReviewNote('صورة الإيصال غير واضحة أو ناقصة البيانات، يرجى إعادة إرفاق إيصال واضح من تطبيق البنك.')}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 transition-colors"
                                >
                                    📷 الإيصال غير واضح
                                </button>
                            </div>

                            <input
                                type="text"
                                value={adminReviewNote}
                                onChange={(e) => setAdminReviewNote(e.target.value)}
                                placeholder="اكتب ملاحظة للإدارة..."
                                className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 transition-colors"
                            />
                        </div>

                        {/* Actions */}
                        <div className="flex flex-col sm:flex-row gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                disabled={reviewSubmitting}
                                onClick={() => handleReviewReceipt(selectedReceiptForReview.id, 'APPROVE')}
                                className="flex-1 py-4 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-sm shadow-lg shadow-emerald-500/20 hover:shadow-xl hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                <span>✓</span>
                                <span>{reviewSubmitting ? 'جاري تفعيل الباقة...' : 'اعتماد الحوالة وتفعيل الباقة فوراً'}</span>
                            </button>
                            <button
                                type="button"
                                disabled={reviewSubmitting}
                                onClick={() => handleReviewReceipt(selectedReceiptForReview.id, 'REJECT')}
                                className="py-4 px-6 rounded-2xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-bold text-sm transition-all active:scale-95 disabled:opacity-50"
                            >
                                رفض الإيصال ✕
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedReceiptForReview(null)}
                                className="py-4 px-5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold text-sm transition-colors"
                            >
                                إغلاق
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Reset Password Modal ── */}
            <ResetPasswordModal
                isOpen={resetModalConfig.isOpen}
                onClose={() => setResetModalConfig({ ...resetModalConfig, isOpen: false })}
                targetId={resetModalConfig.targetId}
                targetName={resetModalConfig.targetName}
                role={resetModalConfig.role}
            />
        </div>
    );
}
