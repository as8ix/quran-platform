---
page: session_recording
---
Create a mobile screen for a Quran teacher to record a student's reading session (تسجيل الجلسة - حفظ ومراجعة).

**DESIGN SYSTEM (REQUIRED):**
The brand personality of **Mueen** is scholarly, serene, and modern.
Colors: Rooted in **Quranic Green** (`#006948`) and **NFC Purple** (`#7C3AED`). Background is `#F8FAFC`.
Typography: **Noto Sans Arabic** (with Tajawal as a fallback).
Layout: Fixed Grid (max-width 1280px) and a fluid, centered column for mobile. 8px baseline grid.
Components: Glassmorphic cards (70% opacity white, 12px blur), heavily rounded pill shapes (`rounded-3xl`).

**Page Structure:**
1. Top app bar with a back button and the title 'تسجيل جلسة' (Record Session) and the student's name underneath.
2. Segmented Control / Tabs: To switch between 'حفظ جديد' (New Memorization) and 'مراجعة' (Revision).
3. Selection Area: 
   - Dropdown or fields to select 'من سورة' (From Surah) and 'إلى سورة' (To Surah).
   - Fields to select 'من آية' (From Ayah) and 'إلى آية' (To Ayah).
4. Grade/Evaluation Section:
   - A star rating or pill-based grade selector (ممتاز، جيد جداً، جيد، إعادة).
   - An optional text area for notes: 'ملاحظات المعلم' (Teacher Notes).
5. Primary Action: A large 'حفظ' (Save) button at the bottom.
6. Clean RTL layout.
