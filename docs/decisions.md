# تصمیمات فنی پروژه NooraGalary

> آخرین بازبینی: 2026-12-06  
> وضعیت: تصمیمات Phase 0 تا Phase 3 (طراحی مقدماتی Phase 3)  
> مرجع اصلی: `Virtual Art Gallery Project Context`

این فایل تصمیم‌های سطح پروژه را ثبت می‌کند. فناوری‌های برنامه‌ریزی‌شده به معنی نصب یا پیاده‌سازی‌شدن آن‌ها نیستند. تصمیم‌های قبلی بدون دلیل مستند بازنویسی نمی‌شوند؛ تغییر تصمیم با شناسه جدید ثبت خواهد شد.

---

## Decision 001 — انتخاب React

**Decision:** استفاده از React برای توسعه رابط کاربری Frontend.

**Context:** محصول به رابط کاربری شامل Landing Page، پنل اطلاعات اثر، منوها، راهنمای کنترل‌ها، Loading و مدیریت وضعیت‌های تجربه سه‌بعدی نیاز دارد.

**Options:**
- React
- Vue
- Angular
- پیاده‌سازی مستقیم با JavaScript و DOM

**Chosen Option:** React

**Reason:** React با معماری کامپوننت‌محور و اکوسیستم React Three Fiber سازگار است.

**Consequences:**
- رابط کاربری بر اساس Componentها طراحی می‌شود.
- وضعیت‌های UI باید از جزئیات داخلی موتور سه‌بعدی جدا بمانند.

**Date:** 2026-12-04

---

## Decision 002 — انتخاب TypeScript

**Decision:** استفاده از TypeScript به‌جای JavaScript خالص در کد Frontend.

**Context:** پروژه شامل داده‌های ساختاریافته آثار، سالن‌ها، موقعیت سه‌بعدی، وضعیت تعامل و قراردادهای API خواهد بود.

**Options:** JavaScript یا TypeScript.

**Chosen Option:** TypeScript

**Reason:** Type Safety، تعریف Interface برای داده‌ها، خوانایی قراردادها و نگهداری بهتر کد در توسعه چندمرحله‌ای.

**Consequences:**
- Typeهای دامنه مانند Artwork، Room و Gallery باید در فازهای مربوط تعریف شوند.
- داده‌های API و Mock Data باید قرارداد مشخص داشته باشند.
- استفاده از `any` باید محدود و در صورت ضرورت مستند شود.

**Date:** 2026-12-04

---

## Decision 003 — انتخاب Vite

**Decision:** استفاده از Vite برای توسعه و Build پروژه Frontend.

**Context:** پروژه React + TypeScript به ابزار توسعه محلی، مدیریت Moduleها و خروجی Production نیاز دارد.

**Options:** Vite، Create React App، Webpack با پیکربندی دستی یا سایر ابزارهای Build.

**Chosen Option:** Vite

**Reason:** راه‌اندازی ساده، چرخه توسعه سریع و پشتیبانی از React و TypeScript.

**Consequences:**
- اسکریپت‌های توسعه و Build در `package.json` نگهداری می‌شوند.
- فایل Lock باید همراه تغییرات وابستگی‌ها Commit شود.
- سازگاری نسخه Node.js و وابستگی‌ها باید در محیط واقعی بررسی شود.

**Date:** 2026-12-04

---

## Decision 004 — انتخاب ESLint

**Decision:** استفاده از ESLint برای تحلیل ایستای کد و شناسایی خطاها و الگوهای مسئله‌دار.

**Context:** پروژه به قواعد کدنویسی یکپارچه و شناسایی زودهنگام خطاهای رایج نیاز دارد.

**Chosen Option:** ESLint

**Reason:** پشتیبانی از اکوسیستم JavaScript/TypeScript و امکان تعریف قواعد متناسب با React.

**Consequences:**
- پیکربندی ESLint همراه کد نگهداری می‌شود.
- اجرای Lint بخشی از بررسی تغییرات است.
- نتیجه موفق Lint فقط برای Snapshot و محیطی معتبر است که واقعاً بررسی شده باشد.

**Date:** 2026-12-04

---

## Decision 005 — انتخاب Prettier

**Decision:** استفاده از Prettier برای قالب‌بندی خودکار و یکپارچه کد.

**Context:** قالب‌بندی دستی و اختلاف سبک نوشتاری در فایل‌های متعدد، خوانایی و بازبینی تغییرات را دشوار می‌کند.

**Chosen Option:** Prettier

