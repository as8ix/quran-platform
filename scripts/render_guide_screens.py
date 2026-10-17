import os
import subprocess

edge = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

# 1. UI for Step 1: Create Exam Modal
html_modal = """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, sans-serif; }
  body { background: #0b1329; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 20px; }
  .modal { background: #ffffff; width: 680px; border-radius: 28px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); overflow: hidden; border: 1px solid #e2e8f0; }
  .header { background: linear-gradient(135deg, #065f46 0%, #047857 100%); color: white; padding: 24px 28px; position: relative; }
  .header h2 { font-size: 20px; font-weight: 900; margin-bottom: 4px; display: flex; align-items: center; gap: 8px; }
  .header p { font-size: 13px; color: #a7f3d0; }
  .body { padding: 28px; background: #fafafa; }
  .field { margin-bottom: 20px; }
  .label { display: block; font-size: 13px; font-weight: 800; color: #1e293b; margin-bottom: 8px; }
  .select-box { width: 100%; padding: 12px 16px; border-radius: 14px; border: 2px solid #e2e8f0; background: #ffffff; font-size: 14px; font-weight: 700; color: #0f172a; display: flex; justify-content: space-between; align-items: center; }
  .grid-branches { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 8px; }
  .branch-chip { padding: 12px 10px; border-radius: 14px; border: 2px solid #e2e8f0; background: white; text-align: center; cursor: pointer; transition: all 0.2s; }
  .branch-chip.active { border-color: #059669; background: #ecfdf5; box-shadow: 0 0 0 3px rgba(5,150,105,0.15); }
  .branch-title { font-weight: 900; font-size: 13px; color: #065f46; margin-bottom: 2px; }
  .branch-sub { font-size: 11px; color: #64748b; font-weight: 600; }
  .weights-box { background: #f0fdf4; border: 1.5px solid #a7f3d0; border-radius: 16px; padding: 14px 18px; margin-top: 20px; }
  .weights-title { font-size: 12.5px; font-weight: 900; color: #065f46; margin-bottom: 6px; display: flex; align-items: center; gap: 6px; }
  .weights-pills { display: flex; gap: 10px; }
  .pill { background: white; border: 1px solid #86efac; border-radius: 10px; padding: 6px 12px; font-size: 12px; font-weight: 800; color: #047857; }
  .footer { padding: 20px 28px; background: white; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
  .btn-submit { background: linear-gradient(135deg, #059669 0%, #047857 100%); color: white; padding: 12px 28px; border-radius: 14px; font-weight: 900; font-size: 14px; border: none; box-shadow: 0 4px 12px rgba(5,150,105,0.3); display: flex; align-items: center; gap: 8px; }
  .btn-cancel { background: #f1f5f9; color: #64748b; padding: 12px 20px; border-radius: 14px; font-weight: 800; font-size: 13px; border: none; }
  .badge-callout { position: absolute; background: #f59e0b; color: white; font-weight: 900; font-size: 12px; padding: 3px 10px; border-radius: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.2); }
</style>
</head>
<body>
<div class="modal">
  <div class="header">
    <h2><span>📖</span> إنشاء اختبار قرآني جديد</h2>
    <p>قم باختيار الطالب والفرع المطلوب، وسيتولى النظام توزيع الدرجات وتوليد مواضع الآيات آلياً</p>
  </div>
  <div class="body">
    <div class="field">
      <label class="label">1. اختر الطالب المرشح للاختبار:</label>
      <div class="select-box">
        <span>👤 عبد الرحمن أحمد الفيفي (حلقة الإمام الشاطبي)</span>
        <span style="color:#94a3b8">▼</span>
      </div>
    </div>
    <div class="field">
      <label class="label">2. حدد فرع الاختبار:</label>
      <div class="grid-branches">
        <div class="branch-chip">
          <div class="branch-title">الفرع 1 (جزء عم)</div>
          <div class="branch-sub">5 أسئلة • 7 أسطر</div>
        </div>
        <div class="branch-chip">
          <div class="branch-title">الفرع 2 (جزآن)</div>
          <div class="branch-sub">5 أسئلة • 7 أسطر</div>
        </div>
        <div class="branch-chip active">
          <div class="branch-title">الفرع 5 (8 أجزاء) ✓</div>
          <div class="branch-sub">8 أسئلة • 10 أسطر</div>
        </div>
      </div>
    </div>
    <div class="weights-box">
      <div class="weights-title">⚖️ التوزيع المعتمد للدرجات لهذا الفرع (تلقائي):</div>
      <div class="weights-pills">
        <div class="pill">الحفظ: 80%</div>
        <div class="pill">تجويد تطبيقي: 15%</div>
        <div class="pill">تجويد نظري: 5% (سؤالان)</div>
      </div>
    </div>
  </div>
  <div class="footer">
    <button class="btn-cancel">إلغاء</button>
    <button class="btn-submit">
      <span>توليد أسئلة الاختبار وبدء التحكيم</span>
      <span>←</span>
    </button>
  </div>
</div>
</body>
</html>"""

