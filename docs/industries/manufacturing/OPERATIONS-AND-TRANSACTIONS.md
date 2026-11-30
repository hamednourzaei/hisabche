# تولیدی و کارگاه — عملیات و تراکنش

<!-- GENERATED from code by packages/ui/src/__tests__/industry-docs — do not edit by hand. Update: `node scripts/industry/generate-industry-docs.mjs` -->

این صنف سند دستی جدا ندارد. این سند از [خانواده‌ی «تولید»](../families/manufacturing.md) و از پروفایل همین صنف در کد ساخته شده و چیزی بیش از کد وعده نمی‌دهد.

## قواعد حسابداری خانواده

- تولید فقط آنلاین است و سند دفتر کل نمی‌زند (کار در جریان و سربار تصمیم صاحب کار است).
- گردکردن بها چهار رقم اعشار است، جدا از گردکردن قیمت.
- فروش ≠ درآمد تحقق‌یافته ≠ سود: سود فقط از گزارش سود می‌آید و با بهای نامعلوم، «نامعلوم» است.
- فاکتور ارزِ دیگر بدون نرخ ثبت نمی‌شود؛ نرخ روی همان فاکتور منجمد است و مانده‌ی طرف حساب به تفکیک ارز است.

## موتورهای اختصاصی که این صنف روشن می‌کند

| موتور | قابلیت‌ها | آفلاین |
| --- | --- | --- |
| `sales_invoice` | `multi_unit` | روی دستگاه هم اجرا می‌شود · `available` |
| `production_bom` | `recipe_bom`، `production_batch` | فقط آنلاین · `partial` |
| `quality_claims` | `quality_inspection` | روی دستگاه هم اجرا می‌شود · `partial` |
| `costing_ledger` | `cost_allocation` | روی دستگاه هم اجرا می‌شود · `available` |

## DNA عملیاتی

- عرضه: `PHYSICAL_GOODS` · دریافت سفارش: `WALK_IN` · انبار: `RAW_MATERIALS`، `FINISHED_GOODS`
- تسویه: `IMMEDIATE_SETTLEMENT` · نیروی کار: `UNRESOLVED` · مشتری: `STANDARD_PARTY`
