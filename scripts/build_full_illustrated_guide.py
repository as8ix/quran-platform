import os
import base64
import subprocess
import fitz

def get_base64(path):
    if not os.path.exists(path):
        return ""
    ext = os.path.splitext(path)[1].replace('.', '')
    with open(path, 'rb') as f:
        data = base64.b64encode(f.read()).decode('utf-8')
    mime = 'image/svg+xml' if ext == 'svg' else f'image/{ext}'
    return f"data:{mime};base64,{data}"

logo_b64 = get_base64("public/full-logo-transparent.png")
screen_main_b64 = get_base64("public/images/exam-evaluation-screen.png")
screen_modal_b64 = get_base64("docs/assets/screen_1_modal.png")
screen_buttons_b64 = get_base64("docs/assets/screen_2_buttons.png")
screen_tajweed_b64 = get_base64("docs/assets/screen_3_tajweed.png")
screen_result_b64 = get_base64("docs/assets/screen_4_result.png")

html_content = f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <title>الدليل التطبيقي المصور لنظام الاختبارات القرآنية | منصة مُعِين</title>
    <style>
        @page {{
            size: A4 portrait;
            margin: 0;
        }}

        *, *::before, *::after {{
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
        }}

        body {{
            font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
            background-color: #f8fafc;
            color: #1e293b;
            line-height: 1.5;
            font-size: 12px;
        }}

        .page {{
            width: 210mm;
            min-height: 297mm;
            height: 297mm;
            padding: 14mm 16mm 14mm 16mm;
            position: relative;
            background: #ffffff;
            page-break-after: always;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            overflow: hidden;
        }}

        .page-header {{
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding-bottom: 8px;
            border-bottom: 2px solid #e2e8f0;
            margin-bottom: 12px;
        }}

        .header-logo img {{
            height: 34px;
            object-fit: contain;
        }}

        .header-title {{
            text-align: left;
            font-size: 10.5px;
            font-weight: 700;
            color: #64748b;
        }}

        .header-badge {{
            background: #ecfdf5;
            color: #047857;
            padding: 3px 10px;
            border-radius: 999px;
            font-size: 10.5px;
            font-weight: 800;
            border: 1px solid #a7f3d0;
        }}

        .page-footer {{
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding-top: 8px;
            border-top: 1.5px solid #e2e8f0;
            margin-top: 10px;
            font-size: 10px;
            color: #94a3b8;
            font-weight: 700;
        }}

        .content {{
            flex: 1;
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
        }}

        /* Titles & Badges */
        .step-banner {{
            display: flex;
            align-items: center;
            justify-content: space-between;
            background: linear-gradient(135deg, #064e3b 0%, #047857 100%);
            color: white;
            padding: 10px 16px;
            border-radius: 12px;
            margin-bottom: 12px;
            box-shadow: 0 4px 10px rgba(6, 78, 59, 0.15);
        }}

        .step-banner-title {{
            font-size: 15px;
            font-weight: 900;
            display: flex;
            align-items: center;
            gap: 8px;
        }}

        .step-banner-badge {{
            background: rgba(255, 255, 255, 0.2);
            padding: 3px 10px;
            border-radius: 20px;
            font-size: 11px;
            font-weight: 800;
            border: 1px solid rgba(255, 255, 255, 0.3);
        }}

        h2.section-title {{
            font-size: 14.5px;
            font-weight: 900;
            color: #0f172a;
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 10px;
            border-right: 4px solid #059669;
            padding-right: 8px;
        }}

        /* Instruction Steps */
        .instruction-list {{
            display: flex;
            flex-direction: column;
            gap: 8px;
            margin-bottom: 12px;
        }}

        .instruction-item {{
            display: flex;
            align-items: flex-start;
            gap: 10px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 8px 12px;
        }}

        .instruction-num {{
            width: 22px;
            height: 22px;
            min-width: 22px;
            border-radius: 6px;
            background: #059669;
            color: white;
            font-size: 11px;
            font-weight: 900;
            display: flex;
            align-items: center;
            justify-content: center;
            margin-top: 1px;
        }}

        .instruction-text {{
            font-size: 11.5px;
            color: #1e293b;
            line-height: 1.5;
        }}

        .instruction-text strong {{
            color: #065f46;
        }}

        /* Image Display */
        .img-container {{
            background: #0f172a;
            border-radius: 14px;
            padding: 6px;
            border: 1.5px solid #cbd5e1;
            box-shadow: 0 4px 14px rgba(0,0,0,0.1);
            margin-bottom: 12px;
            text-align: center;
        }}

        .img-container img {{
            width: 100%;
            height: auto;
            max-height: 285px;
            object-fit: contain;
            border-radius: 10px;
            display: block;
        }}

        .img-caption {{
            font-size: 10px;
            color: #94a3b8;
            margin-top: 4px;
            text-align: center;
            font-weight: 700;
        }}

        /* Grids & Cards */
        .grid-2 {{
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px;
            margin-bottom: 10px;
        }}

        .grid-4 {{
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 8px;
            margin-bottom: 10px;
        }}

        .info-card {{
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 8px 10px;
        }}

        .info-card.highlight {{
            background: #ecfdf5;
            border-color: #a7f3d0;
        }}

        .info-card-title {{
            font-size: 11.5px;
            font-weight: 800;
            color: #0f172a;
            margin-bottom: 2px;
            display: flex;
            align-items: center;
            gap: 4px;
        }}

        .info-card-desc {{
            font-size: 10.5px;
            color: #475569;
            line-height: 1.4;
        }}

        /* Keyboard Hotkeys */
        kbd {{
            display: inline-block;
            padding: 1px 5px;
            font-family: monospace;
            font-size: 10.5px;
            font-weight: 800;
            color: #0f172a;
            background: #ffffff;
            border: 1.5px solid #cbd5e1;
            border-radius: 5px;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
            margin: 0 1px;
        }}

        .notice-box {{
            background: #fefce8;
            border-right: 3px solid #eab308;
            border-radius: 8px;
            padding: 8px 12px;
            font-size: 11px;
            color: #713f12;
            margin-bottom: 8px;
        }}

        /* Tables */
        .custom-table {{
            width: 100%;
            border-collapse: separate;
            border-spacing: 0;
            border-radius: 8px;
            overflow: hidden;
            border: 1px solid #e2e8f0;
            margin-bottom: 10px;
            font-size: 11px;
        }}

        .custom-table th {{
            background: #064e3b;
            color: #ffffff;
            font-weight: 800;
            padding: 6px 10px;
            text-align: right;
        }}

        .custom-table td {{
            padding: 6px 10px;
            border-bottom: 1px solid #f1f5f9;
            color: #334155;
        }}

        .custom-table tr:nth-child(even) {{
            background: #f8fafc;
        }}

        .whatsapp-preview {{
            background: #e6f4ea;
            border: 1.5px solid #a7f3d0;
            border-radius: 10px;
            padding: 10px 12px;
            font-family: monospace, sans-serif;
            font-size: 10px;
            color: #064e3b;
            line-height: 1.5;
            white-space: pre-line;
            margin-bottom: 8px;
        }}
    </style>
</head>
<body>

    <!-- ==================== PAGE 1: COVER & OVERVIEW ==================== -->
    <div class="page">
        <div>
            <div class="page-header">
                <div class="header-logo">
                    {f'<img src="{logo_b64}" alt="منصة مُعِين">' if logo_b64 else '<h2 style="color:#059669; font-weight:900;">منصة مُعِين</h2>'}
                </div>
                <div class="header-title">
                    <div>الدليل التطبيقي المصور لنظام الاختبارات القرآنية</div>
                    <div style="font-size:10px; color:#94a3b8;">إصدار 2026 - الإصدار المعتمد</div>
                </div>
                <div class="header-badge">دليل المعلم والمحكّم 📖</div>
            </div>

            <div class="content">
                <div style="background: linear-gradient(135deg, #064e3b 0%, #065f46 50%, #047857 100%); border-radius: 18px; color: white; padding: 24px; text-align: center; margin-bottom: 14px; box-shadow: 0 10px 20px rgba(6,78,59,0.2);">
                    <div style="display:inline-block; background:rgba(255,255,255,0.15); padding:3px 14px; border-radius:20px; font-size:11px; font-weight:800; margin-bottom:6px;">منصة مُعِين للتحفيظ والأنشطة القرآنية</div>
                    <h1 style="font-size: 24px; font-weight: 900; margin-bottom: 4px;">دليل المعلم المصوّر: كيف تُدير اختباراً قرآنياً؟</h1>
                    <p style="font-size: 13px; color: #a7f3d0; max-width: 500px; margin: 0 auto;">شرح عملي مصور خطوة بخطوة: من إنشاء الاختبار، واختيار الفرع، إلى التقييم بالمصحف واعتماد النتيجة فورياً</p>
                </div>

                <h2 class="section-title">خريطة خطوات الاختبار الخمس (مسار سريع)</h2>
                <div style="display: flex; gap: 8px; margin-bottom: 14px;">
                    <div style="flex:1; background:#f0fdf4; border:1.5px solid #86efac; border-radius:10px; padding:10px 8px; text-align:center;">
                        <div style="width:24px; height:24px; background:#059669; color:white; border-radius:50%; font-weight:900; font-size:11px; display:flex; align-items:center; justify-content:center; margin:0 auto 4px auto;">1</div>
                        <div style="font-weight:900; font-size:11.5px; color:#064e3b;">إنشاء الاختبار</div>
                        <div style="font-size:10px; color:#64748b;">تحديد الطالب والفرع</div>
                    </div>
                    <div style="flex:1; background:#f8fafc; border:1.5px solid #e2e8f0; border-radius:10px; padding:10px 8px; text-align:center;">
                        <div style="width:24px; height:24px; background:#059669; color:white; border-radius:50%; font-weight:900; font-size:11px; display:flex; align-items:center; justify-content:center; margin:0 auto 4px auto;">2</div>
                        <div style="font-weight:900; font-size:11.5px; color:#0f172a;">جلسة المصحف</div>
                        <div style="font-size:10px; color:#64748b;">متابعة التلاوة بالآيات</div>
                    </div>
                    <div style="flex:1; background:#f8fafc; border:1.5px solid #e2e8f0; border-radius:10px; padding:10px 8px; text-align:center;">
                        <div style="width:24px; height:24px; background:#059669; color:white; border-radius:50%; font-weight:900; font-size:11px; display:flex; align-items:center; justify-content:center; margin:0 auto 4px auto;">3</div>
                        <div style="font-weight:900; font-size:11.5px; color:#0f172a;">رصد الأخطاء</div>
                        <div style="font-size:10px; color:#64748b;">حفظ وتجويد بالكيبورد</div>
                    </div>
                    <div style="flex:1; background:#f8fafc; border:1.5px solid #e2e8f0; border-radius:10px; padding:10px 8px; text-align:center;">
                        <div style="width:24px; height:24px; background:#059669; color:white; border-radius:50%; font-weight:900; font-size:11px; display:flex; align-items:center; justify-content:center; margin:0 auto 4px auto;">4</div>
                        <div style="font-weight:900; font-size:11.5px; color:#0f172a;">تجويد نظري</div>
                        <div style="font-size:10px; color:#64748b;">أسئلة شفهية عشوائية</div>
                    </div>
                    <div style="flex:1; background:#f8fafc; border:1.5px solid #e2e8f0; border-radius:10px; padding:10px 8px; text-align:center;">
                        <div style="width:24px; height:24px; background:#059669; color:white; border-radius:50%; font-weight:900; font-size:11px; display:flex; align-items:center; justify-content:center; margin:0 auto 4px auto;">5</div>
                        <div style="font-weight:900; font-size:11.5px; color:#0f172a;">اعتماد النتيجة</div>
                        <div style="font-size:10px; color:#64748b;">إرسال رسالة WhatsApp</div>
                    </div>
                </div>

                <h2 class="section-title">المفاهيم الأساسية لنظام الدرجات</h2>
                <div class="grid-2">
                    <div class="info-card highlight">
                        <div class="info-card-title"><span>🛡️</span> أخطاء الحفظ (التنبيه والفتح)</div>
                        <div class="info-card-desc"><strong>التنبيه (-0.5):</strong> عندما يتردد الطالب أو يخطئ في تشكيل كلمة فتنبهه اللجنة ليتدارك.<br><strong>الفتح (-1.0):</strong> عندما يعجز الطالب تماماً ويتوقف وتضطر اللجنة لتلقينه.</div>
                    </div>
                    <div class="info-card">
                        <div class="info-card-title"><span>🎵</span> أحكام التجويد (اللحن الجلي والخفي)</div>
                        <div class="info-card-desc"><strong>اللحن الجلي (-0.25):</strong> تبديل حرف أو حركة إعرابية تغير المعنى.<br><strong>اللحن الخفي (-0.25):</strong> الإخلال بالتحسينات كترك الغنن والمدود والقلقلة.</div>
                    </div>
                </div>

                <div class="notice-box">
                    <strong>📌 تنبيه للمعلم:</strong> هذا الدليل مصمم ليعطيك الطريقة التطبيقية العملية المباشرة خطوة بخطوة بالصور الواضحة، لتبدأ فوراً باستخدام النظام بكل ثقة وسرعة.
                </div>
            </div>
        </div>

        <div class="page-footer">
            <span>منصة مُعِين الرقمية لإدارة حلقات تحفيظ القرآن الكريم</span>
            <span>الصفحة 1 من 5</span>
            <span>نظام الاختبارات المعتمد</span>
        </div>
    </div>

    <!-- ==================== PAGE 2: STEP 1 - CREATE EXAM ==================== -->
    <div class="page">
        <div>
            <div class="page-header">
                <div class="header-logo">
                    {f'<img src="{logo_b64}" alt="منصة مُعِين">' if logo_b64 else '<h2 style="color:#059669; font-weight:900;">منصة مُعِين</h2>'}
                </div>
                <div class="header-title">
                    <div>الخطوة 1: إنشاء اختبار جديد وتحديد الفرع</div>
                    <div style="font-size:10px; color:#94a3b8;">طريقة ضبط إعدادات الاختبار وتوزيع الدرجات</div>
                </div>
                <div class="header-badge">الخطوة 1 ⚙️</div>
            </div>

            <div class="content">
                <div class="step-banner">
                    <div class="step-banner-title"><span>1️⃣</span> كيف تنشئ اختباراً جديداً للطالب؟</div>
                    <div class="step-banner-badge">التهيئة والإعداد</div>
                </div>

                <div class="instruction-list">
                    <div class="instruction-item">
                        <div class="instruction-num">1</div>
                        <div class="instruction-text">ادخل على صفحة <strong>«الاختبارات القرآنية»</strong> من القائمة، ثم اضغط على زر <strong>«+ إنشاء اختبار جديد»</strong>.</div>
                    </div>
                    <div class="instruction-item">
                        <div class="instruction-num">2</div>
                        <div class="instruction-text"><strong>اختر اسم الطالب</strong> من القائمة المنسدلة؛ وسيظهر مباشرة مسار حفظه وحلقته الحالية.</div>
                    </div>
                    <div class="instruction-item">
                        <div class="instruction-num">3</div>
                        <div class="instruction-text"><strong>حدد فرع الاختبار</strong> (مثال: الفرع 5 - 8 أجزاء). سيعرض لك النظام تلقائياً عدد الأسئلة ومقدار أسطر كل سؤال.</div>
                    </div>
                    <div class="instruction-item">
                        <div class="instruction-num">4</div>
                        <div class="instruction-text">تأكد من شريط <strong>«أوزان الدرجات المعتمدة»</strong> (تلقائي: حفظ 80%، تجويد تطبيقي 15%، تجويد نظري 5%). ثم اضغط <strong>«توليد أسئلة الاختبار وبدء التحكيم»</strong>.</div>
                    </div>
                </div>

                <!-- Step 1 Screenshot -->
                <div class="img-container">
                    {f'<img src="{screen_modal_b64}" alt="نافذة إنشاء الاختبار">' if screen_modal_b64 else ''}
                    <div class="img-caption">شكل (1): نافذة إنشاء الاختبار وتحديد الفرع واحتساب الأوزان التلقائي</div>
                </div>

                <h2 class="section-title">جدول توزيع الدرجات حسب الفروع</h2>
                <table class="custom-table">
                    <thead>
                        <tr>
                            <th>الفروع</th>
                            <th>درجة الحفظ</th>
                            <th>تجويد تطبيقي</th>
                            <th>تجويد نظري</th>
                            <th>المجموع الكلي</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td><strong>الفرعان 1 و 2</strong> (جزء وجزآن)</td>
                            <td>80 درجة</td>
                            <td>20 درجة</td>
                            <td>— (معفي تماماً)</td>
                            <td><strong>100 درجة</strong></td>
                        </tr>
                        <tr>
                            <td><strong>الفروع 3 إلى 5</strong> (3، 5، 8 أجزاء)</td>
                            <td>80 درجة</td>
                            <td>15 درجة</td>
                            <td>5 درجات (سؤالان)</td>
                            <td><strong>100 درجة</strong></td>
                        </tr>
                        <tr>
                            <td><strong>الفروع 6 إلى 11</strong> (10 إلى 30 جزءاً)</td>
                            <td>75 أو 80 درجة</td>
                            <td>15 درجة</td>
                            <td>5 درجات</td>
                            <td><strong>100 درجة</strong></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <div class="page-footer">
            <span>منصة مُعِين الرقمية لإدارة حلقات تحفيظ القرآن الكريم</span>
            <span>الصفحة 2 من 5</span>
            <span>نافذة إنشاء الاختبار وضبط الفروع</span>
        </div>
    </div>

    <!-- ==================== PAGE 3: STEP 2 - INTERACTIVE MUSHAF ==================== -->
    <div class="page">
        <div>
            <div class="page-header">
                <div class="header-logo">
                    {f'<img src="{logo_b64}" alt="منصة مُعِين">' if logo_b64 else '<h2 style="color:#059669; font-weight:900;">منصة مُعِين</h2>'}
                </div>
                <div class="header-title">
                    <div>الخطوة 2: شاشة المصحف التفاعلي وبدء التسميع</div>
                    <div style="font-size:10px; color:#94a3b8;">شرح مكونات شاشة التحكيم ومتابعة أوجه القراءة</div>
                </div>
                <div class="header-badge">الخطوة 2 🖥️</div>
            </div>

            <div class="content">
                <div class="step-banner">
                    <div class="step-banner-title"><span>2️⃣</span> كيف تتابع قراءة الطالب بالمصحف الرقمي؟</div>
                    <div class="step-banner-badge">جلسة التسميع المباشرة</div>
                </div>

                <div class="instruction-list">
                    <div class="instruction-item">
                        <div class="instruction-num">1</div>
                        <div class="instruction-text">تفتح أمامك مباشرة شاشة <strong>المصحف الرقمي التفاعلي</strong>؛ وتظهر الآيات المقررة للسؤال الأول تلقائياً ومظللة بلون هادئ ومريح للعين.</div>
                    </div>
                    <div class="instruction-item">
                        <div class="instruction-num">2</div>
                        <div class="instruction-text">تجد في أعلى المصحف: <strong>اسم السورة، ورقم البداية والنهاية</strong>، دون الحاجة للبحث في الفهارس.</div>
                    </div>
                    <div class="instruction-item">
                        <div class="instruction-num">3</div>
                        <div class="instruction-text"><strong>شريط الأسئلة العلوي:</strong> يعرض ترقيم الأسئلة (1، 2، 3...). السؤال الحالي مميز باللون الذهبي، وعند الانتهاء منه يُقفل تلقائياً برمز القفل 🔒 لحماية النتيجة.</div>
                    </div>
                </div>

                <!-- Step 2 Screenshot (Full App) -->
                <div class="img-container">
                    {f'<img src="{screen_main_b64}" alt="شاشة المصحف التفاعلي">' if screen_main_b64 else ''}
                    <div class="img-caption">شكل (2): الواجهة التفاعلية الكاملة للمصحف ولوحة أزرار التقييم المباشرة</div>
                </div>

                <div class="grid-2">
                    <div class="info-card">
                        <div class="info-card-title"><span>👀</span> تتبع ذكي للصفحات المزدوجة</div>
                        <div class="info-card-desc">إذا كان السؤال يمتد عبر صفحتين متتاليتين، يعرض النظام الصفحتين جنباً إلى جنب كالمصحف المفتوح، مع ترقيم الأجزاء والأرباع.</div>
                    </div>
                    <div class="info-card highlight">
                        <div class="info-card-title"><span>🔒</span> قفل الأسئلة المنجزة</div>
                        <div class="info-card-desc">بمجرد الضغط على «تقفيل السؤال»، تُحفظ الخصومات فوراً في السحابة ويُقفل السؤال لمنع التعديل غير المقصود أو التلاعب.</div>
                    </div>
                </div>
            </div>
        </div>

        <div class="page-footer">
            <span>منصة مُعِين الرقمية لإدارة حلقات تحفيظ القرآن الكريم</span>
            <span>الصفحة 3 من 5</span>
            <span>واجهة المصحف الرقمي</span>
        </div>
    </div>

    <!-- ==================== PAGE 4: STEP 3 - LOGGING ERRORS ==================== -->
    <div class="page">
        <div>
            <div class="page-header">
                <div class="header-logo">
                    {f'<img src="{logo_b64}" alt="منصة مُعِين">' if logo_b64 else '<h2 style="color:#059669; font-weight:900;">منصة مُعِين</h2>'}
                </div>
                <div class="header-title">
                    <div>الخطوة 3: فنون الرصد السريع للأخطاء واللحون</div>
                    <div style="font-size:10px; color:#94a3b8;">لوحة الأزرار، سجل أخطاء السؤال، واختصارات لوحة المفاتيح</div>
                </div>
                <div class="header-badge">الخطوة 3 🎯</div>
            </div>

            <div class="content">
                <div class="step-banner">
                    <div class="step-banner-title"><span>3️⃣</span> كيف تسجل أخطاء الحفظ والتجويد أثناء القراءة؟</div>
                    <div class="step-banner-badge">الرصد السريع</div>
                </div>

                <!-- Step 3 Screenshot -->
                <div class="img-container">
                    {f'<img src="{screen_buttons_b64}" alt="أزرار التقييم وسجل الأخطاء">' if screen_buttons_b64 else ''}
                    <div class="img-caption">شكل (3): لوحة أزرار الخصومات الأربعة + سجل أخطاء السؤال المباشر وشريط الاختصارات</div>
                </div>

                <h2 class="section-title">طريقة التعامل مع أخطاء الطالب (سوي كذا عند كذا):</h2>
                <div class="instruction-list">
                    <div class="instruction-item">
                        <div class="instruction-num" style="background:#f43f5e;">1</div>
                        <div class="instruction-text"><strong>إذا تردد الطالب أو تعثر بالحفظ:</strong> لا تفتح عليه فوراً، بل نبهه بترديد الكلمة واضغط زر <kbd>1</kbd> أو زر <strong>«تنبيه (-0.5)»</strong>.</div>
                    </div>
                    <div class="instruction-item">
                        <div class="instruction-num" style="background:#e11d48;">2</div>
                        <div class="instruction-text"><strong>إذا عجز الطالب تماماً واضطررت لتلقينه:</strong> اقرأ له الكلمة أو الآية واضغط زر <kbd>2</kbd> أو زر <strong>«فتح (رد) (-1.0)»</strong>.</div>
                    </div>
                    <div class="instruction-item">
                        <div class="instruction-num" style="background:#0284c7;">3</div>
                        <div class="instruction-text"><strong>إذا أخطأ في تشكيل حرف أو أبدل حرفاً بحرف:</strong> هذا لحن جلي؛ اضغط زر <kbd>3</kbd> أو زر <strong>«لحن جلي (-0.25)»</strong>.</div>
                    </div>
                    <div class="instruction-item">
                        <div class="instruction-num" style="background:#475569;">4</div>
                        <div class="instruction-text"><strong>إذا أخل بأحكام التجويد (مدود، غنن، قلقلة):</strong> هذا لحن خفي؛ اضغط زر <kbd>4</kbd> أو زر <strong>«لحن خفي (-0.25)»</strong>.</div>
                    </div>
                    <div class="instruction-item">
                        <div class="instruction-num" style="background:#059669;">📋</div>
                        <div class="instruction-text"><strong>متابعة سجل أخطاء السؤال:</strong> يظهر أسفل الشاشة ملخص لحظي للخصومات وقائمة بالأخطاء المرصودة مع إمكانية حذف أي خطأ بالضغط على ✕.</div>
                    </div>
                    <div class="instruction-item">
                        <div class="instruction-num" style="background:#f59e0b;">↺</div>
                        <div class="instruction-text"><strong>إذا أردت التراجع عن آخر خطأ فوراً:</strong> اضغط مفتاح <kbd>Backspace</kbd> بالكيبورد أو زر <strong>«تراجع عن آخر خطأ»</strong> ويُحذف فوراً.</div>
                    </div>
                </div>

                <div class="notice-box">
                    <strong>⚡ سرعة استثنائية:</strong> لن تحتاج إلى النظر إلى الشاشة أو الفأرة؛ اضغط الأرقام <kbd>1</kbd>، <kbd>2</kbd>، <kbd>3</kbd>، <kbd>4</kbd> فقط أثناء استماعك لتلاوة الطالب!
                </div>
            </div>
        </div>

        <div class="page-footer">
            <span>منصة مُعِين الرقمية لإدارة حلقات تحفيظ القرآن الكريم</span>
            <span>الصفحة 4 من 5</span>
            <span>أزرار التقييم ورصد اللحون</span>
        </div>
    </div>

    <!-- ==================== PAGE 5: STEPS 4 & 5 - THEO TAJWEED & FINAL REPORT ==================== -->
    <div class="page">
        <div>
            <div class="page-header">
                <div class="header-logo">
                    {f'<img src="{logo_b64}" alt="منصة مُعِين">' if logo_b64 else '<h2 style="color:#059669; font-weight:900;">منصة مُعِين</h2>'}
                </div>
                <div class="header-title">
                    <div>الخطوتان 4 و 5: التجويد النظري واعتماد النتيجة</div>
                    <div style="font-size:10px; color:#94a3b8;">الأسئلة الشفهية، حساب الدرجات، وبطاقة الواتساب</div>
                </div>
                <div class="header-badge">الخطوة 4 و 5 🏆</div>
            </div>

            <div class="content">
                <div class="step-banner">
                    <div class="step-banner-title"><span>4️⃣ & 5️⃣</span> التجويد النظري وتصدير النتيجة لولي الأمر</div>
                    <div class="step-banner-badge">الختام والاعتماد</div>
                </div>

                <div class="grid-2">
                    <div>
                        <h2 class="section-title">الخطوة 4: التجويد النظري</h2>
                        <div class="instruction-list">
                            <div class="instruction-item">
                                <div class="instruction-num">1</div>
                                <div class="instruction-text">يسحب النظام <strong>سؤالين عشوائيين</strong> من بنك أسئلة التجويد المخصص لفرع الطالب.</div>
                            </div>
                            <div class="instruction-item">
                                <div class="instruction-num">2</div>
                                <div class="instruction-text">اطرح السؤال شفهياً، ثم انقر على درجة إجابة الطالب (من 2.5 لكل سؤال).</div>
                            </div>
                        </div>
                        <div class="img-container">
                            {f'<img src="{screen_tajweed_b64}" alt="شاشة التجويد النظري">' if screen_tajweed_b64 else ''}
                            <div class="img-caption">شكل (4): بطاقة رصد درجات أسئلة التجويد النظري</div>
                        </div>
                    </div>

                    <div>
                        <h2 class="section-title">الخطوة 5: النتيجة والواتساب</h2>
                        <div class="instruction-list">
                            <div class="instruction-item">
                                <div class="instruction-num">1</div>
                                <div class="instruction-text">اضغط <strong>«إنهاء الاختبار واعتماد النتيجة»</strong> لحساب النسبة آلياً.</div>
                            </div>
                            <div class="instruction-item">
                                <div class="instruction-num">2</div>
                                <div class="instruction-text">انقر زر <strong>«إرسال لولي الأمر عبر WhatsApp»</strong> لتصل الرسالة فوراً!</div>
                            </div>
                        </div>
                        <div class="img-container">
                            {f'<img src="{screen_result_b64}" alt="شاشة النتيجة">' if screen_result_b64 else ''}
                            <div class="img-caption">شكل (5): شاشة اعتماد النتيجة النهائية وزر الواتساب</div>
                        </div>
                    </div>
                </div>

                <h2 class="section-title" style="margin-top:4px;">نموذج رسالة الواتساب الرسمية التي تصل لولي الأمر</h2>
                <div class="whatsapp-preview">
🌟 *تقرير نتيجة اختبار القرآن الكريم | منصة مُعِين* 🌟
━━━━━━━━━━━━━━━━━━━━━━
👤 *اسم الطالب:* عبد الرحمن أحمد الفيفي
📖 *فرع الاختبار:* الفرع الخامس (8 أجزاء)
🏆 *النتيجة النهائية:* 96.50% (ممتاز مرتفع) 🥇

📊 *تفاصيل الدرجات:*
• درجة الحفظ: 77.5 من 80 | • التجويد العملي: 14.0 من 15 | • التجويد النظري: 5.0 من 5.0
• المجموع الكلي: 96.5 من 100

بارك الله في جهود الطالب ومعلمه، ونسأل الله أن يجعله من أهل القرآن العاملين به.
━━━━━━━━━━━━━━━━━━━━━━
                </div>

                <div class="notice-box" style="background:#f0fdf4; border-color:#059669; color:#064e3b; margin-bottom:0;">
                    <strong>✨ مبروك!</strong> بهذا تنتهي جلسة الاختبار في دقائق معدودة، مع توثيق كامل لكافة الدرجات والأخطاء في قاعدة بيانات المنصة لإصدار الشهادات لاحقاً.
                </div>
            </div>
        </div>

        <div class="page-footer">
            <span>منصة مُعِين الرقمية لإدارة حلقات تحفيظ القرآن الكريم</span>
            <span>الصفحة 5 من 5</span>
            <span>اعتماد النتيجة وبطاقة التقرير</span>
        </div>
    </div>

</body>
</html>
"""

html_path = os.path.abspath("docs/exam_user_guide.html")
pdf_path = os.path.abspath("docs/دليل_نظام_الاختبارات_القرآنية_منصة_معين.pdf")

with open(html_path, 'w', encoding='utf-8') as f:
    f.write(html_content)
print(f"Generated clean 5-page UTF-8 HTML at {html_path}")

edge = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
cmd = [
    edge,
    "--headless=new",
    "--disable-gpu",
    f"--print-to-pdf={pdf_path}",
    html_path
]

print("Compiling 5-Page Illustrated PDF...")
res = subprocess.run(cmd, capture_output=True, text=True)
print(f"PDF generated: {os.path.exists(pdf_path)}, size: {os.path.getsize(pdf_path) if os.path.exists(pdf_path) else 0}")

# Render to PNG pages for preview
doc = fitz.open(pdf_path)
print(f"Rendering {len(doc)} pages to PNG for quality check...")
for i, page in enumerate(doc):
    pix = page.get_pixmap(dpi=150)
    out_png = f"docs/preview_step_{i+1}.png"
    pix.save(out_png)
    print(f"Saved: {out_png}")

print("COMPLETED SUCCESSFULLY!")
