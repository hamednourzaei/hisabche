# تولیدی و کارگاه (`manufacturing`)

<!-- GENERATED from code by packages/ui/src/__tests__/industry-docs — do not edit by hand. Update: `node scripts/industry/generate-industry-docs.mjs` -->

## حقایق از کد

| | |
| --- | --- |
| شناسه | `manufacturing` |
| نام | تولیدی و کارگاه · تولیدی و کارگاه · Manufacturing and workshop |
| نوع | صنف |
| خانواده | [تولید](../families/manufacturing.md) |
| پروفایل | `specialized` |
| archetype | `GENERIC_BUSINESS` |

**وضعیت**

- سفر پایه (ثبت‌نام → اولین فروش → سود و زیان): `EXISTING_BUT_INCOMPLETE` — `backend/src/__tests__/manufacturing-page-500s.test.ts`، `backend/src/__tests__/financial-flows-e2e.test.ts`، `backend/src/__tests__/journey-industries-1.pg.test.ts`
- تجربه‌ی اختصاصی صنف: `EXISTING_BUT_INCOMPLETE`

**DNA عملیاتی** (از `inferOperationalDna`)

| محور | مقدار |
| --- | --- |
| offering | `PHYSICAL_GOODS` |
| intake | `WALK_IN` |
| inventory | `RAW_MATERIALS`، `FINISHED_GOODS` |
| settlement | `IMMEDIATE_SETTLEMENT` |
| workforce | `UNRESOLVED` |
| customer | `STANDARD_PARTY` |
| topology | `SINGLE_LOCATION` |

**ماژول‌های فعال:** `accounting`، `customers`، `inventory`، `invoices`، `payroll`، `products`، `team`، `warehouse`

**منوی پیشنهادی — پنهان می‌شود:** `/till`

**داشبورد (ترتیب):** `manufacturing`، `workQueue`، `kpis`، `chart`، `insights`، `activities`

**کالای تازه:** واحد `piece` · فیلدهای جلو: `unit`، `quantity`

**ستون‌های اضافه‌ی فاکتور:** —

**قابلیت‌های روشن**

| قابلیت | وضعیت | موتور · آفلاین | شاهد یا محدودیت |
| --- | --- | --- | --- |
| `multi_unit` | `EXISTING_AND_VERIFIED` | `sales_invoice` · available | `packages/ui/src/__tests__/product-unit-set.test.ts` |
| `recipe_bom` | `EXISTING_BUT_INCOMPLETE` | `production_bom` · partial | `MRP_SCHEDULING_SERVER_ONLY` |
| `quality_inspection` | `EXISTING_BUT_INCOMPLETE` | `quality_claims` · partial | `SERVER_ONLY_QUALITY_LOG` |
| `cost_allocation` | `EXISTING_BUT_INCOMPLETE` | `costing_ledger` · available | `OVERHEAD_ALLOCATION_NOT_CONFIGURED` |
| `production_batch` | `EXISTING_BUT_INCOMPLETE` | `production_bom` · partial | `PRODUCTION_BATCH_ONLINE_ONLY` |

## تفاوت با خانواده‌ی «تولید»

### هویت و مدل کسب‌وکار

پروفایل اختصاصی دارد (5 قابلیت روشن).

### گردش کار روزانه

مانند خانواده‌ی «تولید» — تفاوتی نیست. سند: [DAILY-WORKFLOW.md](./DAILY-WORKFLOW.md)

### صفحه‌به‌صفحه

فرم کالا این فیلدها را جلو می‌گذارد: `unit`، `quantity`. منوی پیشنهادی این نشانی‌ها را پنهان می‌کند: `/till`. سند: [PAGE-BY-PAGE-UX.md](./PAGE-BY-PAGE-UX.md)

### عملیات و تراکنش

مانند خانواده‌ی «تولید» — تفاوتی نیست. سند: [OPERATIONS-AND-TRANSACTIONS.md](./OPERATIONS-AND-TRANSACTIONS.md)

### KPI و گزارش

مانند خانواده‌ی «تولید» — تفاوتی نیست. سند: [KPI-AND-REPORTS.md](./KPI-AND-REPORTS.md)

### نقش‌ها و دسترسی

مانند خانواده‌ی «تولید» — تفاوتی نیست. سند: [ROLES-AND-PERMISSIONS.md](./ROLES-AND-PERMISSIONS.md)

### آفلاین و دستگاه

موتورهای این صنف که فقط آنلاین کار می‌کنند: `production_bom`. سند: [OFFLINE-AND-DEVICE.md](./OFFLINE-AND-DEVICE.md)

### شکاف‌ها و نیازمندی‌ها

نیمه‌کاره: `recipe_bom` (`MRP_SCHEDULING_SERVER_ONLY`)؛ `quality_inspection` (`SERVER_ONLY_QUALITY_LOG`)؛ `cost_allocation` (`OVERHEAD_ALLOCATION_NOT_CONFIGURED`)؛ `production_batch` (`PRODUCTION_BATCH_ONLINE_ONLY`). سند: [GAPS-AND-REQUIREMENTS.md](./GAPS-AND-REQUIREMENTS.md)
