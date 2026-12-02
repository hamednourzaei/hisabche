# Engine Integration Matrix

> **Last Verified Commit:** `23e78bed` | **Date:** `2026-12-02`  
> Canonical Source: `packages/validation/src/schemas/business-capabilities.ts` (`ENGINE_KEYS`, `CORE_DEFINITIONS`, `FEATURE_FLAG_KEYS`) & `packages/validation/src/schemas/industry-packs.ts`.

---

## 1. The 22 Canonical Domain Engines (`ENGINE_KEYS`)

Every engine below has verified source files on disk for `service`, `localEngine`, `clientHook`, and `uiHost`. However, **15/22** have `offlineStatus: 'partial'`, **11/22** have `offline: 'online_required'`, and **4/22** have `structure: 'route_owned'` (domain logic lives in route handlers rather than a dedicated service).

|   # | Engine Key               | Pack            | Structure       | Offline Status | Offline Mode      | Canonical Service / Route                                           | UI Host                          | Audit Status                                  |
| --: | ------------------------ | --------------- | --------------- | -------------- | ----------------- | ------------------------------------------------------------------- | -------------------------------- | --------------------------------------------- |
|   1 | `sales_invoice`          | `core`          | `service_owned` | `available`    | `local`           | `backend/src/services/invoice.service.ts`                           | `invoice-builder-container.tsx`  | `IMPLEMENTED_AND_VERIFIED`                    |
|   2 | `sales_orders`           | `operations`    | `service_owned` | `partial`      | `online_required` | `backend/src/services/orders/orders.service.ts`                     | `sales-orders-container.tsx`     | `PARTIALLY_IMPLEMENTED`                       |
|   3 | `appointments_resources` | `workforce`     | `service_owned` | `partial`      | `local`           | `backend/src/services/service-delivery/service-delivery.service.ts` | `service-delivery-container.tsx` | `PARTIALLY_IMPLEMENTED`                       |
|   4 | `work_orders_repair`     | `workforce`     | `service_owned` | `partial`      | `online_required` | `backend/src/services/repair/repair-ticket.service.ts`              | `repair-tickets-section.tsx`     | `PARTIALLY_IMPLEMENTED`                       |
|   5 | `projects_time`          | `workforce`     | `service_owned` | `partial`      | `online_required` | `backend/src/services/project.service.ts`                           | `timesheets-container.tsx`       | `PARTIALLY_IMPLEMENTED`                       |
|   6 | `production_bom`         | `manufacturing` | `service_owned` | `partial`      | `online_required` | `backend/src/services/manufacturing.service.ts`                     | `manufacturing-container.tsx`    | `PARTIALLY_IMPLEMENTED`                       |
|   7 | `procurement`            | `operations`    | `service_owned` | `available`    | `local`           | `backend/src/services/purchasing.service.ts`                        | `Warehouse-container.tsx`        | `IMPLEMENTED_AND_VERIFIED`                    |
|   8 | `delivery_logistics`     | `operations`    | `service_owned` | `partial`      | `online_required` | `backend/src/services/transport/transport.service.ts`               | `sales-orders-container.tsx`     | `PARTIALLY_IMPLEMENTED`                       |
|   9 | `quality_claims`         | `operations`    | `service_owned` | `partial`      | `local`           | `backend/src/services/sales/warranty.service.ts`                    | `warranties-section.tsx`         | `PARTIALLY_IMPLEMENTED`                       |
|  10 | `contracts_recurring`    | `operations`    | `route_owned`   | `partial`      | `online_required` | `backend/src/routes/contracts.routes.ts`                            | `contracts-section.tsx`          | `PARTIALLY_IMPLEMENTED`                       |
|  11 | `assets_rental`          | `operations`    | `service_owned` | `partial`      | `online_required` | `backend/src/services/assets/assets.service.ts`                     | `assets-container.tsx`           | `PARTIALLY_IMPLEMENTED`                       |
|  12 | `agriculture_livestock`  | `operations`    | `route_owned`   | `partial`      | `online_required` | `backend/src/routes/agriculture.routes.ts`                          | `agriculture-panel.tsx`          | `PARTIALLY_IMPLEMENTED`                       |
|  13 | `costing_ledger`         | `core`          | `service_owned` | `available`    | `local`           | `backend/src/services/accounting/accounting.service.ts`             | `IncomeStatementTab.tsx`         | `IMPLEMENTED_AND_VERIFIED`                    |
|  14 | `forecast_insights`      | `intelligence`  | `service_owned` | `partial`      | `online_required` | `backend/src/services/intelligence/forecast.service.ts`             | `owner-command-center.tsx`       | `PARTIALLY_IMPLEMENTED`                       |
|  15 | `inventory_catalog`      | `core`          | `service_owned` | `partial`      | `local`           | `backend/src/services/warehouse.service.ts`                         | `product-variants-section.tsx`   | `PARTIALLY_IMPLEMENTED`                       |
|  16 | `pricing_rates`          | `core`          | `service_owned` | `available`    | `local`           | `backend/src/services/pricing/metal-rates.service.ts`               | `price-lists-panel.tsx`          | `IMPLEMENTED_AND_VERIFIED`                    |
|  17 | `deposits_installments`  | `operations`    | `service_owned` | `available`    | `local`           | `backend/src/services/sales/order-deposit.service.ts`               | `invoices-container.tsx`         | `IMPLEMENTED_AND_VERIFIED`                    |
|  18 | `package_credits`        | `workforce`     | `route_owned`   | `partial`      | `local`           | `backend/src/routes/package-credits.routes.ts`                      | `service-delivery-container.tsx` | `PARTIALLY_IMPLEMENTED`                       |
|  19 | `workforce_payroll`      | `workforce`     | `route_owned`   | `available`    | `local`           | `backend/src/routes/human-resources.routes.ts`                      | `employee-detail-container.tsx`  | `IMPLEMENTED_AND_VERIFIED` (route-owned debt) |
|  20 | `approvals_workflow`     | `approvals`     | `service_owned` | `partial`      | `online_required` | `backend/src/services/workflow.service.ts`                          | `approvals-container.tsx`        | `PARTIALLY_IMPLEMENTED`                       |
|  21 | `exchange`               | `core`          | `service_owned` | `partial`      | `online_required` | `backend/src/services/exchange/exchange.service.ts`                 | `exchange-section.tsx`           | `PARTIALLY_IMPLEMENTED`                       |
|  22 | `vertical_ops`           | `operations`    | `service_owned` | `available`    | `local`           | `backend/src/services/vertical-ops.service.ts`                      | `vertical-ops-panel.tsx`         | `IMPLEMENTED_AND_VERIFIED`                    |

