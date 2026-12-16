# معماری فنی پروژه NooraGalary

> وضعیت سند: بازبینی‌شده پس از پیاده‌سازی Phase 4 و اصلاح مدیریت خطای Texture  
> آخرین بازبینی: 2026-12-16  
> شاخه مبنای اصلاح جاری: `fix/phase-4-texture-error-boundary` (مشتق از `main`)  
> وضعیت: تغییرات این شاخه در انتظار Build و تست دستی محلی هستند  
> مرجع محصول و معماری: `Virtual Art Gallery Project Context`

## 1. هدف و محدوده

NooraGalary یک گالری هنری سه‌بعدی تحت وب است. تجربه اصلی محصول بر حرکت بازدیدکننده با دید اول‌شخص (`First Person`)، مشاهده آثار و تعامل با اطلاعات آن‌ها متمرکز است.

این سند بین وضعیت پیاده‌سازی‌شده، معماری هدف و قابلیت‌های برنامه‌ریزی‌شده تمایز قائل می‌شود. وجود یک پوشه یا ثبت یک فناوری در برنامه، به معنی پیاده‌سازی قابلیت آن نیست.

## 2. وضعیت Repository

آخرین وضعیت بررسی‌شده در GitHub:

- `main` شامل ادغام Phase 4 در Commit `7989353` و به‌روزرسانی مستندات در Commit `93cbade` است.
- شاخه جاری `fix/phase-4-texture-error-boundary` از `main` ساخته شده است.
- این شاخه Error Boundary مستقل برای هر تصویر Artwork و همگام‌سازی مستندات را اضافه می‌کند.
- تغییرات شاخه جاری هنوز در محیط محلی کاربر Build و تست نشده‌اند.

Working Tree محلی کاربر از طریق GitHub قابل مشاهده نیست؛ بنابراین وضعیت فایل‌های محلی و نتایج تست این شاخه باید توسط کاربر بررسی شوند.

### 2.1 ساختار مرتبط با پیاده‌سازی فعلی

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
    ├── package-lock.json
    └── src/
        ├── app/
        │   ├── App.tsx
        │   └── App.css
        ├── controllers/
        │   └── first-person/
        │       ├── FirstPersonController.tsx
        │       └── hooks/
        │           ├── useArtworkRaycast.ts
        │           ├── useFirstPersonInput.ts
        │           └── usePointerLock.ts
        ├── features/
        │   └── artworks/
        │       ├── components/ArtworkInfoPanel.tsx
        │       ├── data/mockArtworks.ts
        │       ├── hooks/useArtworkSelection.ts
        │       ├── types/artwork.types.ts
        │       └── utils/artworkPlacement.ts
        ├── scenes/
        │   ├── GalleryCanvas.tsx
        │   ├── GalleryScene.tsx
        │   ├── physics/
        │   └── objects/
        │       ├── FoundationObjects.tsx
        │       ├── GalleryRoom.tsx
        │       └── artworks/
        │           ├── ArtworkErrorBoundary.tsx
        │           ├── ArtworkFrame.tsx
        │           ├── ArtworkImage.tsx
        │           └── GalleryArtworks.tsx
        ├── index.css
        └── main.tsx
