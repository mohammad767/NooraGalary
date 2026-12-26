# وضعیت پیشرفت پروژه NooraGalary

> آخرین به‌روزرسانی: 2026-12-26
> آخرین نسخه آنلاین با تأیید فنی: Frontend `63e32ae` در main (PR #17) و Backend `69f8d2a` (PR #15، 2026-12-23)؛ ورود کاربر در PR #14 پذیرفته شده بود.
> مبنای انتشار: `main`؛ اصلاحات بازبینی `fix/post-release-review` در PR #15 ادغام شدند.
> وضعیت: Phase 0 تا 8، Noora Studio و انتشار عمومی پذیرفته شده‌اند؛ برخی کارهای نگهداشت همچنان باز هستند.
> گام جاری، تحویل محلی [فاز ۹ و قواعد اجاره](development/phase-9-commercial-architecture.md) روی شاخهٔ مستقل است. ادغام و انتشار انجام نشده‌اند. F-05 تا F-07 جداگانه باقی مانده‌اند.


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
| First Person Controller | تکمیل و پذیرفته‌شده | اصلاح CC-04 در `8382966`، تست مستقل و تأیید محلی کاربر |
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

**ایراد تاریخی:** Mouse Look هنگام حرکت WASD در Phase 3 پذیرفته نشده بود؛ در CC-04 اصلاح شد و کاربر در 2026-12-23 عملکرد آن را روی نسخه نهایی تأیید کرد (بخش 10.7).

### 5.3 بررسی ایستای کد

در بازبینی اولیه کدهای کنترلر، علت قطعی رفتار گزارش‌شده مشخص نشد. اصلاح بعدی CC-04 مشکل قابل اثبات همگام‌سازی Position/Rotation و ماتریس دوربین را برطرف کرد؛ جزئیات در بخش 10.7 ثبت شده است.

### 5.4 وضعیت ابزارهای کنترل کیفیت

اسکریپت‌های `build`، `lint` و `format:check` در `frontend/package.json` وجود دارند. اجرای آن‌ها روی شاخه Phase 4 در این محیط انجام نشده است؛ بنابراین نتیجه آن‌ها **نامشخص/در انتظار اجرای محلی** است. در زمان آن Snapshot اسکریپت تست خودکار مستقلی تعریف نشده بود؛ وضعیت جدید در بخش CC-06 ثبت شده است.

## 6. تصمیم برای ادامه به Phase 4

در زمان شروع Phase 4، کاربر Phase 3 را با شرط پیگیری ایراد Mouse Look پذیرفت. این پذیرش مشروط، تصمیم تاریخی بود؛ اصلاح و پذیرش نهایی در مرحله Stabilization در بخش 10.7 ثبت شده است.

این استثنا فقط برای ادامه توسعه Phase 4 است و نباید در گزارش‌ها به‌عنوان رفع کامل یا قبولی بدون محدودیت Phase 3 تعبیر شود.

## 7. وضعیت فازها

| فاز | عنوان | وضعیت |
|---|---|---|
| Phase 0 | Discovery & Setup | تکمیل‌شده |
| Phase 1 | 3D Foundation | تکمیل‌شده |
| Phase 2 | First Gallery Room | تکمیل‌شده و Commit شده |
| Phase 3 | First Person Controller | تکمیل و پذیرفته‌شده پس از CC-04 |
| Phase 4 | Artwork System | تکمیل‌شده، تست‌شده، پذیرفته‌شده و ادغام‌شده در `main` |
| Stabilization | CC-01 تا CC-08 | تکمیل و ادغام در main؛ پذیرش محلی کاربر ثبت شد |
| Phase 5 | UI & User Experience | تکمیل‌شده؛ تست مستقل و تأیید محلی کاربر؛ PR #3 |
| Phase 6 | Multi-Room Architecture | تکمیل‌شده؛ تست مستقل و پذیرش کاربر؛ ادغام PR #4 |
| Phase 7 | Backend Integration | تکمیل؛ پذیرش کاربر و ادغام PR #5 در main |
| Phase 8 | Optimization & Release | Benchmark، 3D و Backend ادغام شدند؛ Release باقی مانده است |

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

- در زمان پذیرش Phase 4، Mouse Look به مرحله پایدارسازی موکول شده بود؛ وضعیت فعلی در بخش 10.7 ثبت شده است.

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

با پایان Stabilization، گام بعدی برنامه‌ریزی و شروع Phase 5 — UI & User Experience پس از تأیید طرح فنی آن است.

## 9. قاعده ادامه کار

شروع هر فاز نیازمند طرح فنی و تأیید صریح کاربر است. موفقیت تست‌ها فقط بر اساس اجرای واقعی و شواهد ثبت می‌شود.

## 10. اصلاحات پایدارسازی پس از Phase 4

این اصلاحات پس از پذیرش Phase 4 در شاخه `fix/stabilization-before-phase-5` انجام شدند و با [PR #1](https://github.com/mohammad767/NooraGalary/pull/1) به `main` ادغام شدند.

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
- اجرای مجدد کنترل کیفیت نسخه نهایی Stabilization (`8382966`) به‌صورت مستقل انجام شد: 12/12 تست، Format Check، Lint و Build موفق؛ جزئیات بخش 10.8.

### 10.4 وضعیت Git

نسخه نهایی `8382966` در [PR #1](https://github.com/mohammad767/NooraGalary/pull/1) با Merge Commit `1ea0132` در `main` ادغام شد. کاربر در 2026-12-23 همگام‌سازی main محلی با origin/main و Working Tree تمیز را گزارش کرد.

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
- 6/6 تصویر محلی در Chromium به‌صورت Texture در صحنه و در Production Preview با شبکه خارجی مسدودشده بارگذاری شدند. انتخاب E، پنل اثر و جداسازی خطای یک تصویر بررسی شدند؛ نمایش تصاویر در تست محلی کاربر نیز موفق بود.


### 10.7 CC-04 — همگام‌سازی دوربین با حرکت و Raycast

- نقص قطعی در کد: Position دوربین تنها پس از Tick فیزیک به‌روزرسانی می‌شد، در حالی که Rotation در هر Frame و بدون اولویت مشخص اعمال می‌شد. Raycaster نیز از matrixWorld استفاده می‌کند؛ در آزمایش مستقل Three.js بدون updateMatrixWorld، پس از تغییر Position و Yaw، Ray همچنان Origin و Direction قبلی را برگرداند.
- اصلاح: Physics با اولویت -2؛ اعمال Position از Eye Anchor متصل به Transform بصری Interpolated فیزیک و Rotation در اولویت -1؛ به‌روزرسانی صریح Matrix؛ Raycast در اولویت 0. محاسبه Yaw/Pitch به تابع کوچک قابل تست منتقل شد. منطق حرکت، سرعت، Gravity و Colliderها تغییر نکردند.
- تست واقعی: 12/12 تست Native Node موفق؛ Format Check، ESLint و Build موفق. نصب اولیه npm ci موفق بود. تست‌های جدید Clamp زاویه، به‌روزرسانی Ray بدون Renderer و همگامی حرکت/نگاه را بررسی می‌کنند.
- بررسی اولیه در محیطی بدون WebGL موفق به بازتولید مستقیم نشد. سپس در Chromium headless با WebGL/SwiftShader، Pointer Lock واقعی، ورودی صفحه‌کلید و رویدادهای نسبی شبیه‌سازی‌شده موس، حرکت و چرخش هم‌زمان و Raycast تأیید شدند.
- پس از Merge، کاربر روی `main` محلی بررسی حرکت هم‌زمان WASD و موس، شش تابلو، انتخاب E و بستن پنل و جلوگیری از خروج از ورودی را انجام داد و گزارش کرد همه موارد درست هستند. CC-04 از نظر معیار پذیرش بسته شد؛ علت قطعی تمام رفتار اولیه تنها از این تست‌ها استنتاج نمی‌شود.

### 10.8 — پذیرش نهایی و CI

- Snapshot تست‌شده: `8382966`؛ Merge: `1ea0132` ([PR #1](https://github.com/mohammad767/NooraGalary/pull/1)).
- اجرای مستقل در Node.js 24.24.0: `npm ci`، 12/12 تست، Format Check، Lint و Build موفق؛ در گزارش تاریخی، 18 بررسی یک‌باره Chromium/WebGL نیز موفق گزارش شده‌اند (آزمون خارج از CI آن زمان و بدون اسکریپت ثبت‌شده در آن شاخه). در Production Preview با قطع عمدی یک تصویر، پنج تصویر دیگر و تعامل گالری برقرار ماندند.
- تأیید دستی کاربر روی main محلی: 2026-12-23، همه موارد بررسی‌شده درست بودند.
- Workflow: `.github/workflows/frontend-ci.yml`؛ هر Push و Pull Request با Node.js 26، نصب قفل‌شده وابستگی‌ها، تست، Format Check، Lint و Build را اجرا می‌کند. [اجرای اولیه CI](https://github.com/mohammad767/NooraGalary/actions/runs/51258488666) موفق بوده است؛ در آن زمان اجراهای مرورگری جداگانه بودند؛ CI فعلی آزمون Playwright موتور را نیز دارد.
- هشدار غیرمسدودکننده حجم Bundle و Deprecationهای کتابخانه‌ها برای بهینه‌سازی بعدی ثبت شده‌اند.
- وضعیت نهایی: Stabilization پذیرفته و بسته شد؛ Phase 5 پس از این مرحله به دستور کاربر در شاخه جداگانه شروع شد؛ بخش 11 وضعیت آن را ثبت می‌کند.

## 11. وضعیت Phase 5 — UI & User Experience

- شاخه: `feature/phase-5-ui-ux` از main با Commit پایه `54a03dd`.
- Landing Page با زبان بصری گرم و مینیمال گالری، ورود به بازدید و مجموعه قابل مرور ساخته شد. در این فاز هیچ وابستگی جدید یا تغییر مغایر قرارداد Backend ایجاد نشده است.
- Lifecycle بازدید با reducer مشخص است: ورود → Loading → Ready → Exploring → Pause یا Inspect → Resume یا Exit. حرکت فقط در Exploring فعال است. Loading قابل لغو، خطاهای Pointer Lock، WebGL و تصاویر قابل بازیابی‌اند.
- Collection واکنش‌گرا با جستجو و Empty State، پنل اطلاعات دسترس‌پذیر و منبع آثار؛ در موبایل و دستگاه بدون WebGL قابل استفاده است.
- کنترل‌ها، Raycast و Colliderهای پایدارسازی حفظ شده‌اند؛ صحنه سه‌بعدی صرفاً هنگام درخواست بازدید بارگذاری می‌شود.
- اعتبارسنجی مستقل: 19/19 تست واحد، Format Check، Lint و Build موفق؛ 37 بررسی مرورگر شامل مسیرهای خطا، دسکتاپ/موبایل، کنترل حرکت/پنل و Collider موفق. چک‌لیست و محدودیت‌ها: `docs/development/phase-5-validation.md`.
- پذیرش: کاربر در 2026-12-23 بعد از بررسی نسخه محلی، ظاهر و عملکرد Phase 5 را تأیید و دستور ادغام داد. CI شاخه و PR #3 نیز موفق بودند. Phase 5 در Merge Commit `d3947d8` ادغام شد؛ Phase 6 به دستور کاربر روی شاخه مستقل شروع شد.

## 12. Phase 6 — Multi-Room Architecture

- شاخه: `feature/phase-6-multi-room` از main در `d3947d8`.
- مدل Gallery/Room/Passage، سه سالن با ابعاد، شناسه، رنگ و موقعیت مستقل، راهروی هم‌سطح و راه‌پله ۱۲ پله‌ای به سالن سوم در ارتفاع +2.4. هندسه و Colliderهای ثابت از یک منبع تولید می‌شوند؛ کف پیوسته و دو دیوار انتهایی بسته‌اند.
- تنها یک Controller و Physics World در کل بازدید حفظ می‌شود. تشخیص موقعیت بعد از همگام‌سازی دوربین و قبل از Raycast است؛ HUD نام سالن/راهرو و تعداد آثار مشاهده‌شده را نمایش می‌دهد، و جابه‌جایی بازدیدکننده را ریست نمی‌کند.
- پس از بازخورد کاربر، سیاه بودن قاب در 3D پیش از Inspect بازتولید شد و با ایجاد Material مستقل مپ‌شده و needsUpdate روی Texture رفع شد. شش اثر CC0 جدید اضافه شدند: ۱۲ اثر (۴ در هر سالن) با مختصات محلی، منبع و فیلتر سالن.
- بارگذاری اولیه فقط ۸ اثر سالن شروع و همسایه؛ در سالن میانی هر ۱۲ اثر، و در سالن انتهایی ۸ اثر. منابع تصاویر سالن دور با dispose شدن Textureها آزاد می‌شوند؛ هندسه ثابت حذف نمی‌شود. بازگشت به سالن قبلی Texture جدید بارگذاری می‌کند؛ خطای تصویر محلی و غیرمسدودکننده است.
- اعتبارسنجی نسخه اصلاح‌شده: 29/29 تست واحد، Format، Lint و Build موفق. در Chromium/WebGL نمایش واقعی هر ۱۲ تابلو قبل از Inspect، صعود و نزول پله‌ها، جلوگیری از خروج از دیوار طبقه بالا، بازگشت به سالن اول و بازیابی Texture موفق بود. چهار بررسی Production Preview شامل مجموعه موبایل، فیلتر سالن، اطلاعات اثر و شکست تصویر نیز موفق بودند. جزئیات و چک‌لیست پذیرش: `docs/development/phase-6-validation.md`.
- سپس نسخه شش‌سالنه مطابق بخش 12.1 ساخته و توسط کاربر پذیرفته شد.


### 12.1 گسترش Phase 6 به شش سالن

- Room 02 یک Junction است: مسیر 01/02/03/04 در همکف و طبقه بالا، مسیر 02/05/06 در زیرزمین. راه‌پله‌های ۱۲ پله‌ای به ارتفاع‌های +2.4 و -2.4؛ مسیرها در جهت مثبت و منفی X/Z و ابعاد و تم‌های متنوع.
- ۲۴ اثر CC0، چهار اثر در هر سالن؛ دوازده تصویر جدید محلی از مت ثبت شده‌اند. نور سالن و راهروهای نزدیک فعال است؛ حداکثر ۱۶ Texture اثر هم‌زمان در Junction و ۸ اثر در شروع. هندسه و Colliderهای ثابت (۹۸ بخش) حفظ شده‌اند.
- تست یکپارچه با نسخه دقیق Rapier موجود در renderer، عبور Capsule از تمام سالن‌ها، صعود/نزول هر دو راه‌پله، برخورد با دیوارهای انتهایی و بازگشت به Spawn را بررسی می‌کند. 30/30 تست موفق؛ Format Check، Lint و Build موفق. رندر واقعی هر ۲۴ قاب در Chromium (۲۰ اثر در مسیر حرکت واقعی و چهار اثر سالن ششم در آزمون جداگانه دوربین) و مجموعه موبایل ۲۴ اثر با شش فیلتر تأیید شد. آزمون کامل مسیر فیزیکی بدون Teleport در Rapier انجام شد؛ جزئیات محدودیت آزمون مرورگر در سند اعتبارسنجی آمده است. کاربر در 2026-12-23 نسخه شش‌سالنه را پذیرفت و دستور ادغام داد. CI هر دو Push و PR موفق بود؛ [PR #4](https://github.com/mohammad767/NooraGalary/pull/4) در Merge Commit `7872e45` ادغام شد.

## 13. Phase 7 — Backend Integration

- پیش‌نیاز Phase 6 تکمیل شد. قرارداد API طراحی و منتشر شد؛ بخش Frontend و Backend ابتدا روی شاخه‌های جداگانه توسعه یافتند و سپس ادغام شدند.


### 13.1 — تحویل سمت Frontend

- شاخه `feature/phase-7-backend-integration`؛ Backend دست‌نخورده باقی مانده و در شاخه جداگانه توسط کاربر پیاده‌سازی می‌شود.
- قرارداد نسخه ۱ و seed کامل ۶ سالن، ۵ Passage، هنرمندان و ۲۴ اثر در `docs/api/phase-7-gallery-api.md` و `docs/api/gallery-snapshot.example.json`.
- API Client و تنظیمات Vite، Serviceهای تبدیل/اعتبارسنجی Gallery/Room/Artist/Artwork، Mock Provider، Abort/Timeout، Loading/Error و Retry. App/Scene از Snapshot تزریق‌شده استفاده می‌کنند و UI مستقیماً درخواست HTTP ندارد. تصاویر با URL سرور API یا CDN کار می‌کنند.
- 43/43 تست خودکار شامل قرارداد، هندسه، ورودی نامعتبر، HTTP و Abort؛ Format Check، Lint و Build موفق. Chromium در حالت Mock و API با سرور HTTP مستقل، داده واقعی Fixture، فیلترها، Spawn پویا، نمایش سه‌بعدی، خطاهای HTTP/JSON/CORS/Schema و Empty State بررسی شد. جزئیات: `docs/development/phase-7-validation.md`.
- اتصال به Django واقعی در ادامه بخش 13.2 توسط کاربر پذیرفته شد.


### 13.2 — پیاده‌سازی و پذیرش Backend

- Backend در Commit کاربر `26bed1d` روی `feature/phase-7-backend`: Django 5.2، DRF، PostgreSQL 17 در Docker Compose، پنج مدل Gallery/Room/Passage/Artwork/ArtworkPlacement، Migration، Django Admin و ذخیره فایل‌ها در Media. artist_name در Artwork ذخیره و رکوردهای Artist برای API تولید می‌شوند.
- Endpoint عمومی GET `/api/v1/galleries/noora-gallery/snapshot/` و Seed Command با اعتبارسنجی هندسه، کنترل انتشار، ذخیره Media، Rollback و جلوگیری از بازنویسی داده موجود. Snapshot دارای ۶ سالن، ۵ Passage، ۲۴ اثر؛ ۴ Query دیتابیس.
- کاربر Migrationها و اجرای Django/PostgreSQL را گزارش کرد؛ JSON واقعی با Fixture مصوب تطبیق داده شد. کاربر در 2026-12-23 نمایش آثار، پیمایش بین سالن‌ها و تغییر داده از Admin و مشاهده آن در Frontend را تأیید کرد.
- ادغام شاخه Backend و Frontend بدون Conflict؛ ۹ تست Backend برای قرارداد داده، بودجه Query، فایل‌های رسانه، CORS، گالری منتشرنشده، چیدمان نامعتبر، Constraint مسیر و Seed idempotent/Rollback. CI مستقل Backend با PostgreSQL 17 ایجاد شد؛ تست مستقل SQLite و HTTP واقعی Django با Provider Frontend، و ۴۳ تست Frontend موفق بودند.
- Media محلی برای پذیرش توسعه کافی است؛ انتقال به Object Storage/CDN و استقرار ایمن Production به Phase 8 منتقل شده‌اند. هیچ اطلاعات محیطی واقعی در Git ذخیره نشد.

- CI هر دو Push و PR موفق: Frontend 43 تست و Backend 9 تست روی PostgreSQL 17 به همراه Migration. شاخه ترکیبی در [PR #5](https://github.com/mohammad767/NooraGalary/pull/5) به `main` با Merge `8af7a6f` ادغام شد.


## 14. Phase 8 — Benchmark و بهینه‌سازی اولیه 3D

- شاخه `feature/phase-8-optimization-release` از main پایدار `4ae3c20`؛ کاربر فقط Benchmark و 3D را درخواست کرد. Backend/Deployment تغییر نکرده‌اند.
- Instancing بخش‌های هم‌رنگ در هر سالن/راهرو و چهار میله هر Frame؛ هندسه قابل مشاهده، Colliderها، نور و Texture residency بدون تغییر در Layout. در شش زاویه ثابت Chromium نرم‌افزاری: میانگین Draw Call از 65.5 به 33 و Geometry از 136.8 به 59.7 کاهش یافت؛ Triangle ارسالی حدود 21٪ بیشتر است. مقایسه پیکسل مرکز صحنه تقریباً یکسان بود. FPS سخت‌افزار واقعی هنوز ثبت نشده است.
- ابزار محلی Benchmark با `?benchmark=1`، حالت baseline/optimized، B برای شروع/پایان و دانلود گزارش JSON؛ بدون ارسال اطلاعات به سرور.
- 49 تست Frontend، Format/Lint/Build و تست واقعی WebGL/Inspect/Pointer Lock و دانلود گزارش موفق. جزئیات و چک‌لیست تست سخت‌افزار مرجع: `docs/development/phase-8-benchmark.md`. گزارش کامل هر شش سالن و پنج گذرگاه: Draw Call متوسط 57.79 → 30.88، P95 Frame Time 13 → 9 ms و حداکثر Geometry 194 → 84؛ FPS تقریباً ثابت در حدود 144. کاربر در 2026-12-23 ادغام را تأیید کرد؛ CI Frontend و Backend موفق بودند و [PR #6](https://github.com/mohammad767/NooraGalary/pull/6) با Merge `a8b1ac8` ادغام شد. اندازه‌گیری VRAM واقعی هنوز انجام نشده؛ Release بعداً در بخش‌های زیر ثبت شد.

## 15. Phase 8 — Benchmark و بهینه‌سازی Backend

- API snapshot با چهار Query و فشرده‌سازی Gzip محدود به مسیر عمومی، بدون تغییر قرارداد، مدل یا Migration. حجم پاسخ حدود ۷۹٪ کمتر شد؛ ۱۰ تست Backend و ۶۰۰ درخواست PostgreSQL 17 CI موفق بودند.
- کاربر ۲۰۰ درخواست موفق و عملکرد گالری را تأیید کرد؛ [PR #7](https://github.com/mohammad767/NooraGalary/pull/7) با CI سبز و Merge `ae73b63` در 2026-12-23 ادغام شد. جزئیات: `docs/development/phase-8-backend-benchmark.md`.
- در زمان این مرحله، Release و استقرار عمومی هنوز انجام نشده بود؛ وضعیت بعدی در بخش‌های ۱۶ تا ۲۰ ثبت شده است.

## 16. Phase 8 — Production readiness

- نسخه Production-like با Docker Compose، PostgreSQL، Gunicorn، Caddy، تنظیمات جداگانه، volumeهای مستقل و smoke test پیاده‌سازی شد؛ CI هر سه workflow موفق و اجرای محلی کاربر تأیید شد. [PR #8](https://github.com/mohammad767/NooraGalary/pull/8) با Merge `68ccf15` ادغام شد.
- در زمان این مرحله انتشار عمومی هنوز انجام نشده بود. کاربر اول تکمیل پنل مدیریت و سپس بررسی راه انتشار رایگان را انتخاب کرد. جزئیات: `docs/development/phase-8-production.md`.

## 17. Noora Studio — Content administration

- پنل مدیریت Django با پیش‌نمایش، جستجو/فیلتر، جایگذاری در همان فرم، مخفی/نمایش آثار، اعتبارسنجی Upload و تبدیل WebP، گروه Curators و حفاظت از ساختار سالن‌ها پیاده‌سازی شد. Migration افزایشی `0002_artwork_is_on_display` آثار قبلی را حفظ می‌کند. ۲۰ تست PostgreSQL و CI کامل Docker موفق بودند.
- اجرای محلی کاربر تأیید شد؛ [PR #9](https://github.com/mohammad767/NooraGalary/pull/9) با Merge `3b7ed73` ادغام شد. کاربر انتشار رایگان با Backend و Admin آنلاین را انتخاب کرد. در زمان پذیرش پنل، محتوای واقعی و استقرار عمومی هنوز انجام نشده بودند؛ استقرار عمومی بعداً انجام شد. جزئیات `docs/development/content-admin.md`.

## 18. Phase 8 — Free hosted deployment

- [NooraGalary](https://noora-gallery.onrender.com/) و [Noora Studio](https://noora-gallery.onrender.com/admin/) در 2026-12-23 روی Render Free و Supabase Free منتشر شدند؛ هیچ سرویس پولی فعال نشد. PostgreSQL و تصاویر خارج از فایل‌سیستم موقت Render پایدار هستند.
- [PR #10](https://github.com/mohammad767/NooraGalary/pull/10) پس از چهار CI موفق با Merge `d9ce5e4` ادغام شد؛ Render روی main قرار گرفت و انتشار مجدد موفق شد. Health و Snapshot بعد از انتشار مجدد HTTP 200 با ۶ سالن، ۵ Passage و ۲۴ اثر؛ هر ۲۴ فایل WebP با MIME و CORS مناسب بررسی شد. ورود به Admin و فهرست ۲۴ اثر تأیید شد؛ متغیرهای bootstrap حذف شدند.
- کاربر تغییر رمز شخصی مدیر را تأیید کرد. ورود 3D در نسخه بعدی PR #14 تأیید شد؛ ورود آثار واقعی همچنان باقی است. تهیه Backup مستقل و توجه به محدودیت‌های Free ضروری است. جزئیات: `docs/development/free-hosted-deployment.md`.

## 19. Phase 8 — CDN frontend and slow-network startup

- کاربر خطای Timeout ورود آنلاین به 3D را گزارش کرد و Frontend مستقل رایگان را انتخاب کرد. مهلت بارگذاری engine از ۳۰ به ۱۲۰ ثانیه تغییر کرد؛ پس از آماده شدن controller، تصاویر کند مانع ورود نمی‌شوند. خطای دانلود bundle از خطای WebGL جدا و Reload قابل‌اقدام شد. Landing قبل از دریافت داده نمایش داده می‌شود و API در نسخه Hosted مهلت ۹۰ ثانیه دارد.
- ۵۳ تست Frontend، شش تست Hosted و چهار CI موفق؛ [PR #11](https://github.com/mohammad767/NooraGalary/pull/11) با Merge `7575a79` ادغام شد. [Frontend مستقل CDN](https://noora-gallery-web.onrender.com/) و Backend اصلی از main منتشر شدند. CORS دقیقاً برای دامنه جدید و مسیر API تأیید شد؛ Admin قبلی و داده‌ها حفظ شدند و Snapshot شامل ۶ سالن، ۵ Passage و ۲۴ اثر است. کش طولانی bundleهای هش‌شده فعال شد.
- تست مرورگر صفحه اول و ۲۴ اثر موفق؛ دانلود bundle 3D تأیید شد، اما مرورگر ابری WebGL ندارد. در آن مرحله پذیرش ورود 3D روی GPU کاربر باقی بود؛ PR #14 مشکل دانلود را برطرف کرد و کاربر نسخه را تأیید کرد. هر دو سرویس رایگان‌اند؛ API همچنان محدودیت Cold Start دارد. جزئیات: `docs/development/free-hosted-deployment.md`.


## 20. تحویل مقاوم سه‌بعدی و پذیرش آنلاین

- تاریخچه Git: PR #12 (`7e643e4`) جداسازی Chunk، PR #13 (`a76421b`) تحویل قطعه‌ای و cache، PR #14 (`12f3d61`) ادامه در همان صفحه و mirror مستقل. تست ثبت‌شده `frontend/scripts/test-engine-browser.mjs` با Playwright و Chromium نرم‌افزاری در Frontend CI اجرا می‌شود؛ بررسی‌های تاریخی خارج از مخزن با این آزمون قابل تکرار اشتباه نشوند.
- در 2026-12-23، نسخه `12f3d61` به Render منتشر شد. 34 قطعه از هر مسیر Render و Supabase (68 دانلود) با طول و SHA-256 صحیح بررسی شدند؛ هر سه ماژول assembled نیز تأیید شدند. API HTTP 200 با 6 سالن، 5 گذرگاه، 24 اثر و CORS درست دریافت شد. کاربر در همان روز کارکرد ورود گالری آنلاین را تأیید کرد. 62 تست Frontend و چهار CI آن PR موفق بودند.
- محدودیت‌ها: Cold Start سرویس رایگان، محدودیت‌های اتصال و GPU، نگهداشت Mirror هنگام تغییر هش موتور، جایگزینی آثار نمونه با آثار مجاز واقعی و آزمایش Backup/Restore. اصلاحات بازبینی بعدی در بخش ۲۱ و ۲۲ ثبت شده‌اند.

## 21. بازبینی مستقل پس از انتشار (PR #15)

| مورد | تغییر | شواهد محلی |
|---|---|---|
| F-01 | اعتبارسنجی HTTP(S) و محدودیت متن مشترک، ادامه نمایش با حذف اثر نامعتبر بر اساس تأیید کاربر؛ Migration 0003 فقط اعتبارسنجی است | 64 تست Frontend، 21 تست Django روی SQLite، check و migrations، چهار CI شامل PostgreSQL 17 موفق در `6c722e8` |
| F-02 | django-axes تأییدشده، محافظت نام کاربری 5 تلاش/15 دقیقه، 429 و reset حساب | 64 تست Frontend، 23 تست Django روی SQLite، چهار CI شامل PostgreSQL و Docker موفق در `fc61b05`؛ هشدار W006 درباره نبود IP key عمداً ثبت شده است |
| F-03 | ETag حاصل از JSON کامل، 30 ثانیه cache، 304، تغییر Validator با ویرایش/حذف/پنهان‌سازی و no-store خطا | 64 تست Frontend، 26 تست Django روی SQLite، format/lint/build و migration check موفق در `f5fced2`؛ چهار CI از جمله PostgreSQL 17 و مرورگر موفق |
| F-04 | README، Architecture، Roadmap، Progress و Decisions همگام با تاریخ Git و کد | وضعیت انتشار و PR جدا ثبت؛ همان 64 تست Frontend و 26 تست SQLite همراه format/lint/build و migration check دوباره موفق |
| F-05 | Playwright موجود است؛ پیشنهاد توسعه آزمون مرورگری برخورد، پله و انتخاب/Inspect اثر | هیچ Dependency جدیدی برای F-05 نصب نشده است |

اجرای PostgreSQL محلی در محیط بازبینی به دلیل منع socket امکان‌پذیر نبود؛ تست‌های PostgreSQL واقعی از Backend CI گزارش می‌شوند. [PR #15](https://github.com/mohammad767/NooraGalary/pull/15) و [اجرای Actions](https://github.com/mohammad767/NooraGalary/actions) مرجع نتیجه اجرای نهایی هستند. F-06 و F-07 نیاز به تأیید کاربر دارند. هیچ تغییر هندسه، کنترلر یا Deployment در این PR ایجاد نشده است.

**گیت انتشار بعدی:** Build با متغیرهای عمومی Render در شاخه بازبینی موفق شد. مقایسه Manifest با `engine-worker-9eebbe47de9dac20.js` زنده نشان داد 32 قطعه مشترک و 2 قطعه جدید (`engine-segment-895f5c66506fb38fae5a3626.js` و `engine-segment-84a7c07bf478698a352c96fa.js`) دارد؛ موتور فیزیک بدون تغییر است. قبل از Deploy باید قطعه‌های لازم بر اساس Manifest همان Build منتشرشده در Supabase mirror آپلود و SHA-256/CORS هر مسیر بررسی شوند. این وضعیت پیش از انتشار بود؛ همگام‌سازی و نتیجه واقعی در بخش ۲۲ ثبت شده است.


## 22. انتشار اصلاحات بازبینی (PR #15)

- به درخواست کاربر، PR #15 در 2026-12-23 با Merge `69f8d2a` ادغام شد. چهار CI main: Frontend، Backend PostgreSQL 17، Hosted و Production stack موفق شدند. 64 تست Frontend و 26 تست Backend در مسیرهای CI اجرا شدند.
- دو قطعه جدید Build واقعی در باکت عمومی و مجزای `engine-assets` آپلود شدند. 34 قطعه اصلی Render و 34 قطعه mirror (68 دانلود) با طول و SHA-256، CORS و سه ماژول assembled تأیید شدند. موتور فیزیک بدون تغییر بود و Worker آنلاین `engine-worker-4271a0967435dee1.js` است.
- Render در ابتدا Commit جدید را Live گزارش کرد اما API هنوز نسخه قبلی را ارائه می‌کرد و تاریخچه migration در schema خصوصی `noora` فاقد gallery 0003 و Axes بود. Restart به تنهایی مشکل را حل نکرد؛ Clear build cache & deploy از همان main انجام شد. لاگ اجرای 10 Migration مربوط به axes و gallery 0003 همگی OK بود. هیچ داده یا تنظیم ذخیره‌شده‌ای حذف نشد.
- HTTP زنده: Health 200، snapshot 200 شامل 6 سالن / 5 گذرگاه / 24 اثر / 12 هنرمند، `Cache-Control: public, max-age=30, must-revalidate` و ETag ضعیف؛ درخواست `If-None-Match` پاسخ 304 بدون بدنه و CORS صحیح داد. پنج درخواست ورود کنترل‌شده با نام کاربری تصادفی غیرواقعی: 200، 200، 200، 200، 429 و `Retry-After: 900`؛ هیچ حساب واقعی قفل نشد.
- [گالری آنلاین](https://noora-gallery-web.onrender.com/) و [پنل مدیریت](https://noora-gallery.onrender.com/admin/) روی نسخه جدید هستند. ورود 3D روی اینترنت و GPU کاربر در نسخه جدید تست دستی جداگانه می‌طلبد؛ آزمون مرورگری CI و بررسی واقعی فایل‌ها موفق بوده‌اند.


## 23. کنترل لمسی موبایل (شاخه `feature/mobile-touch-controls`)

- پس از پذیرش MVP، کاربر گزارش کرد که روی موبایل امکان حرکت وجود ندارد. کنترل لمسی مستقل با چهار دکمه حرکت، کشیدن انگشت برای نگاه، Inspect و Pause روی همان Physics/Collider پیاده‌سازی شد؛ حرکت موس/کیبورد و Pointer Lock دسکتاپ تغییر رفتار ندارند. ورود لمس به Pointer Lock نیاز ندارد. بدون وابستگی جدید، تغییر هندسه، Backend یا Migration.
- 69 تست واحد Frontend، format:check، lint، build و بودجه Chunk موفق شدند. آزمون مرورگر Chromium نرم‌افزاری روی Production Build تمام سناریوهای قبلی (قطعی و بازیابی، mirror، CacheStorage و Pointer Lock دسکتاپ) و سناریوی موبایل 390×844 را موفق کرد: drag واقعی، انتخاب تابلو، ادامه بازدید، حرکت با نگه‌داشتن دکمه میان سالن‌ها و بالا رفتن از پله‌ها، Pause و Resume. Pointer Lock در موبایل فعال نشد. هیچ خطای JS در سناریوی موبایل ثبت نشد. در تست مجدد دسکتاپ با شروع از Enter (برای جلوگیری از چرخش مصنوعی ناشی از recenter موس Headless)، نگه‌داشت W و عبور واقعی از سالن‌های 01 و 02 نیز تأیید شد.
- PR #16 در `6010cea` به درخواست کاربر ادغام شد و فقط سرویس Frontend منتشر شد؛ Backend و اطلاعات گالری تغییر نکردند. چهار فایل تازه در mirror پیش از Deploy بارگذاری شدند و هر 34 قطعه روی هر دو مسیر (68 پاسخ)، SHA-256، CORS و سه ماژول assembled تأیید شدند. Worker آنلاین `engine-worker-3d744e6284a148f3.js`، API 200 با 6 سالن / 5 گذرگاه / 24 اثر و ETag معتبر. چهار CI روی PR پاس بودند؛ اجرای push روی main در آزمون لمس Inspect به‌صورت ناپایدار Timeout شد در حالی که حرکت دسکتاپ و تمام آزمون‌های پیشین موفق بودند. آزمون مرورگری با سرعت انسانی لمس، نزدیک شدن به تابلو پیش از Inspect و شروع بازدید مستقل برای تست پله‌ها پایدارتر شد؛ تغییری در runtime یا asset زنده ایجاد نشده است. تأیید گوشی واقعی جداگانه است.


## 24. رفع Long press در موبایل (PR #17)

- پس از انتشار PR #16، کاربر روی گوشی گزارش کرد هنگام نگه‌داشتن دکمه حرکت منوی بومی مرورگر باز می‌شود. در `TouchControls.tsx` رویدادهای contextmenu و dragstart فقط روی کنترل‌های لمس لغو شدند؛ در `App.css`، WebKit callout و selection/drag محدود به همین بخش‌ها غیرفعال شد. لینک واقعی منبع اثر و تعامل‌های desktop تغییر نکردند.
- 69 تست واحد، format/lint/build و آزمون واقعی مرورگر Chromium نرم‌افزاری محلی موفق: context menu و drag روی دکمه‌ها لغو، منوی لینک منبع عادی، حرکت نگه‌داشتنی لمس، پله، انتخاب و میزکار درست. چهار CI روی PR #17 و هر چهار CI main در `63e32ae` نیز سبز بودند. اجرای نهایی CI اصلاح پایداری آزمون نسخه #16 در `b3f7d41` نیز هر چهار workflow را با موفقیت گذراند.
- PR #17 با Merge `63e32ae` در main ادغام و Frontend به‌تنهایی منتشر شد. دو قطعه جدید mirror اضافه شدند؛ Worker آنلاین `engine-worker-46687e7fee5d2197.js`، 34 قطعه اصلی و 34 پشتیبان با SHA-256 و CORS، سه ماژول assembled، کد و CSS جدید و API با 6 سالن / 5 گذرگاه / 24 اثر تأیید شدند. Backend و داده‌ها تغییر نکردند. تأیید رفتار Long press در گوشی واقعی با کاربر است.

## 25. فاز ۹ — معماری داده و قواعد اجاره گالری آماده

- در 2026-12-26 ویژگی `NG-COM-09` روی شاخهٔ `feature/commercial-architecture` از `main@4ed0ae7` پیاده شد. نقش‌های گالری، قالب خصوصی، مشتری، نمایشگاه مستقل، تعرفه و دورهٔ قطعی با حفاظت از سابقه و کنترل هم‌زمانی اضافه شدند.
- مسیر فعلی snapshot برای نمایشگاه تجاری وضعیت، اعتبار هندسه و ظرفیت را پیش از ۳۰۴ بررسی می‌کند. قرارداد JSON، دادهٔ نمونه، چهار پرس‌وجوی گالری قبلی و رفتار کش آن حفظ شدند. Studio ظرفیت و محدودهٔ اجرا را کنترل می‌کند و نمایش اثر تجاری را مشروط به دسترسی اجاره می‌داند.
- در بازبینی پیش از کامیت، بررسی دوبارهٔ مجوز و انقضا پس از ساخت پاسخ، رد ورودی کسری و زمان بدون منطقهٔ زمانی در نوشتن گروهی، حفاظت از آثار پیش‌نویس و بررسی ظرفیت پیش از ذخیرهٔ تصویر اضافه شدند. اعتبارسنجی تعلق اثر از دادهٔ بارگذاری‌شده استفاده می‌کند.
- روی PostgreSQL 17.10 ایزوله و Python 3.12.14، نصب خالی، ارتقای 0003 با seed منتشرشده به 0005، بازگشت و اجرای مجدد موفق بودند. نمونهٔ ۶ سالن، ۵ گذرگاه و ۲۴ اثر حفظ شد. ۲۲ آزمون فاز ۹ و مجموع ۵۱ آزمون بک‌اند از جمله سه رقابت هم‌زمان موفق شدند. `check` فقط هشدار پیشین `axes.W006` را گزارش کرد و `makemigrations --check --dry-run` تغییر معوقی نیافت. [اسکریپت آزمون مستقل](../backend/scripts/check_phase9.py) پایگاه موقت جداگانه می‌سازد.
- [سند فنی فاز ۹](development/phase-9-commercial-architecture.md) شامل نمودار، قواعد، خطر حذف سوابق در بازگشت و پیش‌نیاز فاز ۱۰ است. بررسی میزبان، ادغام و انتشار انجام نشده‌اند. فاز ۱۰ آغاز نشده است.
