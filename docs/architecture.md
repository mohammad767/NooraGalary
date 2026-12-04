# معماری فنی پروژه NooraGalary

> وضعیت سند: نسخه اولیه — Phase 0  
> آخرین بازبینی: 2026-12-04  
> مرجع محصول و معماری: `Virtual Art Gallery Project Context`

## 1. هدف و محدوده

NooraGalary یک گالری هنری سه‌بعدی تحت وب است. تجربه اصلی محصول بر حرکت بازدیدکننده با دید اول‌شخص (`First Person`)، مشاهده آثار و تعامل با اطلاعات آن‌ها متمرکز است.

این سند معماری موجود را از معماری هدف جدا می‌کند. وجود یک پوشه یا ثبت یک فناوری در برنامه، به معنی پیاده‌سازی قابلیت آن نیست.

## 2. وضعیت فعلی Repository

بررسی شاخه `main` در تاریخ 2026-12-04 نشان می‌دهد Repository شامل این بخش‌ها است:

```text
NooraGalary/
├── .gitignore
├── README.md
├── backend/
│   └── .gitkeep
├── docs/
│   ├── architecture.md
│   ├── decisions.md
│   ├── development-roadmap.md
│   ├── progress.md
│   ├── architecture/
│   │   └── .gitkeep
│   ├── decisions/
│   │   └── .gitkeep
│   └── development/
│       └── .gitkeep
└── frontend/
    ├── public/
    │   ├── assets/
    │   │   └── .gitkeep
    │   └── models/
    │       └── .gitkeep
    └── src/
        ├── components/
        │   └── .gitkeep
        ├── controllers/
        │   └── .gitkeep
        ├── features/
        │   └── .gitkeep
        ├── hooks/
        │   └── .gitkeep
        ├── scenes/
        │   └── .gitkeep
        ├── services/
        │   └── .gitkeep
        ├── styles/
        │   └── .gitkeep
        ├── types/
        │   └── .gitkeep
        └── utils/
            └── .gitkeep
```

در Snapshot فعلی GitHub، فایل‌های اجرایی مانند `package.json`، `index.html`، `src/main.tsx`، `src/App.tsx` و تنظیمات Vite/TypeScript قابل مشاهده نیستند. بنابراین ساختار بالا، ساختار پوشه‌ای ثبت‌شده است و نه یک برنامه Frontend قابل اجرا در همین شاخه.

طبق گزارش وضعیت محیط محلی، پروژه React + TypeScript + Vite ایجاد شده و ESLint و Prettier تنظیم شده‌اند. موفقیت دستورهای بررسی نیز گزارش شده است؛ اما این فایل‌ها و نتایج در Snapshot فعلی GitHub مستقلاً قابل تأیید نیستند. لازم است تغییرات محلی در صورت نهایی‌بودن به Repository منتقل شوند.

## 3. مسئولیت بخش‌های موجود

| مسیر | مسئولیت موردنظر | وضعیت در Repository |
|---|---|---|
| `frontend/public/assets/` | نگهداری Assetهای عمومی مانند تصاویر و Textureها | فقط Placeholder |
| `frontend/public/models/` | نگهداری مدل‌های سه‌بعدی قابل بارگذاری، مانند GLB | فقط Placeholder |
| `frontend/src/components/` | کامپوننت‌های قابل استفاده مجدد رابط کاربری و اجزای نمایشی | فقط Placeholder |
| `frontend/src/controllers/` | کنترل ورودی کاربر، دوربین و حرکت First Person | فقط Placeholder |
| `frontend/src/features/` | سازمان‌دهی قابلیت‌های محصول بر اساس دامنه، مانند آثار و بارگذاری | فقط Placeholder |
| `frontend/src/hooks/` | React Hooks مشترک | فقط Placeholder |
| `frontend/src/scenes/` | صحنه‌ها و اجزای اصلی محیط سه‌بعدی | فقط Placeholder |
| `frontend/src/services/` | لایه دسترسی به داده و ارتباط آتی با API | فقط Placeholder |
| `frontend/src/styles/` | استایل‌های سراسری و مشترک | فقط Placeholder |
| `frontend/src/types/` | Typeها و قراردادهای داده TypeScript | فقط Placeholder |
| `frontend/src/utils/` | توابع کمکی مستقل از UI و Scene | فقط Placeholder |
| `backend/` | محل توسعه آتی Backend | فقط Placeholder |
| `docs/` | مستندات معماری، تصمیمات، نقشه راه و پیشرفت | چهار مستند پایه در شاخه main ثبت شده‌اند |

