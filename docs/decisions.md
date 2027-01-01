# تصمیمات فنی پروژه NooraGalary

> آخرین بازبینی: 2026-12-23
> وضعیت: تصمیمات Phase 0 تا Phase 6 و Stabilization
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


---

## Decision 011 — موکول‌کردن رفع ایراد Mouse Look

**Decision:** بررسی و رفع ایراد Mouse Look هنگام حرکت WASD به مرحله نگهداری پایانی پروژه موکول شود.

**Context:** در پیاده‌سازی First Person Controller، رفتار نگاه با موس هنگام حرکت WASD مطابق انتظار نیست. بازبینی ایستای کد علت قطعی را مشخص نکرده و اصلاح حدسی می‌تواند به کنترلر آسیب بزند.

**Chosen Option:** ادامه توسعه قابلیت‌های مستقل Phase 4 و نگهداری این مورد به‌عنوان Known Issue برای بررسی در انتهای پروژه.

**Reason:** کاربر صریحاً درخواست کرده است این ایراد فعلاً متوقف شود تا توسعه پروژه ادامه پیدا کند.

**Consequences:**
- این ایراد رفع‌شده محسوب نمی‌شود.
- در مستندات و گزارش‌ها باید وضعیت آن باز و شفاف باقی بماند.
- پیش از انتشار نهایی باید دوباره بررسی و رفع یا به‌طور مستند تعیین تکلیف شود.
- این تصمیم مجوز نادیده‌گرفتن سایر خطاهای جدید یا خطاهای مسدودکننده نیست.

**Date:** 2026-12-16

**وضعیت جدید (2026-12-23):** این تصمیم تاریخی با اصلاح و پذیرش CC-04 در بخش پایدارسازی جایگزین شده است.

---

## Decision 012 — گسترش محدوده Phase 4 برای پنل اطلاعات اثر

**Decision:** پنل اطلاعات Artwork و چرخه توقف/ازسرگیری کنترلر در محدوده Phase 4 قرار گیرند.

**Context:** انتخاب اثر بدون نمایش اطلاعات آن تجربه کاملی ایجاد نمی‌کند. همچنین هنگام مطالعه پنل، حرکت بازدیدکننده باید متوقف شود.

**Chosen Option:** پیاده‌سازی پنل اطلاعات اثر در Feature مربوط به Artwork و اتصال آن به وضعیت انتخاب اثر و First Person Controller.

**Reason:** پنل اطلاعات مستقیماً به انتخاب اثر وابسته است و پیاده‌سازی یکپارچه آن با Artwork System از پراکندگی مسئولیت جلوگیری می‌کند.

**Consequences:**
- Phase 5 روی Landing Page، راهنمای عمومی، Loading/Error State و پرداخت تجربه کلی متمرکز می‌ماند.
- بازشدن پنل باید حرکت را غیرفعال و Pointer Lock را آزاد کند.
- بازگشت به کنترل اول‌شخص باید از طریق اقدام صریح کاربر برای رعایت محدودیت Pointer Lock مرورگر انجام شود.

**Date:** 2026-12-16


---

## Decision 013 — جداسازی خطای رندر هر Artwork

**Decision:** هر Artwork باید مرز خطای مستقل برای بخش رندر تصویر خود داشته باشد تا شکست یک تصویر باعث ازکارافتادن کل Scene نشود.

**Context:** خطای بارگذاری یا رندر یک تصویر Artwork می‌تواند در زنجیره رندر React Three Fiber منتشر شود و در صورت نبود مرز خطای محلی، بخش بزرگ‌تری از تجربه گالری را مختل کند.

**Chosen Option:** استفاده از یک `ArtworkErrorBoundary` مستقل در هر `ArtworkFrame`، همراه با fallback محلی و `Suspense` برای وضعیت بارگذاری.

**Reason:** دامنه خطا به همان اثر محدود می‌شود و سایر آثار و تعاملات گالری قابل استفاده باقی می‌مانند.

