# SPORTLINK — پلتفرم کشف و مقایسه باشگاه‌های ورزشی مشهد

**CONNECT. MOVE. GROW.**

**SPORTLINK** یک پلتفرم جامع وب (راست‌چین / RTL، زبان فارسی، واحد پول تومان، تقویم شمسی و منطقه زمانی `Asia/Tehran`) برای کشف، فیلتر، جست‌وجو و مقایسه باشگاه‌های ورزشی شهر **مشهد** است. این مخزن شامل فرانت‌اند عمومی چندصفحه‌ای، پنل مدیریت ایزوله‌ی سوپرادمین، پنل مدیر باشگاه، لایه بک‌اند Django REST و اسکیمای کامل PostgreSQL به همراه اسکریپت‌های مهاجرت (Migration)، داده‌های اولیه (Seed) و تست‌های خودکار است.

---

## فهرست مطالب

- [ویژگی‌های کلیدی](#ویژگی‌های-کلیدی)
- [فناوری‌ها و معماری](#فناوری‌ها-و-معماری)
- [ساختار پروژه](#ساختار-پروژه)
- [حالت‌های اجرا و مسیرهای اصلی](#حالت‌های-اجرا-و-مسیرهای-اصلی)
- [راهنمای نصب و راه‌اندازی](#راهنمای-نصب-و-راه‌اندازی)
- [متغیرهای محیطی](#متغیرهای-محیطی)
- [ساختار دیتابیس و داده‌های اولیه](#ساختار-دیتابیس-و-داده‌های-اولیه)
- [نقشه اندپوینت‌های API](#نقشه-اندپوینت‌های-api)
- [امنیت و استانداردها](#امنیت-و-استانداردها)
- [تست، بیلد و بررسی کد](#تست-بیلد-و-بررسی-کد)
- [داده‌های واقعی در برابر داده‌های دمو](#داده‌های-واقعی-در-برابر-داده‌های-دمو)
- [استقرار و مستندات تکمیلی](#استقرار-و-مستندات-تکمیلی)

---

## ویژگی‌های کلیدی

### بخش عمومی و کاربران
- **صفحه اصلی و معرفی پلتفرم:** جست‌وجوی سریع، نمایش باشگاه‌های منتخب و دسترسی به دسته‌بندی رشته‌ها.
- **دایرکتوری و جست‌وجوی پیشرفته باشگاه‌ها:** فیلتر بر اساس محله (۸ محله مشهد)، نوع باشگاه (۶ نوع)، رشته ورزشی (۳۵ رشته در ۷ دسته)، بازه قیمت و امکانات (۱۰ امکان استاندارد)، به‌همراه مرتب‌سازی و صفحه‌بندی اختصاصی دسکتاپ و موبایل (Bottom Sheet).
- **صفحه جزئیات باشگاه:** گالری تصاویر با اسلایدر و لایت‌باکس، وضعیت باز/بسته به وقت تهران، برنامه ساعات کاری ۷ روزه، قیمت‌گذاری یا برچسب «استعلام قیمت»، مسیریابی روی نقشه، دکمه نمایش شماره تماس و لینک گزارش مغایرت.
- **کاتالوگ رشته‌های ورزشی:** مشاهده ۷ دسته‌بندی و ۳۵ رشته ورزشی با صفحه اختصاصی هر رشته و باشگاه‌های ارائه‌دهنده آن.
- **علاقه‌مندی‌ها و مقایسه:** ذخیره باشگاه‌ها و رشته‌های محبوب و مقایسه کنار هم تا **حداکثر ۲ باشگاه**.
- **حساب کاربری و احراز هویت:** ثبت‌نام و ورود با رمز عبور یا کد یک‌بارمصرف (OTP)، فراموشی و تغییر رمز، ویرایش پروفایل، آپلود آواتار و خروجی گرفتن از اطلاعات حساب.
- **اعلان‌ها و فرآیندها:** مرکز اعلان‌های فردی و اطلاعیه‌های عمومی (با وضعیت خوانده‌شده/حذف‌شده مستقل برای هر کاربر)، ثبت گزارش تخلف یا مغایرت، درخواست مدیریت باشگاه موجود، درخواست ثبت باشگاه جدید (با وضعیت `pending` تا تأیید مدیر) و فرم تماس با ما.

### پنل‌ها و مدیریت
- **پنل مدیر باشگاه (`/pages/manager-dashboard.html`):** ویرایش اطلاعات پایه، رشته‌ها و امکانات، ساعات کاری، مدیریت و چیدمان تصاویر گالری، ارسال درخواست تغییر برای فیلدهای حساس (نیازمند تأیید ادمین)، مشاهده تاریخچه ویرایش و آمار عملکرد باشگاه.
- **داشبورد ادمین و ادمین فرعی (`/pages/admin-dashboard.html`):** مدیریت کاربران، باشگاه‌ها، رشته‌ها، بررسی درخواست‌های مدیریت و تغییر اطلاعات، پیگیری گزارش‌ها و پیام‌های تماس، ارسال اطلاعیه عمومی، مشاهده آمار، تنظیمات و لاگ‌ها بر اساس دسترسی‌های RBAC (`sub_admin`).
- **پنل سوپرادمین ایزوله (`/admin/`):** رابط مستقل مخصوص `super_admin` برای کنترل کامل سامانه، کاتالوگ رشته‌ها و دسته‌بندی‌ها، مناطق جغرافیایی (محله‌ها، نوع باشگاه‌ها و امکانات)، انتساب یا لغو مدیر باشگاه‌ها، بررسی مدارک و مشاهده گزارش‌ها و لاگ‌های حسابرسی.

---

## فناوری‌ها و معماری

| لایه | فناوری |
|---|---|
| **فرانت‌اند عمومی** | HTML5، CSS3 ماژولار (RTL / طراحی اختصاصی Sports-Tech)، Vanilla JavaScript (ES Modules)، Vite |
| **پنل سوپرادمین (`/admin/`)** | HTML/CSS/JS مستقل متصل به نشست و APIهای سرور |
| **بک‌اند API** | Python 3.11+، Django، Django REST Framework، Gunicorn (برای سرور تولید) |
| **دیتابیس** | PostgreSQL 15+ (UTF-8، منطقه زمانی `Asia/Tehran`، افزونه‌های `pgcrypto` و `pg_trgm`) |
| **ابزارهای مهاجرت و Seed** | Node.js / TypeScript (`tsx`, `pg`, `dotenv`) |
| **کش و محدودسازی درخواست** | Django Cache (پشتیبانی از Redis/Memcached در استقرار چند-worker) |
| **سرویس‌های خارجی (اختیاری/تولید)** | درگاه پیامک OTP (HTTP / کاوه‌نگار و ...) و Object Storage سازگار با S3 (مانند MinIO یا Arvan) |
| **تست** | `node:test`، Python `unittest` / `pytest` و Playwright |

---

## ساختار پروژه

```text
.
├── index.html                  # صفحه اصلی
├── pages/                      # تمامی صفحات فرانت‌اند (باشگاه‌ها، رشته‌ها، ورود، ثبت‌نام، پروفایل، پنل‌ها، خطاها و ...)
├── css/                        # استایل‌های ماژولار (variables, reset, layout, components, forms, pages, responsive)
├── js/
│   ├── data.js                 # داده‌های مرجع کاتالوگ و داده‌های نمونه حالت دمو
│   ├── storage.js              # لایه ذخیره‌سازی محلی (LocalStorage) برای حالت نمایشی
│   ├── auth.js                 # مدیریت احراز هویت (API واقعی و ورود سریع فقط در محیط DEV)
│   ├── validation.js           # قوانین اعتبارسنجی موبایل، ایمیل، رمز عبور، OTP و متن
│   ├── search.js               # منطق جست‌وجو و جلوگیری از شمارش تکراری impression
│   ├── filters.js              # فیلتر، مرتب‌سازی و صفحه‌بندی
│   ├── api/                    # کلاینت‌های ارتباط با API (catalog, user, manager, admin, client, resolver)
│   ├── components/             # هدر، فوتر، کارت باشگاه، جست‌وجو و UI مشترک
│   └── pages/                  # کنترلرهای اختصاصی هر صفحه
├── admin/                      # پنل مجزا و ایزوله سوپرادمین (/admin/)
├── backend/
│   ├── config/                 # تنظیمات Django، روتینگ ریشه، مدیریت خطا، لاگ و اعتبارسنجی env
│   ├── apps/accounts/          # کاربران، نشست‌ها، رمزنگاری، OTP، SMS provider، RBAC و Rate Limiting
│   ├── apps/core/              # کاتالوگ، آنالیتیکس، ویژگی‌های کاربر، مدیر باشگاه، ادمین، سوپرادمین و فایل‌ها
│   ├── docs/                   # مستندات API کاتالوگ و راه‌اندازی پیامک OTP
│   └── tests/                  # تست‌های stdlib و یکپارچه بک‌اند
├── db/
│   ├── migrations/             # ۴ فایل migration (up/down) شامل ۳۰ جدول و ۱۲ Enum
│   ├── seeds/                  # seed-catalog.ts (داده‌های مرجع) و seed-dev.ts (داده‌های دمو)
│   ├── cli.ts                  # رابط خط فرمان migrate/status/rollback/seed
│   ├── pool.ts                 # اتصال به PostgreSQL
│   └── repositories.ts         # توابع نمونه کار با دیتابیس
├── deploy/                     # نمونه‌های تنظیم Nginx، Gunicorn، بکاپ PostgreSQL و پاک‌سازی نشست‌ها
├── docs/                       # راهنمای راه‌اندازی دیتابیس و چک‌لیست استیجینگ
├── tests/                      # تست‌های واحد Node.js و تست‌های E2E (Playwright)
├── vite.config.ts              # تنظیمات Vite MPA و پروکسی امن API
└── .env.example                # الگوی متغیرهای محیطی (بدون مقادیر محرمانه)
```

---

## حالت‌های اجرا و مسیرهای اصلی

پروژه از دو حالت پشتیبانی می‌کند:

1. **حالت نمایشی / دمو (`VITE_USE_API_CLUBS=false`):**
   - بدون نیاز به سرور Django یا PostgreSQL قابل اجرا است.
   - داده‌ها از `js/data.js` و `LocalStorage` (با پیشوند `sportlink_v1_`) خوانده و ذخیره می‌شوند.
   - در محیط توسعه (`npm run dev`)، دکمه‌های ورود سریع برای تست هر ۴ نقش (`کاربر عادی`، `مدیر باشگاه`، `مدیر فرعی` و `Super Admin`) در `/pages/login.html` نمایش داده می‌شوند.
   - کد OTP آزمایشی در فرم ثبت‌نام دمو فقط در محیط توسعه فعال است: `482910`.
   - دکمه‌های ورود سریع و کد OTP دمو در بیلد نهایی (`npm run build`) به‌طور خودکار غیرفعال می‌شوند.

2. **حالت متصل به بک‌اند واقعی (`VITE_USE_API_CLUBS=true`):**
   - داده‌های کاتالوگ، احراز هویت، علاقه‌مندی‌ها، مقایسه، گزارش‌ها، درخواست‌ها، آپلود فایل، آمار و پنل‌های مدیریت مستقیماً از Django REST API و PostgreSQL تأمین می‌شوند.
   - مسیر `/admin/` در این حالت برای کاربران با نقش `super_admin` فعال است.

### مسیرهای کلیدی
- صفحه اصلی: `/`
- دایرکتوری باشگاه‌ها: `/pages/clubs.html`
- جزئیات باشگاه: `/pages/club-detail.html?id=<club_id>`
- رشته‌های ورزشی: `/pages/sports.html`
- ورود و ثبت‌نام: `/pages/login.html` و `/pages/register.html`
- پروفایل، علاقه‌مندی‌ها و مقایسه: `/pages/profile.html`، `/pages/favorites.html`، `/pages/compare.html`
- درخواست مدیریت / ثبت باشگاه جدید: `/pages/management-request.html`
- گزارش مشکل و تماس با ما: `/pages/report.html` و `/pages/contact.html`
- پنل مدیر باشگاه: `/pages/manager-dashboard.html`
- داشبورد ادمین / ادمین فرعی: `/pages/admin-dashboard.html`
- پنل ایزوله سوپرادمین: `/admin/`

---

## راهنمای نصب و راه‌اندازی

### ۱. اجرای سریع فرانت‌اند (حالت دمو)

```bash
npm install
npm run dev
```

سپس مرورگر را در آدرس `http://localhost:3000` باز کنید.

برای ساخت نسخه تولید:
```bash
npm run build
npm run preview
```

---

### ۲. راه‌اندازی دیتابیس PostgreSQL و Seed داده‌ها

ابتدا یک فایل `.env` بر اساس `.env.example` بسازید و مقادیر اتصال PostgreSQL (`PGHOST`، `PGPORT`، `PGDATABASE`، `PGUSER`، `PGPASSWORD`) را وارد کنید.

```bash
# بررسی وضعیت مهاجرت‌ها
npm run db:status

# اجرای مهاجرت‌های دیتابیس (ساخت ۳۰ جدول و ۱۲ Enum)
npm run db:migrate

# بارگذاری داده‌های مرجع (شهر، محله‌ها، نوع باشگاه‌ها، ۷ دسته، ۳۵ رشته، ۱۰ امکان و تنظیمات پایه)
npm run db:seed

# (اختیاری - فقط محیط توسعه) بارگذاری داده‌های نمونه (کاربران دمو، ۱۶ باشگاه، گزارش‌ها و ...)
npm run db:seed:dev
```

برای بازگردانی آخرین migration:
```bash
npm run db:rollback
```

> **نکته:** در `seed:dev` اگر متغیر `SEED_DEV_PASSWORD` تنظیم نشود، رمز عبور تصادفی تولید و با scrypt هش می‌شود تا هیچ رمز ثابتی در کد یا دیتابیس ذخیره نشود.

---

### ۳. راه‌اندازی بک‌اند Django (محیط توسعه/سرور)

```bash
python3 -m venv .venv
source .venv/bin/activate   # در ویندوز: .venv\Scripts\activate
pip install -r backend/requirements.txt

# ساخت حساب سوپرادمین اولیه (در صورت نیاز)
python backend/manage.py bootstrap_super_admin

# اجرای سرور توسعه بک‌اند
python backend/manage.py runserver 0.0.0.0:8000
```

سپس در `.env` مقادیر زیر را تنظیم کنید تا فرانت‌اند به بک‌اند متصل شود:

```env
VITE_USE_API_CLUBS=true
VITE_API_PROXY_TARGET=http://127.0.0.1:8000
```

> **نکته مهم:** مدل‌های Django روی جداول موجود PostgreSQL با `managed = False` نگاشت شده‌اند و دستورات `migrate` / `makemigrations` در `backend/manage.py` مسدود شده‌اند. تمام تغییرات اسکیما از طریق `db/migrations/` و `npm run db:migrate` مدیریت می‌شوند.

---

## متغیرهای محیطی

تمام متغیرهای موردنیاز در `.env.example` تعریف شده‌اند. مهم‌ترین دسته‌ها:

| دسته | متغیرها | توضیح |
|---|---|---|
| **عمومی و فرانت‌اند** | `APP_TIMEZONE`، `VITE_USE_API_CLUBS`، `VITE_API_PROXY_TARGET`، `DISABLE_HMR` | منطقه زمانی (`Asia/Tehran`)، فعال‌سازی حالت API و نشانی پروکسی بک‌اند |
| **PostgreSQL** | `PGHOST`، `PGPORT`، `PGDATABASE`، `PGUSER`، `PGPASSWORD`، `PGSSL`، `PGPOOL_*` | تنظیمات اتصال و Pool دیتابیس |
| **Django** | `DJANGO_SECRET_KEY`، `DJANGO_DEBUG`، `DJANGO_ALLOWED_HOSTS`، `DJANGO_TRUST_PROXY_SSL` | تنظیمات امنیتی و هسته بک‌اند |
| **کش / Rate Limit** | `CACHE_BACKEND`، `CACHE_URL`، `CACHE_KEY_PREFIX`، `REQUIRE_SHARED_CACHE` | کش مشترک (مثل Redis) برای محیط‌های چند-worker |
| **پیامک OTP** | `OTP_DELIVERY_MODE`، `SMS_PROVIDER`، `SMS_API_URL`، `SMS_API_KEY`، `SMS_SENDER_LINE`، `SMS_AUTH_MODE`، `SMS_OTP_TEMPLATE` و ... | پیکربندی ارسال واقعی پیامک تأیید |
| **Object Storage (S3)** | `OBJECT_STORAGE_ENDPOINT`، `OBJECT_STORAGE_BUCKET`، `OBJECT_STORAGE_REGION`، `OBJECT_STORAGE_ACCESS_KEY_ID`، `OBJECT_STORAGE_SECRET_ACCESS_KEY`، `OBJECT_STORAGE_PUBLIC_BASE_URL` | ذخیره‌سازی واقعی آواتارها، گالری باشگاه‌ها و مدارک خصوصی |
| **Seed توسعه** | `SEED_DEV_PASSWORD` | رمز اختیاری کاربران دمو هنگام اجرای `db:seed:dev` |

> **هشدار امنیتی:** فایل `.env` را هرگز در Git قرار ندهید و هیچ کلید واقعی (پیامک، S3، رمز دیتابیس یا `DJANGO_SECRET_KEY`) را در کد فرانت‌اند یا مخزن عمومی ثبت نکنید.

---

## ساختار دیتابیس و داده‌های اولیه

دیتابیس PostgreSQL شامل **۳۰ جدول** و **۱۲ Enum** در ۵ حوزه است:

1. **جغرافیا و کاتالوگ پایه (۶ جدول):** `cities`، `neighborhoods`، `club_types`، `sports_categories`، `sports`، `facilities`
2. **باشگاه‌ها و آمار (۶ جدول):** `clubs`، `club_sports`، `club_facilities`، `club_images`، `club_operating_hours`، `club_daily_metrics`
3. **احراز هویت، دسترسی و فایل‌ها (۵ جدول):** `users`، `sub_admin_permissions`، `user_sessions`، `otp_verifications`، `stored_files`
4. **شخصی‌سازی کاربر (۴ جدول):** `user_favorite_clubs`، `user_favorite_sports`، `user_comparisons`، `user_search_history`
5. **فرآیندها، اعلان‌ها و نظارت (۹ جدول):** `club_management_requests`، `club_change_requests`، `club_edit_history`، `club_reports`، `contact_messages`، `notifications`، `notification_user_states`، `admin_activity_logs`، `platform_settings`

> **نکته:** جدول `user_search_history` در اسکیمای SQL و `db/repositories.ts` تعریف شده است، اما در حال حاضر تاریخچه جست‌وجوی فرانت‌اند فقط در `LocalStorage` نگهداری می‌شود و هنوز اندپوینت REST اختصاصی در Django ندارد.

---

## نقشه اندپوینت‌های API

| پیشوند | تعداد مسیر | کاربرد |
|---|---|---|
| `/api/health/` | ۱ | بررسی اتصال PostgreSQL، TimeZone و Encoding |
| `/api/auth/` | ۱۱ | دریافت CSRF، وضعیت نشست، اطلاعات کاربر جاری، ثبت‌نام، ورود، خروج، OTP و تغییر/بازیابی رمز |
| `/api/catalog/` | ۸ | لیست و جزئیات عمومی باشگاه‌ها و رشته‌ها، دسته‌بندی‌ها، امکانات، محله‌ها و نوع باشگاه‌ها |
| `/api/analytics/` | ۳ | ثبت محدودشده (Rate-Limited) بازدید باشگاه، کلیک شماره تماس و نمایش در جست‌وجو (`clubs` + `club_daily_metrics`) |
| `/api/user/` | ۱۵ | پروفایل، آواتار، خروجی داده، علاقه‌مندی‌ها، مقایسه، اعلان‌ها، گزارش‌ها، درخواست مدیریت و ثبت باشگاه |
| `/api/manager/` | ۱۱ | مدیریت باشگاه منتسب، رشته‌ها و امکانات، ساعات کاری، گالری تصاویر، درخواست تغییر، تاریخچه و آمار |
| `/api/panel/` | ۲۱ | مدیریت کاربران، مجوزهای `sub_admin`، باشگاه‌ها، رشته‌ها، درخواست‌ها، گزارش‌ها، پیام‌های تماس، اطلاعیه‌ها، آمار، تنظیمات و لاگ‌ها |
| `/api/panel/super/` | ۱۸ | عملیات انحصاری `super_admin` روی کاتالوگ، محله‌ها، نوع باشگاه‌ها، امکانات، مدیران و لاگ‌های کلان |
| `/api/files/` | ۳ | آپلود فایل، دریافت لینک/دسترسی کنترل‌شده و حذف فایل |
| `/api/support/contact/` | ۱ | ثبت عمومی پیام تماس با پشتیبانی |

---

## امنیت و استانداردها

- **بدون ذخیره رمز عبور در `LocalStorage`:** لایه ذخیره‌سازی محلی به‌طور خودکار فیلدهای حساس (رمز عبور، توکن‌ها و کلیدها) را حذف می‌کند.
- **نشست سمت سرور و CSRF:** تمام عملیات تغییردهنده وضعیت در APIهای خصوصی و پنل‌ها با نشست سروری معتبر و توکن CSRF محافظت می‌شوند.
- **کنترل دسترسی چندسطحی (RBAC):** تفکیک دقیق نقش‌های `user`، `manager`، `sub_admin` (با کلیدهای دسترسی مجزا) و `super_admin`.
- **محدودسازی نرخ درخواست (Rate Limiting):** محافظت از اندپوینت‌های احراز هویت، فرم‌ها، آپلود فایل و آمار عمومی با کلیدهای هش‌شده (بدون لاگ کردن اطلاعات شخصی خام).
- **امنیت دیتابیس و ورودی‌ها:** استفاده از کوئری‌های پارامتری‌شده، جلوگیری از `SELECT *` در سرویس‌های عمومی/حساس، اعتبارسنجی MIME/حجم/پسوند فایل‌ها و خنثی‌سازی فرمول‌ها در خروجی‌های CSV.
- **رفتار صادقانه در نبود سرویس بیرونی:** در نبود پنل پیامک یا Object Storage، سرور به‌جای شبیه‌سازی جعلی، خطای واضح (مانند `501 storage_not_configured`) برمی‌گرداند.

---

## تست، بیلد و بررسی کد

### تست‌های واحد فرانت‌اند (`node:test`)
```bash
node --test tests/core.test.mjs tests/resolver.test.mjs tests/page-states.test.mjs tests/auth-phase2a.test.mjs tests/catalog-api.test.mjs tests/catalog-reference-api.test.mjs tests/manager-admin-api.test.mjs tests/super-admin-panel.test.mjs tests/upload-wiring.test.mjs tests/user-features-api.test.mjs
```

### تست‌های stdlib بک‌اند (بدون نیاز به Django یا PostgreSQL)
```bash
python3 -m unittest discover -s backend/tests -p "*_stdlib.py" -v
```

### تست‌های دیتابیس (نیازمند `.env` و PostgreSQL فعال)
```bash
npm run test:db
```

### بررسی تایپ‌اسکریپت و بیلد
```bash
npm run lint
npm run build
```

---

## داده‌های واقعی در برابر داده‌های دمو

- **بخش‌های کاملاً واقعی در کد:** اسکیمای ۳۰ جدولی PostgreSQL، اسکریپت‌های migration و seed، احراز هویت و RBAC، تمامی APIهای کاتالوگ، کاربر، مدیر، ادمین، سوپرادمین، فایل‌ها، آمار و پنل مستقل `/admin/`.
- **بخش‌های نمونه/دمو در حالت آفلاین (`VITE_USE_API_CLUBS=false`):** ۱۶ باشگاه نمونه مشهد، ۴ کاربر دمو، گزارش‌ها، درخواست‌ها، اعلان‌ها، لاگ‌ها و سری‌های زمانی نمودار (`ANALYTICS_SERIES`) در `js/data.js` و همچنین ذخیره فرم‌ها در `LocalStorage`.
- **پیش‌نیازهای تکمیل محیط تولید:**
  1. راه‌اندازی و اتصال به سرور PostgreSQL و اجرای سرویس Django/Gunicorn پشت Nginx.
  2. تنظیم کلیدها و خط ارسال درگاه پیامک برای OTP واقعی.
  3. تنظیم سرویس Object Storage سازگار با S3 (مانند MinIO یا Arvan) برای آپلود واقعی آواتار، تصاویر باشگاه و مدارک.
  4. تنظیم Redis/Memcached به‌عنوان کش مشترک برای Rate Limiting چند-worker.
  5. در صورت نیاز، پیاده‌سازی اندپوینت حذف خودکار حساب کاربری توسط خود کاربر و اتصال `user_search_history` به API.

---

## استقرار و مستندات تکمیلی

- راهنمای راه‌اندازی دیتابیس: [`docs/DATABASE_SETUP.md`](docs/DATABASE_SETUP.md)
- چک‌لیست یکپارچه‌سازی محیط Staging: [`docs/STAGING_INTEGRATION_CHECKLIST.md`](docs/STAGING_INTEGRATION_CHECKLIST.md)
- راهنمای استقرار روی VPS (Nginx + Gunicorn + بکاپ): [`deploy/DEPLOY_VPS.md`](deploy/DEPLOY_VPS.md)
- مستند API کاتالوگ و باشگاه‌ها: [`backend/docs/catalog-clubs-api.md`](backend/docs/catalog-clubs-api.md)
- راهنمای تنظیم پیامک OTP: [`backend/docs/sms-otp-setup-fa.md`](backend/docs/sms-otp-setup-fa.md)
