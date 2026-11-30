# موبایل و لوازم جانبی — عملیات و تراکنش

<!-- GENERATED from code by packages/ui/src/__tests__/industry-docs — do not edit by hand. Update: `node scripts/industry/generate-industry-docs.mjs` -->

این صنف سند دستی جدا ندارد. این سند از [خانواده‌ی «خرده‌فروشی»](../families/retail.md) و از پروفایل همین صنف در کد ساخته شده و چیزی بیش از کد وعده نمی‌دهد. نزدیک‌ترین سند دستی: [repairs/OPERATIONS-AND-TRANSACTIONS.md](../repairs/OPERATIONS-AND-TRANSACTIONS.md) — همان مشخصات را می‌خواند.

## قواعد حسابداری خانواده

- فروش ≠ درآمد تحقق‌یافته ≠ سود: سود فقط از گزارش سود می‌آید و با بهای نامعلوم، «نامعلوم» است.
- بیعانه و پیش‌دریافت بدهی است تا کالا/خدمت تحویل شود؛ درآمد فقط با فاکتور شناخته می‌شود (یک موتور: `order_deposits`).
- فاکتور ارزِ دیگر بدون نرخ ثبت نمی‌شود؛ نرخ روی همان فاکتور منجمد است و مانده‌ی طرف حساب به تفکیک ارز است.
- ارزش موجودی = قیمت خرید؛ روش بها (FIFO یا میانگین موزون) در تنظیمات انبار است (`GET /inventory/settings` (آفلاین: در دسترس)).
- فروش بیش از موجودی رد نمی‌شود؛ ثبت می‌شود و تعارض می‌سازد.

## موتورهای اختصاصی که این صنف روشن می‌کند

| موتور | قابلیت‌ها | آفلاین |
| --- | --- | --- |
| `inventory_catalog` | `variants`، `serialized_items` | روی دستگاه هم اجرا می‌شود · `partial` |
| `work_orders_repair` | `work_queue_sla` | فقط آنلاین · `partial` |
| `quality_claims` | `warranty_claims` | روی دستگاه هم اجرا می‌شود · `partial` |

## DNA عملیاتی

- عرضه: `UNRESOLVED` · دریافت سفارش: `WALK_IN` · انبار: `UNRESOLVED`
- تسویه: `IMMEDIATE_SETTLEMENT` · نیروی کار: `UNRESOLVED` · مشتری: `STANDARD_PARTY`