این مسئولیت‌ها نقش موردنظر پوشه‌ها را مشخص می‌کنند؛ به معنی وجود کد متناظر نیستند.

## 4. فناوری‌ها

### 4.1 فناوری‌های پایه Frontend

| فناوری | نقش | وضعیت |
|---|---|---|
| React | ساخت رابط کاربری | راه‌اندازی آن در محیط محلی گزارش شده؛ در Snapshot فعلی GitHub قابل مشاهده نیست |
| TypeScript | Type Safety و قراردادهای داده | راه‌اندازی آن در محیط محلی گزارش شده؛ در Snapshot فعلی GitHub قابل مشاهده نیست |
| Vite | Development Server و Build | راه‌اندازی آن در محیط محلی گزارش شده؛ فایل تنظیمات در Snapshot فعلی موجود نیست |
| ESLint | تحلیل ایستای کد و شناسایی مشکلات | تنظیم آن در محیط محلی گزارش شده؛ فایل تنظیمات در Snapshot فعلی قابل مشاهده نیست |
| Prettier | قالب‌بندی یکپارچه کد | تنظیم آن در محیط محلی گزارش شده؛ فایل تنظیمات در Snapshot فعلی قابل مشاهده نیست |

### 4.2 فناوری‌های برنامه‌ریزی‌شده

موارد زیر در Project Context پیشنهاد شده‌اند و تا زمان نصب و استفاده واقعی نباید جزو وابستگی‌های تکمیل‌شده محسوب شوند:

| فناوری | کاربرد برنامه‌ریزی‌شده |
|---|---|
| Three.js | رندر و مدیریت محیط سه‌بعدی |
| React Three Fiber | اتصال مدل صحنه Three.js به React |
| @react-three/drei | ابزارها و کامپوننت‌های کمکی سه‌بعدی |
| @react-three/rapier | فیزیک و تشخیص برخورد |
| Tailwind CSS | استایل‌دهی رابط کاربری |
| React Router | مدیریت مسیرها، در صورت نیاز |
| Blender | مدل‌سازی محیط و Assetهای سه‌بعدی |
| glTF / GLB | فرمت تبادل و بارگذاری مدل‌های سه‌بعدی |

انتخاب نسخه و سازگاری این وابستگی‌ها باید هنگام ورود به فاز مربوطه بررسی شود. هیچ‌یک صرفاً به دلیل حضور در این جدول نصب‌شده تلقی نمی‌شود.

### 4.3 Backend آینده

Backend پس از تثبیت هسته Frontend و مطابق نقشه راه توسعه خواهد یافت:

- Python
- Django
- Django REST Framework
- PostgreSQL
- Object Storage برای تصاویر و فایل‌های حجیم

پوشه `backend/` فعلاً فقط Placeholder دارد و پیاده‌سازی Backend آغاز نشده است.

## 5. معماری منطقی Frontend

معماری هدف بر جداسازی سه حوزه اصلی استوار است:

1. **Presentation/UI:** صفحات، پنل‌ها، منوها، Loading و اطلاعات آثار.
2. **3D Experience:** Canvas، Scene، دوربین، حرکت، فیزیک، مدل‌ها و تعامل سه‌بعدی.
3. **Data Layer:** Typeها، Mock Data و Serviceهای دریافت اطلاعات.

ارتباط این حوزه‌ها باید از طریق قراردادهای مشخص انجام شود. کامپوننت‌های UI نباید به جزئیات داخلی Three.js وابستگی غیرضروری داشته باشند و Scene نیز نباید مستقیماً مسئول درخواست HTTP باشد.

### 5.1 جریان پیشنهادی داده

```text
UI / Pages
    │
    ├── User Actions ──> Feature / Interaction State
    │                         │
    │                         └──> 3D Experience
    │
    └── Data Requests ──> Services
                              │
                         Mock Provider
                              │
                       Future API Provider
                              │
                         Django REST API
```

