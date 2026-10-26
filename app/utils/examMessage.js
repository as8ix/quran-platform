// Helper utilities to format and share Quran exam results

export function getExamGradeInfo(score, maxScore) {
    if (!maxScore || score == null) return { text: 'غير محدد', cleanText: 'غير محدد', passed: false, color: 'text-slate-500', bg: 'bg-slate-100' };
    const pct = (score / maxScore) * 100;
    if (pct >= 95) return { text: 'ممتاز مرتفع 🌟', cleanText: 'ممتاز مرتفع', passed: true, color: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-900/30' };
    if (pct >= 90) return { text: 'ممتاز ✨', cleanText: 'ممتاز', passed: true, color: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-900/30' };
    if (pct >= 80) return { text: 'جيد جداً 👍', cleanText: 'جيد جداً', passed: true, color: 'text-sky-700 dark:text-sky-400', bg: 'bg-sky-100 dark:bg-sky-900/30' };
    if (pct >= 70) return { text: 'جيد 👏', cleanText: 'جيد', passed: true, color: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-100 dark:bg-amber-900/30' };
    if (pct >= 60) return { text: 'مقبول', cleanText: 'مقبول', passed: true, color: 'text-orange-700 dark:text-orange-400', bg: 'bg-orange-100 dark:bg-orange-900/30' };
    return { text: 'غير مجتاز', cleanText: 'غير مجتاز', passed: false, color: 'text-rose-700 dark:text-rose-400', bg: 'bg-rose-100 dark:bg-rose-900/30' };
}

export function formatExamResultMessage(exam, studentName) {
    const rawName = studentName || exam?.student?.name || 'الطالب';
    const sName = String(rawName).trim();
    const rawBranch = exam?.branchName || exam?.branch?.name || '';
    const branch = String(rawBranch).trim();
    const maxScore = (exam?.hifzScoreWeight ?? 80) + (exam?.tajweedAppWeight ?? 20) + (exam?.tajweedTheoWeight ?? 0);
    const finalScore = exam?.finalScore ?? 0;
    const grade = getExamGradeInfo(finalScore, maxScore);

    const hasTheo = (exam?.tajweedTheoWeight || 0) > 0;

    let dateStr = '';
    const dateToFormat = exam?.createdAt ? new Date(exam.createdAt) : new Date();
    try {
        dateStr = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        }).format(dateToFormat);
    } catch {
        try {
            dateStr = dateToFormat.toLocaleDateString('ar-SA-u-ca-islamic', {
                day: 'numeric',
                month: 'long',
                year: 'numeric'
            });
        } catch {
            dateStr = '';
        }
    }
    if (dateStr && !dateStr.includes('هـ')) {
        dateStr += ' هـ';
    }

    let headerGreeting = '';
    if (grade.passed) {
        headerGreeting = `نبارك للطالب: *${sName}*\nاجتيازه اختبار: *${branch}*`;
    } else {
        headerGreeting = `إفادة بنتيجة اختبار الطالب: *${sName}*\nفي اختبار: *${branch}*`;
    }

    let msg = `السلام عليكم ورحمة الله وبركاته\n\n` +
        `${headerGreeting}\n\n` +
        `*النتيجة العامة:*\n` +
        `• *الدرجة النهائية:* ${finalScore}\n` +
        `• *التقدير:* ${grade.cleanText}\n\n` +
        `*تفصيل الدرجات:*\n` +
        `• درجات الحفظ والتلاوة: ${exam?.hifzScore ?? exam?.hifzScoreWeight} من ${exam?.hifzScoreWeight || 80}\n` +
        `• درجات التجويد العملي: ${exam?.tajweedAppScore ?? exam?.tajweedAppWeight} من ${exam?.tajweedAppWeight || 20}\n`;

    if (hasTheo) {
        msg += `• درجات التجويد النظري: ${exam?.tajweedTheoScore ?? exam?.tajweedTheoWeight} من ${exam?.tajweedTheoWeight}\n`;
    }

    if (dateStr) {
        msg += `\n*تاريخ الاختبار:* ${dateStr}\n`;
    }

    const closingPrayer = grade.passed
        ? 'نسأل الله العلي القدير أن يجعلك من أهل القرآن الكريم الذين هم أهل الله وخاصته، وأن ينفع بك نفسك ووالديك والإسلام والمسلمين.'
        : 'نسأل الله العلي القدير أن يوفقك ويسددك في قادم الاختبارات، وأن يثبت القرآن في صدرك وينفع بك.';

    msg += `\n${closingPrayer}`;

    return msg;
}

export async function copyToClipboard(text) {
    if (typeof window === 'undefined') return false;
    try {
        if (navigator?.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // Fallback below
    }

    try {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        const successful = document.execCommand('copy');
        textArea.remove();
        return successful;
    } catch (e) {
        console.error('Clipboard copy failed:', e);
        return false;
    }
}

export function openWhatsAppShare(text) {
    if (typeof window === 'undefined') return;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
}