**Consequences:**
- خطای رندر تصویر یک Artwork به‌صورت محلی نمایش داده می‌شود.
- خطا همراه شناسه Artwork و component stack در Console ثبت می‌شود.
- تغییر `imageUrl` می‌تواند Error Boundary را از وضعیت خطا خارج کند.
- این تصمیم به‌تنهایی تضمین‌کننده مدیریت همه خطاهای شبکه، CORS یا خطاهای خارج از چرخه رندر React نیست.

**Date:** 2026-12-22

---

## Decision 014 — مسدودکردن فیزیکی بازشوی ورودی برای جلوگیری از خروج

**Decision:** افزودن یک Collider نامرئی در بازشوی مرکزی ورودی برای جلوگیری از خروج بازدیدکننده از سالن.

**Context:** بازدیدکننده می‌توانست از ورودی خارج شود و از محدوده کف گالری بیرون بیفتد. در ساختار فعلی، فضای بیرون سالن مسیر پیمایش تعریف‌شده‌ای ندارد.

**Chosen Option:** افزودن یک `CuboidCollider` ثابت در مرکز بازشوی ورودی با موقعیت `[0, 1.4, 8]` و نیم‌ابعاد `[1.2, 1.4, 0.1]`.

**Reason:** راهکار کوچک و مستقیم برای محدودکردن بازدیدکننده به فضای سالن فعلی، بدون تغییر هندسه بصری اتاق.

**Consequences:**
- بازدیدکننده از طریق بازشوی ورودی نمی‌تواند از سالن خارج شود.
- Collider مانع فیزیکی دوطرفه است و ورود از بیرون را نیز مسدود می‌کند.
- اگر ورود از بیرون در طراحی آینده لازم باشد، باید ورودی، Collider یا مسیر ورود مجدداً طراحی شود.
- هندسه بصری `GalleryRoom` تغییر نمی‌کند.

**Date:** 2026-12-22


## Decision — local, verified artwork assets (CC-05)

تصاویر شش اثر نمونه از منابع Open Access موزه Met با وضعیت Public Domain و CC0 انتخاب و به WebP محلی تبدیل شدند. URL خارجی در زمان اجرای گالری استفاده نمی‌شود؛ قرارداد Artwork و شناسه‌ها حفظ شده‌اند و فیلد اختیاری dateDisplay تاریخ کاتالوگ را بدون دقت ساختگی نمایش می‌دهد. شواهد و منابع در `docs/artwork-assets.md` ثبت شده‌اند.


## Decision — camera frame synchronization (CC-04)

ترتیب قطعی Physics (-2)، دوربین (-1) و Raycast (0) و استفاده از Eye Anchor با Transform interpolated، اختلاف زمان Position/Rotation و matrixWorld قدیمی را برطرف می‌کند. منطق Physics و Collider بدون تغییر باقی مانده است. پذیرش نهایی پس از تست مستقل Chromium/WebGL و تأیید کاربر در مرورگر محلی روی main (`1ea0132`) در 2026-12-23 ثبت شد.

## Decision — Frontend CI quality gate

**Date:** 2026-12-23

**Decision:** اجرای `npm ci`، `npm test`، Format Check، Lint و Build به‌صورت GitHub Actions با Node.js 26 روی Push و Pull Request. از Lockfile موجود استفاده می‌شود و وابستگی جدیدی به برنامه اضافه نشده است.

**Reason:** بررسی قابل تکرار تغییرات قبل از ادغام و کاهش خطای دستی. این Workflow جایگزین تست مرورگر/WebGL یا تأیید انسانی تجربه کاربری نیست.

## Decision — Phase 5 visit lifecycle and responsive fallback

**Date:** 2026-12-23

**Decision:** استفاده از یک reducer برای وضعیت بازدید و انتخاب Artwork، بارگذاری تنبل Canvas، و Collection واکنش‌گرا بدون WebGL. حرکت و Raycast فقط پس از Pointer Lock موفق در Exploring فعال می‌شوند؛ Pause و Inspect همان صحنه را نگه می‌دارند و خروج آن را آزاد می‌کند.

**Reason:** جلوگیری از تداخل Pause/Inspect/Pointer Lock و کاهش بار شروع صفحه، ارائه مسیر جایگزین در موبایل یا خطای WebGL، بدون وابستگی اجرایی جدید.