**Reason:** قالب‌بندی قابل تکرار و مستقل از Editor.

**Consequences:**
- قواعد قالب‌بندی در فایل پیکربندی مشخص می‌شوند.
- اجرای Format Check در روند بررسی تغییرات لحاظ می‌شود.
- Prettier جایگزین ESLint نیست؛ این دو ابزار نقش‌های متفاوت دارند.

**Date:** 2026-12-04

---

## Decision 006 — ساختار پوشه‌ای Frontend

**Decision:** استفاده از ساختار پوشه‌ای تفکیک‌شده بر اساس مسئولیت، شامل `components`، `controllers`، `features`، `hooks`، `scenes`، `services`، `styles`، `types` و `utils`، به همراه مسیرهای عمومی Asset و Model.

**Context:** پروژه شامل رابط کاربری React، محیط سه‌بعدی، کنترل First Person، تعامل با آثار و ارتباط آتی با Backend است.

**Chosen Option:** ساختار تفکیک‌شده بر اساس مسئولیت.

**Reason:** ایجاد مرز مفهومی بین UI، کنترل‌ها، Scene سه‌بعدی، قابلیت‌ها، سرویس‌های داده و کدهای کمکی.

**Consequences:**
- پوشه‌ها فقط در صورت نیاز واقعی توسعه می‌یابند.
- وجود پوشه به معنی پیاده‌سازی ماژول آن نیست.
- ساختار داخلی Featureها هنگام پیاده‌سازی و بر اساس نیاز واقعی تعیین می‌شود.

**Date:** 2026-12-04

---

## Decision 007 — انتخاب Three.js و React Three Fiber

**Decision:** استفاده از Three.js به‌عنوان موتور سه‌بعدی و React Three Fiber به‌عنوان لایه اتصال آن به React.

**Context:** محصول به Scene سه‌بعدی تعاملی نیاز دارد و رابط اصلی برنامه با React ساخته شده است.

**Options:**
- استفاده مستقیم از Three.js و مدیریت دستی چرخه عمر Objectها
- استفاده از React Three Fiber برای تعریف Scene در ساختار React

**Chosen Option:** Three.js همراه با React Three Fiber.

**Reason:** این ترکیب امکان تعریف Scene به‌صورت Declarative در React را فراهم می‌کند و در عین حال از قابلیت‌های Three.js استفاده می‌کند.

**نسخه‌های نصب‌شده در زمان ثبت:** `three@0.187.0` و `@react-three/fiber@9.8.2`.

**Consequences:**
- `Canvas` نقطه ورود رندر سه‌بعدی است.
- Scene و اجزای سه‌بعدی در فایل‌های مستقل از UI سطح برنامه نگهداری می‌شوند.
- ارتقای نسخه‌ها باید با بررسی سازگاری React، Three.js و React Three Fiber انجام شود.
- هشدار `THREE.Clock` مشاهده‌شده از کد توزیع‌شده React Three Fiber می‌آید؛ فایل‌های `node_modules` نباید دستی اصلاح شوند.

**Date:** 2026-12-06

---

## Decision 008 — تفکیک Canvas، Scene و اشیای پایه

**Decision:** جداسازی مسئولیت میزبانی Canvas، تعریف Scene و تعریف Geometryهای آزمایشی در فایل‌های مستقل.

**Context:** فاز زیرساخت سه‌بعدی نیازمند Canvas، Camera، نورپردازی و اشیای آزمایشی است. قرار دادن همه این مسئولیت‌ها در یک کامپوننت، توسعه و نگهداری مراحل بعدی را دشوار می‌کند.

**Chosen Option:**
- `src/scenes/GalleryCanvas.tsx` برای Canvas و تنظیمات اولیه دوربین و Renderer
- `src/scenes/GalleryScene.tsx` برای Background، نورها و ترکیب Scene
- `src/scenes/objects/FoundationObjects.tsx` برای Geometryهای آزمایشی

**Reason:** جداسازی مرزهای رندر، صحنه و اشیای داخل Scene.

**Consequences:**
- ساختار اتاق و اجزای معماری در فایل‌های مستقل از Canvas و Scene نگهداری می‌شوند.
- اشیای آزمایشی نباید با Artworkهای واقعی اشتباه گرفته شوند.
- منطق First Person و Physics در فایل‌های مستقل از هندسه بصری اتاق طراحی می‌شوند.

**Date:** 2026-12-06

---

