# بازبینی پس از فاز ۱۲ نورا

۳۱ دسامبر ۲۰۲۶ • آزمایش محلی در شاخهٔ `feature/phase-12-homepage` با مبنای `7bbc5fb` و تغییرات صفحهٔ اصلی در همان شاخه. نسخهٔ بازبینی اولیه `ca7e618` قدیمی‌تر بود. تغییرهای قبلی صفحهٔ اصلی حفظ شدند. بستهٔ همراه، فایل‌های کامل همین بازبینی را با مسیر نسبی مخزن دارد. این بسته به‌تنهایی نسخهٔ مستقل برنامه نیست.

## نتیجه و روش بازتولید

در یک کپی جدا از محیط آزمایش، با یکسان‌سازی پایان خطوط متنی روی LF، برای هر ردیف این فرمان‌ها اجرا شدند. متغیر `NOORA_HEADER_ROOT` از مرحلهٔ ۲ برای بارگذاری هدرهای مخزن به کار رفت. مرورگر Chrome با WebGL2 و SwiftShader اجرا شد. مقادیر جدول خلاصهٔ خروجی نهایی هر مرحله‌اند. اجرای اول تست ایمیل به علت میزبان testserver رد شد و با درخواست از localhost دوباره اجرا شد.

```powershell
# From the project root, with frontend dependencies already installed
$env:NOORA_HEADER_ROOT=(Get-Location).Path
$env:CHROMIUM_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'
Set-Location frontend
npm.cmd run format:check
npm.cmd run lint
npm.cmd run build
npm.cmd run test
npm.cmd run test:browser
```

دستورهای بک‌اند با Python 3.12 و PostgreSQL 17 موقت اجرا شدند. ابزار محلی از منطق `backend/scripts/check_phase9.py` با کشف کامل آزمون‌ها استفاده کرد. برای بازتولید این دستورها باید متغیرهای دیتابیس به پایگاه آزمایش مستقل اشاره کنند. مهاجرت‌ها در این بازبینی فقط روی پایگاه موقت اجرا شدند.

```powershell
# From backend, isolated test environment only
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py migrate --noinput
python manage.py test --noinput -v 2
```

| مرحله | خروجی format، lint، build، test، browser به‌ترتیب | فرانت موفق / ناموفق | Django | check |
|---|---|---|---|---|
| دسترسی مدیر | 0 / 0 / 0 / 0 / 0 | 99 / 0 | 98 OK | axes.W006 |
| حذف E | 0 / 0 / 0 / 0 / 0 | 99 / 0 | 98 OK | axes.W006 |
| ۱. IP | 0 / 0 / 0 / 0 / 0 | 99 / 0 | 100 OK | 0 issues |
| Gmail | 0 / 0 / 0 / 0 / 0 | 99 / 0 | 103 OK | 0 issues |
| ۲. هدرها | 0 / 0 / 0 / 0 / 0 | 99 / 0 | 104 OK | 0 issues |
| ۳. نمایشگاه تجاری | 0 / 0 / 0 / 0 / 0 | 99 / 0 | 105 OK | 0 issues |
| ۴. مستندات | 0 / 0 / 0 / 0 / 0 | 99 / 0 | 105 OK | 0 issues |
| ۵. لمس | 0 / 0 / 0 / 0 / 0 | 99 / 0 | 105 OK | 0 issues |

در خروجی کنترل مهاجرت‌ها `No changes detected` ثبت شد. هشدار Vite دربارهٔ قطعه‌های بزرگ‌تر از ۵۰۰ کیلوبایت باقی است. در ساخت API، آزمون `node scripts/check-build-assets.mjs` چهار ماژول را از ۴۷ قطعه بازسازی کرد. حجم gzip ماژول فیزیک ۸۲۹۱۵۳ بایت با سقف ۹۵۰۰۰۰ بود. وابستگی جدیدی به پروژه افزوده نشد.

## دسترسی مدیر و مشاهدهٔ اثر