**Consequences:** رابط کاربری و داده‌ها مستقل از رندر سه‌بعدی‌اند. تغییرات فیزیک/Collider و حرکت لمسی به فازهای بعدی واگذار می‌شوند. کاربر می‌تواند پس از بررسی محلی درباره Merge تصمیم بگیرد.

## Decision — Phase 6 data-driven connected rooms and texture residency

**Date:** 2026-12-23

**Decision:** سه سالن مستقل با یک راهروی هم‌سطح و یک راه‌پله به سالن سوم، تولید Render mesh و Fixed collider از یک Layout، یک Controller/Physics World برای تمام مسیر، و مختصات Artwork محلی. این تصمیم، Entrance blocker تک‌اتاقی (CC-03) را با گذرگاه‌های داخلی باز و دیوارهای بیرونی بسته جایگزین می‌کند.

**Reason:** جلوگیری از ناهماهنگی هندسه/Collision، عدم Teleport یا reset بین سالن‌ها، افزودن ساختار قابل توسعه قبل از Backend.

**Resource policy:** سالن جاری و همسایه‌ها (یا دو انتهای Passage) Artwork renderers را نگه می‌دارند. هر Texture مالک مستقل دارد و در خروج از residency dispose می‌شود؛ late callback نادیده گرفته می‌شود. هندسه، نور ثابت و Colliderها برای ایمنی پیوسته باقی می‌مانند. بارگذاری اولیه فقط برای آثار نزدیک و کنترلر منتظر می‌ماند. هزینه HTTP cache جدا از منابع WebGL است.

**Scope:** شش اثر CC0 موجود حفظ و شش اثر تأییدشده اضافه می‌شوند (چهار اثر در هر سالن)؛ Backend، اتصالات چندمحوره دلخواه، حرکت لمسی و بهینه‌سازی گسترده خارج از این فاز هستند.

## Decision — Phase 6 owner revisions: visible textures and upper gallery

**Date:** 2026-12-23

**Decision:** پس از گزارش سیاه بودن تصویر قاب در 3D، Material مپ‌شده مستقل از Placeholder ساخته می‌شود (shader از ابتدا map دارد) و Texture به‌صورت صریح needsUpdate می‌گیرد؛ آزمون رندر واقعی Pixel قبل از Inspect لازم است. سالن سوم روی ارتفاع +2.4، با 12 پله عینی 0.2 واحدی و راه‌پله بسته قرار گرفت. Rapier Autostep و Snap-to-ground حرکت روی پله را بدون Teleport امکان‌پذیر می‌کنند. 6 اثر دارای شواهد CC0 از Met به مجموعه اضافه شدند.


## Decision — six-room branched layout, upper and basement wings

**Date:** 2026-12-23

**Decision:** سالن دوم نقطه انشعاب دو مسیر مستقل است: سالن‌های 03/04 در ارتفاع +2.4 و سالن‌های 05/06 در ارتفاع -2.4. مدل Passage جهت‌های مثبت و منفی محور X و Z را پشتیبانی می‌کند. بازشوهای چهار دیوار با اتصال مرتبط ساخته می‌شوند و با هندسه مشترک Collider همخوانی دارند. هر راه‌پله ۱۲ پله و اختلاف ارتفاع ۲.۴ واحد دارد؛ ابعاد و رنگ سالن‌ها متنوع‌اند.

**Performance:** ۲۴ اثر (۴ اثر در هر سالن)، حداکثر ۱۶ Texture اثر در Room 02 و ۸ اثر در شروع/انتها و راهروها. نورهای محلی هم بر اساس residency فعال‌اند. ۹۸ جعبه هندسی و Collider ثابت نگه داشته شده‌اند؛ سقف FPS سخت‌افزار کاربر اندازه‌گیری نشده است. برخورد واقعی Rapier با نسخه دقیق وابستگی renderer در تست CI بررسی می‌شود. هیچ وابستگی جدیدی نصب نمی‌شود.


## Decision — Phase 7 catalog snapshot and provider boundary

**Date:** 2026-12-23