## Decision 009 — ثبت هشدارهای غیرمسدودکننده بدون تغییر موقت وابستگی‌ها

**Decision:** هشدارهای مشاهده‌شده در Phase 1 ثبت شوند، اما تا زمانی که اختلال عملکردی ایجاد نکرده‌اند، فایل‌های `node_modules` به‌صورت دستی تغییر نکنند و ارتقای عمده وابستگی‌ها صرفاً برای حذف هشدار انجام نشود.

**Context:** هنگام اجرای صحنه، هشدار Deprecation مربوط به `THREE.Clock` و یک هشدار WebGL درباره اندازه مقصد نسبت به Viewport دیده شد. جست‌وجوی کد نشان داد `new THREE.Clock()` در فایل توزیع‌شده `@react-three/fiber@9.8.2` وجود دارد. کاربر نمایش اشکال، Refresh و Resize را بدون اختلال گزارش کرد.

**Chosen Option:** ثبت هشدارها و موکول‌کردن بررسی عمیق‌تر به زمان نیاز یا فاز بهینه‌سازی.

**Reason:** تغییر دستی `node_modules` پایدار نیست و ارتقای بدون بررسی می‌تواند ناسازگاری نسخه ایجاد کند. در زمان بررسی، مشکل قابل مشاهده‌ای در عملکرد وجود نداشت.

**Consequences:**
- اگر هشدار WebGL با اختلال رندر همراه شد، علت‌یابی جداگانه انجام شود.
- پس از ارتقای آینده React Three Fiber، هشدار Deprecation دوباره بررسی شود.
- این تصمیم به معنی اثبات بی‌ضرربودن همیشگی هشدارها نیست.

**Date:** 2026-12-06

---

## نحوه ثبت تصمیم‌های بعدی

برای هر تصمیم معماری یا فنی مهم، یک بخش جدید با شناسه یکتا اضافه شود و قالب زیر حفظ گردد:

```text
Decision:
Context:
Options:
Chosen Option:
Reason:
Consequences:
Date:
```


---

## Decision 010 — جداسازی First Person Controller از Scene و هندسه اتاق

**Decision:** پیاده‌سازی کنترلر اول‌شخص به‌صورت ماژولار و مستقل از هندسه بصری اتاق؛ استفاده از Rapier برای تشخیص برخورد و حرکت کنترل‌شده بازدیدکننده.

**Context:** Phase 2 اتاق اول را با هندسه Three.js ساخته است. Phase 3 به Pointer Lock، ورودی WASD، Mouse Look، حرکت مستقل از نرخ فریم و برخورد با دیوارها نیاز دارد. ادغام این مسئولیت‌ها در `GalleryCanvas` یا `GalleryRoom` باعث وابستگی نامناسب و دشوارشدن نگهداری می‌شود.

**Options:**
- قرار دادن همه منطق ورودی، دوربین و Physics در `GalleryScene`.
- استفاده از کنترلر مستقل با لایه‌های Input، Pointer Lock، View، Movement و Physics.

**Chosen Option:** کنترلر مستقل و TypeScript-based. گزینه فیزیک پیشنهادی، Kinematic Character Controller همراه با Capsule Collider برای بازدیدکننده و Colliderهای Fixed برای اتاق است.

**Reason:** تفکیک مسئولیت‌ها، کنترل دقیق حرکت، امکان تست مستقل وضعیت ورودی و حفظ هندسه فعلی اتاق.

**Compatibility Assessment:** مستندات رسمی `@react-three/rapier@2.2.0` پشتیبانی از React 19 و React Three Fiber 9 را اعلام می‌کند. Peer Dependencyهای منتشرشده با `react@19.3.1`، `@react-three/fiber@9.8.2` و `three@0.187.0` پروژه سازگارند. این ارزیابی هنوز با نصب و Build واقعی در Repository تأیید نشده است.

**Consequences:**
- موقعیت فعلی دوربین `[0, 1.6, -5.5]` و چرخش `[0, Math.PI, 0]` به Spawn و Offset دوربین Player Rig منتقل می‌شوند.
- هندسه بصری `GalleryRoom` حفظ می‌شود و Colliderها در ماژول جداگانه تعریف می‌شوند.
- ورودی مرکزی دیوار جلو باید در Colliderها باز بماند.
- نصب Rapier پس از تأیید شروع Phase 3 و همراه با بررسی Build انجام می‌شود.
- Artwork، UI کامل، Multi-room و Backend خارج از این تصمیم و Phase 3 هستند.

**Date:** 2026-12-06
