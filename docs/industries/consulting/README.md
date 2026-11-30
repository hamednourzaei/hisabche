# مشاوره و حسابداری (`consulting`)

<!-- GENERATED from code by packages/ui/src/__tests__/industry-docs — do not edit by hand. Update: `node scripts/industry/generate-industry-docs.mjs` -->

## حقایق از کد

| | |
| --- | --- |
| شناسه | `consulting` |
| نام | مشاوره و حسابداری · مشاوره و حسابداری · Consulting and accounting |
| نوع | صنف |
| خانواده | [حرفه‌ای و اداری](../families/professional_office.md) |
| پروفایل | `specialized` |
| archetype | `GENERIC_BUSINESS` |

**وضعیت**

- سفر پایه (ثبت‌نام → اولین فروش → سود و زیان): `EXISTING_BUT_INCOMPLETE` — `backend/src/__tests__/v60-http-families.test.ts`، `backend/src/__tests__/financial-flows-e2e.test.ts`، `backend/src/__tests__/journey-industries-3.pg.test.ts`
- تجربه‌ی اختصاصی صنف: `EXISTING_BUT_INCOMPLETE`

**DNA عملیاتی** (از `inferOperationalDna`)

| محور | مقدار |
| --- | --- |
| offering | `DELIVERABLE_SERVICE` |
| intake | `WALK_IN` |
| inventory | `NONE` |
| settlement | `IMMEDIATE_SETTLEMENT`، `CUSTOMER_CREDIT` |
| workforce | `UNRESOLVED` |
| customer | `STANDARD_PARTY` |
| topology | `SINGLE_LOCATION` |

**ماژول‌های فعال:** `accounting`، `customers`، `invoices`، `payroll`، `team`

**منوی پیشنهادی — پنهان می‌شود:** `/manufacturing`، `/market-seller`، `/till`، `/warehouse`

**داشبورد (ترتیب):** `kpis`، `workQueue`، `chart`، `insights`، `activities`، `manufacturing`

**کالای تازه:** واحد `piece` · فیلدهای جلو: —

**ستون‌های اضافه‌ی فاکتور:** —

**قابلیت‌های روشن**

| قابلیت | وضعیت | موتور · آفلاین | شاهد یا محدودیت |
| --- | --- | --- | --- |
| `project_costing` | `EXISTING_BUT_INCOMPLETE` | `projects_time` · partial | `NO_OVERHEAD_ALLOCATION` |
| `timesheet_billing` | `EXISTING_BUT_INCOMPLETE` | `projects_time` · partial | `MILESTONE_INVOICE_WIRING_PARTIAL` |
| `contracts_recurring` | `EXISTING_BUT_INCOMPLETE` | `contracts_recurring` · partial | `CONTRACT_BILL_INVOICE_SERVER_ONLY` |

## تفاوت با خانواده‌ی «حرفه‌ای و اداری»

### هویت و مدل کسب‌وکار

پروفایل اختصاصی دارد (3 قابلیت روشن).

### گردش کار روزانه

مانند خانواده‌ی «حرفه‌ای و اداری» — تفاوتی نیست. سند: [DAILY-WORKFLOW.md](./DAILY-WORKFLOW.md)

### صفحه‌به‌صفحه

منوی پیشنهادی این نشانی‌ها را پنهان می‌کند: `/manufacturing`، `/market-seller`، `/till`، `/warehouse`. سند: [PAGE-BY-PAGE-UX.md](./PAGE-BY-PAGE-UX.md)

### عملیات و تراکنش

مانند خانواده‌ی «حرفه‌ای و اداری» — تفاوتی نیست. سند: [OPERATIONS-AND-TRANSACTIONS.md](./OPERATIONS-AND-TRANSACTIONS.md)

### KPI و گزارش

مانند خانواده‌ی «حرفه‌ای و اداری» — تفاوتی نیست. سند: [KPI-AND-REPORTS.md](./KPI-AND-REPORTS.md)

### نقش‌ها و دسترسی

مانند خانواده‌ی «حرفه‌ای و اداری» — تفاوتی نیست. سند: [ROLES-AND-PERMISSIONS.md](./ROLES-AND-PERMISSIONS.md)

### آفلاین و دستگاه

موتورهای این صنف که فقط آنلاین کار می‌کنند: `projects_time`، `contracts_recurring`. سند: [OFFLINE-AND-DEVICE.md](./OFFLINE-AND-DEVICE.md)

### شکاف‌ها و نیازمندی‌ها

نیمه‌کاره: `project_costing` (`NO_OVERHEAD_ALLOCATION`)؛ `timesheet_billing` (`MILESTONE_INVOICE_WIRING_PARTIAL`)؛ `contracts_recurring` (`CONTRACT_BILL_INVOICE_SERVER_ONLY`). سند: [GAPS-AND-REQUIREMENTS.md](./GAPS-AND-REQUIREMENTS.md)