**Decision:** داده‌های Gallery، Room، Passage، Artist و Artwork در یک Snapshot نسخه ۱ از مسیر GET `/api/v1/galleries/{gallery_id}/snapshot/` دریافت شوند؛ Mapperهای مستقل snake_case API را به Domain typeهای frontend تبدیل کنند. API Client فقط Transport است؛ Mock Provider و API Provider قرارداد مشترک دارند. هیچ HTTP مستقیم در UI یا Scene وجود ندارد.

**Reason:** هندسه، مسیرها، Spawn و Placement به یکدیگر وابسته‌اند. دریافت یک Snapshot منسجم خطر ناهماهنگی بین چند پاسخ HTTP را کاهش داده و پیاده‌سازی Serializer تو در تو در DRF را ساده می‌کند.

**Consequences:** اعتبارسنجی ساختار و سازگاری داده در مرز Frontend؛ Loading و Retry مستقل از Visit Loading؛ خطای API به طور پنهانی به Mock تبدیل نمی‌شود. Backend Django/DRF، PostgreSQL و Media Storage توسط کاربر پیاده‌سازی و سپس به همین قرارداد متصل می‌شوند. Fixture محلی برای تست Read API است و Backend تولیدی محسوب نمی‌شود.


## Decision — accepted backend schema and operational boundary

**Date:** 2026-12-23

**Decision:** پنج مدل Django: Gallery، Room، Passage، Artwork و ArtworkPlacement. هنرمند به صورت artist_name روی Artwork ذخیره می‌شود؛ Artist record نسخه ۱ در API از نام هنرمند و شناسه قطعی ساخته می‌شود. Media با ImageField در Storage محلی توسعه نگهداری می‌شود و دیتابیس تنها مسیر فایل را دارد. PostgreSQL 17 در Compose اجرا می‌شود؛ فایل واقعی .env و media به Git وارد نمی‌شوند.

**Verification:** کاربر پاسخ Django واقعی و تجربه WebGL متصل به دیتابیس را پذیرفت. Backend CI با PostgreSQL و تست‌های Django، و Frontend CI با Node، مسیر یکپارچه را حفاظت می‌کنند. Storage تولیدی و استقرار در Phase 8 ادامه دارند.


## Decision — F-01: fault isolation in the artwork catalog

**Decision:** Match the artwork text and URL validation at the Django model and frontend boundary; skip invalid artwork rows independently.
**Context:** FTP and overlong text accepted by Django could reject the complete frontend snapshot.
**Options:** Strict snapshot rejection; isolated artwork rejection; silent coercion.
**Chosen Option:** Isolated record rejection with console warning plus validators and additive migration.
**Reason:** Owner approved continued visitor access without exposing invalid links or metadata; invalid layout/envelope remains fatal.
**Consequences:** Invalid artwork is omitted until corrected, first valid duplicate wins, DB bulk writes bypass model validation, legacy values are not rewritten. Existing model rows remain intact.
**Date:** 2026-12-23.

## Decision — F-02: publicly reachable admin login throttling

**Decision:** Pin django-axes 9.1.0; use PostgreSQL-based username counters, 5 failures, 15-minute cool-off, successful login reset and no renewal on locked attempts.
**Context:** Owner explicitly approved keeping Admin public and adding django-axes; Render and Compose have different proxy addresses.
**Options:** IP/VPN restriction in Caddy; Axes; combination.
**Chosen Option:** Axes username lockout, no IP key or extra service.
**Reason:** Shared users must not be locked out by a common proxy, and the same username must not bypass the counter through a new IP/user agent.
**Consequences:** Account-specific temporary denial of service and password spraying risk remain. W006 remains visible; operators can reset one username. Migrations required in deployment.
**Date:** 2026-12-23.

## Decision — F-03: short cache and representation ETag

