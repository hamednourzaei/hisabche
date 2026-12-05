# خانواده‌ی حرفه‌ای و اداری (`professional_office`)

<!-- GENERATED from code by packages/ui/src/__tests__/industry-docs — do not edit by hand. Update: `node scripts/industry/generate-industry-docs.mjs` -->

## مدل عملیاتی

دانش و وقت فروخته می‌شود: مشاوره، نگهبانی، واسطه‌گری ملک. کالایی در کار نیست، قرارداد ماهانه یا پروژه‌ای است و درآمد از صورت‌حساب دوره‌ای می‌آید.

## چرخه‌ی تراکنش

1. قرارداد
2. انجام کار
3. ثبت ساعت/خدمت
4. صورت‌حساب
5. وصول
6. گزارش به مشتری

## صنف‌های این خانواده

| صنف | پروفایل | archetype | قابلیت‌های روشن | ساخته‌نشده |
| --- | --- | --- | --- | --- |
| [املاک و مشاورین](../realEstate/README.md) (`realEstate`) | `specialized` | `GENERIC_BUSINESS` | `measurement`، `multi_unit`، `contracts_recurring` | — |
| [خدمات امنیتی](../security/README.md) (`security`) | `specialized` | `GENERIC_BUSINESS` | `multi_unit`، `contracts_recurring` | — |
| [مشاوره و حسابداری](../consulting/README.md) (`consulting`) | `specialized` | `GENERIC_BUSINESS` | `project_costing`، `timesheet_billing`، `contracts_recurring` | — |
| [ترجمه و دارالترجمه](../translation/README.md) (`translation`) | `specialized` | `GENERIC_BUSINESS` | `resource_capacity`، `project_costing`، `timesheet_billing` | — |

## پنج گردش کار

### اصلی (خدمت تا صورت‌حساب)

1. مشتری و شرایطش (`POST /customers` (آفلاین: در دسترس)).
2. خدمت انجام‌شده = جلسه (`POST /service-delivery/sessions` (آفلاین: در دسترس)).
3. فاکتور فروش در `/invoices/new` ثبت می‌شود (`POST /invoices` (آفلاین: در دسترس)).
4. دریافت پول روی همان فاکتور یا از صفحه‌ی مشتری ثبت می‌شود (`POST /payments` (آفلاین: در دسترس)).

### مالی

1. فاکتورهای باز (`GET /payments/open-invoices/:x/:x` (آفلاین: در دسترس)).
2. دریافت پول روی همان فاکتور یا از صفحه‌ی مشتری ثبت می‌شود (`POST /payments` (آفلاین: در دسترس)).
3. پیگیری وصول در `/customers?tab=outreach`.
4. ساعت کار در `/team-and-payroll?tab=pay&view=timesheets`.

### منابع (آدم و وقت)

1. کارمندان (`GET /employees` (آفلاین: در دسترس)).
2. حضور و غیاب (`GET /attendance-sheet` (آفلاین: در دسترس)).
3. مرخصی (`GET /leaves` (آفلاین: در دسترس)).
4. صورت‌حساب از روی ساعت کار در محصول نیست — در بخش شکاف‌ها آمده است.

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
| طلب از مشتریان | `GET /customers` (آفلاین: در دسترس) (مانده به تفکیک ارز) |
| فروش دوره | `GET /analytics/sales` (آفلاین: در دسترس) |
| خدمت‌های امروز | `GET /analytics/dashboard/today-sessions` (آفلاین: در دسترس) |
| حقوق دوره | `GET /payrolls/summary` (آفلاین: در دسترس) |
| سود به تفکیک ارز | `GET /accounting/profit-report/by-currency` (آفلاین: در دسترس) |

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
- خدمت انجام‌نشده درآمد نیست، حتی اگر پولش آمده باشد.

## شکاف‌های خانواده

هیچ قابلیت ساخته‌نشده‌ای در رجیستری برای این خانواده ثبت نیست.

## بر اساس اندازه

تک‌نفره: صاحب کار همه‌ی نقش‌ها را دارد و منو با آچار کوتاه می‌شود. کوچک (چند نفر): نقش‌های پایه کافی است. متوسط: نقش سفارشی در `/governance?tab=permissions` و محدودیت شعبه/انبار. بزرگ: چند شعبه و گردش‌کار تأیید در `/approvals?tab=workflows`. این مرزها تنظیم کسب‌وکار است، نه قاعده‌ی محصول.
