# وضعیت پیشرفت پروژه NooraGalary

> آخرین به‌روزرسانی: 2026-12-23
> آخرین Snapshot بررسی‌شده: شاخه Stabilization شامل اصلاحات CC-06، CC-05 و CC-04 (جزئیات بخش 10)
> شاخه مبنای این گزارش: `fix/stabilization-before-phase-5`
> وضعیت: Phase 4 تکمیل، تست و توسط کاربر پذیرفته شده و در `main` ادغام شده است؛ اصلاحات پایدارسازی بعدی در شاخه فعلی ثبت شده‌اند.
> فاز جاری: Stabilization پیش از Phase 5 — در انتظار پذیرش دستی


## 1. خلاصه وضعیت

| مورد | وضعیت | شواهد |
|---|---|---|
| نیازمندی‌ها و محدوده MVP | تکمیل | Project Context بررسی شده |
| پروژه React + Vite + TypeScript | تکمیل | ساختار Frontend در GitHub |
| نصب Three.js | تکمیل | `three@0.187.0` در package.json |
| نصب React Three Fiber | تکمیل | `@react-three/fiber@9.8.2` در package.json |
| `GalleryCanvas` | تکمیل | `frontend/src/scenes/GalleryCanvas.tsx` |
| `GalleryScene` | تکمیل | `frontend/src/scenes/GalleryScene.tsx` |
| Geometryهای آزمایشی Phase 1 | تکمیل | `FoundationObjects.tsx` |
| اتاق اول گالری | تکمیل و پذیرفته‌شده | `GalleryRoom.tsx` |
| کف، سقف، دیوارها و ورودی | تکمیل | هندسه اتاق با ورودی مرکزی |
| نورپردازی اولیه اتاق | تکمیل | نورهای تعریف‌شده در `GalleryScene` |
| نقطه شروع دوربین | تکمیل | موقعیت `[0, 1.6, -5.5]` و چرخش `[0, Math.PI, 0]` |
| Build مربوط به Phase 2 | موفق طبق گزارش کاربر | `npm run build` |
| Lint مربوط به Phase 2 | موفق طبق گزارش کاربر | `npm run lint` |
| Format Check مربوط به Phase 2 | موفق طبق گزارش کاربر | `npm run format:check` پس از Format |
| اجرای Development Server | موفق طبق گزارش کاربر | `npm run dev` و آدرس محلی Vite |
| بررسی بصری اتاق | تأییدشده توسط کاربر | تصویر مرورگر بررسی و ظاهر اتاق پذیرفته شد |
| Commit و Push فاز 2 | انجام‌شده | `122daaa` روی شاخه `main` |
| First Person Controller | پیاده‌سازی‌شده؛ پذیرش مشروط | کدهای کنترلر در Commit `f2843d3` بررسی شده‌اند |
| Rapier | نصب و استفاده شده | `@react-three/rapier@2.2.0` در ساختار فعلی پروژه |

## 2. نسخه‌های گزارش‌شده محیط توسعه

| ابزار | نسخه |
|---|---|
| Node.js | `26.14.0` |
| npm | `11.21.3` |
| React | `19.3.1` |
| React DOM | `19.3.1` |
| TypeScript | `6.0.3` |
| Vite | `8.4.1` |
| Three.js | `0.187.0` |
| React Three Fiber | `9.8.2` |

این نسخه‌ها بر اساس خروجی‌های ارائه‌شده توسط کاربر ثبت شده‌اند و ممکن است در آینده تغییر کنند.

## 3. شواهد اجرای Phase 2

کاربر اجرای دستورهای زیر را از پوشه `frontend` گزارش کرده است:

```bash
npm run format
npm run format:check
npm run lint
npm run build
npm run dev
```

نتایج گزارش‌شده:
- Format Check موفق بود.
- Lint موفق بود.
- Build موفق بود.
- Development Server اجرا شد و آدرس محلی Vite را نمایش داد.
- بررسی دستی مرورگر انجام شد و کاربر اتاق را از نظر بصری پذیرفت.

### 3.1 Build و Bundle

Build موفق بود، اما Vite هشدار Chunk بزرگ‌تر از `500 kB` گزارش کرد. اندازه Chunk اصلی گزارش‌شده حدود `1,139.97 kB` و اندازه Gzip حدود `311.05 kB` بود. این هشدار مانع Build نشد و بهینه‌سازی آن به Phase 8 موکول شده است.

### 3.2 هشدارهای Console

در مراحل قبلی این موارد ثبت شده‌اند:

