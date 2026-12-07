# معماری فنی پروژه NooraGalary

> وضعیت سند: بازبینی‌شده پس از تکمیل Phase 1  
> آخرین بازبینی: 2026-12-06  
> مرجع محصول و معماری: `Virtual Art Gallery Project Context`

## 1. هدف و محدوده

NooraGalary یک گالری هنری سه‌بعدی تحت وب است. تجربه اصلی محصول بر حرکت بازدیدکننده با دید اول‌شخص (`First Person`)، مشاهده آثار و تعامل با اطلاعات آن‌ها متمرکز است.

این سند بین وضعیت پیاده‌سازی‌شده، معماری هدف و قابلیت‌های برنامه‌ریزی‌شده تمایز قائل می‌شود. وجود یک پوشه یا ثبت یک فناوری در برنامه، به معنی پیاده‌سازی قابلیت آن نیست.

## 2. وضعیت فعلی Repository

شاخه کاری محلی: `main`

در آخرین بررسی، فایل‌های زیر در Working Tree تغییر کرده یا اضافه شده بودند و هنوز Commit نشده بودند:

- `frontend/package.json`
- `frontend/package-lock.json`
- `frontend/src/app/App.tsx`
- `frontend/src/app/App.css`
- `frontend/src/index.css`
- `frontend/src/scenes/GalleryCanvas.tsx`
- `frontend/src/scenes/GalleryScene.tsx`
- `frontend/src/scenes/objects/FoundationObjects.tsx`

همچنین `frontend/src/scenes/.gitkeep` حذف شده است؛ این حذف طبیعی است، زیرا پوشه `scenes` اکنون فایل اجرایی دارد.

وضعیت فوق، وضعیت محلی در زمان بررسی است و نباید با وضعیت Commitشده در GitHub یکسان فرض شود. پیش از انتشار، تغییرات باید بازبینی، Commit و Push شوند.

### 2.1 ساختار مرتبط با پیاده‌سازی فعلی

```text
NooraGalary/
├── backend/
├── docs/
│   ├── architecture.md
│   ├── decisions.md
│   ├── development-roadmap.md
│   └── progress.md
└── frontend/
    ├── package.json
    ├── package-lock.json
    └── src/
        ├── app/
        │   ├── App.tsx
        │   └── App.css
        ├── index.css
        └── scenes/
            ├── GalleryCanvas.tsx
            ├── GalleryScene.tsx
            └── objects/
                └── FoundationObjects.tsx
```

این درخت فقط فایل‌های مرتبط و تأییدشده در Phase 1 را نشان می‌دهد و فهرست کامل Repository نیست.

## 3. محیط و فناوری‌های نصب‌شده

نسخه‌های گزارش‌شده در محیط توسعه:

| فناوری | نسخه / وضعیت |
|---|---|
| Node.js | `26.14.0` |
| npm | `11.21.3` |
| React | `19.3.1` |
| React DOM | `19.3.1` |
| TypeScript | `6.0.3` |
| Vite | `8.4.1` |
| Three.js | `0.187.0` |
| `@react-three/fiber` | `9.8.2` |
| `@types/three` | `0.187.0` |
| ESLint | نصب و اجراشده |
| Prettier | نصب و اجراشده |
| `@react-three/drei` | نصب نشده |
| `@react-three/rapier` | نصب نشده |

نسخه‌های بالا بر اساس خروجی‌های ترمینال ارائه‌شده در زمان توسعه ثبت شده‌اند. برای بررسی مجدد نسخه‌های دقیق، از `npm ls --depth=0` در پوشه `frontend` استفاده شود.

## 4. معماری پیاده‌سازی‌شده در Phase 1

### 4.1 `App`

مسیر: `frontend/src/app/App.tsx`

مسئولیت فعلی:
- ترکیب سطح رابط برنامه با صحنه سه‌بعدی.
- نمایش عنوان و توضیح کوتاه محصول.
- نمایش نشانگر وضعیت `3D Foundation`.
- واردکردن `GalleryCanvas`.

`App` در این مرحله مسئول منطق حرکت، فیزیک یا تعامل با آثار نیست.

### 4.2 `GalleryCanvas`

مسیر: `frontend/src/scenes/GalleryCanvas.tsx`

مسئولیت:
- ایجاد محدوده رندر سه‌بعدی با `Canvas` از React Three Fiber.
- تنظیم دوربین اولیه.
- تعیین تنظیمات پایه رندر، از جمله `dpr` و `antialias`.
- میزبانی `GalleryScene`.