**Decision:** Successful public snapshots are cacheable for 30 seconds; weak SHA-256 ETag reflects complete JSON, conditional validation returns 304.
**Context:** Repeated downloads need not retransmit unchanged content; visibility/delete and bulk edits can bypass timestamps.
**Options:** Timestamp-derived ETag; complete-content ETag; Caddy/server-side snapshot cache.
**Chosen Option:** Hash serialized content, short HTTP cache, no-store errors; evaluate publication and layout before conditional GET.
**Reason:** Correctness under deletions and edits without a separate cache invalidation system.
**Consequences:** Cached clients may see older content for up to 30 seconds; existing visits do not poll. Revalidation still needs four queries and serialization. No Redis or promise of lower server-side query count on cache miss.
**Date:** 2026-12-23.

## Decision — F-04: distinguish release, historical checks and audit branch

**Decision:** Use main `12f3d61` as accepted release baseline; mark PR #15 as pending review and distinguish historic one-off checks from tracked CI.
**Context:** Previous documents described Phase 7/8 as incomplete despite the public release.
**Options:** Rewrite all history; preserve evidence with current-status summaries.
**Chosen Option:** Preserve historical results with context, update current summaries and link tracked CI.
**Reason:** Avoid implying unrun checks or pending code were already deployed.
**Consequences:** F-05 extension of existing Playwright remains a proposal; F-06/F-07 remain optional pending owner approval.
**Date:** 2026-12-23.

## Decision — Restrict the technical Django administration interface

**Decision:** Require explicit technical access for every admin view except sign-in.
**Context:** The studio uses the Django login form. Previously anonymous visits to model URLs advertised that form.
**Options:** Hide links, restrict all staff to superusers, or guard the resolved namespace and retain the existing curator role.
**Chosen Option:** Return a non-cacheable 404 to guests, artists and unassigned staff. Require active staff with superuser status or membership in Gallery Curators. Preserve Django model permissions and the login form.
**Reason:** The same check protects the index, nested views and direct links without removing the existing restricted editing workflow.
**Consequences:** Sign in through the studio or the dedicated login form first. A browser already signed in as an authorised administrator can still access the technical interface.
**Date:** 2026-12-30.

## Decision — Remove the E shortcut from artwork inspection

**Decision:** Inspect works with a double-click or double-tap. Keep the existing touch Inspect control.
**Context:** The desktop shortcut duplicated the pointer gesture and appeared in both the help and the HUD.
**Options:** Hide the hint only or remove the shortcut and update all interaction tests.
**Chosen Option:** Remove the keyboard listener and its labels. Check that E does nothing before a successful double-click in both the main gallery and Mini rooms.
**Reason:** The guide should match the interactions requested by the owner.
**Consequences:** No change to movement, Pointer Lock, collision, seating, touch inspection or the accessible 2D collection.
**Date:** 2026-12-30.

## Decision — IP lockout for password sign-in

**Decision:** Supersede the username-only rule. Five failures in fifteen minutes from one verified client address trigger a 429.
**Context:** A name-only lockout combines unrelated clients and misses changing usernames. django-ipware is absent in this installation.
**Options:** Username and address as a pair, address only, or an external limiter.
**Chosen Option:** Owner-approved address limit with the Axes client IP callable. Ignore forwarded headers locally. Accept a single address replaced by Caddy on the internal network. On Render require a private proxy peer and a global CF-Connecting-IP confirmed in X-Forwarded-For. Reject ambiguous login submissions with 503. Artist sign-in cannot reset the counter.
**Reason:** Rotating names or browser identifiers on one address should not avoid the limit. The Render documentation does not guarantee a fixed hop count.
**Consequences:** Shared networks share the budget. Distributed sources still have separate budgets. Verify the ingress assumptions before deployment, including Cloudflare header replacement and isolation of the origin. A missing required header blocks sign-in. Use axes_reset_ip for an operator reset.
**Date:** 2026-12-30.

## Decision — Local Gmail delivery for artist codes

**Decision:** Opt one Windows lab into Gmail SMTP using a Google application password.
**Context:** The generic lab mailbox simulates delivery and shared hosting has separate outbound restrictions.
**Options:** Enable SMTP globally, use a hosted delivery API, or configure a local sender per lab.
**Chosen Option:** Use Django SMTP with implicit TLS on port 465. PowerShell stores a per-user Windows-protected credential outside Git. Disable the mailbox route for Gmail labs and refuse to claim success on credential or transport failures.
**Reason:** The owner chose Gmail on this machine. Automated tests should never send real email.
**Consequences:** Google two-step verification and an application password are required. The credential belongs to one Windows user and device. Rotate or revoke it in Google when needed. Hosted settings are unchanged.
**Date:** 2026-12-30.