- Deprecation مربوط به `THREE.Clock` در کد توزیع‌شده `@react-three/fiber@9.8.2`.
- هشدار WebGL با متن `Drawing to a destination rect smaller than the viewport rect`.

کاربر نمایش صحنه و اتاق، Refresh و Resize را بدون اختلال قابل مشاهده گزارش کرده است. علت داخلی هشدار WebGL به‌طور قطعی مشخص نشده است. هیچ تغییری به‌صورت دستی در `node_modules` اعمال نشده است.

## 4. وضعیت GitHub

Commit پیاده‌سازی Phase 2:

```text
122daaa200251508cba897b3e5a5cb1f0a922d3f
feat(gallery): implement first gallery room
```

پس از آن، مستندات وضعیت Phase 2 و طرح Phase 3 نیز در شاخه `main` همگام شدند.

فایل‌های اصلی بررسی‌شده:
- `frontend/src/scenes/GalleryCanvas.tsx`
- `frontend/src/scenes/GalleryScene.tsx`
- `frontend/src/scenes/objects/GalleryRoom.tsx`
- `frontend/package.json`

این گزارش وضعیت شاخه GitHub را ثبت می‌کند. Working Tree محلی کاربر از طریق این بررسی قابل مشاهده نیست.

## 5. وضعیت Phase 3 — First Person Controller

### 5.1 پیاده‌سازی موجود در Repository

نسخه مبنای Phase 3 در شاخه `main` با Commit `f2843d3` بررسی شده است. اجزای زیر در Repository موجودند:

- `GalleryPhysics.tsx` برای راه‌اندازی Physics با Rapier.
- `GalleryRoomColliders.tsx` برای Colliderهای ثابت اتاق.
- `FirstPersonController.tsx` برای کنترلر بازدیدکننده.
- `useFirstPersonInput.ts` برای ورودی‌های WASD و پاک‌سازی وضعیت ورودی.
- `usePointerLock.ts` برای چرخه Pointer Lock.
- `movement.ts` برای محاسبه جهت و بردار حرکت.
- `constants.ts` و `types.ts` برای تنظیمات و قراردادهای کنترلر.

### 5.2 بررسی رفتار و وضعیت ایراد شناخته‌شده

بر اساس تست‌های دستی‌ای که کاربر پیش‌تر گزارش کرده است:

- حرکت WASD و نرمال‌سازی حرکت مورب بررسی شده‌اند.
- برخورد با کف، سقف، دیوارهای جانبی، دیوار عقب و گوشه‌ها بررسی شده است.
- بازماندن مسیر ورودی مرکزی بررسی شده است.
- خروج از Pointer Lock و پاک‌سازی ورودی‌ها پس از از دست‌رفتن Focus بررسی شده‌اند.
- محدودیت Pitch در بازه تقریبی ±۸۵ درجه بررسی شده است.

**ایراد باز:** رفتار Mouse Look هنگام حرکت WASD هنوز به‌درستی کار نمی‌کند. کاربر تصمیم گرفته است بررسی و رفع این ایراد به انتهای پروژه موکول شود. این تصمیم به معنی رفع‌شدن ایراد نیست؛ مورد باید در فهرست Known Issues باقی بماند و پیش از انتشار نهایی دوباره بررسی شود.

### 5.3 بررسی ایستای کد

کدهای فعلی از نظر ساختار ماژولار و جداسازی Input، Pointer Lock، Movement و Physics بررسی شده‌اند. در بازبینی ایستا، علت قطعی برای ایراد Mouse Look مشخص نشد؛ بنابراین هیچ اصلاح حدسی اعمال نشده است.

### 5.4 وضعیت ابزارهای کنترل کیفیت

اسکریپت‌های `build`، `lint` و `format:check` در `frontend/package.json` وجود دارند. اجرای آن‌ها روی شاخه Phase 4 در این محیط انجام نشده است؛ بنابراین نتیجه آن‌ها **نامشخص/در انتظار اجرای محلی** است. در زمان آن Snapshot اسکریپت تست خودکار مستقلی تعریف نشده بود؛ وضعیت جدید در بخش CC-06 ثبت شده است.

## 6. تصمیم برای ادامه به Phase 4

با تصمیم صریح کاربر، ایراد Mouse Look به انتهای پروژه منتقل شده و مانع شروع سیستم آثار هنری نیست. Phase 3 از نظر قابلیت‌های پیاده‌سازی‌شده برای ادامه مسیر **مشروطاً پذیرفته‌شده** تلقی می‌شود؛ با این قید که ایراد Mouse Look در Known Issues باقی می‌ماند و معیار نگاه با موس هنوز تأیید نهایی نشده است.

