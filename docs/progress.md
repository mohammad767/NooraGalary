# وضعیت پیشرفت پروژه NooraGalary

> آخرین به‌روزرسانی: 2026-12-16
> آخرین Commit بررسی‌شده: شاخه `feature/phase-4-artwork-system` — snapshot فعلی پس از پیاده‌سازی اولیه Phase 4
> شاخه مبنای توسعه: `main` با Phase 3 پیاده‌سازی‌شده و پذیرش مشروط
> وضعیت: پیاده‌سازی اولیه Phase 4 انجام شده؛ تست محلی و تأیید بصری در انتظار است.
> فاز جاری: Phase 4 — Artwork System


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

اسکریپت‌های `build`، `lint` و `format:check` در `frontend/package.json` وجود دارند. اجرای آن‌ها روی شاخه Phase 4 در این محیط انجام نشده است؛ بنابراین نتیجه آن‌ها **نامشخص/در انتظار اجرای محلی** است. در Repository نیز اسکریپت تست خودکار مستقلی تعریف نشده است.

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
| Phase 4 | Artwork System | پیاده‌سازی تکمیل شده؛ در انتظار تست و پذیرش نهایی |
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

- بازبینی ایستای تغییرات از طریق GitHub انجام شده است.
- تصاویر آثار قبلاً پس از اصلاح Texture به‌درستی نمایش داده شده‌اند.
- Format Check، Lint و Build هنوز در محیط محلی اجرا نشده‌اند.
- تست نهایی مرورگر و بررسی کامل تعاملات هنوز باقی مانده است.
- اسکریپت تست خودکار مستقل در `package.json` وجود ندارد.

### 8.5 تست‌های باقی‌مانده

- [ ] بررسی نمایش تصاویر آثار در صحنه سه‌بعدی.
- [ ] بررسی بارگذاری موفق هر شش تصویر.
- [ ] بررسی انتخاب اثر با کلید `E`.
- [ ] بررسی نمایش اطلاعات اثر صحیح.
- [ ] بررسی بازگشت مستقیم به گالری با بستن پنل.
- [ ] بررسی ازسرگیری کنترلر و Pointer Lock.
- [ ] بررسی رفتار کلید Escape.
- [ ] اجرای `npm run format:check`.
- [ ] اجرای `npm run lint`.
- [ ] اجرای `npm run build`.

### 8.6 Known Issues

- مشکل Mouse Look طبق تصمیم کاربر تا مرحله پایانی پروژه به تعویق افتاده است.

### 8.7 گام بعدی

1. اجرای بررسی‌های خودکار.
2. انجام تست‌های دستی مرورگر.
3. ثبت نتایج واقعی و اصلاح مشکلات احتمالی.
4. دریافت تأیید کاربر برای پذیرش Phase 4.
5. ادغام در `main` پس از تأیید صریح کاربر.

## 9. قاعده ادامه کار

شروع هر فاز نیازمند طرح فنی و تأیید صریح کاربر است. موفقیت تست‌ها فقط بر اساس اجرای واقعی و شواهد ثبت می‌شود.