دوربین فعلی با موقعیت اولیه `[0, 1.6, 8]`، زاویه دید `50`، مقدار `near` برابر `0.1` و مقدار `far` برابر `100` تنظیم شده است.

### 4.3 `GalleryScene`

مسیر: `frontend/src/scenes/GalleryScene.tsx`

مسئولیت:
- تعریف پس‌زمینه صحنه.
- افزودن نور محیطی (`ambientLight`).
- افزودن نور جهت‌دار (`directionalLight`).
- افزودن نور نقطه‌ای (`pointLight`).
- واردکردن و نمایش `FoundationObjects`.

### 4.4 `FoundationObjects`

مسیر: `frontend/src/scenes/objects/FoundationObjects.tsx`

مسئولیت:
- نمایش سه هندسه آزمایشی برای اعتبارسنجی زنجیره رندر:
  - مکعب (`boxGeometry`)
  - کره (`sphereGeometry`)
  - حلقه (`torusGeometry`)
- تنظیم موقعیت، چرخش و Material هر هندسه.

این اشکال صرفاً Geometryهای آزمایشی هستند و هنوز Artwork یا Asset نهایی گالری محسوب نمی‌شوند.

## 5. معماری منطقی هدف Frontend

معماری هدف بر جداسازی سه حوزه اصلی استوار است:

1. **Presentation/UI:** صفحات، پنل‌ها، منوها، راهنمای کنترل‌ها، Loading و اطلاعات آثار.
2. **3D Experience:** Canvas، Scene، دوربین، حرکت، فیزیک، مدل‌ها و تعاملات سه‌بعدی.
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

این نمودار معماری هدف را نمایش می‌دهد؛ اجزای آن هنوز پیاده‌سازی نشده‌اند.

## 6. فناوری‌های برنامه‌ریزی‌شده

موارد زیر تا زمان نصب و استفاده واقعی، وابستگی تکمیل‌شده محسوب نمی‌شوند:

| فناوری | کاربرد برنامه‌ریزی‌شده | وضعیت |
|---|---|---|
| `@react-three/drei` | ابزارها و کامپوننت‌های کمکی سه‌بعدی | نصب نشده |
| `@react-three/rapier` | فیزیک و تشخیص برخورد | نصب نشده |
| Tailwind CSS | استایل‌دهی رابط کاربری | نصب/استفاده تأیید نشده |
| React Router | مدیریت مسیرها، در صورت نیاز | نصب/استفاده تأیید نشده |
| Blender | مدل‌سازی محیط و Assetها | ابزار تولید Asset در آینده |
| glTF / GLB | فرمت تبادل و بارگذاری مدل‌های سه‌بعدی | هنوز در برنامه بارگذاری نشده |

### 6.1 Backend آینده

Backend پس از تثبیت هسته Frontend و مطابق نقشه راه توسعه خواهد یافت:

- Python
- Django
- Django REST Framework
- PostgreSQL
- Object Storage برای تصاویر و فایل‌های حجیم

پیاده‌سازی Backend در محدوده Phase 1 انجام نشده است.

## 7. ارتباط UI با محیط سه‌بعدی

در معماری هدف، محیط سه‌بعدی در محدوده‌ای مشخص مانند `GalleryCanvas` میزبانی می‌شود. UI وضعیت‌های سطح محصول را مدیریت می‌کند و Scene مسئول رندر محیط و تعاملات سه‌بعدی است.

تعامل‌های موردنیاز در فازهای بعدی:
- فعال‌کردن تجربه سه‌بعدی از طریق جریان ورود به گالری.
- انتقال وضعیت Loading و Error محیط به UI.
- تشخیص انتخاب Artwork با Raycasting یا روش مناسب.
- انتقال شناسه اثر انتخاب‌شده به UI برای نمایش پنل اطلاعات.
- غیرفعال‌کردن ورودی حرکت هنگام بازبودن پنل یا منو.
- مدیریت خروج از Pointer Lock و بازگشت کنترل‌ها.

این قابلیت‌ها در Phase 1 پیاده‌سازی نشده‌اند.

## 8. وضعیت هشدارهای مشاهده‌شده

در زمان اجرای توسعه دو پیام غیرمسدودکننده گزارش شد:

