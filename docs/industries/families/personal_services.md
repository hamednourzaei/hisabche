# خانواده‌ی خدمات شخصی (`personal_services`)

<!-- GENERATED from code by packages/ui/src/__tests__/industry-docs — do not edit by hand. Update: `node scripts/industry/generate-industry-docs.mjs` -->

## مدل عملیاتی

خدمت به یک آدم، در یک زمان و به دست یک متخصص داده می‌شود. آنچه فروخته می‌شود وقت است؛ نوبت خالی یا نیامدن مشتری همان اتلاف است. مواد مصرفی کنار خدمت خرج می‌شود.

## چرخه‌ی تراکنش

1. نوبت‌دهی
2. حضور مشتری
3. ارائه‌ی خدمت
4. فاکتور و دریافت
5. کمیسیون متخصص
6. نوبت بعد

## صنف‌های این خانواده

| صنف | پروفایل | archetype | قابلیت‌های روشن | ساخته‌نشده |
| --- | --- | --- | --- | --- |
| [خیاطی](../tailoring/README.md) (`tailoring`) | `specialized` | `GENERIC_BUSINESS` | `measurement` | — |
| [آرایشگاه و سلمانی](../barber/README.md) (`barber`) | `specialized` | `NAIL_TECH_BEAUTY` | `resource_capacity` | — |
| [ناخن و سالن زیبایی](../beautySalon/README.md) (`beautySalon`) | `specialized` | `NAIL_TECH_BEAUTY` | `resource_capacity` | — |
| [عکاسی و فیلم‌برداری](../photography/README.md) (`photography`) | `specialized` | `APPOINTMENT_SERVICE` | `multi_unit`، `resource_capacity` | — |
| [خشک‌شویی](../laundry/README.md) (`laundry`) | `specialized` | `GENERIC_BUSINESS` | `multi_unit`، `work_queue_sla`، `laundry_item_tracking` | — |
| [تالار و خدمات عروسی](../wedding/README.md) (`wedding`) | `specialized` | `GENERIC_BUSINESS` | `resource_capacity`، `contracts_recurring` | — |

## پنج گردش کار

### اصلی (نوبت تا تحویل)

1. نوبت = جلسه‌ی خدمت (`POST /service-delivery/sessions` (آفلاین: در دسترس)).
2. «حاضر شد / شروع شد / نیامد» بدون پول (`POST /service-delivery/sessions/:x/status` (آفلاین: در دسترس)).
3. تحویل خدمت فاکتور می‌سازد (`POST /service-delivery/sessions/:x/deliver` (آفلاین: در دسترس)).
4. دریافت پول روی همان فاکتور یا از صفحه‌ی مشتری ثبت می‌شود (`POST /payments` (آفلاین: در دسترس)).

### مالی

1. بیعانه‌ی نوبت پیش‌دریافت مشتری است (`GET /customers/:x/deposits` (آفلاین: در دسترس)).
2. صندوق روز در `/till` باز می‌شود (`POST /pos/sessions` (آفلاین: در دسترس)).
3. کمیسیون از نرخ تعریف‌شده حساب می‌شود (`GET /provider-commissions` (فقط آنلاین)) — بی‌نرخ، کمیسیونی ساخته نمی‌شود.
4. پایان روز: شمارش و بستن صندوق (`POST /pos/sessions/:x/close` (آفلاین: در دسترس)).

### منابع (وقت و مواد)

1. صندلی/اتاق با رزرو منبع نگه داشته می‌شود (`POST /resource-bookings` (آفلاین: در دسترس)).
2. مواد مصرفی کالاست و با خرید وارد می‌شود (`/invoices?type=purchase`).
3. ضایعات مواد (`POST /products/:x/waste` (فقط آنلاین)) — فقط آنلاین.
4. لغو جلسه (`POST /service-delivery/sessions/:x/cancel` (آفلاین: در دسترس)).

### نیروی انسانی

1. کارمندان در `/team-and-payroll` تعریف می‌شوند (`POST /employees` (آفلاین: در دسترس)).
2. برگه‌ی حضور و غیاب (`PUT /attendance-sheet` (آفلاین: در دسترس)) — «ثبت‌نشده» غایب نیست و به حقوق وصل نیست.
3. حقوق ثبت و تسویه می‌شود (`POST /payrolls` (آفلاین: در دسترس)، `PATCH /payrolls/:x` (آفلاین: در دسترس))؛ «پرداخت‌شده» نهایی است.
4. مرخصی درخواست و تصمیم‌گیری می‌شود (`POST /leaves` (آفلاین: در دسترس)، `PATCH /leaves/:x` (آفلاین: در دسترس)).

