# وضعیت پیشرفت پروژه NooraGalary

> آخرین به‌روزرسانی: 2026-12-06  
> فاز تکمیل‌شده: Phase 0 و Phase 1  
> فاز بعدی پیشنهادی: Phase 2 — First Gallery Room  
> وضعیت کلی: Phase 1 تکمیل شده؛ شروع Phase 2 منوط به تأیید صریح کاربر است.

## 1. خلاصه وضعیت

| مورد | وضعیت | شواهد |
|---|---|---|
| نیازمندی‌ها و محدوده MVP | تکمیل | Project Context بررسی شده |
| پروژه پایه React + Vite + TypeScript | تکمیل در محیط محلی | فایل‌های Frontend در Working Tree وجود دارند |
| نصب Three.js | تکمیل | `three@0.187.0` |
| نصب React Three Fiber | تکمیل | `@react-three/fiber@9.8.2` |
| ایجاد `GalleryCanvas` | تکمیل | `frontend/src/scenes/GalleryCanvas.tsx` |
| ایجاد `GalleryScene` | تکمیل | `frontend/src/scenes/GalleryScene.tsx` |
| ایجاد Geometryهای پایه | تکمیل | `FoundationObjects.tsx` شامل مکعب، کره و حلقه |
| نورپردازی پایه | تکمیل | Ambient، Directional و Point Light |
| Resize و نمایش Scene | بررسی دستی موفق | گزارش کاربر |
| `npm run build` | موفق | خروجی Vite؛ همراه با هشدار اندازه Chunk |
| `npm run lint` | موفق | بدون خطای گزارش‌شده |
| `npm run format:check` | موفق | پس از اجرای `npm run format` |
| بررسی دستی مرورگر | موفق | اشکال نمایش داده شدند؛ Refresh و Resize درست کار کردند |
| هشدارهای Console | ثبت‌شده | یک Deprecation مربوط به Clock و یک WebGL Warning غیرمسدودکننده |
| Commit و Push تغییرات Phase 1 | انجام‌نشده در زمان آخرین بررسی | `git status --short` تغییرات محلی را نشان داده است |

## 2. نسخه‌های محیط توسعه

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

## 3. جزئیات بررسی‌های Phase 1

### 3.1 Build

دستور اجراشده:

```bash
npm run build
```

نتیجه: موفق.

Vite هشدار داده است که یک یا چند Chunk پس از Minification بزرگ‌تر از `500 kB` هستند. اندازه Chunk اصلی گزارش‌شده حدود `1,138.93 kB` و اندازه Gzip آن حدود `310.98 kB` بوده است. این هشدار مانع Build نشده است.

### 3.2 Lint

دستور اجراشده:

```bash
npm run lint
```

نتیجه: موفق؛ خطایی گزارش نشده است.

### 3.3 Format

ابتدا `npm run format:check` به دلیل تفاوت قالب‌بندی در شش فایل ناموفق بود. سپس دستور زیر اجرا شد:

```bash
npm run format
```

پس از آن، اجرای مجدد `npm run format:check` موفق بود.

### 3.4 بررسی دستی مرورگر

کاربر موارد زیر را تأیید کرده است:
- مکعب، کره و حلقه سه‌بعدی نمایش داده می‌شوند.
- Refresh صفحه بدون مشکل انجام می‌شود.
- تغییر اندازه پنجره مرورگر باعث اختلال قابل مشاهده در صحنه نمی‌شود.
- خطای بحرانی دیگری گزارش نشده است.

### 3.5 هشدارهای Console

**Deprecation هشدار Three.js:**

```text
THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.
```

جست‌وجو در وابستگی‌ها، استفاده از `new THREE.Clock()` را در فایل توزیع‌شده `@react-three/fiber` نسخه `9.8.2` نشان داده است. در کدهای Scene پروژه استفاده مستقیم از آن پیدا نشده است.

**هشدار WebGL:**

```text
WebGL warning: drawElementsInstanced: Drawing to a destination rect smaller than the viewport rect.
(This warning will only be given once)
```

کاربر نمایش صحیح Scene، Refresh و Resize را گزارش کرده است. علت داخلی هشدار به‌طور قطعی مشخص نشده و در صورت بروز اختلال رندر یا در Phase 8 دوباره بررسی می‌شود.

هیچ تغییری به‌صورت دستی در فایل‌های `node_modules` اعمال نشده است.

## 4. وضعیت Git در آخرین بررسی

خروجی `git status --short`:

```text
 M frontend/package-lock.json
 M frontend/package.json
 M frontend/src/app/App.css
 M frontend/src/app/App.tsx
 M frontend/src/index.css
 D frontend/src/scenes/.gitkeep
?? frontend/src/scenes/GalleryCanvas.tsx
?? frontend/src/scenes/GalleryScene.tsx
?? frontend/src/scenes/objects/
```

تفسیر:
- `M`: فایل tracked تغییر کرده است.
- `D`: فایل Placeholder حذف شده است.
- `??`: فایل یا پوشه جدید هنوز تحت Version Control قرار نگرفته است.

این تغییرات با پیاده‌سازی Phase 1 سازگار به نظر می‌رسند، اما پیش از Commit باید Diff بازبینی شود. هنوز نباید آن‌ها را Commitشده یا Pushشده تلقی کرد.

## 5. کارهای باقی‌مانده

### انتشار و همگام‌سازی
- [ ] بازبینی `git diff` و فایل‌های جدید.
- [ ] بررسی اینکه هیچ فایل موقت یا خروجی Build ناخواسته وارد Commit نشود.
- [ ] Commit تغییرات Frontend و مستندات.
- [ ] Push به شاخه `main`.
- [ ] بررسی وضعیت نهایی Working Tree.

### ادامه محصول
- [ ] دریافت تأیید صریح کاربر برای شروع Phase 2.
- [ ] طراحی ابعاد و ساختار اولین اتاق گالری.
- [ ] پیاده‌سازی کف، دیوارها، سقف و ورودی در Phase 2.

## 6. وضعیت فازها

| فاز | عنوان | وضعیت |
|---|---|---|
| Phase 0 | Discovery & Setup | تکمیل‌شده در محیط محلی |
| Phase 1 | 3D Foundation | تکمیل‌شده |
| Phase 2 | First Gallery Room | در انتظار تأیید شروع |
| Phase 3 | First Person Controller | شروع نشده |
| Phase 4 | Artwork System | شروع نشده |
| Phase 5 | UI & User Experience | شروع نشده |
| Phase 6 | Multi-Room Architecture | شروع نشده |
| Phase 7 | Backend Integration | شروع نشده |
| Phase 8 | Optimization & Release | شروع نشده |

## 7. قاعده ادامه کار

شروع فاز بعدی فقط پس از ارائه خلاصه وضعیت، توضیح محدوده و دریافت تأیید صریح کاربر مجاز است. تکمیل هر فاز باید بر اساس معیارهای پذیرش همان فاز و شواهد اجرای واقعی ثبت شود.
