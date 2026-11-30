# ساخت‌وساز و پیمانکاری — عملیات و تراکنش

<!-- GENERATED from code by packages/ui/src/__tests__/industry-docs — do not edit by hand. Update: `node scripts/industry/generate-industry-docs.mjs` -->

این صنف سند دستی جدا ندارد. این سند از [خانواده‌ی «ساخت‌وساز»](../families/construction.md) و از پروفایل همین صنف در کد ساخته شده و چیزی بیش از کد وعده نمی‌دهد.

## قواعد حسابداری خانواده

- بیعانه و پیش‌دریافت بدهی است تا کالا/خدمت تحویل شود؛ درآمد فقط با فاکتور شناخته می‌شود (یک موتور: `order_deposits`).
- فروش ≠ درآمد تحقق‌یافته ≠ سود: سود فقط از گزارش سود می‌آید و با بهای نامعلوم، «نامعلوم» است.
- فاکتور ارزِ دیگر بدون نرخ ثبت نمی‌شود؛ نرخ روی همان فاکتور منجمد است و مانده‌ی طرف حساب به تفکیک ارز است.
- هزینه‌ی پروژه فقط وقتی به پروژه می‌رسد که مرکز هزینه‌اش گفته شده باشد؛ حدس زده نمی‌شود.

## موتورهای اختصاصی که این صنف روشن می‌کند

| موتور | قابلیت‌ها | آفلاین |
| --- | --- | --- |
| `sales_invoice` | `measurement`، `multi_unit` | روی دستگاه هم اجرا می‌شود · `available` |
| `projects_time` | `project_costing`، `timesheet_billing` | فقط آنلاین · `partial` |

## DNA عملیاتی

- عرضه: `PHYSICAL_GOODS` · دریافت سفارش: `WALK_IN` · انبار: `RAW_MATERIALS`، `FINISHED_GOODS`
- تسویه: `IMMEDIATE_SETTLEMENT` · نیروی کار: `UNRESOLVED` · مشتری: `STANDARD_PARTY`