### مدیریتی

1. داشبورد (`/dashboard`، `GET /analytics/dashboard` (آفلاین: در دسترس)) — رقمی که شخص مجوزش را ندارد حذف می‌شود، صفر نشان داده نمی‌شود.
2. گزارش سود به تفکیک ارز (`GET /accounting/profit-report/by-currency` (آفلاین: در دسترس)) در `/accounting?tab=reports`؛ بهای نامعلوم «نامعلوم» می‌ماند.
3. تراز آزمایشی (`GET /accounting/trial-balance` (آفلاین: در دسترس)) و دفتر (`GET /accounting/journal` (آفلاین: در دسترس)) در `/accounting`.
4. تأیید سندها در `/approvals` — تا گردش‌کاری تعریف نشده، این صفحه خالی است و دلیلش را می‌گوید.

## پنج اولویت داشبورد

| چه چیزی | از کجا می‌آید |
| --- | --- |
| نوبت‌های امروز به تفکیک متخصص و وضعیت | `GET /analytics/dashboard/today-sessions` (آفلاین: در دسترس) |
| بیعانه‌ی نگه‌داشته | `GET /analytics/dashboard/today-sessions` (آفلاین: در دسترس) (به تفکیک ارز) |
| فروش امروز | `GET /analytics/dashboard` (آفلاین: در دسترس) |
| کمیسیون دوره | `GET /provider-commissions` (فقط آنلاین) |
| مشتریانی که نیامدند | `GET /service-delivery/sessions` (آفلاین: در دسترس) (وضعیت `no_show`) |

## صفحه‌ها

| نشانی | این خانواده آنجا چه می‌خواند |
| --- | --- |
| `/customers` | جلسه‌های خدمت و پیگیری مشتری (`GET /service-delivery/sessions` (آفلاین: در دسترس)). |
| `/invoices` | فروش، خرید، مرجوعی و قیمت‌گذاری در یک جدول (`GET /invoices` (آفلاین: در دسترس)). |
| `/till` | صندوق نقد هر ارز (`GET /pos/sessions/current` (آفلاین: در دسترس)). |
| `/team-and-payroll` | کارمند، حضور و غیاب، حقوق (`GET /employees` (آفلاین: در دسترس)، `GET /payrolls` (آفلاین: در دسترس)). |
| `/warehouse` | کالا، موجودی هر انبار، قفسه‌ها (`GET /products` (آفلاین: در دسترس)، `GET /warehouses/overview` (آفلاین: در دسترس)). |

چیدمان، اقدام‌ها و ده حالت هر صفحه برای همه‌ی خانواده‌ها یکی است: [SHARED-PAGE-CATALOG.md](../SHARED-PAGE-CATALOG.md). موبایل و ویندوز همان صفحه و همان قرارداد را دارند؛ زیر ۷۶۸px جدول‌ها کارت می‌شوند.

## قواعد حسابداری

- بیعانه و پیش‌دریافت بدهی است تا کالا/خدمت تحویل شود؛ درآمد فقط با فاکتور شناخته می‌شود (یک موتور: `order_deposits`).
- فروش ≠ درآمد تحقق‌یافته ≠ سود: سود فقط از گزارش سود می‌آید و با بهای نامعلوم، «نامعلوم» است.
- کمیسیون از قاعده و نرخ می‌آید، نه از درصدی روی کل فروش.
- جلسه‌ی «نیامد» درآمد نیست؛ بیعانه‌اش طبق تصمیم کسب‌وکار برگشت یا ضبط می‌شود.

## شکاف‌های خانواده

هیچ قابلیت ساخته‌نشده‌ای در رجیستری برای این خانواده ثبت نیست.

## بر اساس اندازه

تک‌نفره: صاحب کار همه‌ی نقش‌ها را دارد و منو با آچار کوتاه می‌شود. کوچک (چند نفر): نقش‌های پایه کافی است. متوسط: نقش سفارشی در `/governance?tab=permissions` و محدودیت شعبه/انبار. بزرگ: چند شعبه و گردش‌کار تأیید در `/approvals?tab=workflows`. این مرزها تنظیم کسب‌وکار است، نه قاعده‌ی محصول.
