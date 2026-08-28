# الرجوع لـ Hetzner/Coolify — عند تجديد الاشتراك

## التغيير الوحيد اللي سويناه

فقط ملف واحد اتغيّر: **`.env`**

---

## كيف ترجع؟ (3 خطوات)

### الخطوة 1 — افتح `.env` وعدّل السطر الأول

**الحالي (local):**
```
DATABASE_URL="postgresql://postgres:localpass123@localhost:5432/quran_local"
```

**غيّره لـ (Hetzner عبر SSH Tunnel):**
```
DATABASE_URL="postgresql://postgres:a7k1FIc2tmmDeBs07fAYoUZu5fHxRiUYnaevqzkPyNdQ8xyz8ZzHvPiOy0z0CmzJ@localhost:5434/postgres?connect_timeout=15&connection_limit=5&pool_timeout=20"
```

### الخطوة 2 — شغّل SSH Tunnel (في terminal منفصل خليه مفتوح)
```powershell
ssh -i C:\Users\abdal_03\.ssh\hetzner_key -o StrictHostKeyChecking=no -N -L 5434:localhost:5433 root@91.99.129.212
```

### الخطوة 3 — أعد تشغيل المشروع
```powershell
npm run dev
```

---

## ملاحظات

- الـ `PROD_DATABASE_URL` في `.env` لم يُغيَّر — يشير لـ Coolify production كما هو
- الـ local database اسمها `quran_local` على `localhost:5432`
- الـ local PostgreSQL password: `localpass123`
- لا توجد أي تغييرات في الكود — فقط `.env`
