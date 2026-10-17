import os
import base64
import subprocess
import fitz  # PyMuPDF

def get_base64(path):
    if not os.path.exists(path):
        return ""
    ext = os.path.splitext(path)[1].replace('.', '')
    with open(path, 'rb') as f:
        data = base64.b64encode(f.read()).decode('utf-8')
    mime = 'image/svg+xml' if ext == 'svg' else f'image/{ext}'
    return f"data:{mime};base64,{data}"

logo_b64 = get_base64("public/full-logo-transparent.png")
screenshot_b64 = get_base64("public/images/exam-evaluation-screen.png")

html_content = f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <title>دليل نظام الاختبارات القرآنية | منصة مُعِين</title>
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
            font-family: 'Segoe UI', Tahoma, Arial, 'Traditional Arabic', sans-serif;
            background-color: #f8fafc;
            color: #1e293b;
            line-height: 1.6;
            font-size: 13px;
        }}

        .page {{
            width: 210mm;
            min-height: 297mm;
            height: 297mm;
            padding: 18mm 18mm 16mm 18mm;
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
            padding-bottom: 12px;
            border-bottom: 2px solid #e2e8f0;
            margin-bottom: 16px;
        }}

        .header-logo img {{
            height: 38px;
            object-fit: contain;
        }}

        .header-title {{
            text-align: left;
            font-size: 11px;
            font-weight: 700;
            color: #64748b;
        }}

        .header-badge {{
            background: #ecfdf5;
            color: #047857;
            padding: 4px 12px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 800;
            border: 1px solid #a7f3d0;
        }}

        .page-footer {{
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding-top: 10px;
            border-top: 1.5px solid #e2e8f0;
            margin-top: 14px;
            font-size: 10.5px;
            color: #94a3b8;
            font-weight: 700;
        }}

        .content {{
            flex: 1;
        }}

        .cover-hero {{
            background: linear-gradient(135deg, #064e3b 0%, #065f46 50%, #047857 100%);
            border-radius: 20px;
            color: white;
            padding: 26px 24px;
            text-align: center;
            position: relative;
            overflow: hidden;
            box-shadow: 0 10px 25px -5px rgba(6, 78, 59, 0.25);
            margin-bottom: 18px;
        }}

        .cover-title {{
            font-size: 26px;
            font-weight: 900;
            margin-bottom: 6px;
            letter-spacing: -0.5px;
        }}

        .cover-subtitle {{
            font-size: 13.5px;
            font-weight: 600;
            color: #a7f3d0;
            max-width: 540px;
            margin: 0 auto 12px auto;
        }}

        .cover-tag {{
            display: inline-block;
            background: rgba(255, 255, 255, 0.15);
            padding: 4px 16px;
            border-radius: 30px;
            font-size: 11.5px;
            font-weight: 800;
            border: 1px solid rgba(255, 255, 255, 0.25);
            margin-bottom: 6px;
        }}

        h2.section-title {{
            font-size: 15.5px;
            font-weight: 900;
            color: #0f172a;
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 12px;
            border-right: 4px solid #059669;
            padding-right: 10px;
        }}

        h3.subsection-title {{
            font-size: 13px;
            font-weight: 800;
            color: #1e293b;
            margin-bottom: 6px;
        }}

        .grid-2 {{
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            margin-bottom: 14px;
        }}

        .grid-3 {{
            display: grid;
            grid-template-columns: 1fr 1fr 1fr;
            gap: 10px;
            margin-bottom: 14px;
        }}

        .feature-card {{
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 14px;
            padding: 12px 14px;
        }}

        .feature-card.highlight {{
            background: #f0fdf4;
            border-color: #bbf7d0;
        }}

        .card-icon {{
            font-size: 20px;
            margin-bottom: 4px;
            display: block;
        }}

        .card-title {{
            font-size: 12.5px;
            font-weight: 800;
            color: #0f172a;
            margin-bottom: 3px;
        }}

        .card-desc {{
            font-size: 11px;
            color: #475569;
            line-height: 1.5;
        }}

        .flow-container {{
            display: flex;
            gap: 8px;
            margin-bottom: 16px;
        }}

        .flow-step {{
            flex: 1;
            background: #ffffff;
            border: 1.5px solid #e2e8f0;
            border-radius: 12px;
            padding: 10px 8px;
            text-align: center;
        }}

        .flow-step.active {{
            border-color: #059669;
            background: #f0fdf4;
        }}

        .step-num {{
            width: 24px;
            height: 24px;
            border-radius: 50%;
            background: #059669;
            color: white;
            font-weight: 800;
            font-size: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0 auto 6px auto;
        }}

        .step-title {{
            font-size: 11.5px;
            font-weight: 800;
            color: #0f172a;
            margin-bottom: 2px;
        }}

        .step-desc {{
            font-size: 10px;
            color: #64748b;
        }}

        .screenshot-box {{
            background: #0f172a;
            border-radius: 14px;
            padding: 8px;
            box-shadow: 0 10px 20px -3px rgba(15, 23, 42, 0.15);
            margin-bottom: 12px;
            border: 2px solid #e2e8f0;
            text-align: center;
        }}

        .screenshot-box img {{
            width: 100%;
            height: auto;
            max-height: 270px;
            object-fit: contain;
            border-radius: 10px;
            display: block;
        }}

        .callout-legend {{
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            padding: 10px 14px;
            margin-bottom: 12px;
        }}

        .legend-grid {{
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px 16px;
        }}

        .legend-item {{
            display: flex;
            align-items: flex-start;
            gap: 8px;
            font-size: 11px;
        }}

        .badge-pill {{
            width: 20px;
            height: 20px;
            min-width: 20px;
            border-radius: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 11px;
            font-weight: 900;
        }}

        .badge-1 {{ background: #f43f5e; }}
        .badge-2 {{ background: #e11d48; }}
        .badge-3 {{ background: #0284c7; }}
        .badge-4 {{ background: #475569; }}

        .custom-table {{
            width: 100%;
            border-collapse: separate;
            border-spacing: 0;
            border-radius: 10px;
            overflow: hidden;
            border: 1px solid #e2e8f0;
            margin-bottom: 14px;
            font-size: 11.5px;
        }}

        .custom-table th {{
            background: #0f172a;
            color: #ffffff;
            font-weight: 800;
            padding: 8px 12px;
            text-align: right;
        }}

        .custom-table td {{
            padding: 8px 12px;
            border-bottom: 1px solid #f1f5f9;
            color: #334155;
        }}

        .custom-table tr:last-child td {{
            border-bottom: none;
        }}

        .custom-table tr:nth-child(even) {{
            background: #f8fafc;
        }}

        .deduction-badge {{
            display: inline-block;
            padding: 2px 8px;
            border-radius: 6px;
            font-weight: 800;
            font-size: 11px;
        }}

        .deduction-rose {{
            background: #ffe4e6;
            color: #be123c;
        }}

        .deduction-sky {{
            background: #e0f2fe;
            color: #0369a1;
        }}

        .deduction-slate {{
            background: #f1f5f9;
            color: #475569;
        }}

        kbd {{
            display: inline-block;
            padding: 2px 6px;
            font-family: monospace;
            font-size: 11px;
            font-weight: 800;
            color: #0f172a;
            background: #ffffff;
            border: 1.5px solid #cbd5e1;
            border-radius: 6px;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
            margin: 0 2px;
        }}

        .notice-box {{
            background: #fefce8;
            border-right: 4px solid #eab308;
            border-radius: 10px;
            padding: 10px 14px;
            font-size: 11.5px;
            color: #713f12;
            margin-bottom: 14px;
        }}

        .notice-box strong {{
            color: #854d0e;
        }}

        .whatsapp-preview {{
            background: #e6f4ea;
            border: 1.5px solid #a7f3d0;
            border-radius: 12px;
            padding: 12px 14px;
            font-family: monospace, sans-serif;
            font-size: 11px;
            color: #064e3b;
            line-height: 1.6;
            white-space: pre-line;
            margin-bottom: 12px;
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
                    <div>الدليل الإرشادي الرسمي لتقييم الاختبارات القرآنية</div>
                    <div style="font-size:10px; color:#94a3b8;">إصدار 2026 - الإصدار المعتمد</div>
                </div>
                <div class="header-badge">دليل المعلم والمحكّم 📖</div>
            </div>

            <div class="content">
                <div class="cover-hero">
                    <div class="cover-tag">منصة مُعِين للتحفيظ والأنشطة القرآنية</div>
                    <h1 class="cover-title">دليل نظام الاختبارات القرآنية الذكي</h1>
                    <p class="cover-subtitle">دليلك الشامل لضبط جلسات الاختبار، تقييم التلاوة بالمصحف الرقمي، ورصد أخطاء الحفظ وأحكام التجويد بدقة متناهية</p>
                </div>

                <h2 class="section-title">لماذا نظام الاختبارات في «مُعِين»؟</h2>
                <div class="grid-3">
                    <div class="feature-card highlight">
                        <span class="card-icon">⚡</span>
                        <div class="card-title">تحكيم فوري دون أوراق</div>
                        <div class="card-desc">استعراض المصحف الشريف وأوجه السؤال تلقائياً مع رصد الخصم واحتساب النتيجة آلياً دون أي مجهود حسابي.</div>
                    </div>
                    <div class="feature-card">
                        <span class="card-icon">🎯</span>
                        <div class="card-title">معايير رسمية منضبطة</div>
                        <div class="card-desc">تطبيق لوائح الاختبارات المعتمدة (تنبيه، فتح، لحن جلي، ولحن خفي) بدقة تضمن العدالة لجميع الطلاب.</div>
                    </div>
                    <div class="feature-card">
                        <span class="card-icon">📲</span>
                        <div class="card-title">شراكة فورية مع ولي الأمر</div>
                        <div class="card-desc">توليد تقرير رسمي مفصل بنتيجة الاختبار يُرسل فورياً عبر الواتساب مع بيان درجات الحفظ والتجويد.</div>
                    </div>
                </div>

                <h2 class="section-title" style="margin-top: 14px;">مراحل الاختبار القرآني من البداية حتى الاعتماد</h2>
                <div class="flow-container">
                    <div class="flow-step">
                        <div class="step-num">1</div>
                        <div class="step-title">إنشاء الاختبار</div>
                        <div class="step-desc">اختيار الطالب وفرع الاختبار (1، 3، 5.. إلى 30 جزءاً) وتحديد المعايير.</div>
                    </div>
                    <div class="flow-step active">
                        <div class="step-num">2</div>
                        <div class="step-title">جلسة التسميع بالمصحف</div>
                        <div class="step-desc">استماع المعلم ورصد اللحون والتنبيهات باللمس أو اختصارات الكيبورد.</div>
                    </div>
                    <div class="flow-step">
                        <div class="step-num">3</div>
                        <div class="step-title">محطة التجويد النظري</div>
                        <div class="step-desc">أسئلة شفهية بنظام عشوائي آلي حسب مستوى الفرع ورصد درجتها.</div>
                    </div>
                    <div class="flow-step">
                        <div class="step-num">4</div>
                        <div class="step-title">الاعتماد والإرسال</div>
                        <div class="step-desc">قفل الاختبار، توثيق النتيجة، وإرسال بطاقة التقرير لولي الأمر.</div>
                    </div>
                </div>

                <div class="notice-box">
                    <strong>💡 نصيحة للمعلم والمحكّم:</strong> يمكنك إجراء الاختبار من خلال الحاسوب المكتبي، أو شاشات الآيباد والأجهزة اللوحية، أو الهاتف الذكي بسلاسة تامة مع تكيف تلقائي للأزرار وحجم الخط.
                </div>
            </div>
        </div>

        <div class="page-footer">
            <span>منصة مُعِين الرقمية لإدارة حلقات تحفيظ القرآن الكريم</span>
            <span>الصفحة 1 من 3</span>
            <span>نظام الاختبارات المعتمد</span>
        </div>
    </div>

    <!-- ==================== PAGE 2: MUSHAF INTERFACE & ERROR LOGGING ==================== -->
    <div class="page">
        <div>
            <div class="page-header">
                <div class="header-logo">
                    {f'<img src="{logo_b64}" alt="منصة مُعِين">' if logo_b64 else '<h2 style="color:#059669; font-weight:900;">منصة مُعِين</h2>'}
                </div>
                <div class="header-title">
                    <div>شرح واجهة التقييم والمصحف التفاعلي</div>
                    <div style="font-size:10px; color:#94a3b8;">آلية رصد الأخطاء واختصارات لوحة المفاتيح</div>
                </div>
                <div class="header-badge">شاشة التقييم 🖥️</div>
            </div>

            <div class="content">
                <h2 class="section-title">واجهة التقييم المباشر (المصحف التفاعلي)</h2>

                <div class="screenshot-box">
                    {f'<img src="{screenshot_b64}" alt="شاشة تقييم الاختبار في منصة معين">' if screenshot_b64 else ''}
                </div>

                <div class="callout-legend">
                    <h3 class="subsection-title" style="margin-bottom:6px;">مكونات شاشة التقييم الرئيسية:</h3>
                    <div class="legend-grid">
                        <div class="legend-item">
                            <span class="badge-pill badge-1">1</span>
                            <div>
                                <strong>تنبيه في الحفظ (-0.5 درجة):</strong> يُضغط عند تردد الطالب أو خطئه في كلمة حفظاً، فتنبهه اللجنة ليتدارك نفسه دون فتح مباشر.
                            </div>
                        </div>
                        <div class="legend-item">
                            <span class="badge-pill badge-2">2</span>
                            <div>
                                <strong>فتح وردّ (-1.0 درجة):</strong> يُضغط عندما يعجز الطالب عن التذكر تماماً وتضطر لجنة الاختبار إلى تلقينه الآية أو الكلمة.
                            </div>
                        </div>
                        <div class="legend-item">
                            <span class="badge-pill badge-3">3</span>
                            <div>
                                <strong>لحن جلي (-0.25 درجة):</strong> خطأ واضح في بنية الكلمة كإبدال حرف بحرف، أو تغيير حركة إعرابية أثناء التلاوة.
                            </div>
                        </div>
                        <div class="legend-item">
                            <span class="badge-pill badge-4">4</span>
                            <div>
                                <strong>لحن خفي (-0.25 درجة):</strong> إخلال بأحكام التجويد التحسينية؛ مثل نقص مقادير المدود، ترك الغنن، أو عدم ضبط التفخيم والترقيق.
                            </div>
                        </div>
                    </div>
                </div>

                <h2 class="section-title">تقنيات التحكيم السريع للمعلم</h2>
                <div class="grid-2">
                    <div class="feature-card">
                        <div class="card-title">👆 النقر المباشر على الكلمة (Touch Popover)</div>
                        <div class="card-desc">
                            أثناء قراءة الطالب بالمصحف، يمكنك النقر مباشرة على أي كلمة أخطأ فيها، وستظهر نافذة سريعة تتيح تسجيل نوع الخطأ وربطه باسم الكلمة بدقة في سجل أخطاء السؤال.
                        </div>
                    </div>
                    <div class="feature-card highlight">
                        <div class="card-title">⌨️ اختصارات لوحة المفاتيح الفائقة السرعة</div>
                        <div class="card-desc">
                            للمحكّم السريع دون تحريك الفأرة:
                            <br>• <kbd>1</kbd> تنبيه | <kbd>2</kbd> فتح
                            <br>• <kbd>3</kbd> لحن جلي | <kbd>4</kbd> لحن خفي
                            <br>• <kbd>Backspace</kbd> تراجع فوري عن آخر خطأ | <kbd>Enter</kbd> تقفيل السؤال
                        </div>
                    </div>
                </div>

                <div class="notice-box">
                    <strong>🔒 تأمين الأسئلة السابقة:</strong> بمجرد تقفيل المعلم للسؤال والانتقال للتالي، يتم قفل درجات السؤال السابق تماماً لضمان سرية ونزاهة الاختبار ومنع التعديل غير المقصود.
                </div>
            </div>
        </div>

        <div class="page-footer">
            <span>منصة مُعِين الرقمية لإدارة حلقات تحفيظ القرآن الكريم</span>
            <span>الصفحة 2 من 3</span>
            <span>شاشة المصحف وأزرار التقييم</span>
        </div>
    </div>

    <!-- ==================== PAGE 3: RULES, TAJWEED THEO & FINAL REPORT ==================== -->
    <div class="page">
        <div>
            <div class="page-header">
                <div class="header-logo">
                    {f'<img src="{logo_b64}" alt="منصة مُعِين">' if logo_b64 else '<h2 style="color:#059669; font-weight:900;">منصة مُعِين</h2>'}
                </div>
                <div class="header-title">
                    <div>المعايير المعتمدة ومخرجات الاختبار</div>
                    <div style="font-size:10px; color:#94a3b8;">لائحة الخصومات، التجويد النظري، والتقارير</div>
                </div>
                <div class="header-badge">الاعتماد والتقارير 📊</div>
            </div>

            <div class="content">
                <h2 class="section-title">جدول المعايير ولائحة الخصومات الرسمية</h2>
                <table class="custom-table">
                    <thead>
                        <tr>
                            <th>نوع الخطأ</th>
                            <th>التعريف والمعيار الميداني</th>
                            <th>قيمة الخصم</th>
                            <th>التصنيف</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td><strong>تنبيه في الحفظ</strong></td>
                            <td>ترديد الكلمة أو لفت نظر الطالب ليتدارك حفظه بنفسه</td>
                            <td><span class="deduction-badge deduction-rose">-0.5 درجة</span></td>
                            <td>أخطاء الحفظ</td>
                        </tr>
                        <tr>
                            <td><strong>فتح (ردّ)</strong></td>
                            <td>عجز الطالب التام وتدخل اللجنة لتلقينه الآية أو موضع التوقف</td>
                            <td><span class="deduction-badge deduction-rose">-1.0 درجة</span></td>
                            <td>أخطاء الحفظ</td>
                        </tr>
                        <tr>
                            <td><strong>لحن جلي</strong></td>
                            <td>تبديل حرف أو حركة (ضمة، فتحة، كسرة) يخل بالمعنى أو المبنى</td>
                            <td><span class="deduction-badge deduction-sky">-0.25 درجة</span></td>
                            <td>التجويد التطبيقي</td>
                        </tr>
                        <tr>
                            <td><strong>لحن خفي</strong></td>
                            <td>الإخلال بالصفات والأحكام: ترك غنة، قلقلة، أو نقص في مقادير المد</td>
                            <td><span class="deduction-badge deduction-slate">-0.25 درجة</span></td>
                            <td>التجويد التطبيقي</td>
                        </tr>
                        <tr>
                            <td><strong>سؤال التجويد النظري</strong></td>
                            <td>إخفاق الطالب في إجابة أحد أسئلة التجويد الشفهية المحددة للفرع</td>
                            <td><span class="deduction-badge deduction-rose">-2.5 درجة/سؤال</span></td>
                            <td>التجويد النظري (5 درجات)</td>
                        </tr>
                    </tbody>
                </table>

                <h2 class="section-title">محطة التجويد النظري والأسئلة الشفهية</h2>
                <div class="feature-card highlight" style="margin-bottom: 14px;">
                    <div class="card-desc">
                        تتيح المنصة للمحكّم خيارين مرنين: إما البدء بأسئلة التجويد النظري أولاً أو أخذها بعد ختام أسئلة الحفظ. يقوم النظام بسحب <strong>سؤالين عشوائيين</strong> من بنك أسئلة التجويد المخصص لفرع الطالب تلقائياً، مع رصد الدرجة مباشرة (لكل سؤال 2.5 درجة، بإجمالي 5 درجات).
                    </div>
                </div>

                <h2 class="section-title">مخرجات النتيجة ورسالة الواتساب الفورية</h2>
                <p style="font-size:11.5px; color:#475569; margin-bottom: 8px;">بمجرد الضغط على زر <strong>«إنهاء الاختبار واعتماد النتيجة»</strong>، تُحسب النسبة فورياً وتتولد رسالة رسمية يمكن نسخها وإرسالها لولي الأمر:</p>

                <div class="whatsapp-preview">
🌟 *تقرير نتيجة اختبار القرآن الكريم | منصة مُعِين* 🌟
━━━━━━━━━━━━━━━━━━━━━━
👤 *اسم الطالب:* عبد الرحمن أحمد
📖 *فرع الاختبار:* الفرع الخامس (8 أجزاء)
📅 *تاريخ الاختبار:* 2026/10/16
🏆 *النتيجة النهائية:* 96.50% (ممتاز مرتفع) 🥇

📊 *تفاصيل الدرجات:*
• درجة الحفظ: 78.5 من 80
• درجات التجويد العملي: 14.0 من 15
• درجات التجويد النظري: 5.0 من 5.0
• المجموع الكلي: 97.5 من 100

بارك الله في جهود الطالب ومعلمه، ونسأل الله أن يجعله من أهل القرآن العاملين به.
━━━━━━━━━━━━━━━━━━━━━━
                </div>

                <div class="notice-box" style="background:#f0fdf4; border-color:#059669; color:#064e3b;">
                    <strong>✅ الخلاصة:</strong> نظام الاختبارات في «مُعِين» يختصر وقت لجان التحكيم بنسبة 70%، ويضمن خلو رصد الدرجات من الأخطاء الحسابية، مع توثيق إلكتروني يسهل الرجوع إليه وإصدار الشهادات بكل احترافية.
                </div>
            </div>
        </div>

        <div class="page-footer">
            <span>منصة مُعِين الرقمية لإدارة حلقات تحفيظ القرآن الكريم</span>
            <span>الصفحة 3 من 3</span>
            <span>لائحة الخصومات وبطاقة التقرير</span>
        </div>
    </div>

</body>
</html>
"""

html_path = os.path.abspath("docs/exam_user_guide.html")
pdf_path = os.path.abspath("docs/دليل_نظام_الاختبارات_القرآنية_منصة_معين.pdf")

with open(html_path, 'w', encoding='utf-8') as f:
    f.write(html_content)
print(f"Generated clean UTF-8 HTML at {html_path}")

edge = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
cmd = [
    edge,
    "--headless=new",
    "--disable-gpu",
    f"--print-to-pdf={pdf_path}",
    html_path
]

print("Compiling PDF...")
res = subprocess.run(cmd, capture_output=True, text=True)
print(f"PDF generated: {os.path.exists(pdf_path)}, size: {os.path.getsize(pdf_path) if os.path.exists(pdf_path) else 0}")

# Render to PNG pages for preview
doc = fitz.open(pdf_path)
for i, page in enumerate(doc):
    pix = page.get_pixmap(dpi=150)
    out_png = f"docs/preview_page_{i+1}.png"
    pix.save(out_png)
    print(f"Saved preview: {out_png}")
print("ALL DONE SUCCESSFULLY!")
