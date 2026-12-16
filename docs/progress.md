# وضعیت پیشرفت پروژه NooraGalary

> آخرین به‌روزرسانی: 2026-12-16
> آخرین Commit بررسی‌شده: `f2843d3`
> شاخه بررسی‌شده: `main`
> وضعیت: Phase 3 پیاده‌سازی شده؛ یک ایراد شناخته‌شده با تصمیم کاربر به انتهای پروژه موکول شده است.
> فاز بعدی: Phase 4 — Artwork System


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

آخرین نسخه بررسی‌شده از شاخه `main` در Commit `f2843d3` قرار دارد. اجزای زیر در Repository موجودند:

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

اسکریپت‌های `build`، `lint` و `format:check` در `frontend/package.json` وجود دارند. اجرای آن‌ها روی Snapshot فعلی Commit `f2843d3` در این بررسی انجام نشده است؛ بنابراین نتیجه آن‌ها **نامشخص/در انتظار اجرای محلی** است. در Repository نیز اسکریپت تست خودکار مستقلی تعریف نشده است.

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
| Phase 4 | Artwork System | آماده برنامه‌ریزی فنی؛ پیاده‌سازی آغاز نشده |
| Phase 5 | UI & User Experience | شروع نشده |
| Phase 6 | Multi-Room Architecture | شروع نشده |
| Phase 7 | Backend Integration | شروع نشده |
| Phase 8 | Optimization & Release | شروع نشده |

## 8. کارهای بعدی

1. ارائه و تأیید طرح فنی Phase 4.
2. پیاده‌سازی Mock Data، مدل Artwork و اجزای رندر آثار.
3. پیاده‌سازی انتخاب اثر با Raycasting از مرکز دید بازدیدکننده.
4. پیاده‌سازی پنل اطلاعات و جریان توقف/ازسرگیری کنترلر.
5. اجرای Build، Lint و Format Check و تست دستی Phase 4 پس از پیاده‌سازی.
6. بازگشت به Known Issue مربوط به Mouse Look در مرحله پایانی پروژه.

## 8. قاعده ادامه کار

شروع پیاده‌سازی هر فاز فقط پس از ارائه طرح فنی و دریافت تأیید صریح کاربر مجاز است. موفقیت تست‌ها فقط بر اساس اجرای واقعی و شواهد ثبت می‌شود. هیچ قابلیت Phase 4 یا فازهای بعدی نباید در Phase 3 وارد شود.