در پنجرهٔ ناشناس، `/admin/` و مسیرهای داخلی آن برای مهمان، هنرمند و کارمند بدون نقش مجاز ۴۰۴ بدون کش می‌دهند. فرم `/admin/login/` برای ورود از پنل باز می‌ماند. پس از ورود، دسترسی فنی به مدیر ارشد فعال یا کارمند فعال عضو Gallery Curators محدود است و Django مجوز هر مدل را هم بررسی می‌کند. پروفایل هنرمند دسترسی فنی ندارد. در مرورگر محلی مهمان ۴۰۴ و مدیر واردشده ۲۰۰ گرفت. پیش از واگذاری مرورگر مشترک، مدیر باید خارج شود. [راهنمای Django Admin](https://docs.djangoproject.com/en/5.2/ref/contrib/admin/)

کلید E و راهنمای آن حذف شد. در `node scripts/test-visit-controls.mjs` هر چهار گالری در دو حالت موس و لمس پاس شدند. فشردن E پنل را باز نکرد و دابل‌کلیک و دابل‌تپ کار کردند. حرکت WASD تا اتاق بعد، قفل نشانگر، پله، توقف و ادامه در Chrome موفق بود. در آزمون `test-mini-isolation.mjs` با سرور محلی Vite، تعویض هر چهار گالری در یک تب با موس و لمس و آزاد شدن WebGL پس از خروج تأیید شد. هشدارهای قدیمی شدن THREE.Clock و پارامترهای راه‌اندازی کتابخانه در محیط توسعه دیده شد. هندسه و منطق برخورد تغییر نکردند. لمس با شبیه‌سازی مرورگر بررسی شد و دستگاه فیزیکی تست نشد.

## ۱. قفل ورود

پنجمین خطا طی ۱۵ دقیقه از یک IP پاسخ ۴۲۹ با `Retry-After: 900` می‌دهد. تغییر نام یا مرورگر بودجهٔ جدید نمی‌سازد. ورود موفق مدیریت همان IP را آزاد می‌کند. ورود هنرمند این شمارنده را پاک نمی‌کند. ورود صحیح همان مدیر از IP دیگر، انقضا و بازنشانی انتخابی با `axes_reset_ip` در تست‌ها بررسی شد. محدودیت ترکیبی نام و IP کاربران پشت یک NAT را کمتر درگیر می‌کرد، اما تغییر نام را پوشش نمی‌داد. در انتخاب فعلی اینترنت مشترک بودجهٔ مشترک دارد و IPهای متفاوت مستقل‌اند.

برای [Axes](https://django-axes.readthedocs.io/en/latest/4_configuration.html) از تابع استخراج نشانی استفاده شد. محیط مستقیم فقط همتای سوکت را می‌خواند. در Caddy پشت شبکهٔ خصوصی، تنها نشانی جایگزین‌شده در X-Forwarded-For پذیرفته می‌شود. برای Render، همتای خصوصی یا loopback، نشانی عمومی CF-Connecting-IP و حضور همان نشانی در X-Forwarded-For لازم است. در نبود این شرایط POST ورود ۵۰۳ می‌گیرد. قبل از انتشار باید در یک محیط آزمایشی هم‌ساخت، جایگزینی هدر در لبه، بسته بودن دسترسی مستقیم به مبدأ و تشخیص دو IP مستقل بررسی شود. تطابق دو هدر به‌تنهایی اعتماد ایجاد نمی‌کند. روی Render این فرض‌ها آزموده نشده‌اند. [مسیر ترافیک Render](https://render.com/articles/how-render-handles-ddos-attacks) و [هدرهای Cloudflare](https://developers.cloudflare.com/fundamentals/reference/http-headers/)

## ایمیل محلی هنرمند

در بازبینی نهایی، لینک صندوق آزمایشی از فرم مشترک ورود، عضویت و تغییر ایمیل هنرمند حذف شد. برای بررسی، در محیط آزمایش محلی با همان تنظیمات مرورگر بخش ۵ دستور `node scripts/test-phase12.mjs artist-login` را اجرا کنید. این تست ارسال کد را شبیه‌سازی می‌کند و در عرض‌های ۳۹۰ و ۱۲۸۰ نبود پیوند را هنگام ورود ایمیل، درخواست کد و بازگشت برای ویرایش بررسی می‌کند. هر دو عرض پاس شدند.

یک پیام واقعی به گیرندهٔ تأییدشده ارسال شد و SMTP یک پیام را پذیرفت. دریافت در صندوق و ورود با کد واقعی تأیید نشده‌اند. برای آزمون شخصی از [پنل هنرمند](http://127.0.0.1:8212/dashboard/artist) کد بگیرید و در سه دقیقه وارد کنید. در حالت Gmail مسیر آزمایشی `/lab-mail/` پاسخ ۴۰۴ می‌دهد. شکست ارسال، حذف اعتبارنامه و حالت آزمایش جداگانه با SMTP شبیه‌سازی‌شده بررسی شدند. پس از پیکربندی، فایل نشانگر مانع برگشت بی‌صدا به صندوق محلی می‌شود.

برای تغییر فرستنده، از `Noora-Gmail.bat` زیر همان کاربر ویندوز استفاده کنید. برنامه نشانی Gmail و App Password را می‌گیرد و آن را با محافظت ویندوز کنار آزمایشگاه محلی ذخیره می‌کند. روی این دستگاه مسیر آزمایشگاه ۸۲۱۲ با تنظیم محلی تعیین شده است. روی نصب تازه مسیر پیش‌فرض `%USERPROFILE%\.noora-studio` است. اطلاعات اتصال و فایل خصوصی در بسته وجود ندارند. این تغییر روی Render فعال نشده است. [راهنمای Google](https://support.google.com/accounts/answer/185833)، [حفاظت Export-Clixml](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/export-clixml) و [محدودیت SMTP در Render رایگان](https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports)

## ۲. هدرها و سیاست منابع

در خروجی ارسالی کاربر هر دو نشانی ۲۰۰ بودند. سایت استاتیک از قبل nosniff و HSTS با زمان ۳۱۵۳۶۰۰۰ و includeSubDomains و preload داشت. روی API هدرهای nosniff، DENY، same-origin برای Referrer و COOP و HSTS با زمان ۳۶۰۰ دیده شد. پاسخ نمونهٔ عمومی با ETag و مهلت ۳۰ ثانیه مربوط به گالری قدیمی بود. این‌ها وضعیت پیش از تغییرند.

- روی `/*` هدرهای nosniff، DENY و strict-origin-when-cross-origin تنظیم شدند. دسترسی دوربین، میکروفون، مکان، پرداخت و USB غیرفعال شد. Pointer Lock محدود نشده است. HSTS قبلی حفظ شد.
- CSP فقط در `Content-Security-Policy-Report-Only` قرار دارد. پیش‌فرض، پایهٔ نشانی‌ها، مقصد فرم، CSS، فونت و Worker محدود به مبدأ خود سایت‌اند. اجرای شیء جاسازی‌شده و قرار گرفتن در قاب مجاز نیست. DENY مستقل از حالت گزارش‌گیری اعمال می‌شود.
- اسکریپت‌های سایت از مبدأ خودش می‌آیند. هش SHA-256 فقط بلوک بازیابی اولیهٔ HTML ساخته‌شده را مجاز می‌کند. تغییر بلوک به هماهنگی هش‌ها نیاز دارد. CSS شروع از HTML به stylesheet رفت. بستهٔ Rapier از `WebAssembly.instantiate` و `instantiateStreaming` استفاده می‌کند، بنابراین `wasm-unsafe-eval` در فهرست هست. مجوز عمومی eval یا اسکریپت inline وجود ندارد. Worker ریشه به blob نیاز نداشت.
- `img-src` تصاویر خود سایت، پیش‌نمایش‌های data و blob، رسانهٔ بک‌اند و فضای عمومی را پوشش می‌دهد. `connect-src` خود سایت، API و دریافت بافت و قطعات موتور را پوشش می‌دهد. در نسخهٔ استاتیک دو مبدأ HTTPS خارجی `noora-gallery.onrender.com` و `ftroomoyedaknanqixac.supabase.co` هستند. پیش از الزام، دامنهٔ واقعی رسانه را با این فهرست تطبیق دهید. در WhiteNoise مبدأ HTTPS متغیر `NOORA_MEDIA_PUBLIC_BASE_URL` به هر دو افزوده می‌شود. در Compose، رسانه و API هم‌مبدأند.
- تست محلی با `NOORA_HEADER_ROOT` فایل render.yaml را خواند، هش HTML را با سه پیکربندی تطبیق داد و هدرها را روی سرور تست اعمال کرد. خروجی `PASS Render headers and production startup hash` ثبت شد. رویدادهای نقض سند در سناریوهای Chrome بررسی شدند. قطع و ادامه، بازیابی Worker قدیمی، آینهٔ آزمایشی و بازگشت از خطای API در `node scripts/test-catalog-browser.mjs` و تست موتور بررسی شدند. این آزمون‌ها از شبیه‌ساز شبکهٔ محلی استفاده کردند. در آزمون مستقل با تنظیمات hosted و نشانی ساختگی رسانه، خانه و هر دو داشبورد هدر درست گرفتند. در آن کپی collectstatic اجرا نشده بود و WhiteNoise دربارهٔ نبود پوشهٔ staticfiles هشدار داد. Caddy به‌صورت سرویس اجرا نشد.
- نام گروه `noora-csp` در report-to رزرو شده و گیرندهٔ گزارش پیکربندی نشده است. مرورگر گزارشی به سرور گردآوری ارسال نمی‌کند. پیش از هر تصمیم برای اعمال CSP، بعد از انتشار دستی، خروجی دو فرمان زیر و خطاهای Console روی دسکتاپ و تلفن واقعی هنگام ورود، دیدن تصاویر، قطع و ادامهٔ دانلود و بازگشت به گالری لازم است. اطلاعات کوکی، توکن و کد ورود را حذف کنید. [هدرهای Render](https://render.com/docs/static-site-headers) و [راهنمای حالت گزارش](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy-Report-Only)

```powershell
curl.exe -sI https://noora-gallery-web.onrender.com/
curl.exe -sI https://noora-gallery.onrender.com/api/v1/galleries/noora-gallery/snapshot/
```

## ۳. اندازه‌گیری نمایشگاه تجاری

`no-store` حفظ شد. این نسخه ETag را پس از ساخت و بررسی دوبارهٔ مجوز می‌سنجد. ETag حجم پاسخ تکراری را کم می‌کند و هزینهٔ ساخت باقی می‌ماند. کش کوتاه به ابطال مطمئن در تعلیق یا انقضا نیاز دارد. محدودیت نرخ هم می‌تواند کاربران یک شبکه را درگیر کند. طبق انتخاب کاربر سیاست تغییر نکرد. تست‌های تعلیق بین دو خواندن با و بدون ETag، بازگشت به فعالیت، تغییر حین ساخت، انقضا و قرارداد مجاور پاس شدند.

```powershell
foreach ($n in 1,2) {
  uv.exe run --python 3.12 --with-requirements backend/requirements.txt python backend/scripts/benchmark_snapshot.py --url http://127.0.0.1:8212/api/v1/galleries/home-sky/snapshot/ --requests 20 --concurrency $n --encoding gzip --warmup 2
}
```

| هم‌زمانی | موفق / خطا | میانه (ms) | صدک ۹۵ (ms) | درخواست موفق در ثانیه |
|---|---|---|---|---|
| ۱ | 20 / 0 | 122.83 | 220.58 | 7.68 |
| ۲ | 20 / 0 | 146.61 | 219.55 | 12.00 |

در هر دو اجرا دادهٔ یک اتاق با سه اثر و سه هنرمند ثابت بود. این زمان کل درخواست محلی است. هزینهٔ خالص تابع ساخت، ظرفیت Render، بار واقعی، شروع سرد یا مقاومت در برابر اختلال اندازه‌گیری نشد. مقایسهٔ قبل و بعد موضوعیت ندارد چون کد کش تغییر نکرد.

## ۴. حذف اطلاعات راه‌اندازی

در راهنما و نمونهٔ محیط، حذف هر دو متغیر مدیر اولیه بعد از اولین ورود موفق صریح شد. کد راه‌اندازی و متغیرهای واقعی دست‌نخورده ماندند. بررسی خودکار زیر از ریشهٔ پروژه برای هر دو فایل PASS داد.

```powershell
foreach ($file in 'docs/development/free-hosted-deployment.md','deploy/hosted.env.example') {
  $s=Get-Content -LiteralPath $file -Raw
  if ($s -notmatch 'After the first successful login, remove both [^\r\n]*NOORA_BOOTSTRAP_ADMIN_USERNAME[\s\S]{1,20}NOORA_BOOTSTRAP_ADMIN_PASSWORD' -or
      $s -match '(?m)^NOORA_BOOTSTRAP_ADMIN_(USERNAME|PASSWORD)=') { throw $file }
  "PASS $file"
}
```

## ۵. اندازهٔ کنترل‌ها

`node scripts/test-phase12.mjs targets` در اجرای پیش از اصلاح روی عرض ۳۲۰ رد شد. تغییر فقط در media query حداکثر ۷۰۰ پیکسل انجام شد. مقادیر بر حسب پیکسل CSS به ترتیب Collection، ورود، دو لینک راهنما و View all works هستند.

| عرض | قبل | بعد | عرض سند بعد |
|---|---|---|---|
| ۳۲۰ | 33, 33, 38, 38, 33 | 44, 44, 44, 44, 44 | 320 |
| ۳۹۰ | 33, 33, 38, 38, 33 | 44, 44, 44, 44, 44 | 390 |
| ۱۲۸۰ | 33, 33, 44, 44, 33 | 33, 33, 44, 44, 33 | 1280 |

هر هشت کنترل اندازه‌گیری‌شدهٔ خانه در هر سه عرض ۴۴ بود. اسکرول افقی ایجاد نشد. تست layouts در عرض‌های ۱۴۴۰، ۷۶۸، ۳۹۰ و ۳۶۰ و ورود به فرم سه سبک و پنل هنرمند نیز پاس شد. برای تکرار، از پوشهٔ frontend با نسخهٔ API محلی دارای نمایشگاه فعال و اثر استفاده کنید.

```powershell
$env:STUDIO_ROOT=Join-Path $env:TEMP 'noora-page-check'
$env:STUDIO_PORT='8212'
node scripts/test-phase12.mjs targets
node scripts/test-phase12.mjs layouts
```

## موارد ۶ تا ۸ و محدودهٔ تحویل

اصلاح املای برند به تصمیم بعدی موکول شد. هویت بصری تغییر نکرد. بررسی آسیب‌پذیری مستقل، اسکن رسمی Claude Security، بررسی تازهٔ Pillow و تغییر وابستگی‌ها انجام نشد. هیچ انتشار، کامیت، ادغام یا تغییر دادهٔ سرویس زنده صورت نگرفت.

## فایل‌های کامل بسته

### دسترسی مدیر

- `backend/config/admin_security.py`
- `backend/config/settings.py`
- `backend/gallery/test_admin.py`
- `backend/gallery/test_requests.py`
- `backend/gallery/test_admin_security.py`
- `frontend/scripts/test-rental-request.mjs`

### حذف E

- `README.md`
- `frontend/src/controllers/first-person/hooks/useArtworkRaycast.ts`
- `frontend/src/app/components/VisitOverlays.tsx`
- `frontend/scripts/double-click-work.mjs`
- `frontend/scripts/review-mini.mjs`
- `frontend/scripts/test-mini-isolation.mjs`
- `frontend/scripts/test-mini-orders.mjs`
- `frontend/scripts/test-mini-slots.mjs`
- `frontend/scripts/test-visit-controls.mjs`

### ۱. محدودیت ورود

- `backend/config/admin_security.py`
- `backend/config/settings.py`
- `backend/config/settings_production.py`
- `backend/config/settings_hosted.py`
- `backend/gallery/test_admin_security.py`

### ایمیل هنرمند

- `Noora-Gmail.bat`
- `backend/scripts/setup_gmail.ps1`
- `backend/config/lab_gmail.py`
- `backend/config/lab_urls.py`
- `backend/config/settings.py`
- `backend/config/settings_lab.py`
- `backend/gallery/test_lab_gmail.py`

### ۲. هدرها

- `render.yaml`
- `backend/config/frontend_headers.py`
- `backend/config/settings_hosted.py`
- `backend/config/hosted_urls.py`
- `backend/gallery/test_frontend_headers.py`
- `deploy/Caddyfile`
- `frontend/index.html`
- `frontend/src/index.css`
- `frontend/scripts/report-headers.mjs`
- `frontend/scripts/test-engine-browser.mjs`
- `frontend/scripts/test-catalog-browser.mjs`

### ۳. پاسخ تجاری

- `backend/gallery/test_rentals.py`

### ۴. مدیر اولیه

- `docs/development/free-hosted-deployment.md`
- `deploy/hosted.env.example`

### ۵. کنترل‌های لمسی

- `frontend/src/app/components/exhibitions.css`
- `frontend/scripts/test-phase12.mjs`

### ثبت تصمیم‌ها و گزارش مشترک

- `docs/decisions.md`
- `docs/development/phase-12-followup.md`

## متن پیشنهادی برای docs/progress.md

- ۲۰۲۶-۱۲-۳۱ — دسترسی صفحات فنی Django به مدیر و مسئول مجاز محدود شد. مهمان و هنرمند ۴۰۴ می‌گیرند.
- میان‌بر E حذف شد. دابل‌کلیک و دابل‌تپ در گالری اصلی و سه Mini بررسی شدند.
- قفل ورود بر اساس IP با پنج خطا و ۱۵ دقیقه انتظار پیاده شد. تأیید ورودی پروکسی Render باقی است.
- Gmail برای آزمایشگاه ویندوز فعال شد. SMTP یک پیام آزمایشی را پذیرفت.
- هدرها و سیاست گزارش‌گیری CSP افزوده شد. پیش از اعمال سیاست، هدرها و Console محیط منتشرشده بررسی شوند.
- پاسخ تجاری no-store ماند. ۴۰ درخواست محلی موفق و رفتار تعلیق، انقضا و بازگشت آزموده شد.
- راهنمای حذف هر دو اعتبارنامهٔ مدیر اولیه تکمیل شد.
- ارتفاع پنج کنترل نمایشگاه روی موبایل به ۴۴ پیکسل رسید و اندازه‌های دسکتاپ ثابت ماند.