این استثنا فقط برای ادامه توسعه Phase 4 است و نباید در گزارش‌ها به‌عنوان رفع کامل یا قبولی بدون محدودیت Phase 3 تعبیر شود.

## 7. وضعیت فازها

| فاز | عنوان | وضعیت |
|---|---|---|
| Phase 0 | Discovery & Setup | تکمیل‌شده |
| Phase 1 | 3D Foundation | تکمیل‌شده |
| Phase 2 | First Gallery Room | تکمیل‌شده و Commit شده |
| Phase 3 | First Person Controller | پیاده‌سازی‌شده؛ پذیرش مشروط با Mouse Look به‌عنوان Known Issue |
| Phase 4 | Artwork System | تکمیل‌شده، تست‌شده، پذیرفته‌شده و ادغام‌شده در `main` |
| Phase 5 | UI & User Experience | شروع نشده |
| Phase 6 | Multi-Room Architecture | شروع نشده |
| Phase 7 | Backend Integration | شروع نشده |
| Phase 8 | Optimization & Release | شروع نشده |

## 8. وضعیت پیاده‌سازی Phase 4

### 8.1 فایل‌های ایجادشده

- `features/artworks/types/artwork.types.ts`: مدل Artwork و Placement.
- `features/artworks/data/mockArtworks.ts`: شش رکورد Mock برای سالن اصلی.
- `features/artworks/utils/artworkPlacement.ts`: فیلترکردن آثار بر اساس Room ID.
- `features/artworks/hooks/useArtworkSelection.ts`: وضعیت انتخاب اثر.
- `features/artworks/components/ArtworkInfoPanel.tsx`: پنل اطلاعات اثر.
- `scenes/objects/artworks/ArtworkFrame.tsx`: قاب و اندازه‌گذاری متناسب با نسبت تصویر.
- `scenes/objects/artworks/ArtworkImage.tsx`: بارگذاری Texture و مدیریت خطای بارگذاری.
- `scenes/objects/artworks/GalleryArtworks.tsx`: ترکیب آثار در Scene.
- `controllers/first-person/hooks/useArtworkRaycast.ts`: Raycast از مرکز دید و انتخاب با کلید E.

### 8.2 اتصال اجزا

- آثار Mock در `GalleryScene` بر اساس Room ID فیلتر و رندر می‌شوند.
- انتخاب اثر از طریق Raycast مرکز دوربین و کلید `E` انجام می‌شود.
- هنگام انتخاب اثر، کنترلر غیرفعال و Pointer Lock آزاد می‌شود.
- با بستن پنل اطلاعات، درخواست Pointer Lock مستقیماً از رویداد کلیک انجام می‌شود و کاربر به گالری بازمی‌گردد.
- Overlay میانی ادامه بازدید از جریان فعلی حذف شده است.
- هیچ Dependency جدیدی اضافه نشده و هندسه اتاق و Colliderها تغییر نکرده‌اند.

### 8.3 اصلاحات انجام‌شده

- رفع مشکل Texture با Clone کردن Texture کش‌شده، بدون تغییر دادن Loader Cache.
- اصلاح جریان بستن پنل و بازگشت مستقیم به گالری.
- حذف وابستگی‌های غیرضروری مربوط به نمایش خطای Pointer Lock.

### 8.4 وضعیت بررسی و تست

کاربر اجرای موفق موارد زیر را در محیط محلی گزارش کرده است:

- `npm run format:check` — موفق.
- `npm run lint` — موفق.
- `npm run build` — موفق.
- تست دستی مرورگر — موفق؛ نمایش تصاویر آثار، انتخاب با کلید `E`، نمایش پنل اطلاعات اثر صحیح، توقف کنترلر هنگام بازبودن پنل، بستن پنل و بازگشت مستقیم به گالری، ازسرگیری کنترل و Pointer Lock و رفتار Escape بررسی و تأیید شده‌اند.

در زمان پذیرش Phase 4 اسکریپت تست خودکار مستقل در `package.json` تعریف نشده بود؛ بنابراین پذیرش این فاز بر اساس بررسی‌های خودکار موجود و تست دستی گزارش‌شده توسط کاربر انجام شده است.

### 8.5 نتیجه پذیرش

