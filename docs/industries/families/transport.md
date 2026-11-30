# خانواده‌ی حمل‌ونقل (`transport`)

<!-- GENERATED from code by packages/ui/src/__tests__/industry-docs — do not edit by hand. Update: `node scripts/industry/generate-industry-docs.mjs` -->

## مدل عملیاتی

خدمت جابه‌جایی فروخته می‌شود: بار یا مسافر، با وسیله و راننده. درآمد به سفر و مسافت بسته است و هزینه‌ی اصلی سوخت، نگهداری و دستمزد است.

## چرخه‌ی تراکنش

1. سفارش حمل
2. تخصیص وسیله
3. سفر
4. تحویل
5. صورت‌حساب
6. تسویه‌ی راننده

## صنف‌های این خانواده

| صنف | پروفایل | archetype | قابلیت‌های روشن | ساخته‌نشده |
| --- | --- | --- | --- | --- |
| [ترانسپورت و باربری](../transport/README.md) (`transport`) | `specialized` | `GENERIC_BUSINESS` | `multi_unit`، `delivery_pod`، `fleet_dispatch` | — |
| [حمل بار و باربری](../freightTransport/README.md) (`freightTransport`) | `specialized` | `GENERIC_BUSINESS` | `measurement`، `multi_unit`، `delivery_pod`، `fleet_dispatch` | — |
| [مسافربری](../passengerTransport/README.md) (`passengerTransport`) | `specialized` | `GENERIC_BUSINESS` | `multi_unit`، `fleet_dispatch` | — |
| [پیک و تحویل بسته](../courier/README.md) (`courier`) | `specialized` | `GENERIC_BUSINESS` | `delivery_pod`، `fleet_dispatch` | — |

## پنج گردش کار

### اصلی (سفر)

1. سفر به‌صورت جلسه‌ی خدمت ثبت می‌شود (`POST /service-delivery/sessions` (آفلاین: در دسترس)).
2. تحویل فاکتور می‌سازد (`POST /service-delivery/sessions/:x/deliver` (آفلاین: در دسترس)).
3. دریافت پول روی همان فاکتور یا از صفحه‌ی مشتری ثبت می‌شود (`POST /payments` (آفلاین: در دسترس)).
4. وسیله با رزرو منبع نگه داشته می‌شود (`POST /resource-bookings` (آفلاین: در دسترس)).

### مالی

1. دریافت پول روی همان فاکتور یا از صفحه‌ی مشتری ثبت می‌شود (`POST /payments` (آفلاین: در دسترس)).
2. فاکتورهای باز هر مشتری (`GET /payments/open-invoices/:x/:x` (آفلاین: در دسترس)).
3. هزینه‌ی سوخت = فاکتور خرید (`/invoices?type=purchase`).
4. سود به تفکیک ارز (`GET /accounting/profit-report/by-currency` (آفلاین: در دسترس)).

### منابع (وسیله)

1. رزرو وسیله (`GET /resource-bookings` (آفلاین: در دسترس)).
2. آزادکردن رزرو (`POST /resource-bookings/:x/release` (آفلاین: در دسترس)).
3. قطعه و سوخت کالاست (`GET /products` (آفلاین: در دسترس)).
4. ناوگان و اعزام در محصول نیست — در بخش شکاف‌ها آمده است.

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
| سفرهای امروز | `GET /analytics/dashboard/today-sessions` (آفلاین: در دسترس) |
| طلب از مشتریان | `GET /customers` (آفلاین: در دسترس) (مانده به تفکیک ارز) |
| فروش دوره | `GET /analytics/sales` (آفلاین: در دسترس) |
| رزرو وسیله‌ها | `GET /resource-bookings` (آفلاین: در دسترس) |
| حقوق دوره | `GET /payrolls/summary` (آفلاین: در دسترس) |

## صفحه‌ها

| نشانی | این خانواده آنجا چه می‌خواند |
| --- | --- |
| `/customers` | طرف حساب، مانده به تفکیک ارز، پیگیری (`GET /customers` (آفلاین: در دسترس)، `GET /customers/:x/accounting` (آفلاین: در دسترس)). |
| `/invoices` | فروش، خرید، مرجوعی و قیمت‌گذاری در یک جدول (`GET /invoices` (آفلاین: در دسترس)). |
| `/team-and-payroll` | کارمند، حضور و غیاب، حقوق (`GET /employees` (آفلاین: در دسترس)، `GET /payrolls` (آفلاین: در دسترس)). |
| `/accounting` | دفتر، خزانه و گزارش‌ها (`GET /accounting/accounts` (آفلاین: در دسترس)). |

چیدمان، اقدام‌ها و ده حالت هر صفحه برای همه‌ی خانواده‌ها یکی است: [SHARED-PAGE-CATALOG.md](../SHARED-PAGE-CATALOG.md). موبایل و ویندوز همان صفحه و همان قرارداد را دارند؛ زیر ۷۶۸px جدول‌ها کارت می‌شوند.

## قواعد حسابداری

- فروش ≠ درآمد تحقق‌یافته ≠ سود: سود فقط از گزارش سود می‌آید و با بهای نامعلوم، «نامعلوم» است.
- بیعانه و پیش‌دریافت بدهی است تا کالا/خدمت تحویل شود؛ درآمد فقط با فاکتور شناخته می‌شود (یک موتور: `order_deposits`).
- فاکتور ارزِ دیگر بدون نرخ ثبت نمی‌شود؛ نرخ روی همان فاکتور منجمد است و مانده‌ی طرف حساب به تفکیک ارز است.
- سفر تحویل‌نشده درآمد نیست.

## شکاف‌های خانواده

هیچ قابلیت ساخته‌نشده‌ای در رجیستری برای این خانواده ثبت نیست.

## بر اساس اندازه

تک‌نفره: صاحب کار همه‌ی نقش‌ها را دارد و منو با آچار کوتاه می‌شود. کوچک (چند نفر): نقش‌های پایه کافی است. متوسط: نقش سفارشی در `/governance?tab=permissions` و محدودیت شعبه/انبار. بزرگ: چند شعبه و گردش‌کار تأیید در `/approvals?tab=workflows`. این مرزها تنظیم کسب‌وکار است، نه قاعده‌ی محصول.
