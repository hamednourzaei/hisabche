# حمل بار و باربری — عملیات و تراکنش

<!-- GENERATED from code by packages/ui/src/__tests__/industry-docs — do not edit by hand. Update: `node scripts/industry/generate-industry-docs.mjs` -->

این صنف سند دستی جدا ندارد. این سند از [خانواده‌ی «حمل‌ونقل»](../families/transport.md) و از پروفایل همین صنف در کد ساخته شده و چیزی بیش از کد وعده نمی‌دهد.

## قواعد حسابداری خانواده

- فروش ≠ درآمد تحقق‌یافته ≠ سود: سود فقط از گزارش سود می‌آید و با بهای نامعلوم، «نامعلوم» است.
- بیعانه و پیش‌دریافت بدهی است تا کالا/خدمت تحویل شود؛ درآمد فقط با فاکتور شناخته می‌شود (یک موتور: `order_deposits`).
- فاکتور ارزِ دیگر بدون نرخ ثبت نمی‌شود؛ نرخ روی همان فاکتور منجمد است و مانده‌ی طرف حساب به تفکیک ارز است.
- سفر تحویل‌نشده درآمد نیست.

## موتورهای اختصاصی که این صنف روشن می‌کند

| موتور | قابلیت‌ها | آفلاین |
| --- | --- | --- |
| `sales_invoice` | `measurement`، `multi_unit` | روی دستگاه هم اجرا می‌شود · `available` |
| `delivery_logistics` | `delivery_pod`، `fleet_dispatch` | فقط آنلاین · `partial` |

## DNA عملیاتی

- عرضه: `DELIVERABLE_SERVICE` · دریافت سفارش: `WALK_IN` · انبار: `NONE`
- تسویه: `IMMEDIATE_SETTLEMENT` · نیروی کار: `UNRESOLVED` · مشتری: `STANDARD_PARTY`
