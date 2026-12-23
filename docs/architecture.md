# معماری فنی پروژه NooraGalary

> وضعیت سند: بازبینی پس از انتشار Phase 8 و انتشار اصلاحات F-01 تا F-04
> آخرین بازبینی: 2026-12-23
> Commit انتشار فعلی: Frontend `63e32ae` (PR #17) و Backend `69f8d2a` (PR #15؛ تأیید فنی آنلاین)
> مبنای ورود 3D تأییدشده کاربر: `12f3d61` (PR #14)
> مرجع محصول و معماری: `Virtual Art Gallery Project Context`

## 1. هدف و محدوده

NooraGalary یک گالری هنری سه‌بعدی تحت وب است. تجربه اصلی محصول بر حرکت بازدیدکننده با دید اول‌شخص (`First Person`)، مشاهده آثار و تعامل با اطلاعات آن‌ها متمرکز است.

این سند بین وضعیت پیاده‌سازی‌شده، معماری هدف و قابلیت‌های برنامه‌ریزی‌شده تمایز قائل می‌شود. وجود یک پوشه یا ثبت یک فناوری در برنامه، به معنی پیاده‌سازی قابلیت آن نیست.

## 2. وضعیت Repository

آخرین وضعیت بررسی‌شده در GitHub:

- `main` در `12f3d61` شامل Phase 5 تا 8، Noora Studio، انتشار Render/Supabase و دانلود مقاوم موتور با مسیر پشتیبان است؛ هر فاز توسط کاربر پذیرفته شده است. اصلاحات بازبینی پس از انتشار نیز در `69f8d2a` ادغام و منتشر شدند.
- Phase 4 در Commitهای پیشین در `main` ادغام شده و شامل Artwork Model، Mock Data، رندر تابلو، Raycasting، پنل اطلاعات و چرخه توقف/ازسرگیری کنترلر است.
- همه اصلاحات پایدارسازی CC-01 تا CC-08 در main ادغام شده‌اند؛ شش تصویر محلی، تست‌های واحد، و همگام‌سازی دوربین/فیزیک و Raycast در نسخه فعلی موجودند.

این بررسی، Snapshot شاخه GitHub را پوشش می‌دهد. نتیجه اجرای Build/Lint/Format و تست دستی مطابق شواهد ثبت‌شده در `docs/progress.md` است؛ وضعیت Working Tree محلی را نمی‌توان صرفاً از GitHub استنتاج کرد.

این بررسی از طریق GitHub انجام شده است. وضعیت Working Tree محلی کاربر از راه دور قابل مشاهده نیست و درباره تمیزبودن آن ادعایی نمی‌شود.

### 2.1 ساختار مرتبط با پیاده‌سازی فعلی

فهرست زیر بخش‌های اصلی و فایل‌های مرتبط با اجرای فعلی را نشان می‌دهد؛ فایل‌های پیکربندی و پوشه‌های خالی `.gitkeep` برای اختصار حذف شده‌اند.

```text
NooraGalary/
├── backend/
├── docs/
│   ├── architecture.md
│   ├── decisions.md
│   ├── development-roadmap.md
│   └── progress.md
├── README.md
└── frontend/
    ├── package.json
    └── src/
        ├── app/
        │   ├── App.tsx
        │   ├── App.css
        │   └── components/
        │       ├── LandingPage.tsx
        │       ├── CollectionPage.tsx
        │       └── VisitOverlays.tsx
        ├── controllers/
        │   ├── first-person/
        │   │   ├── FirstPersonController.tsx
        │   │   ├── constants.ts
        │   │   ├── types.ts
        │   │   └── hooks/
        │   │       ├── useArtworkRaycast.ts
        │   │       ├── useFirstPersonInput.ts
        │   │       └── usePointerLock.ts
        │   └── utils/
        │       ├── cameraLook.ts
        │       └── movement.ts
        ├── features/
        │   ├── artworks/
        │   │   ├── components/ArtworkInfoPanel.tsx
        │   │   ├── data/mockArtworks.ts
        │   │   ├── types/artwork.types.ts
        │   │   └── utils/artworkPlacement.ts
        │   ├── gallery/
        │   │   ├── gallery.types.ts
        │   │   ├── galleryData.ts
        │   │   └── galleryLayout.ts
        │   └── visit/visitState.ts
        ├── hooks/useDialogFocus.ts
        └── scenes/
            ├── GalleryCanvas.tsx
            ├── GalleryScene.tsx
            ├── gallerySpawn.ts
            ├── GalleryErrorBoundary.tsx
            ├── physics/GalleryPhysics.tsx
            └── objects/
                ├── FoundationObjects.tsx
                ├── GalleryRoom.tsx
                ├── GalleryRoomColliders.tsx
                ├── GalleryPassage.tsx
                └── artworks/
                    ├── ArtworkErrorBoundary.tsx
                    ├── ArtworkFrame.tsx
                    ├── ArtworkImage.tsx
                    └── GalleryArtworks.tsx
```

این فهرست، ساختار اجرایی اصلی را نشان می‌دهد و همه فایل‌های Repository را شامل نمی‌شود. فهرست تاریخی بالا تمام فایل‌های بعدی را نشان نمی‌دهد؛ `frontend/src/services/catalog/`، `frontend/build/`، `backend/gallery/`، `deploy/` و `.github/workflows/` در معماری فعلی فعال هستند.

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
| `@react-three/rapier` | `2.2.0` نصب‌شده و استفاده‌شده در کنترلر |

نسخه‌های بالا بر اساس گزارش‌های ترمینال کاربر ثبت شده‌اند. برای بررسی مجدد نسخه‌های نصب‌شده، دستور `npm ls --depth=0` باید در پوشه `frontend` اجرا شود.

## 4. معماری پیاده‌سازی‌شده

### 4.1 `App`

مسیر: `frontend/src/app/App.tsx`

مسئولیت فعلی:
- ترکیب سطح رابط برنامه با صحنه سه‌بعدی.
- نمایش عنوان و توضیح کوتاه محصول.
- نمایش نشانگر وضعیت فعلی.
- واردکردن `GalleryCanvas`.

این کامپوننت در وضعیت فعلی مسئول حرکت، فیزیک یا تعامل با آثار نیست.

### 4.2 `GalleryCanvas`

مسیر: `frontend/src/scenes/GalleryCanvas.tsx`

مسئولیت:
- ایجاد محدوده رندر سه‌بعدی با `Canvas` از React Three Fiber.
- تنظیم دوربین اولیه.
- تعیین تنظیمات پایه رندر، از جمله `dpr` و `antialias`.
- میزبانی `GalleryScene`.

پیکربندی فعلی دوربین:

| ویژگی | مقدار |
|---|---|
| Position | `[0, 1.6, -5.5]` |
| Rotation | `[0, Math.PI, 0]` |
| FOV | `50` |
| Near | `0.1` |
| Far | `100` |

این پیکربندی نقطه شروع Phase 3 است. هنگام افزودن Player Rig، ارتفاع دوربین به‌صورت Offset محلی روی Rig منتقل می‌شود؛ موقعیت افقی اولیه و جهت نگاه فعلی باید حفظ شوند. دوربین نباید با یک پیکربندی جدید و نامرتبط جایگزین شود.

### 4.3 `GalleryScene`

مسیر: `frontend/src/scenes/GalleryScene.tsx`

مسئولیت:
- تعریف پس‌زمینه صحنه و نورپردازی.
- ترکیب `GalleryRoom` و Colliderهای آن.
- میزبانی `FirstPersonController` در محدوده Physics.
- رندر آثار سالن جاری از Mock Data با `GalleryArtworks`.

### 4.4 `GalleryRoom`

مسیر: `frontend/src/scenes/objects/GalleryRoom.tsx`

اتاق فعلی با هندسه‌های ساده Three.js ساخته شده است:

| بخش | مشخصات |
|---|---|
| ابعاد کلی | عرض ۱۲، طول ۱۶، ارتفاع ۴٫۵ واحد صحنه |
| کف | صفحه ۱۲ × ۱۶ در ارتفاع صفر |
| سقف | صفحه ۱۲ × ۱۶ در ارتفاع ۴٫۵ |
| دیوار عقب | مرکز تقریبی `[0, 2.25, -8]` |
| دیوارهای جانبی | در مختصات X برابر `-6` و `6` |
| دیوار ورودی | سه بخش با بازشوی مرکزی |
| ورودی | عرض ۲٫۴ و ارتفاع ۲٫۸ |

در Phase 3 هندسه بصری اتاق حفظ می‌شود. Colliderهای فیزیکی باید در ماژول جداگانه ساخته شوند و با ابعاد و مختصات Meshهای فعلی تطبیق داده شوند؛ تغییر شکل یا بازنویسی `GalleryRoom` برای افزودن Physics مجاز نیست، مگر اینکه ناسازگاری مشخصی در بررسی عملی اثبات شود.

### 4.5 `FoundationObjects`

مسیر: `frontend/src/scenes/objects/FoundationObjects.tsx`

این فایل هندسه‌های آزمایشی Phase 1 (مکعب، کره و حلقه) را نگهداری می‌کند. در Scene فعلی وارد نشده و نباید در Phase 3 دوباره به محیط اصلی اضافه شود.

## 5. معماری منطقی Frontend

معماری هدف بر جداسازی سه حوزه اصلی استوار است:

1. **Presentation/UI:** صفحات، پنل‌ها، منوها، راهنمای کنترل‌ها، Loading و اطلاعات آثار.
2. **3D Experience:** Canvas، Scene، دوربین، کنترلر، فیزیک، مدل‌ها و تعاملات سه‌بعدی.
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

این نمودار معماری هدف را نمایش می‌دهد؛ اجزای آن هنوز به‌طور کامل پیاده‌سازی نشده‌اند.

## 6. معماری پیاده‌سازی‌شده Phase 3 — First Person Controller

Phase 3 باید کنترلر را از Canvas و هندسه اتاق جدا نگه دارد. طراحی پیشنهادی:

- **Input layer:** نگهداری وضعیت کلیدهای WASD، دریافت حرکت موس و مدیریت پاک‌سازی ورودی‌ها.
- **Pointer Lock layer:** درخواست قفل موس فقط پس از تعامل کاربر، شنود رویدادهای `pointerlockchange` و `pointerlockerror` و مدیریت خروج با Escape.
- **View layer:** نگهداری چرخش افقی (Yaw) و عمودی (Pitch)، محدودکردن Pitch و اعمال چرخش دوربین.
- **Movement layer:** محاسبه جهت حرکت بر اساس Yaw، نرمال‌سازی حرکت مورب و استفاده از Delta Time.
- **Physics layer:** استفاده از یک بدنه Kinematic و Capsule Collider برای بازدیدکننده و Colliderهای ثابت برای اتاق.
- **Composition layer:** اتصال کنترلر به `GalleryScene` بدون انتقال منطق ورودی یا Physics به `GalleryCanvas`.

### 6.1 انتقال دوربین فعلی به Player Rig

پیکربندی فعلی دوربین باید به این صورت حفظ شود:

- موقعیت افقی اولیه بازدیدکننده: X برابر صفر و Z برابر منفی ۵٫۵.
- ارتفاع چشم: ۱٫۶ واحد.
- جهت نگاه اولیه: چرخش حول محور Y برابر `Math.PI`، یعنی نگاه به سمت ورودی در جهت مثبت Z.

در ساختار Player Rig، بدنه فیزیکی در سطح زمین قرار می‌گیرد و دوربین به‌عنوان فرزند Rig با Offset عمودی ۱٫۶ قرار داده می‌شود. بنابراین مقدار `[0, 1.6, -5.5]` دوربین فعلی به یک Transform ترکیبی از Spawn بازدیدکننده و Offset دوربین تبدیل می‌شود.

### 6.2 Physics و Colliderهای اتاق

- بدنه بازدیدکننده: Kinematic Character Controller با شکل Capsule.
- دیوارها و کف: Colliderهای ثابت (Fixed).
- هندسه بصری اتاق: بدون تغییر باقی می‌ماند.
- در پیاده‌سازی اولیه، Collider دیوار ورودی از سه بخش واقعی دیوار جلو پیروی می‌کرد تا بازشوی مرکزی باز بماند. اصلاح بعدی CC-03 یک مانع فیزیکی جداگانه در این بازشو اضافه کرد؛ جزئیات در بخش 14 آمده است.
- سقف نیز در صورت نیاز به‌عنوان مرز ثابت تعریف می‌شود؛ اما نباید ارتفاع حرکت دوربین را به‌صورت ناخواسته محدود کند.

### 6.3 سازگاری Rapier

در بررسی مستندات رسمی، نسخه `@react-three/rapier@2.2.0` با React 19 و React Three Fiber 9 سازگار اعلام شده است. محدوده‌های Peer Dependency منتشرشده نیز با نسخه‌های فعلی پروژه تطبیق دارند:

- `@react-three/fiber ^9.0.4`
- `react ^19`
- `three >=0.159.0`

نسخه‌های پروژه (`@react-three/fiber@9.8.2`، `react@19.3.1` و `three@0.187.0`) در این محدوده‌ها قرار دارند. `@react-three/rapier@2.2.0` در پروژه نصب و در کنترلر استفاده شده است. Build، Lint، Format Check و تست دستی Phase 4 طبق گزارش کاربر با موفقیت انجام شده‌اند؛ اصلاحات بعدی پایدارسازی نیز جداگانه ثبت شده‌اند.

مستندات مرجع: [@react-three/rapier](https://pmndrs.github.io/react-three-rapier/) و [React Three Fiber](https://r3f.docs.pmnd.rs/getting-started/introduction).

## 7. فناوری‌های برنامه‌ریزی‌شده دیگر

| فناوری | کاربرد برنامه‌ریزی‌شده | وضعیت |
|---|---|---|
| `@react-three/drei` | ابزارها و کامپوننت‌های کمکی سه‌بعدی | نصب نشده |
| Tailwind CSS | استایل‌دهی رابط کاربری | نصب/استفاده تأیید نشده |
| React Router | مدیریت مسیرها، در صورت نیاز | نصب/استفاده تأیید نشده |
| Blender | مدل‌سازی محیط و Assetها | ابزار تولید Asset در آینده |
| glTF / GLB | فرمت تبادل و بارگذاری مدل‌های سه‌بعدی | هنوز در برنامه بارگذاری نشده |

### 7.1 Backend و استقرار فعلی

Django/DRF و PostgreSQL از Phase 7 فعال‌اند. Noora Studio مدیریت محتوای احراز هویت‌شده، ImageField و تبدیل WebP را ارائه می‌دهد. در Phase 8، Compose/Caddy/Gunicorn برای اجرای مستقل و Render Static + Render Web Service + Supabase برای نسخه عمومی راه‌اندازی شدند. رسانه در Object Storage پایدار است؛ Frontend فقط اطلاعات عمومی API و URLهای رسانه را می‌گیرد و کلیدهای Storage در Backend می‌مانند.

## 8. ارتباط UI با محیط سه‌بعدی

در معماری هدف، محیط سه‌بعدی در محدوده‌ای مشخص مانند `GalleryCanvas` میزبانی می‌شود. UI وضعیت‌های سطح محصول را مدیریت می‌کند و Scene مسئول رندر محیط و تعاملات سه‌بعدی است.

انتخاب Artwork با Raycasting، نمایش پنل اطلاعات، غیرفعال‌کردن کنترلر هنگام بازبودن پنل و درخواست مجدد Pointer Lock پس از بستن پنل در Phase 4 پیاده‌سازی شده‌اند. رابط عمومی سایت و UX گسترده‌تر در Phase 5 تکمیل شده‌اند.

## 9. هشدارهای شناخته‌شده

در مراحل قبلی دو پیام غیرمسدودکننده گزارش شد:

1. هشدار Deprecation مربوط به `THREE.Clock` در فایل توزیع‌شده `@react-three/fiber@9.8.2`. در کدهای Scene پروژه استفاده مستقیمی از آن پیدا نشد.
2. هشدار WebGL مرورگر: `drawElementsInstanced: Drawing to a destination rect smaller than the viewport rect.`

طبق بررسی دستی کاربر، صحنه، Refresh و Resize درست کار می‌کردند. علت داخلی هشدار WebGL به‌طور قطعی مشخص نشده است. هیچ فایل داخل `node_modules` به‌صورت دستی تغییر داده نشده است.

## 10. Build و اندازه Bundle

Build تولیدی Phase 2 موفق گزارش شده است. Vite هشدار داده که یکی از Chunkهای JavaScript پس از Minification بیش از `500 kB` است. اندازه Chunk اصلی گزارش‌شده حدود `1,139.97 kB` و اندازه Gzip آن حدود `311.05 kB` بوده است.

این هشدار مانع Build نبوده است. Code Splitting، Dynamic Import و تحویل قطعه‌ای موتور در Phase 8 پیاده‌سازی شده‌اند؛ هشدار حجم Chunkهای یکپارچه موتور همچنان برای بررسی‌های Build باقی می‌ماند.

## 11. اصول فنی و محدودیت‌ها

- منطق UI، ورودی، Pointer Lock، دوربین، حرکت و Physics از یکدیگر جدا بمانند.
- هندسه بصری اتاق در Phase 3 بدون تغییر حفظ شود.
- Typeهای مشخص برای داده‌ها و وضعیت ورودی تعریف شوند و استفاده از `any` محدود و مستند باشد.
- منابع GPU و Assetها به‌درستی آزادسازی شوند.
- از افزودن Dependency بدون نیاز روشن خودداری شود.
- عملکرد فقط پس از اندازه‌گیری روی محیط مرجع ارزیابی شود؛ عدد FPS بدون اندازه‌گیری اعلام نشود.
- Phase 3 شامل سیستم آثار هنری، پنل اطلاعات، چنداتاقی، Backend، فروشگاه، Multi-user یا VR نیست.

## 12. منابع مرجع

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

### Stabilization and acceptance

CC-04 addressed a demonstrated stale camera-world-matrix issue and synchronizes render updates: Physics (-2), interpolated eye-anchor position and current yaw/pitch plus matrix update (-1), then artwork raycasting (0). Independent WebGL browser integration checks passed using controlled relative mouse events along with actual pointer lock and keyboard input; the project owner then confirmed simultaneous mouse/WASD movement on the local browser. The historical Mouse Look issue is accepted as resolved.

<!-- END_PHASE_3_ARCHITECTURE -->


<!-- PHASE_4_ARCHITECTURE -->

## Phase 4 — Artwork System (Implemented)

### Architectural Boundaries

- Artwork domain data and mock records live outside the 3D rendering components.
- Scene components receive typed artwork data and are responsible only for rendering frames and image surfaces.
- Artwork selection state is owned by the application/feature layer; the 3D scene reports an `artworkId` rather than controlling UI components directly.
- The information panel consumes selected artwork data and must not depend on Three.js object instances.
- The Phase 4 artwork implementation did not require changes to the room geometry or its colliders. A later stabilization fix (CC-03) added an entrance blocker; see Section 14.

### Proposed File Structure

```text
features/artworks/
  data/mockArtworks.ts
  components/ArtworkInfoPanel.tsx
  hooks/useArtworkSelection.ts
  types/artwork.types.ts
scenes/objects/artworks/
  ArtworkFrame.tsx
  ArtworkImage.tsx
  GalleryArtworks.tsx
controllers/first-person/hooks/
  useArtworkRaycast.ts
```

This is the historical Phase 4 proposal. Phase 5 replaces the selection-only hook with the visit reducer; see Section 15.

### Artwork Data Contract

The domain model should include:
- `id`, `title`, `description`, `artistName`, `imageUrl`.
- Optional metadata such as `year`, `medium`, and `dimensions`.
- Placement data: `roomId`, `position`, `rotation`, and `scale`.

### Rendering and Selection

- Render each artwork as a frame plus an image surface.
- Load image textures with explicit loading/error handling.
- Derive display dimensions from the source image aspect ratio to avoid distortion.
- Use a center-screen ray from the first-person camera to detect eligible artwork targets, with a configurable maximum interaction distance.
- Select the nearest valid artwork hit and expose its ID to the feature/application layer.

### Panel and Controller Lifecycle

- Opening the information panel disables player movement, clears pressed input state, and exits Pointer Lock.
- Closing the panel does not assume browsers will grant Pointer Lock automatically.
- Show an explicit Resume interaction; request Pointer Lock directly from the user's click handler, then re-enable the controller after lock succeeds.
- If Pointer Lock is denied or unavailable, keep the controller paused and show a recoverable instruction.

### Scope

Phase 4 includes the artwork information panel and the interaction lifecycle required for artwork inspection. General site navigation, landing page, loading experience, and broader UX polish remain in Phase 5.

<!-- END_PHASE_4_ARCHITECTURE -->


## 13. Phase 4 — Artwork System (Implemented Snapshot)

### Domain and Mock Data

- `features/artworks/types/artwork.types.ts` defines `Artwork`, `ArtworkPlacement`, and a tuple-based 3D vector contract.
- `features/artworks/data/mockArtworks.ts` provides six sample records for the `main-gallery` room using real catalogue metadata and local WebP assets from The Met Open Access collection. Stable placement IDs remain internal. `dateDisplay` preserves approximate dates; see `docs/artwork-assets.md` for rights and source evidence.
- `features/artworks/utils/artworkPlacement.ts` filters records by room ID.
- The model includes ID, title, description, artist, image URL, optional metadata, room ID, position, rotation, and scale.

### Rendering and failure isolation

- `scenes/objects/artworks/ArtworkFrame.tsx` renders the frame and derives image dimensions from the loaded image aspect ratio.
- `ArtworkImage.tsx` loads image textures with `TextureLoader`, sets the texture color space to sRGB, and reports the loaded image aspect ratio.
- `ArtworkErrorBoundary.tsx` isolates rendering errors per artwork and displays a local fallback, preventing one failed image from crashing the entire gallery scene.
- `ArtworkFrame.tsx` wraps each artwork image in its own error boundary and Suspense fallback.
- `GalleryArtworks.tsx` composes the artwork instances in the scene.
- No additional runtime dependency was introduced.

### Selection and UI State

- `controllers/first-person/hooks/useArtworkRaycast.ts` casts from the camera center while Pointer Lock is active, ignores non-artwork geometry, and limits selection distance to six scene units.
- The visitor presses `E` to select the currently targeted artwork.
- In Phase 4, `features/artworks/hooks/useArtworkSelection.ts` owned selected artwork ID state; Phase 5 moves it into `features/visit/visitState.ts`.
- `ArtworkInfoPanel.tsx` displays the selected artwork metadata and has an image error fallback.
- The scene communicates an artwork ID to the application layer; UI components do not consume Three.js objects.

### Controller Pause and Resume

- Selecting an artwork disables the controller and exits Pointer Lock through the existing controller lifecycle.
- During Phase 5, closing details by click requests Pointer Lock in that user gesture; until lock succeeds, the controller remains paused. Escape closes details to the Pause overlay.
- Resume requests Pointer Lock directly from the button click handler.
- Pointer Lock errors appear in the recoverable Ready/Pause overlay.

### Verification Status

The user reported successful `npm run format:check`, `npm run lint`, and `npm run build` runs, followed by successful manual browser checks for artwork image rendering, selection, information panel behavior, controller pause/resume, Pointer Lock, and Escape. Phase 4 was accepted by the user and merged into `main`. The subsequent CC-04 stabilization change is documented above; the owner confirmed final local browser acceptance after [PR #1](https://github.com/mohammad767/NooraGalary/pull/1) was merged.


## 14. Stabilization fixes after Phase 4

### CC-01 — Per-artwork image failure isolation

`frontend/src/scenes/objects/artworks/ArtworkErrorBoundary.tsx` provides a React Error Boundary scoped to an individual artwork. `ArtworkFrame.tsx` wraps the image rendering in this boundary and a `Suspense` boundary. If a texture/image rendering failure throws during rendering, the affected artwork displays a local fallback instead of propagating the error to the whole gallery. The error boundary logs the artwork ID and component stack. Its reset key is the artwork image URL.

This mechanism isolates rendering errors handled by React Error Boundaries. It should not be described as handling every possible network or browser failure unless the corresponding failure path is explicitly tested.

### CC-03 — Entrance collider

`frontend/src/scenes/objects/GalleryRoomColliders.tsx` contains an additional invisible `CuboidCollider` centered at `[0, 1.4, 8]` with half-extents `[1.2, 1.4, 0.1]`. It occupies the central entrance opening and blocks the visitor from leaving through that opening.

The collider was a solid, two-sided physical barrier in the historical single-room snapshot. Phase 6 supersedes it with generated doorways, passages and sealed external end walls (§16).

### CC-05 — Local artwork assets

Six verified public-domain/CC0 reproductions from The Met Open Access collection are bundled as WebP in `frontend/public/assets/artworks/`. Source attribution is recorded in `docs/artwork-assets.md`; these are the historical mock/demo assets; the hosted API supplies S3-compatible public media URLs.

### CC-06 — Continuous integration

`.github/workflows/frontend-ci.yml` installs locked frontend dependencies using Node.js 26 and runs tests, format, lint and build on push and pull request. The current workflow also runs `frontend/scripts/test-engine-browser.mjs` in pinned Chromium with software WebGL. Historical browser checks were separate one-off runs; the tracked test is not a complete replacement for manual GPU and full interaction coverage. Final stabilization evidence and limitations are in `docs/progress.md`.

## 15. Phase 5 — User Interface and Visit Lifecycle

### Presentation layer

- `app/components/LandingPage.tsx`: virtual museum landing page and curated preview; local artwork images only.
- `app/components/CollectionPage.tsx`: responsive artwork cards, title/artist/medium/date search, result count and empty state. It remains usable without a WebGL context. Artwork details show catalogue metadata, optional source URL and licence credit.
- `app/components/VisitOverlays.tsx`: truthful loading progress, ready guide, HUD, pause/resume and recoverable error views. P/Esc pause; leaving the visit disposes the canvas.
- `hooks/useDialogFocus.ts`: initial focus, Tab trapping, Escape dismissal for artwork details, underlying scroll lock and focus restoration. Collection content is inert while its modal is open. CSS respects reduced motion.

### State and scene boundaries

`features/visit/visitState.ts` is a pure reducer controlling landing, collection, collection details, loading, ready, exploring, paused, inspecting and error. Only the exploring mode enables input and raycasting; the 3D scene remains mounted while paused and inspecting, and is unmounted on exit, collection navigation, fatal error or retry. This prevents the old state of the gallery from leaking across visits. Requesting Pointer Lock is confined to a user gesture; successful lock, not merely clicking resume, activates exploration.

The Canvas is lazy-loaded (including its Three.js/Rapier dependencies) on entry. The loader counts distinct artworks that either finish loading or reach their isolated fallback, plus the controller readiness signal. The original Phase 5 loader supported cancellation and a 30-second recovery timeout; the current Phase 8 delivery pipeline below supersedes that timeout. Failed texture loading is nonfatal; fatal renderer errors and context loss lead to a recoverable menu with retry/reload, collection and home options.

The previous physics/camera/Raycast ordering remains intact. The controller's input math, physics boundaries and artwork placement are unchanged; the application now controls enable/disable explicitly via its reducer.

### Scope and validation

The 3D experience is intended for mouse and keyboard. Smaller and touch devices can browse every artwork with responsive HTML UI; mobile touch locomotion, multi-room transitions, backend APIs, and full performance optimization are outside this phase. See `docs/development/phase-5-validation.md` for verification and owner acceptance.

**Owner acceptance:** On 2026-12-23 the owner reported successful local testing of the Phase 5 flow and approved merging [PR #3](https://github.com/mohammad767/NooraGalary/pull/3). The browser automation and its synthetic-mouse limitation are recorded separately in the validation checklist.

## 16. Phase 6 — Multi-Room Architecture

### Domain model and topology

`frontend/src/features/gallery/gallery.types.ts` defines Gallery, Room, Passage, Location and GeometryPart contracts; `galleryData.ts` holds independent room identities, titles, dimensions, world centers, themes and the spawn room/local offset/yaw. The current topology is a six-room tree with Room 02 as a junction. Rooms 01/02 are ground level, Rooms 03/04 at +2.4 and Rooms 05/06 at -2.4. Passages are centered on either X or Z with signed directions; two have twelve 0.2-unit risers each, and a wider side corridor connects 03 and 04. Each room has independent width, length, height and theme; the two basement rooms have lower ceilings and darker palettes. Artwork coordinates remain room-local. See the table and map in `docs/development/phase-6-validation.md`.

### Geometry, physics and navigation

`galleryLayout.ts` generates the floor, ceiling, walls and doorway lintels from room dimensions and explicit passage endpoints. `GalleryRoom.tsx` and `GalleryPassage.tsx` render those same box specifications; `GalleryRoomColliders.tsx` creates fixed Rapier cuboids using their half-extents. Corridor floors and two sets of twelve staircase treads overlap doorway thresholds; stair geometry supports signed elevation changes. All four room walls are generated using the incident passage’s correct side. Unused doorways are sealed and internal connections remain open. The fixed stair colliders match the rendered boxes; Rapier autostep (0.3 units) and snap-to-ground (0.35 units) enable ascent/descent without teleporting. All structural meshes/colliders remain present for reliable physics. The 98 structural boxes and colliders persist; themed point lights are enabled only for resident rooms and passages whose endpoints are resident. `gallerySpawn.ts` derives player and camera spawn from the model.

One RigidBody/controller and one Rapier world persist throughout the visit. Physics (-2), camera (-1), location recognition (-0.5) and raycasting (0) execute in that order. Location detection updates React only when the room/passage identity changes; there is no teleportation or reinitialization at a boundary. The HUD reports location, progress remains gallery-wide, and raycasting is enabled for the current room only, not neighbours or corridors.

### Resource residency

Initially mount the spawn room plus its immediate neighbour (8 works); the loading gate waits for their settled status and the controller, not distant art. In a room, mount that room and immediate neighbours; in a passage, mount its two endpoints. Geometry and fixed collision are not unloaded. Each mounted ArtworkImage owns its TextureLoader texture; cleanup calls dispose and ignores late callbacks. There is no permanent useLoader texture cache. Failures/timeouts settle into local fallbacks without blocking the visit. HTML image/browser HTTP cache is independent of the WebGL resource lifecycle. Entering the junction Room 02 loads at most sixteen of 24 works; a distant room's artwork meshes/materials/textures unmount as soon as residency changes and reload on return.

### UI and scope

The landing advertises six rooms across three levels, the Collection can filter by room and search room titles, the information panel displays room metadata, and the HUD changes on passages and rooms. Pause/Inspect/Resume, navigation and error handling remain in the Phase 5 reducer. The twelve existing licensed asset files and IDs are preserved and twelve verified additional Met Open Access images are bundled, four per room. The HUD labels the three elevations and lists connected rooms.

This phase implements a branched, axis-aligned six-room layout, not arbitrary rotated rooms, off-center door editing, backend persistence, touch locomotion, or full optimization. See `docs/development/phase-6-validation.md`.

### Texture rendering correction after owner feedback

The previous asynchronous TextureLoader path assigned a map to the placeholder material after its shader was compiled, producing a black 3D image despite valid HTML details. `ArtworkImage.tsx` now marks the loaded texture for GPU upload, selects sRGB, and mounts a fresh keyed white mapped material rather than reusing the placeholder material. Each loaded texture remains independently disposable. Rendering validation checks actual canvas screenshot pixels before opening Inspect, not only whether a texture reference exists.


## Phase 7 — catalog data boundary and API provider

The frontend no longer imports the mock gallery/works into App, UI components, scene, camera spawn or HUD. `frontend/src/services/catalog/` defines `CatalogProvider` and one normalized `GalleryCatalog` snapshot. The mock provider lazily imports the existing local data; API mode uses the native-fetch client and maps the v1 JSON envelope via Gallery, Room, Artist and Artwork services. IDs, numeric vectors, safe HTTP(S) media URLs, references, room/passages connectivity, intersections, spawn and layout dimensions are checked before the scene mounts. Geometry and colliders still derive from exactly the same loaded layout. A catalog's gallery metadata, artwork list and spawn are passed as props and remain stable during a visit.

`useGalleryCatalog` owns the async request, AbortController, retry and stale-result protection. `CatalogGate` shows app-level loading/error before the visit state machine starts. The default 10-second network timeout (90 seconds in the hosted frontend), HTTP status, malformed JSON and invalid snapshot errors do not silently fall back to mocks. Empty artwork arrays are valid; rooms cannot be empty. Local thumbnail and WebGL artwork error boundaries still isolate individual failed images. API asset paths resolve against the API server origin and CDN URLs are allowed; all images must permit cross-origin WebGL access.

`VITE_GALLERY_DATA_SOURCE`, `VITE_GALLERY_API_BASE_URL` and `VITE_GALLERY_ID` are public Vite configuration, not secrets. Contract and seed: `docs/api/phase-7-gallery-api.md` and `docs/api/gallery-snapshot.example.json`. The real Django API and PostgreSQL-based backend are implemented and accepted in Phase 7; production media storage was implemented later in Phase 8. The frontend's loopback fixture server is a development aid only.


### Django backend implemented in Phase 7

`backend/gallery/models.py` defines Gallery, Room, Passage, Artwork and ArtworkPlacement with database-level uniqueness, positive dimension/scale constraints and cross-record model validation. Artwork metadata remains independent of its single current placement. There is intentionally no Artist database model: `artist_name` is stored on Artwork and the public transport's Artist IDs/names are derived deterministically. Django migrations establish the PostgreSQL schema. Django Admin manages the catalog; the validated seed command copies the approved demo media without overwriting an existing gallery and rolls back new files on failed import.

The public, versioned JSON GET endpoint selects a published gallery + spawn, then loads rooms, passages and placements with related artwork in three list queries (four SQL queries total). Layout validation before serialization checks connectivity, geometry, passage intersections, door occupancy, spawn/placement bounds, and referential consistency; invalid layouts return 409 rather than mounting a broken scene. Local `ImageField` media URLs are absolute API-origin URLs, with development CORS for the Vite origins. Phase 8 adds persistent S3-compatible storage, an isolated PostgreSQL schema, TLS and split static/API hosting.


## Phase 8 — 3D render batches and opt-in benchmark

The layout model still produces exactly the same structural boxes and fixed Rapier colliders. The optimized renderer groups boxes within each room/passage by material color and shadow flag and transforms unit-cube InstancedMeshes using original centers and dimensions. Each frame uses one instanced mesh for its four decorative bars; backing and image remain independent so the Phase 6 texture shader correction, per-image error handling and selection remain unchanged. Mesh bounds update when instance transforms change. The batch is frustum-culled as a whole; this trades a small increase in submitted simple triangles for fewer draw calls and allocated geometries.

`?benchmark=1` enables a debug-only R3F probe and external-store HUD. `renderer=baseline` is honored only in that opt-in mode; otherwise rendering is optimized. Samples use actual frame intervals and the previous completed render's Three.js renderer.info counters. Reports are downloaded locally on request, contain approximate object counts (not actual VRAM), and never leave the browser. Samples stop at pause/visibility change or the bounded recording limit. No backend requests, APIs, physics constants, texture residency or deployment configuration changed.


## Phase 8 — hosted delivery and post-release audit

The accepted online frontend is `https://noora-gallery-web.onrender.com/`; API and Admin use `https://noora-gallery.onrender.com/`. The public catalog opens separately from the heavy 3D initializer. `frontend/build/resilientEngine.ts` emits content-addressed fragments, and `frontend/build/engine-worker.mjs` verifies lengths and SHA-256, reuses verified cache entries across releases, downloads the remaining pieces even after a failure, and falls back to the independent Supabase `engine-assets` mirror. `frontend/src/scenes/engineDelivery.ts` separates preparation from dynamic import; stalled downloads can continue in the same document. API, admin and artwork requests are outside this worker’s interception. No secret is embedded in the public mirror. PR #14 reached the live site and the owner confirmed entry; the independent software WebGL integration test runs in CI.

The deployed post-release audit release tightens metadata validation (HTTP(S), 20,000 UTF-16 code units), skips an invalid artwork row with a warning while retaining strict layout and envelope validation, adds database-backed username login throttling with django-axes, and adds a 30-second HTTP freshness period and content-derived weak ETag to successful public snapshots. Revalidation still assembles the current four-query snapshot. These changes were merged and deployed; the live conditional GET, login throttle, migrations and all engine fragment hashes were verified. See `docs/api/phase-7-gallery-api.md`, `docs/development/phase-8-production.md`, and `docs/progress.md` for limits and evidence.


## Post-release — touch controls for mobile

Touch-first devices choose a separate interaction mode on visit creation using pointer capabilities (coarse primary pointer, or touch with no fine pointer). A desktop with a fine primary pointer keeps the original Pointer Lock and keyboard lifecycle. `frontend/src/controllers/touch/touchInput.ts` is a visit-scoped input bridge: independent held pointers feed the same normalized directions and Rapier character controller, drag deltas feed the existing yaw/pitch clamp, and an immediate Inspect event feeds the existing current-room raycaster. `TouchControls.tsx` provides an HTML directional pad, look surface and Inspect button; the existing Pause button and camera/physics ordering are retained. The visit reducer has explicit touch-resume/pause transitions that do not request or fake Pointer Lock. Pointer up/cancel/capture loss and pause/exit discard held input. Touch action is disabled only within these visit controls; the landing and collection still scroll normally. No 3D geometry, collision parameters, backend, dependencies or API contract change. The production-build browser test emulates a touch phone with real software WebGL, actual drag/hold input, artwork Inspect/resume, room passage and stairs, and no active Pointer Lock; physical Android/iOS acceptance remains separate.


### Mobile long-press correction

After the owner reported a browser context popup when holding a movement button, PR #17 scopes `contextmenu`/`dragstart` cancellation and WebKit `-webkit-touch-callout: none` plus text-selection suppression to the D-pad, look surface and Inspect controls and their descendants. It does not intercept ordinary artwork/source links or change scrolling on the landing/collection. Real touch hold, cancellation and continued locomotion are regression-tested in Chromium; physical phone behavior still requires owner verification.