# 2. UI for Step 3: Zoom-in on Evaluation Buttons & Touch Popover
html_buttons = """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, sans-serif; }
  body { background: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 30px; }
  .wrapper { display: flex; gap: 30px; align-items: flex-start; max-width: 900px; width: 100%; }
  
  /* Buttons Panel */
  .panel { background: #1e293b; border-radius: 24px; padding: 22px; width: 340px; border: 1.5px solid #334155; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5); }
  .panel-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
  .panel-title { font-size: 14px; font-weight: 900; color: white; display: flex; align-items: center; gap: 8px; }
  .dot { width: 8px; height: 18px; border-radius: 10px; }
  .dot-rose { background: #f43f5e; }
  .dot-sky { background: #0ea5e9; }
  
  .btn-eval { width: 100%; padding: 12px 14px; border-radius: 16px; border: 2px solid; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; font-weight: 800; cursor: pointer; }
  .btn-eval .left { display: flex; align-items: center; gap: 10px; }
  .key-num { font-size: 11px; padding: 2px 7px; border-radius: 6px; font-weight: 900; font-family: monospace; background: white; border: 1px solid #cbd5e1; }
  .name { font-size: 13.5px; font-weight: 900; }
  .deduct { font-size: 11.5px; padding: 3px 9px; border-radius: 8px; font-weight: 900; background: white; }
  
  .btn-tanbeeh { border-color: rgba(244,63,94,0.3); background: rgba(244,63,94,0.1); color: #fda4af; }
  .btn-tanbeeh .key-num { color: #881337; }
  .btn-tanbeeh .deduct { color: #e11d48; }

  .btn-fath { border-color: rgba(225,29,72,0.5); background: rgba(225,29,72,0.2); color: #fecdd3; }
  .btn-fath .key-num { color: #881337; }
  .btn-fath .deduct { color: #be123c; }

  .btn-jaly { border-color: rgba(14,165,233,0.3); background: rgba(14,165,233,0.1); color: #7dd3fc; }
  .btn-jaly .key-num { color: #0369a1; }
  .btn-jaly .deduct { color: #0284c7; }

  .btn-khafy { border-color: rgba(148,163,184,0.3); background: rgba(148,163,184,0.1); color: #cbd5e1; }
  .btn-khafy .key-num { color: #334155; }
  .btn-khafy .deduct { color: #475569; }

  .btn-undo { width: 100%; padding: 10px; border-radius: 14px; background: rgba(244,63,94,0.15); border: 1px solid rgba(244,63,94,0.3); color: #fda4af; font-size: 12px; font-weight: 800; display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 14px; }

  /* Popover simulation on right */
  .popover-demo { flex: 1; background: #1e293b; border-radius: 24px; padding: 24px; border: 1.5px solid #334155; }
  .verse-sample { background: #0f172a; border-radius: 16px; padding: 20px; text-align: center; font-size: 20px; color: #f8fafc; font-family: 'Amiri', serif; line-height: 2; margin-bottom: 18px; border: 1px solid #334155; position: relative; }
  .word-highlight { background: rgba(244,63,94,0.25); color: #fb7185; border: 2px dashed #f43f5e; padding: 2px 8px; border-radius: 8px; cursor: pointer; }
  
  .popover-card { background: white; border-radius: 16px; padding: 14px; box-shadow: 0 10px 25px rgba(0,0,0,0.3); border: 1px solid #cbd5e1; width: 280px; margin: 0 auto; }
  .popover-head { font-size: 11px; font-weight: 800; color: #64748b; margin-bottom: 8px; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px; display: flex; justify-content: space-between; }
  .popover-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .pop-btn { padding: 8px 4px; border-radius: 8px; font-size: 11px; font-weight: 800; text-align: center; border: none; cursor: pointer; }
  .pop-tanbeeh { background: #fff1f2; color: #e11d48; }
  .pop-fath { background: #ffe4e6; color: #be123c; font-weight: 900; }
  .pop-jaly { background: #f0f9ff; color: #0284c7; }
  .pop-khafy { background: #f8fafc; color: #475569; }
</style>
</head>
<body>
<div class="wrapper">
  <!-- Right Buttons Panel -->
  <div class="panel">
    <div class="panel-header">
      <div class="panel-title"><span class="dot dot-rose"></span> أخطاء الحفظ</div>
      <span style="font-size:10px; color:#94a3b8; font-weight:700;">اختصار (1، 2)</span>
    </div>
    <div class="btn-eval btn-tanbeeh">
      <div class="left"><span class="key-num">1</span><span class="name">تنبيه</span></div>
      <span class="deduct">-0.5 درجة</span>
    </div>
    <div class="btn-eval btn-fath">
      <div class="left"><span class="key-num">2</span><span class="name">فتح (رد)</span></div>
      <span class="deduct">-1.0 درجة</span>
    </div>

    <div class="panel-header" style="margin-top: 16px;">
      <div class="panel-title"><span class="dot dot-sky"></span> أحكام التجويد</div>
      <span style="font-size:10px; color:#94a3b8; font-weight:700;">اختصار (3، 4)</span>
    </div>
    <div class="btn-eval btn-jaly">
      <div class="left"><span class="key-num">3</span><span class="name">لحن جلي</span></div>
      <span class="deduct">-0.25 درجة</span>
    </div>
    <div class="btn-eval btn-khafy">
      <div class="left"><span class="key-num">4</span><span class="name">لحن خفي</span></div>
      <span class="deduct">-0.25 درجة</span>
    </div>

    <div class="btn-undo">
      <span>↺</span>
      <span>تراجع عن آخر خطأ (Backspace)</span>
    </div>
  </div>

  <!-- Touch Popover Simulation -->
  <div class="popover-demo">
    <div style="font-size:13px; font-weight:800; color:#38bdf8; margin-bottom:8px;">👆 ميزة النقر المباشر على الكلمة القرآنية:</div>
    <div class="verse-sample">
      ﴿ وَمَا هَٰذِهِ الْحَيَاةُ الدُّنْيَا إِلَّا لَهْوٌ <span class="word-highlight">وَلَعِبٌ ⚠️</span> ﴾
    </div>
    <div class="popover-card">
      <div class="popover-head">
        <span>الكلمة المحددة: (وَلَعِبٌ)</span>
        <span style="color:#ef4444">✕</span>
      </div>
      <div class="popover-grid">
        <div class="pop-btn pop-fath">فتح (-1.0)</div>
        <div class="pop-btn pop-tanbeeh">تنبيه (-0.5)</div>
        <div class="pop-btn pop-jaly">لحن جلي (-0.25)</div>
        <div class="pop-btn pop-khafy">لحن خفي (-0.25)</div>
      </div>
    </div>
    <div style="font-size:11.5px; color:#94a3b8; text-align:center; margin-top:12px; font-weight:700;">
      يتم تسجيل اسم الكلمة ونوع الخطأ تلقائياً في سجل درجات السؤال!
    </div>
  </div>
</div>
</body>
</html>"""