---

## 2. 12 Operational Cores (`C1`–`C12`) & 15 Feature Flags

- **12 Cores (`CORE_IDS`):** `C1` Trade & Inventory, `C2` POS & Cash, `C3` Orders & Fulfillment, `C4` Booking & Resources, `C5` Service & Work Orders, `C6` Production, `C7` Projects & Time, `C8` Recurring/Contracts/Installments, `C9` Workforce, `C10` Engagement & Public (default OFF), `C11` Assets/Maintenance/Vault, `C12` Dispatch & Fleet.
- **15 Feature Flags (`FEATURE_FLAG_KEYS`):** `measured_quantity`, `variant_matrix`, `serial_imei_vin`, `batch_lot_fefo`, `unique_piece`, `roll_length_remnants`, `dual_balance_metal`, `multi_currency_drawer`, `recipe_consumption`, `restricted_data_class`, `regulated_checks`, `consent_media_evidence`, `resource_types`, `fitment_catalog`, `recurring_billing`.
- **Verification:** `check-capability-completeness.ts` (`pnpm lifecycle:check`) and `v11-architecture-acceptance.test.ts` pass.

---

## 3. 10 ERP Engine Clusters & 10 Customer Engagement Clusters

- **10 ERP Clusters (`erp_engines` across 67 packs = 670 cells):** Declared and dependency-checked in `industry-packs.ts` (`v11-architecture-acceptance.test.ts` 6/6). Operational coverage varies by underlying canonical engine (`PARTIALLY_IMPLEMENTED` where offline/service links are partial).
- **10 Customer Engagement Clusters (`engagement_engines` across 67 packs = 670 cells):** All applicable cells are `AVAILABLE_OFF_BY_DEFAULT`, and irrelevant industries are `NOT_APPLICABLE` (verified in `v11-architecture-acceptance.test.ts` + `engagement-policy.ts` + `customer-portal.routes.ts`).