```

این فهرست، ساختار مرتبط با بخش‌های اجرایی بررسی‌شده است و فهرست کامل همه فایل‌های Repository نیست. مسیرهای `controllers`، `features` و `scenes` در این ساختار اکنون شامل پیاده‌سازی کنترلر و سیستم Artwork هستند؛ سایر پوشه‌های پایه لزوماً به معنی وجود قابلیت اجرایی در همه بخش‌ها نیستند.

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
- ترکیب `GalleryArtworks` برای رندر آثار؛ هر `ArtworkFrame` زیرشاخه تصویر خود را در Error Boundary مستقل نگه می‌دارد.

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
- Collider دیوار ورودی باید از سه بخش واقعی دیوار جلو پیروی کند تا بازشوی مرکزی مسدود نشود.
- سقف نیز در صورت نیاز به‌عنوان مرز ثابت تعریف می‌شود؛ اما نباید ارتفاع حرکت دوربین را به‌صورت ناخواسته محدود کند.

### 6.3 سازگاری Rapier

در بررسی مستندات رسمی، نسخه `@react-three/rapier@2.2.0` با React 19 و React Three Fiber 9 سازگار اعلام شده است. محدوده‌های Peer Dependency منتشرشده نیز با نسخه‌های فعلی پروژه تطبیق دارند:

- `@react-three/fiber ^9.0.4`
- `react ^19`
- `three >=0.159.0`

نسخه‌های پروژه (`@react-three/fiber@9.8.2`، `react@19.3.1` و `three@0.187.0`) در این محدوده‌ها قرار دارند. `@react-three/rapier@2.2.0` در پروژه نصب و در کنترلر استفاده شده است. Build و تست محلی شاخه `fix/phase-4-texture-error-boundary` هنوز باید اجرا شوند.

مستندات مرجع: [@react-three/rapier](https://pmndrs.github.io/react-three-rapier/) و [React Three Fiber](https://r3f.docs.pmnd.rs/getting-started/introduction).

## 7. فناوری‌های برنامه‌ریزی‌شده دیگر

| فناوری | کاربرد برنامه‌ریزی‌شده | وضعیت |
|---|---|---|
| `@react-three/drei` | ابزارها و کامپوننت‌های کمکی سه‌بعدی | نصب نشده |
| Tailwind CSS | استایل‌دهی رابط کاربری | نصب/استفاده تأیید نشده |
| React Router | مدیریت مسیرها، در صورت نیاز | نصب/استفاده تأیید نشده |
| Blender | مدل‌سازی محیط و Assetها | ابزار تولید Asset در آینده |
| glTF / GLB | فرمت تبادل و بارگذاری مدل‌های سه‌بعدی | هنوز در برنامه بارگذاری نشده |

### 7.1 Backend آینده

Backend پس از تثبیت هسته Frontend و مطابق نقشه راه توسعه خواهد یافت:

- Python
- Django
- Django REST Framework
- PostgreSQL
- Object Storage برای تصاویر و فایل‌های حجیم

پیاده‌سازی Backend در Phase 2 یا Phase 3 انجام نشده است.

## 8. ارتباط UI با محیط سه‌بعدی

در معماری هدف، محیط سه‌بعدی در محدوده‌ای مشخص مانند `GalleryCanvas` میزبانی می‌شود. UI وضعیت‌های سطح محصول را مدیریت می‌کند و Scene مسئول رندر محیط و تعاملات سه‌بعدی است.

سیستم Artwork، Raycasting، پنل اطلاعات و چرخه توقف/ازسرگیری کنترلر در Phase 4 پیاده‌سازی شده‌اند. در شاخه سخت‌سازی جاری، خطای بارگذاری Texture نیز در مرز هر Artwork مهار می‌شود. Landing Page، منوها و UX عمومی‌تر همچنان در Phase 5 قرار دارند.

## 9. هشدارهای شناخته‌شده

در مراحل قبلی دو پیام غیرمسدودکننده گزارش شد:

1. هشدار Deprecation مربوط به `THREE.Clock` در فایل توزیع‌شده `@react-three/fiber@9.8.2`. در کدهای Scene پروژه استفاده مستقیمی از آن پیدا نشد.
2. هشدار WebGL مرورگر: `drawElementsInstanced: Drawing to a destination rect smaller than the viewport rect.`

طبق بررسی دستی کاربر، صحنه، Refresh و Resize درست کار می‌کردند. علت داخلی هشدار WebGL به‌طور قطعی مشخص نشده است. هیچ فایل داخل `node_modules` به‌صورت دستی تغییر داده نشده است.

## 10. Build و اندازه Bundle

Build تولیدی Phase 2 موفق گزارش شده است. Vite هشدار داده که یکی از Chunkهای JavaScript پس از Minification بیش از `500 kB` است. اندازه Chunk اصلی گزارش‌شده حدود `1,139.97 kB` و اندازه Gzip آن حدود `311.05 kB` بوده است.

این هشدار مانع Build نبوده است. بررسی Code Splitting، Dynamic Import و راهبرد بارگذاری وابستگی‌های سه‌بعدی در Phase 8 پیگیری می‌شود، مگر اینکه در مراحل توسعه مشکل عملی ایجاد کند.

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

### Known Issue

Mouse Look does not work correctly while WASD movement is active.
The user explicitly deferred investigation and resolution to the final maintenance pass. This remains an open known issue; it is not considered fixed or fully accepted.

<!-- END_PHASE_3_ARCHITECTURE -->


<!-- PHASE_4_ARCHITECTURE -->

## Phase 4 — Artwork System (Implemented)

### Architectural Boundaries

- Artwork domain data and mock records live outside the 3D rendering components.
- Scene components receive typed artwork data and are responsible for rendering frames and image surfaces.
- Artwork selection state is owned by the feature layer; the 3D scene reports an `artworkId`.
- The information panel consumes selected artwork data and does not depend on Three.js object instances.
- Each image-loading subtree has its own React Error Boundary inside the R3F Canvas context.
- The existing gallery room geometry and physics colliders remain unchanged.

### Implemented File Structure

```text
features/artworks/
  data/mockArtworks.ts
  components/ArtworkInfoPanel.tsx
  hooks/useArtworkSelection.ts
  types/artwork.types.ts
  utils/artworkPlacement.ts
