# خشک‌شویی — عملیات و تراکنش

<!-- GENERATED from code by packages/ui/src/__tests__/industry-docs — do not edit by hand. Update: `node scripts/industry/generate-industry-docs.mjs` -->

این صنف سند دستی جدا ندارد. این سند از [خانواده‌ی «خدمات شخصی»](../families/personal_services.md) و از پروفایل همین صنف در کد ساخته شده و چیزی بیش از کد وعده نمی‌دهد.

## قواعد حسابداری خانواده

- بیعانه و پیش‌دریافت بدهی است تا کالا/خدمت تحویل شود؛ درآمد فقط با فاکتور شناخته می‌شود (یک موتور: `order_deposits`).
- فروش ≠ درآمد تحقق‌یافته ≠ سود: سود فقط از گزارش سود می‌آید و با بهای نامعلوم، «نامعلوم» است.
- کمیسیون از قاعده و نرخ می‌آید، نه از درصدی روی کل فروش.
- جلسه‌ی «نیامد» درآمد نیست؛ بیعانه‌اش طبق تصمیم کسب‌وکار برگشت یا ضبط می‌شود.

## موتورهای اختصاصی که این صنف روشن می‌کند

| موتور | قابلیت‌ها | آفلاین |
| --- | --- | --- |
| `sales_invoice` | `multi_unit` | روی دستگاه هم اجرا می‌شود · `available` |
| `work_orders_repair` | `work_queue_sla` | فقط آنلاین · `partial` |
| `vertical_ops` | `laundry_item_tracking` | روی دستگاه هم اجرا می‌شود · `available` |

## DNA عملیاتی

- عرضه: `UNRESOLVED` · دریافت سفارش: `WALK_IN` · انبار: `UNRESOLVED`
- تسویه: `IMMEDIATE_SETTLEMENT` · نیروی کار: `UNRESOLVED` · مشتری: `STANDARD_PARTY`