این نمودار معماری هدف را نمایش می‌دهد؛ اجزای آن هنوز در Repository پیاده‌سازی نشده‌اند.

## 6. ارتباط UI با محیط سه‌بعدی

در معماری هدف، محیط سه‌بعدی در یک محدوده مشخص مانند `GalleryCanvas` میزبانی می‌شود. UI وضعیت‌های سطح محصول را مدیریت می‌کند و Scene مسئول رندر محیط و تعاملات سه‌بعدی است.

نمونه تعامل‌های موردنیاز:

- دکمه ورود در Landing Page، تجربه سه‌بعدی را فعال می‌کند.
- وضعیت Loading محیط به UI منتقل می‌شود.
- انتخاب Artwork از طریق Raycasting یا روش تعامل مناسب تشخیص داده می‌شود.
- شناسه اثر انتخاب‌شده به لایه UI منتقل می‌شود تا پنل اطلاعات همان اثر نمایش داده شود.
- هنگام باز بودن پنل یا منو، ورودی حرکت می‌تواند غیرفعال شود.
- با بستن پنل، کنترل‌ها به وضعیت مناسب بازمی‌گردند.
- خروج از Pointer Lock و خطاهای بارگذاری باید در UI منعکس شوند.

ارتباط باید مبتنی بر داده و رویدادهای مشخص باشد؛ نه دسترسی مستقیم و پراکنده UI به Objectهای داخلی Three.js.

## 7. آماده‌سازی برای Backend

تا زمان آماده‌شدن Backend، داده‌های آزمایشی (`Mock Data`) منبع داده خواهند بود. کامپوننت‌ها و Sceneها باید از Serviceها یا Interfaceهای داده استفاده کنند، نه از درخواست HTTP مستقیم.

ساختار مفهومی پیشنهادی:

```text
services/
└── api/
    ├── client
    ├── artworkService
    ├── roomService
    └── galleryService
```

این ساختار صرفاً پیشنهاد معماری است و هنوز در Repository ایجاد نشده است.

Endpointهای احتمالی مطابق Project Context:

- `GET /api/galleries/`
- `GET /api/galleries/{id}/`
- `GET /api/rooms/`
- `GET /api/rooms/{id}/`
- `GET /api/artworks/`
- `GET /api/artworks/{id}/`
- `GET /api/artists/`
- `GET /api/artists/{id}/`

قرارداد نهایی API باید با Backend هماهنگ شود. URL پایه API در آینده از Environment Variable خوانده می‌شود. تصاویر و مدل‌های حجیم نیز باید از Object Storage یا CDN ارائه شوند، نه در قالب پاسخ JSON حجیم.

## 8. اصول فنی و محدودیت‌ها

- منطق UI، حرکت، دوربین، فیزیک و تعامل از یکدیگر جدا بمانند.
- داده آثار از منطق رندر مستقل باشد.
- Typeهای مشخص برای داده‌ها تعریف شوند و استفاده از `any` محدود و مستند باشد.
- منابع GPU و Assetها به‌درستی آزادسازی شوند.
- بارگذاری Assetها تدریجی و همراه با وضعیت Loading و Error باشد.
- از افزودن Dependency بدون نیاز روشن خودداری شود.
- عملکرد فقط پس از اندازه‌گیری روی محیط مرجع ارزیابی شود؛ عدد FPS بدون اندازه‌گیری اعلام نشود.
- موارد خارج از MVP مانند Multi-user، چت، WebXR، فروشگاه و پنل مدیریت کامل در اولویت نسخه اول نیستند.

## 9. منابع مرجع

- `Virtual Art Gallery Project Context` — مرجع محصول، MVP، فناوری‌های پیشنهادی و نقشه راه.
- ساختار شاخه `main` در Repository — مرجع وضعیت فایل‌های ثبت‌شده.
- `docs/decisions.md` — سوابق تصمیمات فنی.
- `docs/development-roadmap.md` — فازها و معیارهای پذیرش.
- `docs/progress.md` — وضعیت اجرایی و شواهد پیشرفت.