- [x] نمایش تصاویر آثار در صحنه سه‌بعدی.
- [x] بررسی بارگذاری تصاویر شش اثر.
- [x] انتخاب اثر با کلید `E`.
- [x] نمایش اطلاعات اثر انتخاب‌شده.
- [x] بازگشت مستقیم به گالری با بستن پنل.
- [x] ازسرگیری کنترلر و Pointer Lock.
- [x] بررسی رفتار کلید Escape.
- [x] اجرای `npm run format:check`.
- [x] اجرای `npm run lint`.
- [x] اجرای `npm run build`.
- [x] تأیید نهایی کاربر.

### 8.6 Known Issues

- مشکل Mouse Look طبق تصمیم قبلی کاربر تا مرحله پایانی پروژه به تعویق افتاده است. این مورد مربوط به Phase 3 است و در این فاز رفع نشده است.

### 8.7 ادغام در main

Phase 4 پس از تأیید کاربر با موفقیت در شاخه `main` ادغام و به ریموت Push شده است.

```text
7989353 merge: complete phase 4 artwork system
d2f2348 feat: complete artwork system
```

وضعیت نهایی Git طبق خروجی کاربر:
- شاخه محلی `main` با `origin/main` همگام است.
- Working Tree تمیز است.
- تاریخچه شاخه Feature با Merge از نوع `--no-ff` حفظ شده است.

### 8.8 گام بعدی

پس از پذیرش دستی Stabilization و تأیید کاربر، شروع Phase 5 — UI & User Experience.

## 9. قاعده ادامه کار

شروع هر فاز نیازمند طرح فنی و تأیید صریح کاربر است. موفقیت تست‌ها فقط بر اساس اجرای واقعی و شواهد ثبت می‌شود.

## 10. اصلاحات پایدارسازی پس از Phase 4

این اصلاحات پس از پذیرش و ادغام Phase 4 انجام شده‌اند و در شاخه `fix/stabilization-before-phase-5` ثبت شده‌اند.

### 10.1 CC-01 — جداسازی خطای بارگذاری/رندر تصویر هر Artwork

**فایل‌ها:**
- `frontend/src/scenes/objects/artworks/ArtworkErrorBoundary.tsx`
- `frontend/src/scenes/objects/artworks/ArtworkFrame.tsx`

**تغییر:** برای هر Artwork یک `ArtworkErrorBoundary` مستقل در اطراف بخش تصویر قرار گرفته و درون آن `Suspense` و fallbackهای محلی استفاده شده‌اند. در صورت بروز خطای React در رندر تصویر، همان اثر fallback خود را نشان می‌دهد و خطا به کل Scene سرایت نمی‌کند. خطا همراه شناسه اثر و component stack در Console ثبت می‌شود.

**نتیجه تست دستی گزارش‌شده توسط کاربر:** با قرار دادن URL نامعتبر برای یک تصویر، فقط تصویر همان Artwork شکست خورد؛ سایر آثار و جریان انتخاب/نمایش اطلاعات اثر همچنان کار کردند. سپس URL اصلی تصویر بازگردانده شد.

**محدوده تضمین:** Error Boundary خطاهای زمان رندر React را ایزوله می‌کند؛ این توضیح به معنی تضمین مدیریت همه انواع خطاهای شبکه یا مرورگر نیست.

### 10.2 CC-03 — جلوگیری از خروج از ورودی گالری

**فایل:** `frontend/src/scenes/objects/GalleryRoomColliders.tsx`

**تغییر:** یک `CuboidCollider` نامرئی در مرکز بازشوی ورودی اضافه شد:

```tsx
<CuboidCollider position={[0, 1.4, 8]} args={[1.2, 1.4, 0.1]} />
```

**نتیجه تست دستی گزارش‌شده توسط کاربر:** مانع از خروج بازدیدکننده از سالن از طریق ورودی شد.

**محدودیت طراحی:** این Collider مانع فیزیکی دوطرفه است؛ بنابراین هم ورود و هم خروج از همان بازشو را مسدود می‌کند. اگر در آینده ورود از بیرون لازم باشد، باید راهکار Collision بازطراحی شود.

### 10.3 وضعیت کنترل کیفیت پس از اصلاحات

- Phase 4: اجرای موفق Build، Lint و Format Check و تست دستی طبق گزارش قبلی کاربر؛ تأیید نهایی ثبت‌شده است.
- CC-01: تست دستی شکست یک تصویر و سالم‌ماندن سایر آثار توسط کاربر تأیید شده است.
- CC-03: تست دستی جلوگیری از خروج از ورودی توسط کاربر تأیید شده است.
- پس از آخرین تغییرات CC-01 و CC-03، اجرای مجدد Build، Lint و Format Check در این گزارش تأیید نشده است؛ نباید نتیجه قبلی Phase 4 به‌عنوان تست مجدد Snapshot پایدارسازی تعبیر شود.