## Decision — Monitor frontend resource policy before enforcement

**Decision:** Add nosniff, strict-origin-when-cross-origin, DENY and a permissions policy. Ship CSP in report-only mode only.
**Context:** The supplied static response already contained HSTS and nosniff. Vite startup includes a recovery script and Rapier uses WebAssembly.
**Options:** Externalise the script, hash the production script, or permit arbitrary inline code.
**Chosen Option:** Hash the startup block and move its inline CSS into the compiled stylesheet. Include only the configured origins and keep JavaScript eval disabled. Check the built hash, desktop, touch and worker recovery with real policy headers in the local browser harness.
**Reason:** Startup recovery must remain available even when the ordinary entry download fails.
**Consequences:** Script edits require synchronized hashes. Review the public media host, production console and actual response headers before considering enforcement. No external reporting collector was configured.
**Date:** 2026-12-31.

## Decision — Keep commercial snapshot reads current

**Decision:** Retain no-store for commercial snapshots, including conditional responses and denials.
**Context:** The current API already evaluates the ETag after building the snapshot and rechecking eligibility. The public legacy gallery has a separate cache policy.
**Options:** Short server cache with explicit invalidation, client revalidation, rate limits, or measuring the existing path first.
**Chosen Option:** Measure the existing path locally at concurrency one and two. Add a regression test for immediate suspension and reactivation.
**Reason:** The owner prioritised immediate access changes. An ETag alone does not remove assembly cost.
**Consequences:** Reads still pay for assembly. These lab timings cannot predict hosted throughput or cold starts.
**Date:** 2026-12-31.

## Decision — Document first-admin credential removal

**Decision:** Explicitly remove both bootstrap variables after the first successful administrator sign-in.
**Context:** The deployment guide mentioned removal but the environment example omitted the step.
**Options:** Change startup or provide the same instruction beside both configuration references.
**Chosen Option:** Document the procedure in the hosted guide and the example without adding credential values.
**Reason:** Bootstrap already preserves existing accounts. The operator controls the Render environment.
**Consequences:** Verify sign-in again after saving the removal. No remote variables were changed.
**Date:** 2026-12-31.

## Decision — Enlarge mobile controls on exhibition landing pages

**Decision:** Use a 44 CSS pixel minimum height for three action buttons and two navigation links at widths up to 700 pixels.
**Context:** The current home already has 44 pixel controls. On a public exhibition landing page the corresponding controls measured 33 or 38 pixels at widths of 320 and 390.
**Options:** Adjust all layouts or scope the change to the existing narrow layout.
**Chosen Option:** Update only the narrow layout and add a Playwright measurement for both pages, including a 1280 pixel desktop baseline.
**Reason:** Preserve the desktop design and make mobile actions easier to select.
**Consequences:** The mobile layout can use more vertical space. The regression checks horizontal overflow and the desktop control heights.
**Date:** 2026-12-31.

## Decision — Recover static downloads and retain the existing email setup

**Decision:** Bound retries for public assets and keep the local Gmail sender.
**Context:** Stalled fragments delayed first visits. The static domain lacks the studio token route and the hosted plan restricts SMTP.
**Options:** Retry whole pages or recover individual assets. Keep local SMTP or add another provider.
**Chosen Option:** Verify startup fragments, retry manifest-listed resources and keep public counts separate from session endpoints. Split five large bundled sample paintings into 48 KiB pieces on demand and verify each reconstruction. Keep the original files available for fallback. The owner chose to retain the existing sender.
**Reason:** Reuse verified downloads without replaying writes, sharing session cookies across origins or exposing mail credentials to the client.
**Consequences:** Per-tab counts are approximate. Browser retries require a reachable origin. Hosted artist codes remain unavailable without a supported email transport. See [the studio guide](api/phase-11-studio.md).
**Date:** 2027-01-01.