scenes/objects/artworks/
  ArtworkErrorBoundary.tsx
  ArtworkFrame.tsx
  ArtworkImage.tsx
  GalleryArtworks.tsx
controllers/first-person/hooks/
  useArtworkRaycast.ts
```

### Artwork Data Contract

The domain model includes:
- `id`, `title`, `description`, `artistName`, and `imageUrl`.
- Optional metadata such as `year`, `medium`, and `dimensions`.
- Placement data: `roomId`, `position`, `rotation`, and `scale`.

### Rendering and Failure Isolation

- `ArtworkFrame.tsx` renders frame geometry independently of the image subtree.
- `ArtworkImage.tsx` loads image textures with `TextureLoader`, sets the texture color space to sRGB, and disposes its cloned texture on unmount.
- `Suspense` renders a temporary placeholder while the texture is loading.
- `ArtworkErrorBoundary.tsx` catches a rejected texture load/render error for that artwork and renders a local placeholder plane.
- The Error Boundary wraps the Suspense subtree and is instantiated per `ArtworkFrame`; one failed image therefore does not replace the entire gallery scene.
- No additional runtime dependency is required.

### Selection and Controller Lifecycle

- Center-screen raycasting selects the nearest valid artwork within the configured interaction distance.
- The visitor presses `E` to select the currently targeted artwork.
- Opening the information panel disables movement and exits Pointer Lock.
- Resuming the visit requests Pointer Lock directly from the user's click handler.

### Scope

The artwork system and its interaction lifecycle are implemented. General site navigation, landing page, loading experience, and broader UX polish remain in Phase 5.

<!-- END_PHASE_4_ARCHITECTURE -->


## 13. Phase 4 — Artwork System (Implementation Snapshot)

### Domain and Mock Data

- `features/artworks/types/artwork.types.ts` defines `Artwork`, `ArtworkPlacement`, and a tuple-based 3D vector contract.
- `features/artworks/data/mockArtworks.ts` provides six sample records for the `main-gallery` room.
- `features/artworks/utils/artworkPlacement.ts` filters records by room ID.
- The model includes ID, title, description, artist, image URL, optional metadata, room ID, position, rotation, and scale.

### Rendering

- `scenes/objects/artworks/ArtworkFrame.tsx` renders the frame and derives image dimensions from the loaded image aspect ratio.
- `ArtworkImage.tsx` loads image textures with `TextureLoader` and sets the texture color space to sRGB.
- `ArtworkErrorBoundary.tsx` catches a failed image subtree per artwork; its fallback plane preserves the frame and sibling artworks.
- `Suspense` remains responsible for the temporary loading placeholder; it is not used as an error handler.
- `GalleryArtworks.tsx` composes the artwork instances in the scene.
- No additional runtime dependency was introduced.

### Selection and UI State

- `controllers/first-person/hooks/useArtworkRaycast.ts` casts from the camera center while Pointer Lock is active, ignores non-artwork geometry, and limits selection distance to six scene units.
- The visitor presses `E` to select the currently targeted artwork.
- `features/artworks/hooks/useArtworkSelection.ts` owns selected artwork ID state.
- `ArtworkInfoPanel.tsx` displays the selected artwork metadata and has an image error fallback.
- The scene communicates an artwork ID to the application layer; UI components do not consume Three.js objects.

### Controller Pause and Resume

- Selecting an artwork disables the controller and exits Pointer Lock through the existing controller lifecycle.
- Closing the panel invokes the registered resume request synchronously from the close-button click handler, then clears the selection and re-enables the controller.
- No intermediate Resume overlay is used in the current flow; the close-button action itself is the user gesture for requesting Pointer Lock.
- Pointer Lock state is reported back to the application through the controller callback.

### Verification Status

The base Phase 4 implementation was merged into `main` and its normal artwork interactions were reported as manually tested by the user. The per-artwork Error Boundary in `fix/phase-4-texture-error-boundary` is a follow-up hardening change. Build, lint, format, and the deliberate broken-image regression test for this branch are still pending local execution. The known Phase 3 Mouse Look issue remains deferred to the final maintenance pass.