### 10.4 وضعیت Git

کاربر گزارش کرده است که شاخه محلی با `origin/fix/stabilization-before-phase-5` همگام شده و Commitهای محلی را Push کرده است. Commit کد بررسی‌شده در این به‌روزرسانی `416bcab` است.

### 10.5 CC-06 — تست خودکار و Quality Gate

- وضعیت پیشین: پنج تست Native Node موجود بودند؛ نبود اجرای ثبت‌شده و پوشش ESLint برای فایل MTS، و پنج خطای صرفاً قالب‌بندی در کد موجود.
- تغییر: افزودن سه تست برای تغییر Yaw و جهت چهار کلید، استقلال جابه‌جایی از تقسیم فریم و حفظ ترتیب/عدم تغییر ورودی فیلتر آثار؛ پوشش ESLint برای تست‌های MTS و اصلاح قالب‌بندی بدون تغییر رفتار.
- محیط اجرای واقعی (2026-12-23): Node.js 24.24.0، npm 11.21.3.
- `npm ci`: موفق؛ `npm test`: 8/8 موفق؛ `npm run format:check`، `npm run lint` و `npm run build`: موفق.
- هشدار غیرمسدودکننده Vite درباره حجم Chunk (~3.4 MB) باقی است؛ به فاز بهینه‌سازی مربوط است.
- تست‌های واحد جایگزین تست یکپارچه مرورگر، Pointer Lock، WebGL و Collision نیستند.

### 10.6 CC-05 — Assetهای محلی آثار هنری

- علت: وابستگی به URLهای Unsplash و نبود شواهد مجوز یا تطابق عنوان/هنرمند با تصویر.
- شش اثر با داده واقعی کاتالوگ The Met و `isPublicDomain: true` جایگزین شدند. تصاویر کوچک Open Access با مجوز CC0 به WebP محلی تبدیل شده‌اند (بدون Crop یا Upscale). شناسه‌ها و جانمایی موجود حفظ شدند.
- مسیر فایل‌ها و شواهد مجوز هر اثر: `docs/artwork-assets.md`. نمایش تاریخ تقریبی از طریق `dateDisplay` حفظ می‌شود.
- بررسی خودکار مسیر و وجود فایل‌ها و Build انجام می‌شود؛ نمایش بصری، نسبت تصویر، Raycast و پنل در بررسی مرورگر نهایی بررسی خواهند شد.


### 10.7 CC-04 — همگام‌سازی دوربین با حرکت و Raycast

- نقص قطعی در کد: Position دوربین تنها پس از Tick فیزیک به‌روزرسانی می‌شد، در حالی که Rotation در هر Frame و بدون اولویت مشخص اعمال می‌شد. Raycaster نیز از matrixWorld استفاده می‌کند؛ در آزمایش مستقل Three.js بدون updateMatrixWorld، پس از تغییر Position و Yaw، Ray همچنان Origin و Direction قبلی را برگرداند.
- اصلاح: Physics با اولویت -2؛ اعمال Position از Eye Anchor متصل به Transform بصری Interpolated فیزیک و Rotation در اولویت -1؛ به‌روزرسانی صریح Matrix؛ Raycast در اولویت 0. محاسبه Yaw/Pitch به تابع کوچک قابل تست منتقل شد. منطق حرکت، سرعت، Gravity و Colliderها تغییر نکردند.
- تست واقعی: 12/12 تست Native Node موفق؛ Format Check، ESLint و Build موفق. نصب اولیه npm ci موفق بود. تست‌های جدید Clamp زاویه، به‌روزرسانی Ray بدون Renderer و همگامی حرکت/نگاه را بررسی می‌کنند.
- محدودیت: مرورگر ابری در اجرای WebGLRenderer خطای Error creating WebGL context داد؛ بنابراین بازتولید دقیق ایراد گزارش‌شده و تأیید دستی Mouse Look، نمایش شش اثر، Collision، Pointer Lock و پنل ممکن نبود. علت قطعی کل رفتار گزارش‌شده هنوز تأیید نشده و CC-04 در انتظار پذیرش مرورگر واقعی است.
- قبل از Merge یا شروع Phase 5، کاربر باید Mouse Look در حالت ایستاده و همراه W/A/S/D و حرکت مورب، Pitch، برخورد دیوار، Escape، شش اثر، انتخاب E و بستن پنل را تأیید کند.
