# وضعیت پیشرفت پروژه NooraGalary

> آخرین به‌روزرسانی: 2026-12-06  
> آخرین Commit مستندات: `4d9d951`  
> Commit پیاده‌سازی Phase 2: `122daaa`  
> فازهای تکمیل‌شده: Phase 0، Phase 1 و Phase 2  
> فاز بعدی: Phase 3 — First Person Controller  
> وضعیت Phase 3: آماده‌سازی طرح فنی؛ پیاده‌سازی هنوز آغاز نشده و منتظر تأیید کاربر است.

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
| First Person Controller | شروع نشده | در محدوده Phase 3 |
| Rapier | نصب نشده در Commit بررسی‌شده | فقط سازگاری نسخه‌ها بررسی شده است |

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

پس از همگام‌سازی مستندات، Commit زیر روی `main` ثبت شد:

```text
4d9d951541c8c012414e4575a8b5409686773fca
docs: synchronize phase 2 status and plan phase 3
```

فایل‌های اصلی بررسی‌شده:
- `frontend/src/scenes/GalleryCanvas.tsx`
- `frontend/src/scenes/GalleryScene.tsx`
- `frontend/src/scenes/objects/GalleryRoom.tsx`
- `frontend/package.json`

این گزارش وضعیت شاخه GitHub را ثبت می‌کند. Working Tree محلی کاربر از طریق این بررسی قابل مشاهده نیست.

## 5. بررسی مقدماتی Phase 3

### 5.1 وضعیت دوربین و اتاق

- دوربین فعلی در `[0, 1.6, -5.5]` قرار دارد.
- چرخش اولیه دوربین `[0, Math.PI, 0]` است.
- اتاق عرض ۱۲، طول ۱۶ و ارتفاع ۴٫۵ واحد دارد.
- ورودی مرکزی در دیوار جلو باید در طراحی Colliderها باز بماند.
- هندسه بصری `GalleryRoom` باید بدون تغییر حفظ شود.

### 5.2 بررسی سازگاری Rapier

مستندات رسمی `@react-three/rapier` نسخه 2 را سازگار با React 19 و React Three Fiber 9 معرفی می‌کند. نسخه پایدار بررسی‌شده `2.2.0` است و Peer Dependencyهای اعلام‌شده آن با نسخه‌های فعلی پروژه تطبیق دارند. این نتیجه فقط ارزیابی سازگاری نسخه‌هاست؛ نصب، Build و اجرای Rapier هنوز در پروژه انجام نشده است.

### 5.3 تصمیم فنی پیشنهادی برای بررسی در زمان اجرا

- استفاده از Kinematic Character Controller و Capsule Collider برای بازدیدکننده.
- استفاده از Colliderهای Fixed برای کف و دیوارها.
- جداسازی Input، Pointer Lock، Mouse Look، Movement و Physics.
- نگهداری ارتفاع چشم ۱٫۶ و جهت اولیه دوربین فعلی با انتقال آن به Player Rig.
- محاسبه حرکت با Delta Time و نرمال‌سازی بردار حرکت.

## 6. کارهای باقی‌مانده

### Phase 3 — پیش از پیاده‌سازی
- [x] بررسی آخرین Commit و فایل‌های اصلی GitHub.
- [x] بررسی وضعیت فعلی مستندات و تشخیص موارد قدیمی.
- [x] بررسی سازگاری نسخه Rapier با وابستگی‌های فعلی.
- [x] همگام‌سازی مستندات Phase 2.
- [ ] دریافت تأیید کاربر برای شروع پیاده‌سازی Phase 3.

### Phase 3 — پس از تأیید
- [ ] نصب و بررسی عملی Rapier.
- [ ] پیاده‌سازی Input و Pointer Lock.
- [ ] پیاده‌سازی Mouse Look و محدودیت Pitch.
- [ ] پیاده‌سازی حرکت WASD، نرمال‌سازی و Delta Time.
- [ ] پیاده‌سازی Character Controller و Colliderهای اتاق.
- [ ] اجرای Build، Lint و Format Check.
- [ ] تست دستی حرکت، نگاه، برخورد و چرخه Pointer Lock.
- [ ] ثبت نتایج واقعی و آماده‌سازی Commit.

## 7. وضعیت فازها

| فاز | عنوان | وضعیت |
|---|---|---|
| Phase 0 | Discovery & Setup | تکمیل‌شده |
| Phase 1 | 3D Foundation | تکمیل‌شده |
| Phase 2 | First Gallery Room | تکمیل‌شده و Commit شده |
| Phase 3 | First Person Controller | در انتظار تأیید شروع پیاده‌سازی |
| Phase 4 | Artwork System | شروع نشده |
| Phase 5 | UI & User Experience | شروع نشده |
| Phase 6 | Multi-Room Architecture | شروع نشده |
| Phase 7 | Backend Integration | شروع نشده |
| Phase 8 | Optimization & Release | شروع نشده |

## 8. قاعده ادامه کار

شروع پیاده‌سازی هر فاز فقط پس از ارائه طرح فنی و دریافت تأیید صریح کاربر مجاز است. موفقیت تست‌ها فقط بر اساس اجرای واقعی و شواهد ثبت می‌شود. هیچ قابلیت Phase 4 یا فازهای بعدی نباید در Phase 3 وارد شود.