# 3. UI for Step 4: Theoretical Tajweed Questions
html_tajweed = """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, sans-serif; }
  body { background: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 30px; }
  .card { background: white; border-radius: 24px; padding: 28px; width: 680px; box-shadow: 0 25px 50px rgba(0,0,0,0.5); }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #f1f5f9; padding-bottom: 14px; margin-bottom: 20px; }
  .header h3 { font-size: 18px; font-weight: 900; color: #0f172a; display: flex; align-items: center; gap: 8px; }
  .score-badge { background: #e0f2fe; color: #0369a1; padding: 4px 14px; border-radius: 10px; font-weight: 900; font-size: 13px; }
  
  .q-box { background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 16px; padding: 18px; margin-bottom: 16px; }
  .q-title { font-size: 14px; font-weight: 800; color: #0f172a; margin-bottom: 6px; display: flex; align-items: center; gap: 8px; }
  .q-topic { font-size: 11px; color: #64748b; font-weight: 700; margin-bottom: 12px; }
  .score-selector { display: flex; gap: 8px; align-items: center; }
  .score-label { font-size: 12px; font-weight: 800; color: #475569; margin-left: 8px; }
  .score-btn { padding: 6px 14px; border-radius: 10px; font-size: 12px; font-weight: 900; border: 1.5px solid #cbd5e1; background: white; color: #475569; cursor: pointer; }
  .score-btn.selected { background: #059669; color: white; border-color: #059669; }
  
  .footer-btn { width: 100%; background: linear-gradient(135deg, #059669 0%, #047857 100%); color: white; padding: 14px; border-radius: 14px; font-size: 14px; font-weight: 900; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 4px 12px rgba(5,150,105,0.3); }
</style>
</head>
<body>
<div class="card">
  <div class="header">
    <h3><span>📜</span> محطة التجويد النظري (الأسئلة الشفهية)</h3>
    <span class="score-badge">الدرجة الكلية: 5.0 درجات</span>
  </div>

  <div class="q-box">
    <div class="q-title"><span>1.</span> ما هي أحكام النون الساكنة والتنوين؟ وما حروف الإظهار الحلقي؟</div>
    <div class="q-topic">الباب: أحكام النون الساكنة والتنوين • المستوى الأول</div>
    <div class="score-selector">
      <span class="score-label">درجة إجابة الطالب:</span>
      <div class="score-btn">0 (إخفاق)</div>
      <div class="score-btn">1.0</div>
      <div class="score-btn">2.0</div>
      <div class="score-btn selected">2.5 (إجابة كاملة) ✓</div>
    </div>
  </div>

  <div class="q-box">
    <div class="q-title"><span>2.</span> عرّف المد المتصل ومقدار مده لحفص عن عاصم، مع ذكر مثال.</div>
    <div class="q-topic">الباب: أحكام المدود • المستوى الأول</div>
    <div class="score-selector">
      <span class="score-label">درجة إجابة الطالب:</span>
      <div class="score-btn">0</div>
      <div class="score-btn">1.0</div>
      <div class="score-btn">2.0</div>
      <div class="score-btn selected">2.5 (إجابة كاملة) ✓</div>
    </div>
  </div>

  <button class="footer-btn">
    <span>حفظ درجات التجويد النظري واعتماد النتيجة</span>
    <span>✓</span>
  </button>
</div>
</body>
</html>"""