1. هشدار Deprecation مربوط به `THREE.Clock`. جست‌وجو در وابستگی‌ها نشان داد استفاده از `new THREE.Clock()` در فایل توزیع‌شده `@react-three/fiber` نسخه `9.8.2` وجود دارد. در کدهای صحنه نوشته‌شده توسط پروژه استفاده مستقیمی از آن پیدا نشد.
2. هشدار WebGL مرورگر:
   `drawElementsInstanced: Drawing to a destination rect smaller than the viewport rect.`

طبق بررسی دستی کاربر، صحنه و هر سه هندسه درست نمایش داده شدند، Refresh موفق بود و تغییر اندازه پنجره نیز مشکلی ایجاد نکرد. بنابراین این پیام WebGL در زمان بررسی، مانع عملکرد قابل مشاهده نبود. علت داخلی آن هنوز به‌طور قطعی مشخص نشده و باید در صورت بروز مشکل رندر یا در مرحله بهینه‌سازی دوباره بررسی شود.

هیچ فایل داخل `node_modules` به‌صورت دستی تغییر داده نشده است.

## 9. Build و اندازه Bundle

Build تولیدی موفق بوده است. با این حال Vite هشدار داده که یکی از Chunkهای JavaScript پس از Minification بیش از `500 kB` است. اندازه Chunk اصلی گزارش‌شده حدود `1,138.93 kB` و اندازه Gzip آن حدود `310.98 kB` بوده است.

این هشدار در Phase 1 مانع Build نیست. بررسی `Code Splitting`، `Dynamic Import` و راهبرد بارگذاری وابستگی‌های سه‌بعدی به Phase 8 — Optimization & Release موکول می‌شود، مگر اینکه در مراحل توسعه مشکل عملی ایجاد کند.

## 10. اصول فنی و محدودیت‌ها

- منطق UI، حرکت، دوربین، فیزیک و تعامل از یکدیگر جدا بمانند.
- داده آثار از منطق رندر مستقل باشد.
- Typeهای مشخص برای داده‌ها تعریف شوند و استفاده از `any` محدود و مستند باشد.
- منابع GPU و Assetها به‌درستی آزادسازی شوند.
- بارگذاری Assetها تدریجی و همراه با وضعیت Loading و Error باشد.
- از افزودن Dependency بدون نیاز روشن خودداری شود.
- عملکرد فقط پس از اندازه‌گیری روی محیط مرجع ارزیابی شود؛ عدد FPS بدون اندازه‌گیری اعلام نشود.
- موارد خارج از MVP مانند Multi-user، چت، WebXR، فروشگاه و پنل مدیریت کامل در اولویت نسخه اول نیستند.

## 11. منابع مرجع

- `Virtual Art Gallery Project Context` — مرجع محصول، MVP، فناوری‌های پیشنهادی و نقشه راه.
- `docs/decisions.md` — سوابق تصمیمات فنی.
- `docs/development-roadmap.md` — فازها و معیارهای پذیرش.
- `docs/progress.md` — وضعیت اجرایی و شواهد پیشرفت.

<!-- PHASE_3_ARCHITECTURE -->

## Phase 3 — First Person Controller

### Architecture

The first-person controller is responsible for visitor movement,
camera rotation, input handling, and collision-aware navigation.

### File Structure

- controllers/first-person/FirstPersonController.tsx
- controllers/first-person/constants.ts
- controllers/first-person/types.ts
- controllers/first-person/hooks/useFirstPersonInput.ts
- controllers/first-person/hooks/usePointerLock.ts
- controllers/utils/movement.ts
- scenes/physics/GalleryPhysics.tsx
- scenes/objects/GalleryRoomColliders.tsx

### Technologies

| Technology | Purpose |
|---|---|
| React Three Fiber | React integration with Three.js |
| Rapier | Physics and collision detection |
| Kinematic Character Controller | Player movement |
| Pointer Lock API | Mouse camera control |

### Implemented Features

- WASD movement
- Diagonal movement normalization
- Frame-independent movement
- Pointer Lock
- Camera yaw and pitch
- Pitch limitation of ±85 degrees
- Gravity
- Capsule collider
- Room collision boundaries
- Entrance collision handling
- Input reset after focus loss

### Known Issue

Mouse Look does not work correctly while WASD movement is active.
This issue has been deferred for a future maintenance pass.

<!-- END_PHASE_3_ARCHITECTURE -->
