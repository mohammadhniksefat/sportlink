# راهنمای راه‌اندازی پیامک OTP در SPORTLINK

این راهنما برای backend فعلی Django است. کلید پیامک فقط روی سرور خوانده می‌شود و هرگز نباید در کد مرورگر، Git یا گزارش‌ها قرار بگیرد.

## انتخاب سرویس

SPORTLINK دو adapter دارد:

- `SMS_PROVIDER=kavenegar`: استفاده از سرویس Verify Lookup کاوه‌نگار و الگوی تأییدشده‌ی OTP.
- `SMS_PROVIDER=http`: اتصال به درگاه‌های دیگری که JSON با قرارداد موجود پروژه می‌پذیرند.

کاوه‌نگار در Verify Lookup کلید API را در مسیر URL، و شماره گیرنده، `token` و نام `template` را به‌عنوان پارامترهای POST می‌گیرد. پاسخ JSON دارای `return.status` و `entries` است. الگو باید در پنل تعریف و تأیید شده باشد و متن آن شامل `%token` باشد. نام الگو انگلیسی و بدون فاصله یا underscore باشد. [مستندات REST کاوه‌نگار](https://kavenegar.com/rest.html#verify-lookup) و [نمونه رسمی Verify Lookup](https://github.com/kavenegar/kavenegar-node/blob/master/README.md#verify-lookup)

## اطلاعات لازم از پنل

از مالک پنل/ارائه‌دهنده این موارد را دریافت کنید:

- API Key فعال
- نام دقیق الگوی Verify Lookup که وضعیت تأییدشده دارد
- اطمینان از فعال بودن سرویس Verify Lookup و اعتبار کافی حساب
- وضعیت محدودیت IP یا دسترسی شبکه، اگر برای حساب فعال شده است

Verify Lookup به شماره فرستنده نیاز ندارد؛ مقدار `SMS_SENDER_LINE` برای adapter عمومی `http` است.

## پیکربندی VPS

فایل واقعی `/opt/sportlink/.env` را با دسترسی محدود و مالکیت کاربر سرویس تنظیم کنید. فایل `.env` را چاپ نکنید و به Git اضافه نکنید:

```dotenv
OTP_DELIVERY_MODE=sms
SMS_PROVIDER=kavenegar
SMS_API_URL=https://api.kavenegar.com
SMS_API_KEY=<کلید API پنل>
SMS_OTP_TEMPLATE=<نام الگوی تأییدشده>
SMS_TIMEOUT_SECONDS=8
```

در صورت استفاده از gateway دیگری، `SMS_PROVIDER=http` و `SMS_API_URL`، `SMS_AUTH_MODE`، `SMS_API_KEY` و در صورت نیاز `SMS_SENDER_LINE` را طبق قرارداد درگاه تنظیم کنید. نام متغیرهای فعلی حفظ شده‌اند؛ متغیرهای موازی مانند `SMS_SENDER` یا `SMS_TIMEOUT` اضافه نکنید.

پس از تغییر محیط، سرویس Gunicorn را با روش عملیاتی سرور restart کنید و لاگ startup را بدون نمایش `.env` بررسی کنید. درخواست OTP در نبود credential یا template با خطای صریح 503 برمی‌گردد؛ fallback موفقِ ساختگی وجود ندارد.

## تست امن بدون پیامک واقعی

تست‌های provider از transport ساختگی استفاده می‌کنند و هیچ درخواست شبکه‌ای به پنل پیامک نمی‌فرستند:

```powershell
python -m pytest -p no:django backend/tests/test_stage2_stdlib.py backend/tests/test_stage4_stdlib.py -q
```

`OTP_DELIVERY_MODE=console` نیز پیامک ارسال نمی‌کند و دیگر ارسال موفق را وانمود نمی‌کند؛ درخواست OTP در این حالت با خطای مشخص رد می‌شود. برای تست جریان login/register از تست‌های دارای provider mock استفاده کنید. تست نهایی با ارسال واقعی فقط پس از تأیید صریح مالک و روی حساب/شماره آزمایشی انجام شود.

## خطاهای متداول

- `sms_provider_not_configured`: provider، API Key یا نام الگوی لازم خالی است.
- `sms_provider_auth_failed`: کلید نامعتبر/غیرفعال است یا حساب اجازه دسترسی ندارد.
- `sms_gateway_timeout`: پاسخ در مهلت تعیین‌شده نرسیده است. درخواست مبهم خودکار تکرار نمی‌شود تا پیامک دو بار ارسال نشود.
- `sms_gateway_invalid_response`: پاسخ provider JSON معتبر یا دارای ساختار مورد انتظار نیست.
- خطای الگو (`424` یا `432` در پاسخ provider): نام الگو، تأیید آن، یا وجود `%token` در متن الگو را در پنل بررسی کنید.
- خطای اعتبار (`418`): وضعیت اعتبار/مجوز سرویس را در پنل بررسی کنید.

لاگ‌ها فقط نوع خطا، وضعیت کلی و شماره ماسک‌شده را ثبت می‌کنند؛ OTP، API Key و محتوای پاسخ خام provider ثبت نمی‌شوند.