# 4. UI for Step 5: Final Result Hub & WhatsApp Action
html_result = """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, sans-serif; }
  body { background: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 30px; }
  .hub { background: white; border-radius: 28px; padding: 32px; width: 680px; box-shadow: 0 25px 50px rgba(0,0,0,0.5); text-align: center; }
  
  .badge-trophy { width: 64px; height: 64px; background: #fef3c7; color: #d97706; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 32px; margin: 0 auto 12px auto; }
  .title { font-size: 22px; font-weight: 900; color: #0f172a; margin-bottom: 4px; }
  .subtitle { font-size: 13px; color: #64748b; font-weight: 700; margin-bottom: 24px; }
  
  .score-circle { background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%); border: 3px solid #10b981; border-radius: 20px; padding: 18px; max-width: 260px; margin: 0 auto 24px auto; }
  .percentage { font-size: 36px; font-weight: 900; color: #047857; line-height: 1; }
  .grade { font-size: 13px; font-weight: 800; color: #065f46; margin-top: 6px; }

  .details-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }
  .detail-card { background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 14px; padding: 12px; }
  .detail-label { font-size: 11px; font-weight: 800; color: #64748b; margin-bottom: 4px; }
  .detail-val { font-size: 15px; font-weight: 900; color: #0f172a; }
  
  .btn-whatsapp { width: 100%; background: #25D366; color: white; padding: 14px 20px; border-radius: 16px; font-size: 14px; font-weight: 900; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 4px 15px rgba(37,211,102,0.3); }
</style>
</head>
<body>
<div class="hub">
  <div class="badge-trophy">🏆</div>
  <h2 class="title">تم تقفيل الاختبار واعتماد النتيجة بنجاح</h2>
  <div class="subtitle">الطالب: عبد الرحمن أحمد الفيفي • الفرع الخامس (8 أجزاء)</div>

  <div class="score-circle">
    <div class="percentage">96.50%</div>
    <div class="grade">ممتاز مرتفع 🥇 (ناجح)</div>
  </div>

  <div class="details-grid">
    <div class="detail-card">
      <div class="detail-label">درجة الحفظ</div>
      <div class="detail-val">77.5 <span style="font-size:11px; color:#94a3b8">/ 80</span></div>
    </div>
    <div class="detail-card">
      <div class="detail-label">التجويد التطبيقي</div>
      <div class="detail-val">14.0 <span style="font-size:11px; color:#94a3b8">/ 15</span></div>
    </div>
    <div class="detail-card">
      <div class="detail-label">التجويد النظري</div>
      <div class="detail-val">5.0 <span style="font-size:11px; color:#94a3b8">/ 5.0</span></div>
    </div>
  </div>

  <button class="btn-whatsapp">
    <span>📲</span>
    <span>إرسال تقرير النتيجة لولي الأمر عبر WhatsApp</span>
  </button>
</div>
</body>
</html>"""

screens = [
    ("docs/assets/modal_create_exam.html", html_modal, "docs/assets/screen_1_modal.png", 900, 750),
    ("docs/assets/error_buttons_popover.html", html_buttons, "docs/assets/screen_2_buttons.png", 950, 600),
    ("docs/assets/tajweed_theo_screen.html", html_tajweed, "docs/assets/screen_3_tajweed.png", 850, 600),
    ("docs/assets/exam_result_card.html", html_result, "docs/assets/screen_4_result.png", 850, 650),
]

for html_file, content, png_file, w, h in screens:
    with open(html_file, 'w', encoding='utf-8') as f:
        f.write(content)
    cmd = [
        edge,
        '--headless=new',
        '--disable-gpu',
        f'--window-size={w},{h}',
        f'--screenshot={os.path.abspath(png_file)}',
        os.path.abspath(html_file)
    ]
    subprocess.run(cmd, capture_output=True)
    print(f"Generated screenshot: {png_file} (exists: {os.path.exists(png_file)})")

print("All screenshots generated successfully!")
