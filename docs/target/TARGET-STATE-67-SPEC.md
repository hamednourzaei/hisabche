Complete 67-Industry UI, Routes, Tabs, Domain Engines, Actions, and Online/Offline Platform Behavior

**Document type:** Target-state product specification  
**Product:** Hisabche — Offline-first business operating system  
**Platforms:** Web, Windows Desktop, Android Mobile  
**Industry coverage:** 67 industry profiles  
**Architecture principle:** One shared domain platform, one permission model, one local engine, one synchronization protocol, 67 explicit industry compositions  
**Status:** Target-state specification. It does not claim that every listed route, control, or capability already exists in the current repository.

---

# 0. How to read and implement this document

This document describes the product users should ultimately receive. It is not a code audit and it is not a proposal to create a second application beside the existing Hisabche implementation.

The route names below are **canonical target route identifiers**. Before implementation, map each one to the actual route already present in the repository. If an equivalent route exists under a different path, preserve the existing route and record the mapping. Do not create duplicate pages just to match this document.

For every route, the implementation must define:

1. Purpose and intended user.
2. Page-level permission and capability requirements.
3. Tabs and nested tabs.
4. Filters, columns, forms, detail panels, and empty/loading/error states.
5. Every visible action: label, permission, validation, state transition, domain command, result, and audit event.
6. Online behavior.
7. Offline behavior and whether the action is `OFFLINE_ALLOWED`, `DEFERRED_APPROVAL`, or `ONLINE_ONLY`.
8. Web, Windows, and Android presentation behavior.
9. Tests proving both that relevant controls exist and that irrelevant controls do not appear.

A button is not implemented merely because it renders. It is complete only when it has a real handler, validation, authorization, domain operation, persistence path, failure handling, and tests. No fake data, dead buttons, decorative tabs, placeholder success messages, or silent no-op actions are acceptable.

## 0.1 Product-wide design rules

- Keep the primary navigation compact: target eight primary sections. Use contextual tabs inside records and pages rather than adding a new permanent menu item for every engine.
- Primary navigation is a product-level information architecture, not a hard-coded assumption that every industry uses all eight sections.
- Each industry profile explicitly selects its visible navigation entries, page tabs, record sections, actions, fields, and workflow transitions.
- Do not show mechanic-specific vehicle fields to a grocery store, clinic-only patient fields to a tailor, exchange-rate controls to a bakery, or production BOM controls to a barber.
- An irrelevant capability must be rejected by the backend and local domain layer, not merely hidden by CSS.
- Industry selection is not authorization. A role, subscription/entitlement, server policy, owner configuration, and record-level policy must all be checked.
- Public engagement features are private/off by default. The owner must deliberately publish each public surface and choose exactly which fields may leave the workspace.
- Keep the operational interface compact. At desktop 1366×768, the primary task should fit without excessive vertical scrolling. Avoid oversized KPI cards and tall charts.
- Use 4–6 KPI cards maximum on desktop and 2–3 on mobile. Keep 5–7 tabs maximum in one tab strip; group the rest under meaningful sub-navigation.
- Use one primary CTA per page and 2–4 visible secondary actions. Put infrequent or destructive actions in a clearly labeled overflow menu.
- Use design tokens only; no hardcoded colors. All user-facing text must be localized. Support `fa-IR`, `fa-AF`, and `en`, RTL and LTR, Vazirmatn where applicable, and CSS logical properties.
- Financial values must use integer minor units or exact decimal arithmetic according to currency precision. Never use binary floating point for money.
- Quantity and money are separate measures. Weight, volume, length, count, time, and currency must not be conflated.
- Never interpret unknown cost as zero. Never silently turn an unknown unit conversion into a guessed conversion.
- Every list needs search, filters, sorting, pagination or keyset pagination, useful empty state, and permission-aware export.
- Every detail page needs a stable header, status, timeline, contextual actions, linked records, audit history where authorized, and a clear close/archive lifecycle.
- Responsive behavior must change layout, not business semantics.

## 0.2 Canonical action contract

Every button, menu action, row action, keyboard shortcut, and mobile quick action must map to an action contract with these fields:

| Field                   | Required meaning                                                   |
| ----------------------- | ------------------------------------------------------------------ |
| `action_id`             | Stable unique action identifier                                    |
| `industry_scope`        | One or more industry profile keys, or `shared`                     |
| `route` / `record_type` | Where the action is available                                      |
| `permission`            | Explicit permission key; never inferred from visibility            |
| `capability`            | Required domain capability                                         |
| `availability_policy`   | `OFFLINE_ALLOWED`, `DEFERRED_APPROVAL`, or `ONLINE_ONLY`           |
| `preconditions`         | Required record state, data, stock, capacity, device trust, etc.   |
| `validation`            | Client and server validation rules                                 |
| `domain_command`        | Existing domain command/service to invoke                          |
| `local_effect`          | Local transaction and outbox behavior, if allowed                  |
| `server_effect`         | Authoritative server effect                                        |
| `success_result`        | Record state, generated reference, updated balances, or next route |
| `failure_result`        | Typed error, retained draft, retry or conflict resolution          |
| `audit_event`           | Actor, workspace, device, time, action, before/after references    |
| `tests`                 | Positive, negative, offline, permission, and cross-industry tests  |

Destructive actions require confirmation and, where configured, maker-checker approval. A UI confirmation is not a substitute for backend authorization.

## 0.3 Capability visibility and enforcement

A UI element may be shown only when all required conditions pass:

`Visible = IndustryProfileAllows AND RoleAllows AND EntitlementAllows AND OwnerConfigurationAllows AND RecordStateAllows AND PlatformSupports`

The same checks must be repeated at the backend and local command boundary. The UI formula is not a security boundary.

The industry profile controls _what is relevant_. The role controls _who may do it_. The subscription or entitlement controls _what the workspace is licensed to use_. The owner configuration controls _what the business has chosen to expose_. Record state controls _whether the action is currently valid_. Platform support controls _whether the current device can execute it safely_.

---

# 1. Shared lifecycle: registration to final business close

This workflow is shared by all 67 industries. Industry-specific onboarding adds only relevant questions and setup tasks.

## 1.1 Identity and workspace lifecycle

| Step               | Canonical route              | Page content / tabs                                                                   | Actions and results                                                                                                                        |
| ------------------ | ---------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Create account     | `/signup`                    | Email/phone, password or supported identity method, locale, terms and privacy consent | `Create account`, `Verify`, `Resend code`, `Back to login`. Create identity only; do not create a fake workspace before identity is valid. |
| Sign in            | `/login`                     | Credentials, recovery, device/session state                                           | `Sign in`, `Recover account`, `Verify device`, `Sign out other sessions` where supported.                                                  |
| Account recovery   | `/account/recovery`          | Recovery method, verification, password reset                                         | `Send recovery challenge`, `Verify`, `Set new password`, `Cancel`. Never reveal whether an unknown account exists.                         |
| Workspace resolver | `/workspace/select`          | Workspaces, invitations, recent workspace, pending setup                              | `Open workspace`, `Accept invitation`, `Decline invitation`, `Create workspace`, `Switch workspace`.                                       |
| Create workspace   | `/onboarding/workspace`      | Business name, country, timezone, default locale, business identity                   | `Save and continue`, `Save draft`, `Back`. Workspace is the tenancy boundary.                                                              |
| Choose industry    | `/onboarding/industry`       | Searchable 67-industry catalog, category, subtype, explanation of enabled workflows   | `Select industry`, `Compare profile`, `Continue`. Industry does not grant permissions.                                                     |
| Base settings      | `/onboarding/business`       | Currency, fiscal calendar, timezone, units, rounding, cost method where relevant      | `Save settings`, `Use recommended defaults`, `Edit later`. Every default must be explicit and reviewable.                                  |
| Operating mode     | `/onboarding/operating-mode` | `LOCAL_ONLY`, `SYNCED`, and the implications of each                                  | `Choose local-only`, `Choose synced`, `Learn about data residency`, `Continue`. Do not promise cloud features in local-only mode.          |
| Industry setup     | `/onboarding/industry-setup` | Only the profile-specific forms defined in section 4                                  | `Save section`, `Skip optional`, `Validate setup`, `Finish setup`. Required operational prerequisites cannot be skipped.                   |
| Opening balances   | `/onboarding/opening-data`   | Initial cash, inventory, customer/vendor balances, assets where relevant              | `Enter manually`, `Import CSV`, `Review import`, `Commit opening balances`. Opening balances must create traceable opening entries.        |
| Team and roles     | `/team`                      | Members, invitations, roles, branch scope, permissions                                | `Invite member`, `Resend invite`, `Revoke invite`, `Assign role`, `Edit scope`, `Deactivate member`.                                       |
| Device setup       | `/settings/devices`          | Current device, trust, local database, last backup, sync eligibility                  | `Trust device`, `Revoke device`, `Run local check`, `Create backup`, `Start sync`.                                                         |
| First dashboard    | `/dashboard`                 | Industry-specific KPIs, next actions, alerts, setup checklist                         | `Start primary workflow`, `Complete setup task`, `Dismiss eligible tip`, `Open alert`. KPIs must come from real data.                      |
| Daily operation    | Industry routes in section 4 | Sales, services, reservations, production, dispatch, or trade-specific operations     | Create, edit, approve, fulfill, settle, close, print, share, or queue actions as permitted.                                                |
| Reconciliation     | `/reconciliation`            | Cash, stock, payment, device, branch and sync discrepancies                           | `Start reconciliation`, `Match`, `Explain difference`, `Create adjustment`, `Submit for approval`, `Close`.                                |
| Sync center        | `/sync-center`               | Outbox, inbox, conflicts, device status, last successful cursor, quarantined records  | `Sync now`, `Retry`, `Review conflict`, `Accept server`, `Keep local`, `Open record`, `Export diagnostics`.                                |
| Reports            | `/reports`                   | Industry-specific reports plus shared financial/operational reports                   | `Apply filters`, `Save view`, `Export`, `Schedule` only if supported, `Drill down`.                                                        |
| Period close       | `/accounting/period-close`   | Trial balance, unresolved drafts, stock valuation, cash, receivables, payables        | `Run pre-close checks`, `Resolve issue`, `Preview close`, `Submit approval`, `Close period`, `Reopen with permission`.                     |
| Backup and exit    | `/settings/backup`           | Backup health, export scope, retention, last restore test                             | `Create backup`, `Export business data`, `Verify backup`, `Restore to new device` under controlled flow.                                   |

## 1.2 Onboarding principles

- Ask only the minimum required to begin the first valid transaction.
- Progressive setup must be available from the dashboard and the relevant page.
- A skipped optional step remains visible as a setup task; it must not block unrelated workflows.
- Required master data must be validated before the dependent action is enabled.
- Imported records must be previewed, mapped, validated, deduplicated, and committed transactionally.
- A new account with no workspace must land in workspace creation/onboarding, never in an empty operational dashboard.
- Invited members must enter the invited workspace and must not be forced through owner onboarding.
- Returning users must resume their existing workspace and onboarding state.
- Workspace switching must clear or scope all cached data, search indexes, attachments, and local query state to prevent cross-tenant leakage.

---

# 2. Shared navigation and global application shell

The target shell uses eight primary sections. Actual labels may be localized and may vary slightly by profile, but the conceptual structure stays stable.

| Primary section       | Canonical route family                                | Shared contents                                                         |
| --------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------- |
| 1. Overview           | `/dashboard`                                          | KPI overview, tasks, alerts, recent activity, quick actions             |
| 2. Work               | `/operations`, `/booking`, `/dispatch`, `/production` | Industry-specific operational work queues                               |
| 3. Sales & orders     | `/sales`, `/sales/new`, `/orders`                     | POS, quotations, orders, invoices, returns, fulfillment                 |
| 4. Inventory & supply | `/inventory`, `/purchases`, `/suppliers`              | Products/materials, stock, batches, warehouses, purchasing              |
| 5. People & customers | `/customers`, `/team`, `/crm`                         | Customers, suppliers where appropriate, staff, CRM, interactions        |
| 6. Money              | `/finance`, `/accounting`, `/cash`                    | Cash, bank, receivables, payables, ledger, reconciliation               |
| 7. Insights           | `/reports`, `/analytics`                              | Reports, saved views, drilldowns, export                                |
| 8. Control            | `/settings`, `/sync-center`, `/engagement`, `/audit`  | Workspace configuration, roles, devices, sync, public engagement, audit |

The shell must support:

- Workspace switcher and branch switcher.
- Global search scoped to the active workspace and permissions.
- Quick-create action determined by industry and role.
- Online/offline/sync state with clear language.
- Pending local changes count and conflict count.
- Current user, device, locale, and help.
- Keyboard navigation and shortcuts on Windows/Web.
- Mobile bottom navigation for the 4–5 most frequent destinations, with remaining sections in a More sheet.
- A route guard that restores the correct route after login without exposing a route from another workspace.
- A permission-aware command palette; hidden actions must not be discoverable through keyboard shortcuts or search.

---

# 3. Shared domain engines: what each engine owns

The engine list below describes responsibilities, not a request to create duplicate subsystems. Reuse the existing repository implementation. If a capability already exists, extend it through its current contracts.

## 3.1 Identity, tenancy, and access engine

**Owns:** users, sessions, workspaces, memberships, invitations, device identity, role assignments, branch scopes, permission evaluation.

**Required operations:** create account, verify identity, create/select workspace, accept invitation, assign role, change branch scope, revoke session/device, evaluate action authorization.

**UI:** `/team` tabs: Members, Invitations, Roles, Permission matrix, Branch access, Devices (device details may link to settings).

**Actions:** Invite, resend, revoke, assign role, copy invite link, deactivate, reactivate, inspect permission, revoke device, sign out session.

**Rules:** workspace is the tenant boundary; authorization is fail-closed; role visibility is not permission; public tokens never inherit staff permissions.

## 3.2 Industry profile and capability resolver

**Owns:** 67 profile definitions, industry-specific terminology, enabled modules, field schemas, workflow templates, navigation composition, action catalogs, units, and validation rules.

**Inputs:** industry profile, subtype, role, entitlement, owner settings, branch, record state, platform capabilities.

**Outputs:** allowed routes, tabs, fields, actions, transitions, validation schema, dashboard widgets, public surfaces.

**Rules:** profile data is declarative and versioned; no 67 copies of the same page; no arbitrary runtime code downloaded as an industry profile; server and local engines use compatible profile versions.

## 3.3 Customer and CRM engine

**Owns:** customer identity, contact channels, consent, customer groups, interaction timeline, credit terms where enabled, loyalty/referral state where enabled.

**UI:** `/customers` tabs: Directory, Segments, Balances (only where allowed), Interactions, Follow-ups, Import. Customer detail: Overview, Transactions, Service/booking history, Notes, Files, Consent, Audit.

**Actions:** Create, edit, merge with review, archive, restore, add note, attach file, record interaction, set follow-up, export permitted fields, request consent, revoke consent.

**Rules:** merge is auditable; duplicate resolution must not silently merge financial history; health or other sensitive records require separate policy.

## 3.4 Catalog, product, service, and measurement engine

**Owns:** goods, services, variants, categories, barcodes, price lists, tax classification if supported, unit definitions, conversion rules, bundles, recipes/BOM references.

**UI:** `/catalog` or existing `/inventory` tabs: Items, Services, Categories, Variants, Price lists, Units, Import. Item detail: Overview, Pricing, Stock, Suppliers, Movement, Media, History.

**Actions:** Create item, create service, edit, duplicate, deactivate, import, export, print barcode, add variant, change price, add unit conversion, attach image.

**Rules:** unit conversion must be explicit; weighted goods retain precision; serial/batch/expiry tracking is enabled only for relevant profiles.

## 3.5 Inventory and warehouse engine

**Owns:** stock ledger, locations, warehouse bins, receipts, issues, transfers, reservations, adjustments, stock counts, batches, serials, expiry, costing integration.

**UI:** `/inventory` tabs: Overview, Items, On hand, Movements, Transfers, Counts, Batches/Serials (conditional), Reorder, Warehouses, Adjustments.

**Actions:** Receive, issue, transfer, reserve, release reservation, count, reconcile count, adjust with reason, quarantine, release quarantine, print label, export.

**Rules:** stock movements are immutable ledger events or corrected through compensating movements; no silent negative stock unless explicit policy allows it; reservations prevent oversell only when the relevant authoritative capacity is available.

## 3.6 Sales, order, invoice, and return engine

**Owns:** quotations, orders, invoices, invoice lines, discounts, taxes where supported, fulfillment links, returns, credit notes, payment allocations.

**UI:** `/sales` tabs: POS, Quotations, Orders, Invoices, Returns, Drafts. Record detail: Items, Customer, Fulfillment, Payments, Documents, Timeline.

**Actions:** New sale, scan/add item, select customer, apply permitted discount, save draft, submit for approval, finalize, print, share, fulfill, return, issue credit note, cancel only under policy.

**Rules:** finalization must atomically apply inventory and financial effects where required; invoice numbering is server-authoritative when the system requires it; offline temporary identifiers must never be mistaken for final legal numbers.

## 3.7 Purchasing and supplier engine

**Owns:** suppliers, RFQs, supplier quotes, purchase orders, goods receipts, supplier invoices, payable linkage.

**UI:** `/purchases` tabs: Suppliers, RFQs, Quotes, Purchase orders, Receipts, Supplier bills, Returns.

**Actions:** Create RFQ, send RFQ, record quote, compare quotes, approve purchase, receive goods, record discrepancy, match bill, return to supplier.

**Rules:** receipt quantity and invoiced quantity may differ and must be reconciled; approval thresholds are configurable; no fabricated supplier response or live delivery status.

## 3.8 Service, work-order, and project engine

**Owns:** service catalog, work orders, job steps, assignment, labor time, parts consumption, estimate, customer approval, quality checklist, handover, warranty.

**UI:** `/operations` tabs: Queue, Work orders, Schedule, Assigned to me, Estimates, Quality, Completed, Warranty.

**Actions:** Create intake, assign, start, pause, resume, add diagnosis, add part, record time, request approval, approve estimate, reject estimate, mark ready, quality-check, hand over, close, reopen with permission.

**Rules:** state transitions are explicit; consumed parts link to stock movements; work closure links to invoice/settlement when required.

## 3.9 Booking and capacity engine

**Owns:** bookable resources, availability windows, capacity, holds, reservations, cancellation, no-show, waitlist, deposits and booking-to-work conversion.

**UI:** `/booking` tabs: Calendar, List, Resources, Services, Waitlist, Cancellations, Settings.

**Actions:** Create booking, hold slot, confirm, reschedule, cancel, mark arrived, mark no-show, check in, convert to work order, release hold.

**Rules:** public availability is a privacy-safe projection; reservation writes must be atomic; collision returns a typed conflict such as `SLOT_CONFLICT`; offline booking is tentative unless capacity has been safely reserved by an authoritative mechanism.

## 3.10 Finance, ledger, and accounting engine

**Owns:** chart of accounts, journal entries, cash/bank accounts, receipts, payments, allocations, receivables, payables, expenses, period close, reconciliation.

**UI:** `/finance` tabs: Cash, Bank, Receivables, Payables, Expenses, Transfers, Reconciliation. `/accounting` tabs: Ledger, Journal, Accounts, Trial balance, Periods, Costing.

**Actions:** Record receipt, record payment, transfer funds, allocate payment, record expense, post journal, reverse with compensating entry, reconcile, close period, export.

**Rules:** balanced double-entry postings; no mutation of posted journal history; exact decimal arithmetic; separate currency and quantity; approvals for sensitive postings; local drafts are not the same as authoritative final postings.

## 3.11 Staff, scheduling, and payroll engine

**Owns:** staff profiles, skills, shifts, attendance, timesheets, leave, payroll inputs and approvals only to the extent supported by current product/legal scope.

**UI:** `/team` tabs: Members, Roles, Skills, Shifts, Attendance, Timesheets, Payroll inputs (conditional).

**Actions:** Invite, assign skill, schedule shift, clock in/out, correct attendance with reason, approve timesheet, export payroll input.

**Rules:** attendance corrections are auditable; offline time events retain device timestamp and server receipt timestamp; payroll/legal calculations require jurisdiction-specific validation before production use.

## 3.12 Dispatch, delivery, and fleet engine

**Owns:** dispatch jobs, routes, drivers, vehicles, load assignment, delivery milestones, proof of delivery, COD reconciliation.

**UI:** `/dispatch` tabs: Queue, Board, Drivers, Vehicles, Routes, POD, COD, Exceptions.

**Actions:** Create dispatch, assign driver/vehicle, load, depart, update milestone, attach proof, record failed attempt, return, reconcile COD, close route.

**Rules:** offline driver events are queued with sequence and timestamps; location tracking is opt-in and policy-bound; no false live location when device is offline.

## 3.13 Production and quality engine

**Owns:** BOM/recipes, work centers, production orders, material planning, WIP, batch/lot genealogy, quality checks, scrap, finished goods receipt.

**UI:** `/production` tabs: Plan, Orders, BOM/Recipes, Work centers, Material availability, WIP, Quality, Scrap, Finished goods.

**Actions:** Create production order, calculate material requirement, reserve material, release order, start operation, record output, record scrap, QC pass/fail, receive finished goods, close order.

**Rules:** actual consumption and output must reconcile; recipe version is captured at order release; no production-specific controls outside profiles that enable production.

## 3.14 Public engagement engine

**Owns:** public business pages, inquiry links, customer-facing booking, visual approval rooms, status pages, consent, scoped tokens, expiry, rate limits, and conversion of public requests into internal records.

**UI:** `/engagement` tabs: Public page, Links, Inquiries, Approvals, Booking requests, Demand lists, Status boards, Privacy settings.

**Actions:** Create link, preview, publish, pause, revoke, set expiry, approve/reject request, convert to order/work order/booking, export permitted requests.

**Rules:** public pages reveal only explicitly approved fields; tokens are scoped, expiring, revocable, rate-limited, and auditable; no public route may expose workspace search or internal records.

## 3.15 Sync, local data, backup, and recovery engine

**Owns:** local database, transactional outbox, inbox cursor, idempotency, retry, conflict queue, schema migrations, device backup, restore, local retention, diagnostics.

**UI:** `/sync-center` tabs: Status, Pending changes, Conflicts, Devices, Data health, History. `/settings/backup` tabs: Backup, Restore, Export, Retention.

**Actions:** Sync now, pause/resume where supported, retry, inspect error, resolve conflict, create backup, verify backup, restore, export diagnostics.

**Rules:** one sync engine; no parallel transport or duplicate outbox; no full database download; no deletion of server destination data during local cleanup; Realtime is a signal/notification channel, not a second data synchronization authority.

---

# 4. The 67 industry profiles — complete target UI and workflow definitions

## 4.1 Profile composition contract

Every industry profile must provide:

- `industry_key`, localized name, category, subtypes.
- Primary workflow and optional secondary workflows.
- Visible primary navigation entries.
- Route-to-tab composition.
- Industry-specific record fields and labels.
- Required and optional setup steps.
- Enabled domain engines and explicitly disabled engines.
- Allowed actions and state transitions.
- Measurement model and units.
- Dashboard KPI definitions and source queries.
- Public engagement surfaces and default privacy settings.
- Offline policy per action.
- Role templates as suggestions, not automatic grants.
- Positive and negative acceptance tests.

The following profiles are the target product behavior. The exact industry key in the code must be read from the current industry registry and mapped; do not invent a new key if an equivalent existing key exists.

## 4.2 Industry profile catalog

### 1. General retail — خرده‌فروشی

**Primary lifecycle:** catalog setup → opening stock → POS sale → payment → stock decrement → receipt → shift close → margin report.

**Visible navigation:** Overview, Sales, Inventory, Customers, Purchasing, Money, Insights, Control.

**Routes and tabs**

- `/dashboard`: Today (sales, transactions, average basket), Low stock, Recent sales, Tasks.
- `/sales`: POS, Drafts, Invoices, Returns, Quotations.
- `/sales/new`: Scan/Search, Basket, Customer, Discount, Payment, Receipt preview.
- `/inventory`: Items, Categories, Variants, On hand, Movements, Counts, Reorder.
- `/purchases`: Suppliers, Orders, Receipts, Supplier bills.
- `/customers`: Directory, Groups, Balances if enabled, Loyalty if enabled.
- `/finance`: Cash, Receipts, Payments, Shift close.
- `/reports`: Sales by day/item/category, gross margin, stock aging, returns, cashier performance.

**Industry data:** SKU, barcode, variant, size/color, shelf/location, retail price, promotion, reorder point, serial/batch only when needed.

**Buttons:** `New sale`, `Scan barcode`, `Add item`, `Hold basket`, `Resume basket`, `Select customer`, `Apply discount`, `Save draft`, `Finalize sale`, `Print receipt`, `Share receipt`, `Return item`, `Receive purchase`, `Count stock`, `Reorder`, `Close shift`.

**Engine chain:** Catalog → Sales → Inventory ledger → Finance/ledger → Customer/CRM → Reports.

**Offline:** POS can create a local provisional sale using locally available catalog, price policy, customer cache, and stock snapshot. Final numbering and any server-dependent promotion/credit checks remain pending if required. The UI shows pending state; retry is idempotent. Do not silently oversell if policy disallows it.

### 2. Wholesale — عمده‌فروشی

**Primary lifecycle:** supplier sourcing → RFQ/quote → purchase order → receiving → customer price tier → bulk order → pick/pack → dispatch → credit settlement.

**Visible navigation:** Overview, Work, Sales, Inventory & Supply, Customers, Money, Insights, Control.

**Routes and tabs**

- `/dashboard`: Open orders, Backorders, Receivables, Supplier delays, Reorder.
- `/purchases`: Suppliers, RFQs, Supplier quotes, Purchase orders, Goods receipts, Supplier bills.
- `/sales`: Quotations, Wholesale orders, Invoices, Returns, Credit notes.
- `/customers`: Business accounts, Price tiers, Credit limits, Balances, Statements.
- `/inventory`: Bulk stock, Warehouses, Pallets/lots, Transfers, Reservations, Counts.
- `/dispatch`: Pick lists, Packing, Loads, Drivers, Deliveries.
- `/finance`: Receivables, Payables, Credit, Cheques if supported, Collections.
- `/reports`: Customer profitability, supplier performance, stock turn, credit aging, order fill rate.

**Industry data:** pack size, carton/pallet, minimum order quantity, tiered price, customer-specific price, credit terms, lead time, batch/lot.

**Buttons:** `Create RFQ`, `Compare quotes`, `Approve purchase`, `Receive goods`, `Create wholesale quote`, `Convert quote to order`, `Reserve stock`, `Generate pick list`, `Pack order`, `Assign dispatch`, `Record delivery`, `Issue statement`, `Record collection`.

**Engine chain:** Supplier/RFQ → Purchasing → Inventory → Customer pricing → Order/Sales → Dispatch → Finance.

**Offline:** Draft quote/order and picking notes may be local. Credit-limit override, supplier quote transmission, authoritative reservation across branches, and final dispatch settlement may require online approval. Offline orders must show stock freshness and reservation uncertainty.

### 3. Grocery / supermarket — سوپرمارکت

**Primary lifecycle:** high-volume catalog and barcode → weighted/packaged POS → perishable stock receiving → expiry rotation → returns/waste → shift close.

**Routes and tabs**

- `/dashboard`: Sales today, checkout queue, low stock, near expiry, waste.
- `/sales`: Fast POS, Suspended baskets, Returns, Promotions.
- `/sales/new`: Barcode, PLU/weighted item, Quantity/weight, Customer, Payment.
- `/inventory`: Items, Barcode/PLU, Weighted stock, Expiry batches, Replenishment, Counts, Waste.
- `/purchases`: Suppliers, Daily orders, Receipts, Supplier returns.
- `/finance`: Cashiers, Cash movements, Shift reconciliation.
- `/reports`: Category sales, margin, shrinkage, expiry loss, basket analysis.

**Industry data:** PLU, scale weight, tare, unit price, pack size, expiry, batch, shelf life, supplier delivery frequency.

**Buttons:** `Scan`, `Weigh item`, `Set tare`, `Add PLU`, `Suspend sale`, `Resume sale`, `Apply promotion`, `Record spoilage`, `Mark near-expiry`, `Receive delivery`, `Print shelf label`, `Close cashier shift`.

**Engine chain:** Catalog/measurement → POS → Batch inventory → Waste → Finance → Analytics.

**Offline:** Barcode sales and local scale input can work only if device integration is already supported and the product/price snapshot is valid. Offline expiry and stock movements queue locally. Promotions requiring server validation must be disabled or clearly marked unavailable.

### 4. Bakery — نانوایی

**Primary lifecycle:** recipe and batch planning → ingredient procurement → production batch → counter sales → waste/returns → daily close.

**Routes and tabs**

- `/dashboard`: Planned batches, Produced today, Sold today, Ingredient shortages, Waste.
- `/production`: Plan, Recipes, Batches, Oven/work center, Output, Waste.
- `/sales`: Counter POS, Preorders, Returns.
- `/inventory`: Flour/ingredients, Packaging, Finished goods, Lots, Counts.
- `/purchases`: Flour suppliers, Ingredient orders, Receipts.
- `/reports`: Yield, cost per unit, production variance, waste, hourly sales.

**Industry data:** recipe version, ingredient quantity, dough/batch size, proofing time, oven, yield, expiry, waste reason.

**Buttons:** `Create batch`, `Scale recipe`, `Check ingredients`, `Reserve ingredients`, `Start batch`, `Record yield`, `Record waste`, `Receive ingredients`, `Create preorder`, `Mark ready`, `Close production day`.

**Engine chain:** Recipe/BOM → Purchasing → Inventory → Production → POS → Finance.

**Offline:** Local batch recording and POS are allowed with cached recipe and stock snapshot. Any shared production reservation is pending until sync. A recipe edit must be versioned; an in-progress batch keeps the recipe version used at start.

### 5. Butcher — قصابی

**Primary lifecycle:** carcass/animal receiving → weigh and grade → cutting/yield → weighted sales → by-product/waste accounting → margin reconciliation.

**Routes and tabs**

- `/dashboard`: Incoming carcasses, Available cuts, Yield, Waste, Sales.
- `/inventory`: Carcasses, Cuts, By-products, Lots, Weight movements, Counts.
- `/operations`: Receiving, Weighing, Cutting batches, Yield grading, Waste.
- `/sales`: Weighted POS, Preorders, Returns.
- `/purchases`: Livestock/meat suppliers, Receipts, Quality checks.
- `/reports`: Yield by carcass, cost/kg, cut profitability, waste, supplier quality.

**Industry data:** gross/net weight, tare, carcass ID, grade, cut type, yield ratio, temperature/quality evidence, lot traceability.

**Buttons:** `Receive carcass`, `Record gross weight`, `Record tare`, `Calculate net weight`, `Grade carcass`, `Start cutting`, `Record cut weight`, `Record by-product`, `Record waste`, `Sell by weight`, `Trace lot`.

**Engine chain:** Purchasing → Weighing/measurement → Batch inventory → Yield/production → Weighted sales → Costing.

**Offline:** Weighing and cutting events can be recorded locally with device and scale evidence. Final lot reconciliation is queued. Never substitute estimated weight for missing scale data without an explicit labeled estimate and owner policy.

### 6. Restaurant — رستوران

**Primary lifecycle:** menu/recipe setup → table or takeaway order → kitchen ticket → preparation → service → split/combined bill → payment → ingredient consumption → shift close.

**Routes and tabs**

- `/dashboard`: Open tables, Kitchen backlog, Reservations, Sales, Delayed orders.
- `/booking`: Calendar, Tables, Capacity, Waitlist, Reservations.
- `/sales`: Floor/table map, Takeaway, Delivery orders, Open bills, Closed bills.
- `/sales/new`: Menu, Modifiers, Course, Table/guest, Split bill, Payment.
- `/operations`: Kitchen display (KDS), Preparation stations, Ready orders, Voids, Service issues.
- `/inventory`: Ingredients, Recipes, Batches, Waste, Reorder.
- `/finance`: Cashiers, Tips if supported, Payments, Shift close.
- `/reports`: Menu profitability, food cost, waste, table turnover, kitchen time.

**Industry data:** table, cover count, menu item, modifier, course, recipe, ingredient, station, preparation time, allergen metadata if maintained.

**Buttons:** `Open table`, `Add guest`, `Add menu item`, `Add modifier`, `Send to kitchen`, `Hold course`, `Mark preparing`, `Mark ready`, `Serve`, `Transfer table`, `Split bill`, `Merge bills`, `Apply discount`, `Pay`, `Void item with reason`, `Close table`.

**Engine chain:** Booking/table capacity → Order → Kitchen operations → Recipe consumption → Inventory → Payment/ledger.

**Offline:** Table orders and kitchen tickets may work on a trusted local network/device set using local sequence numbers. Cross-device table state is not guaranteed while disconnected; show device-local or LAN sync status. Payment terminal settlement is online-only unless an existing certified offline payment integration explicitly supports it. Do not claim card payment succeeded from a local draft.

### 7. Cafe — کافه

**Primary lifecycle:** beverage menu and modifiers → counter/table order → barista queue → preparation → loyalty/receipt → ingredient usage and close.

**Routes and tabs**

- `/dashboard`: Orders waiting, Barista queue, Sales, Popular drinks, Ingredient alerts.
- `/sales`: Counter POS, Tables, Takeaway, Open tabs, Returns.
- `/operations`: Barista queue, Preparation, Ready, Remakes.
- `/inventory`: Coffee/tea, Milk, Syrups, Cups, Recipes, Waste.
- `/customers`: Guests, Loyalty if enabled, Preferences/consent.
- `/reports`: Drink margin, modifiers, peak hours, waste, repeat visits.

**Industry data:** drink size, milk type, syrup, temperature, shots, recipe, cup size, takeaway/dine-in.

**Buttons:** `New order`, `Customize drink`, `Send to barista`, `Start preparation`, `Mark ready`, `Remake`, `Apply loyalty`, `Record waste`, `Close tab`.

**Engine chain:** Menu/recipe → POS → Barista operations → Inventory → Finance/CRM.

**Offline:** Local POS and preparation queue are allowed on a trusted device. Shared loyalty balance and external payment confirmation are deferred/online-only. Local order IDs must remain idempotent.

### 8. Fruit and vegetable market — میوه و تره‌بار

**Primary lifecycle:** supplier lot receiving → grading and weighing → price-by-unit/weight → sales → spoilage → end-of-day stock and margin.

**Routes and tabs**

- `/dashboard`: Incoming lots, Daily sales, Near-spoilage, Price changes, Waste.
- `/inventory`: Produce, Lots, Grades, Weights, Expiry/quality, Waste.
- `/purchases`: Farmers/suppliers, Lot receipts, Purchase weights.
- `/sales`: Weighed POS, Wholesale orders, Returns.
- `/reports`: Purchase-to-sale yield, spoilage, margin by grade, daily price history.

**Industry data:** item, grade, origin, lot, gross/net weight, crate tare, purchase unit, selling unit, spoilage.

**Buttons:** `Receive lot`, `Record weight`, `Set crate tare`, `Grade lot`, `Reprice`, `Sell by weight`, `Record spoilage`, `Transfer lot`, `Close day`.

**Engine chain:** Supplier → Measurement → Lot inventory → Weighted sale → Waste/costing.

**Offline:** Weighing, lot intake, and POS can be locally recorded. Shared price updates are queued. The system must preserve both physical quantity and monetary value.

### 9. Dairy — لبنیات

**Primary lifecycle:** milk/dairy intake → batch and quality → processing/packaging if enabled → cold inventory → route/customer delivery → returns/expiry.

**Routes and tabs**

- `/dashboard`: Intake, Batch status, Cold stock, Expiry, Deliveries.
- `/inventory`: Raw milk, Processed products, Batches, Expiry, Cold storage, Returns.
- `/operations`: Quality checks, Processing, Packaging, Cleaning records if enabled.
- `/purchases`: Milk producers, Suppliers, Intake receipts.
- `/sales`: Retail, Wholesale, Subscription/delivery orders.
- `/dispatch`: Delivery routes, Customer drops, Returns.
- `/reports`: Yield, batch cost, spoilage, route profitability.

**Industry data:** batch, fat/quality measures where applicable, liters/kg, temperature, expiry, packaging, cold-storage location.

**Buttons:** `Record intake`, `Record quality`, `Release batch`, `Start processing`, `Package`, `Move to cold storage`, `Pick delivery`, `Record delivery`, `Record return`, `Quarantine batch`.

**Engine chain:** Intake → Quality/batch → Production → Cold inventory → Sales/dispatch → Costing.

**Offline:** Intake and production measurements are queued locally with device timestamps. Batch release and safety-critical quality decisions follow the business's approved policy; do not mark a failed or unverified batch as released offline.

### 10. Nuts and dried fruit — خشکبار

**Primary lifecycle:** lot purchasing → weighing and grading → processing/packing → multi-unit inventory → retail/wholesale sale → margin.

**Routes and tabs**

- `/dashboard`: Lots, Stock by grade, Processing queue, Orders, Margin.
- `/inventory`: Raw lots, Graded stock, Packed SKUs, Weights, Batches, Transfers.
- `/operations`: Sorting, Cleaning, Roasting if enabled, Packing, Yield.
- `/purchases`: Suppliers, Lot purchases, Quality.
- `/sales`: Retail, Bulk, Export/wholesale documents where supported.
- `/reports`: Yield, grade margin, cost/kg, packaging variance, supplier quality.

**Industry data:** shell/net weight, grade, moisture/quality where tracked, origin, batch, packaging weight, unit conversions.

**Buttons:** `Receive lot`, `Weigh`, `Grade`, `Start sorting`, `Record yield`, `Pack`, `Print batch label`, `Reserve bulk order`, `Sell by weight`, `Trace batch`.

**Engine chain:** Purchase → Weigh/grade → Processing → Batch inventory → Sales → Costing.

**Offline:** Weight and processing records can be local; lot traceability and immutable event sequence must survive retries. Any unit conversion must be explicitly configured.

### 11. Spices — ادویه‌جات

**Primary lifecycle:** raw spice lot intake → grade/quality → blending/grinding → batch packing → expiry-aware sales.

**Routes and tabs**

- `/dashboard`: Raw lots, Production batches, Packed stock, Expiry, Orders.
- `/inventory`: Raw spices, Blends, Packed SKUs, Lots, Expiry, Locations.
- `/production`: Blend recipes, Grinding batches, Packing, Yield, QC.
- `/purchases`: Suppliers, Lots, Quality certificates.
- `/sales`: Retail, Wholesale, Custom blends.
- `/reports`: Blend cost, yield, batch traceability, expiry loss, margin.

**Industry data:** spice identity, origin, grade, blend formula/version, batch, grind size, weight, packaging, expiry.

**Buttons:** `Receive spice`, `Record quality`, `Create blend`, `Calculate batch`, `Reserve ingredients`, `Start grinding`, `Record yield`, `Pack batch`, `Quarantine`, `Trace batch`.

**Engine chain:** Purchasing → Quality/lot → Recipe/production → Batch inventory → Sales/finance.

**Offline:** Batch operations and weighing are locally recorded. Recipe versions and batch IDs are immutable once production starts. Any certificate verification requiring a remote authority is online-only.

### 12. Jewellery — طلافروشی و جواهرات

**Primary lifecycle:** item/metal/stone registration → purchase/consignment → fine-weight and workmanship calculation → sale/repair/return → customer custody and financial settlement.

**Routes and tabs**

- `/dashboard`: Stock value, Metal weight, Sales, Repairs, Price/rate alerts.
- `/inventory`: Pieces, Metal lots, Stones, Serial/certificate, Weight movements, Custody.
- `/sales`: POS, Quotations, Custom orders, Returns, Exchange.
- `/operations`: Repair intake, Work orders, Stone setting, Quality, Handover.
- `/purchases`: Suppliers, Purchases, Consignment, Receipts.
- `/finance`: Cash, Receivables, Metal settlement, Ledger.
- `/reports`: Metal weight profit, money profit, rate effect, workmanship, stock valuation.

**Industry data:** gross weight, stone weight, net metal weight, purity, fine gold milligrams, workmanship, making fee, rate timestamp/source, certificate, serial.

**Buttons:** `Register piece`, `Record weight`, `Calculate fine weight`, `Set rate`, `Create quotation`, `Sell piece`, `Exchange`, `Receive repair`, `Record repair`, `Return to owner`, `Print certificate`.

**Engine chain:** Catalog/serial → Measurement and metal valuation → Inventory custody → Sales/service → Double-entry finance.

**Offline:** Local quotations and repair intake are allowed. Final valuation must disclose the rate timestamp and whether it is stale. Rate-dependent final settlement, external rate retrieval, and legally authoritative documents may require online confirmation. Never overwrite historical rate used on a posted transaction.

### 13. Watches — ساعت‌فروشی

**Primary lifecycle:** serial/brand/model intake → warranty/certificate registration → sale → repair/service → warranty and service history.

**Routes and tabs**

- `/dashboard`: Sales, Warranty expiries, Repairs, Stock by brand.
- `/inventory`: Watches, Brands, Models, Serial numbers, Warranty, Certificates.
- `/sales`: POS, Quotations, Returns, Exchanges.
- `/operations`: Repair intake, Diagnostics, Parts, Service, Quality, Handover.
- `/customers`: Owners, Purchase history, Service history, Warranty.
- `/reports`: Brand performance, repair margin, warranty claims, serial traceability.

**Industry data:** brand, model, serial, movement type, condition, warranty start/end, certificate, service history.

**Buttons:** `Register serial`, `Verify certificate`, `Sell`, `Print warranty`, `Receive for repair`, `Record diagnosis`, `Add part`, `Complete service`, `Handover`, `Transfer ownership`.

**Engine chain:** Serialized catalog → Sales → Warranty/customer history → Service work orders → Inventory/finance.

**Offline:** Serial registration, local sale drafts, and repair intake can be recorded locally. Warranty verification against a manufacturer or external registry is online-only unless a verified local cache is explicitly supported.

### 14. Currency exchange — صرافی

**Primary lifecycle:** currency/rate setup → customer/counterparty identification as legally required → buy/sell exchange → cash drawer movement → reconciliation → compliance reporting.

**Routes and tabs**

- `/dashboard`: Currency positions, Cash by currency, Daily turnover, Rate variance, Unmatched entries.
- `/sales`: Exchange ticket, Buy, Sell, Customer transactions, Reversals.
- `/finance`: Cash drawers by currency, Transfers, Settlements, Reconciliation.
- `/customers`: Customer records, Verification status where legally required, Limits.
- `/reports`: Currency position, realized spread, cash variance, transaction log, compliance exports where supported.
- `/settings`: Currency precision, rate sources, limits, approval thresholds.

**Industry data:** base/quote currency, buy rate, sell rate, spread, amount, counterparty, drawer, rate timestamp, compliance reference.

**Buttons:** `Create buy ticket`, `Create sell ticket`, `Calculate conversion`, `Lock quoted rate`, `Confirm exchange`, `Print ticket`, `Reverse with approval`, `Transfer drawer`, `Reconcile currency`.

**Engine chain:** Currency/precision → Exchange transaction → Cash ledgers per currency → Compliance/audit → Reports.

**Offline:** This is a high-risk financial workflow. Draft calculation and local queue may be allowed, but execution, rate lock, cash settlement, limit validation, and legally required checks must be online-only unless a separately approved and tested offline policy exists. Never treat a queued draft as a completed exchange.

### 15. Clothing — پوشاک

**Primary lifecycle:** product/size/color setup → stock receiving → variant-aware POS → returns/exchanges → seasonal and size analytics.

**Routes and tabs**

- `/dashboard`: Sales, Best sellers, Size gaps, Low stock, Returns.
- `/inventory`: Products, Sizes, Colors, Variants, Stock matrix, Transfers.
- `/sales`: POS, Orders, Returns, Exchanges, Promotions.
- `/purchases`: Suppliers, Purchase orders, Receipts.
- `/customers`: Profiles, Preferences/consent, Loyalty if enabled.
- `/reports`: Sales by size/color, sell-through, margin, season, returns.

**Industry data:** style, size, color, collection, season, SKU variant, fit, supplier, barcode.

**Buttons:** `Create style`, `Add size/color`, `Generate SKU`, `Receive collection`, `Scan variant`, `Exchange size`, `Return item`, `Create promotion`, `Print tag`, `Transfer variant`.

**Engine chain:** Variant catalog → Inventory matrix → POS/returns → Customer/CRM → Reports.

**Offline:** POS and variant lookup work from local catalog. Stock matrix changes queue locally. Concurrent offline sales may create oversell; show the policy and resolve using stock movement conflict rules, never silently erase a sale.

### 16. Fabric — پارچه‌فروشی

**Primary lifecycle:** roll/fabric intake → width/length/quality registration → cut measurement → sale by length or piece → remnants tracking.

**Routes and tabs**

- `/dashboard`: Available fabric, Remnants, Sales, Reorder, High-value rolls.
- `/inventory`: Fabrics, Rolls, Colors, Patterns, Lengths, Remnants, Suppliers.
- `/sales`: Cut-to-length POS, Orders, Quotations, Returns.
- `/operations`: Measuring, Cutting, Remnant creation, Custom order preparation.
- `/purchases`: Suppliers, Rolls received, Quality.
- `/reports`: Margin per meter, remnant utilization, roll variance, popular patterns.

**Industry data:** roll ID, fabric type, width, length, color, pattern, composition, grade, measured cut length, remnant.

**Buttons:** `Register roll`, `Measure roll`, `Cut length`, `Create remnant`, `Sell by meter`, `Reserve length`, `Print roll label`, `Record variance`.

**Engine chain:** Measurement → Roll inventory → Cutting/remnant ledger → Sales → Costing.

**Offline:** Roll measurements and sales can be local. Concurrent cuts from the same roll on multiple disconnected devices must be blocked or explicitly partitioned by device allocation; never allow two devices to consume the same unreserved length.

### 17. Fabric rolls / wholesale textiles — پارچه طاقه‌ای

**Primary lifecycle:** roll lot purchasing → roll-level quality/length verification → customer reservation → bulk cutting/dispatch → claims and reconciliation.

**Routes and tabs**

- `/dashboard`: Roll availability, Reserved meters, Bulk orders, Claims.
- `/inventory`: Rolls, Lots, Length verification, Defects, Remnants, Warehouse.
- `/purchases`: Supplier lots, Purchase orders, Receipts, Claims.
- `/sales`: Wholesale quotations, Orders, Roll allocation, Invoices, Returns.
- `/dispatch`: Pick rolls, Load, Delivery proof.
- `/reports`: Roll variance, margin/meter, supplier defect rate, fulfillment.

**Industry data:** roll serial, nominal/actual length, width, lot, defect map, reservation, customer allocation.

**Buttons:** `Receive roll`, `Verify length`, `Record defect`, `Reserve roll`, `Allocate meters`, `Pick roll`, `Dispatch`, `Record claim`, `Reconcile shortage`.

**Engine chain:** Purchasing → Roll measurement/quality → Inventory reservation → Wholesale order → Dispatch → Finance.

**Offline:** Local measurement and draft allocation are allowed. A cross-device roll reservation is not authoritative offline unless the roll is exclusively assigned to that device/branch.

### 18. Shoes — کفش‌فروشی

**Primary lifecycle:** model/size/color setup → size-matrix receiving → POS → size exchange/return → size availability analytics.

**Routes and tabs**

- `/dashboard`: Sales, Size gaps, Popular models, Returns.
- `/inventory`: Models, Sizes, Colors, Variant matrix, Stock, Transfers.
- `/sales`: POS, Orders, Returns, Exchanges.
- `/purchases`: Suppliers, Collections, Receipts.
- `/reports`: Sales by size/model, sell-through, margin, exchange rate.

**Industry data:** model, size system, size, color, left/right pair integrity if tracked, brand, season, barcode.

**Buttons:** `Create model`, `Add size run`, `Receive size run`, `Find size`, `Exchange size`, `Return pair`, `Print label`, `Transfer size`.

**Engine chain:** Variant catalog → Matrix inventory → Sales/returns → Customer → Analytics.

**Offline:** Same policy as clothing; variant-specific local stock and conflict-aware reconciliation.

### 19. Carpet — فرش‌فروشی

**Primary lifecycle:** unique carpet intake → dimensions/material/origin registration → valuation → quotation/reservation → sale/delivery → provenance/care record.

**Routes and tabs**

- `/dashboard`: Unique pieces, Reserved pieces, High-value stock, Sales.
- `/inventory`: Carpets, Dimensions, Material, Origin, Photos, Certificates, Locations.
- `/sales`: Quotations, Unique-piece sales, Reservations, Returns.
- `/operations`: Cleaning/repair, Inspection, Delivery preparation.
- `/customers`: Buyers, Reservations, Ownership history where supported.
- `/reports`: Margin per piece, age of stock, origin/material performance.

**Industry data:** unique ID, length/width/area, material, knot/quality fields if recorded, origin, condition, photos, certificate.

**Buttons:** `Register carpet`, `Measure dimensions`, `Upload photos`, `Create certificate`, `Reserve piece`, `Create quotation`, `Sell unique piece`, `Schedule delivery`, `Record cleaning`.

**Engine chain:** Unique-item catalog → Measurement/media → Inventory custody → Quotation/sale → Delivery/finance.

**Offline:** Catalog, images already stored locally, quotation, and reservation request can work locally. Public sharing must use an approved, expiring link; large media uploads queue with integrity hashes.

### 20. Tailoring — خیاطی

**Primary lifecycle:** customer measurement → design/order → material allocation → fitting appointments → production stages → final fitting → delivery/payment.

**Routes and tabs**

- `/dashboard`: Orders by stage, Fittings today, Delayed jobs, Materials.
- `/booking`: Fitting calendar, Staff/resources, Appointments.
- `/operations`: Orders, Measurements, Design, Cutting, Sewing, Fitting, Alterations, Quality, Delivery.
- `/inventory`: Fabrics, Accessories, Customer-owned materials, Remnants.
- `/customers`: Measurements, Style history, Consent, Orders.
- `/sales`: Estimates, Deposits, Final invoices.
- `/reports`: Labor time, material variance, on-time delivery, margin/order.

**Industry data:** body measurements, garment type, style, fabric, pattern, fitting notes, due date, alteration history. Sensitive personal measurements must be access-controlled.

**Buttons:** `Create tailoring order`, `Record measurements`, `Update measurement version`, `Attach design`, `Reserve fabric`, `Start cutting`, `Move to sewing`, `Book fitting`, `Record alteration`, `Quality check`, `Ready for pickup`, `Deliver`.

**Engine chain:** Customer profile → Booking → Work order/stages → Material inventory → Estimate/invoice → Finance.

**Offline:** Measurements and work-stage events can be recorded locally with strict device protection. Public pages must never expose measurements. Sync conflicts require versioned measurement history; never overwrite newer measurements silently.

### 21. Mobile phones — موبایل‌فروشی

**Primary lifecycle:** IMEI/serial receiving → activation/warranty capture → sale/accessory bundle → repair intake → warranty/claim tracking.

**Routes and tabs**

- `/dashboard`: Device stock, Sales, Warranty claims, Repairs, Supplier dues.
- `/inventory`: Phones, IMEI/serial, Accessories, Bundles, Warranty, Stock.
- `/sales`: POS, Device sale, Bundle sale, Returns, Exchanges.
- `/operations`: Repair intake, Diagnostics, Parts, Repair stages, Handover.
- `/customers`: Device ownership, Purchase history, Repair history.
- `/reports`: Model margin, device aging, warranty claims, accessory attach rate.

**Industry data:** IMEI1/IMEI2, serial, model, storage, color, network lock status where lawful, warranty, activation date, accessories.

**Buttons:** `Scan IMEI`, `Register device`, `Check duplicate serial`, `Sell device`, `Transfer ownership`, `Print warranty`, `Receive repair`, `Add diagnostic`, `Replace part`, `Close repair`.

**Engine chain:** Serialized inventory → POS → Customer ownership → Service work order → Finance.

**Offline:** Local serial duplicate checks cover only the device cache. The UI must label remote verification as pending. Do not guarantee a device is globally unique or warranty-valid until server/external verification completes.

### 22. Computers — کامپیوترفروشی

**Primary lifecycle:** hardware receiving/serial tracking → configuration/bundle → sale → installation/service → warranty.

**Routes and tabs**

- `/dashboard`: Stock by category, Orders, Builds, Repairs, Warranty.
- `/inventory`: Computers, Laptops, Peripherals, Serial, Configurations, Components.
- `/sales`: POS, Quotes, Custom builds, Orders, Returns.
- `/operations`: Assembly, Installation, Diagnostics, Repairs, Quality.
- `/purchases`: Suppliers, Purchase orders, Receipts.
- `/reports`: Margin by configuration, component turnover, warranty, repair time.

**Industry data:** CPU, RAM, storage, GPU, serial, configuration compatibility, warranty, installed software license references where lawful.

**Buttons:** `Create configuration`, `Check compatibility`, `Reserve components`, `Build system`, `Record serials`, `Run QC`, `Create quote`, `Sell configuration`, `Receive repair`, `Complete service`.

**Engine chain:** Component catalog → Inventory → Configuration/BOM → Sales → Service → Finance.

**Offline:** Configuration drafts, stock lookup, and repair intake work locally. Global compatibility/catalog updates and license verification may require online access.

### 23. Computer components — قطعات کامپیوتر

**Primary lifecycle:** component sourcing → compatibility/category catalog → bulk stock → quote/build basket → sale/return/RMA.

**Routes and tabs**

- `/dashboard`: Component availability, Low stock, RFQs, RMA queue.
- `/inventory`: Components, Specifications, Compatibility, Lots, Serial, Bins.
- `/sales`: Component POS, Build baskets, Quotations, Returns.
- `/purchases`: Suppliers, RFQs, Quotes, Purchase orders, Receipts.
- `/operations`: RMA, Testing, Warranty inspection.
- `/reports`: Component turnover, price movement, RMA rate, margin.

**Industry data:** socket/interface, chipset, form factor, capacity, speed, wattage, connector, serial/batch, compatibility constraints.

**Buttons:** `Add component`, `Compare specification`, `Check compatibility`, `Build basket`, `Reserve component`, `Record test`, `Create RMA`, `Approve return`, `Receive replacement`.

**Engine chain:** Technical catalog → Inventory → Compatibility service → Sales/purchasing → RMA → Finance.

**Offline:** Cached specs and local baskets are available. Compatibility checks must identify the catalog version and avoid claiming completeness if the reference catalog is stale.

### 24. Electronics — لوازم الکترونیکی

**Primary lifecycle:** serialized/nonserialized goods receiving → sales and bundles → installation/service → warranty and returns.

**Routes and tabs**

- `/dashboard`: Stock, Sales, Service queue, Warranty alerts.
- `/inventory`: Products, Serial numbers, Accessories, Bundles, Warranty.
- `/sales`: POS, Quotes, Bundles, Orders, Returns.
- `/operations`: Installation, Repairs, Diagnostics, Quality.
- `/purchases`: Suppliers, Orders, Receipts, Claims.
- `/reports`: Category margin, warranty failure, returns, stock age.

**Industry data:** model, serial, voltage/power, compatibility, warranty, installation requirements, safety notes.

**Buttons:** `Register product`, `Scan serial`, `Create bundle`, `Sell`, `Book installation`, `Receive service case`, `Record diagnosis`, `Replace unit`, `Close warranty claim`.

**Engine chain:** Catalog/serial → Inventory → Sales → Service → Finance.

**Offline:** Local sales and service intake; external warranty and manufacturer checks remain pending until online.

### 25. IT services — خدمات فناوری اطلاعات

**Primary lifecycle:** lead/customer → scope/estimate → project or ticket → assignment/time → approval → invoice/retainer → SLA report.

**Routes and tabs**

- `/dashboard`: Tickets, Projects, SLA due, Unbilled time, Client approvals.
- `/customers`: Clients, Contacts, Contracts, Assets, Interactions.
- `/operations`: Tickets, Projects, Tasks, Milestones, Time logs, Change requests.
- `/booking`: Consultation slots, Maintenance windows.
- `/engagement`: Client portal, Approvals, Status links, Inquiries.
- `/sales`: Estimates, Retainers, Invoices.
- `/finance`: Receivables, Expenses, Payments.
- `/reports`: Utilization, SLA, project margin, unbilled time, ticket resolution.

**Industry data:** service level, priority, system asset, ticket severity, project scope, milestone, time entry, approval evidence.

**Buttons:** `Create ticket`, `Assign technician`, `Start timer`, `Pause timer`, `Log work`, `Create estimate`, `Request approval`, `Publish status`, `Resolve ticket`, `Convert time to invoice`.

**Engine chain:** CRM → Ticket/project operations → Time/approval → Sales → Finance → Analytics.

**Offline:** Ticket notes, time entries, and draft estimates can be local. SLA clock and client portal status must clearly show last server update; no false claim of live monitoring.

### 26. Hardware store — ابزارفروشی

**Primary lifecycle:** SKU/unit setup → supplier receiving → stock by unit/length/weight → counter sale → project/contractor account → reorder.

**Routes and tabs**

- `/dashboard`: Fast-moving goods, Low stock, Contractor accounts, Open orders.
- `/inventory`: Tools, Fasteners, Bulk goods, Units, Bins, Serial/warranty.
- `/sales`: Counter POS, Contractor orders, Quotations, Returns.
- `/purchases`: Suppliers, RFQs, Orders, Receipts.
- `/customers`: Contractors, Credit, Price tiers, Statements.
- `/reports`: Margin by unit/category, stock turn, contractor sales.

**Industry data:** unit, box/pack conversion, length, diameter, grade, brand, serial/warranty where relevant.

**Buttons:** `Find SKU`, `Sell by unit`, `Break pack`, `Convert unit`, `Create contractor quote`, `Reserve stock`, `Receive goods`, `Print shelf label`, `Issue statement`.

**Engine chain:** Measurement/catalog → Inventory → Sales/customer credit → Purchasing → Finance.

**Offline:** Local counter sales and cached unit conversions are allowed. Conversion definitions are versioned; unknown conversions block the transaction.

### 27. Building materials — مصالح ساختمانی

**Primary lifecycle:** supplier purchase → lot/weight/volume receiving → project/customer quote → bulk order → dispatch → delivery and receivable settlement.

**Routes and tabs**

- `/dashboard`: Orders, Dispatch queue, Stock by yard, Customer balances.
- `/inventory`: Materials, Lots, Weight/volume, Yard locations, Transfers, Counts.
- `/purchases`: Suppliers, RFQs, Orders, Receipts, Quality.
- `/sales`: Quotations, Project orders, Invoices, Returns.
- `/dispatch`: Loads, Vehicles, Weigh tickets, Delivery proof.
- `/customers`: Contractors, Projects, Credit, Statements.
- `/reports`: Margin by unit, delivered quantity variance, supplier performance.

**Industry data:** material grade, unit, density only when verified, weight/volume, truck/load, project, delivery site, lot.

**Buttons:** `Receive material`, `Record weigh ticket`, `Create project quote`, `Reserve quantity`, `Create load`, `Assign vehicle`, `Record departure`, `Confirm delivery`, `Record shortage`, `Reconcile load`.

**Engine chain:** Purchasing → Measurement/lot inventory → Quote/order → Dispatch → Finance.

**Offline:** Dispatch proof and weigh events can be local. Cross-branch inventory and credit approval are deferred. Do not convert weight to volume using an unverified density.

### 28. Paint — رنگ‌فروشی

**Primary lifecycle:** base paint and tint inventory → formula/color selection → mixing/tinting → container sale → batch/quality tracking.

**Routes and tabs**

- `/dashboard`: Tint orders, Base stock, Colorant levels, Sales.
- `/inventory`: Base paints, Colorants, Containers, Batches, Brands.
- `/operations`: Color matching, Formulas, Mixing queue, QC, Remakes.
- `/sales`: POS, Custom tint orders, Quotations, Returns.
- `/purchases`: Suppliers, Base/colorant orders.
- `/reports`: Formula margin, colorant consumption, remake rate, sales by color family.

**Industry data:** base product, color formula/version, colorant dose, container size, batch, finish, sheen, color code.

**Buttons:** `Search color`, `Create formula`, `Scale formula`, `Check colorant stock`, `Reserve base`, `Start tint`, `Record actual dose`, `QC color`, `Print formula label`, `Record remake`.

**Engine chain:** Formula/catalog → Inventory → Mixing operations → Sales → Costing.

**Offline:** Cached formulas and local mixing records can work. Color matching requiring external services is unavailable offline; formulas must retain exact version and measured actual dose.

### 29. Timber — چوب‌فروشی

**Primary lifecycle:** timber lot receiving → dimension/grade measurement → cutting → offcut tracking → sale by piece/length/volume.

**Routes and tabs**

- `/dashboard`: Lots, Available dimensions, Cutting queue, Offcuts, Sales.
- `/inventory`: Timber lots, Species/type, Dimensions, Lengths, Offcuts, Locations.
- `/operations`: Measuring, Cutting plans, Cut records, Waste.
- `/purchases`: Suppliers, Lot receipts, Quality.
- `/sales`: By-piece, By-length, By-volume quotations and sales.
- `/reports`: Yield, cost per unit, offcut utilization, margin by species/grade.

**Industry data:** species, grade, length, width, thickness, volume, moisture if recorded, lot, cut plan.

**Buttons:** `Receive lot`, `Measure dimensions`, `Create cut plan`, `Reserve timber`, `Record cut`, `Create offcut`, `Sell by volume`, `Print lot label`, `Record waste`.

**Engine chain:** Measurement → Lot inventory → Cutting/yield → Sales → Costing.

**Offline:** Cutting records may be local only when the lot is assigned to that device/branch. Concurrent cuts from one shared lot require online reservation or exclusive allocation.

### 30. Glass — شیشه‌بری

**Primary lifecycle:** sheet intake → dimensions/thickness/type → cutting plan → remnants/breakage → customer order → installation/delivery.

**Routes and tabs**

- `/dashboard`: Sheet stock, Cut jobs, Installation jobs, Breakage, Due orders.
- `/inventory`: Sheets, Thickness, Types, Dimensions, Remnants, Breakage.
- `/operations`: Measurement, Cut plans, Cutting, Edge finishing, Installation.
- `/sales`: Quotes, Custom orders, Invoices, Returns/claims.
- `/booking`: Site measurement and installation schedule.
- `/reports`: Sheet yield, breakage, margin/job, installation time.

**Industry data:** glass type, thickness, sheet dimensions, cut dimensions, area, edge treatment, safety class, site measurement.

**Buttons:** `Register sheet`, `Record site measurement`, `Create cut layout`, `Reserve sheet`, `Cut`, `Create remnant`, `Record breakage`, `Book installation`, `Confirm installation`.

**Engine chain:** Measurement/catalog → Sheet inventory → Cutting → Work order/booking → Sales/finance.

**Offline:** Measurements, photos, and cut drafts are local. Material reservation and cross-device cutting are deferred unless exclusive stock allocation exists. Safety-critical specifications must be confirmed before production.

### 31. Construction — ساختمانی و پیمانکاری

**Primary lifecycle:** lead/tender → estimate/BOQ → contract → project budget → procurement/material issue → work progress → measurement/certification → invoice/retention → close.

**Routes and tabs**

- `/dashboard`: Active projects, Budget variance, Milestones, Site issues, Receivables.
- `/customers`: Clients, Contractors, Contacts, Contracts.
- `/operations`: Projects, Sites, Tasks, Milestones, Daily reports, Change orders, Site diary.
- `/inventory`: Site stores, Materials, Issues, Transfers, Equipment.
- `/purchases`: RFQs, Purchase orders, Receipts, Subcontractors.
- `/sales`: Estimates, BOQ, Progress claims, Invoices, Variations.
- `/finance`: Project costs, Receivables, Payables, Retention, Advances.
- `/reports`: Budget vs actual, cost to complete, labor, material variance, project margin.

**Industry data:** project, site, BOQ item, quantity, unit rate, milestone, change order, retention, subcontractor, progress evidence.

**Buttons:** `Create project`, `Create BOQ`, `Submit tender`, `Approve budget`, `Create purchase request`, `Issue material to site`, `Record progress`, `Submit variation`, `Approve milestone`, `Create progress claim`, `Close project`.

**Engine chain:** CRM/contracts → Project/work orders → Procurement/inventory → Cost accounting → Billing/finance.

**Offline:** Site diary, measurements, photos, and material issue drafts can be local. Contract variations, progress certification, budget override, and financial approval are deferred/online-only according to role policy. Attachments sync with hashes and resumable upload.

### 32. Manufacturing — تولیدی

**Primary lifecycle:** demand/orders → BOM and capacity planning → material procurement/reservation → production order → work center/WIP → QC/scrap → finished goods → delivery/invoice.

**Routes and tabs**

- `/dashboard`: Orders due, Capacity, Material shortages, WIP, Quality holds.
- `/production`: Planning, Production orders, BOM, Work centers, Operations, WIP, QC, Scrap, Finished goods.
- `/inventory`: Raw materials, WIP, Finished goods, Lots/serials, Transfers.
- `/purchases`: Suppliers, RFQs, Orders, Receipts.
- `/sales`: Customer orders, Quotes, Fulfillment.
- `/finance`: Material cost, labor/overhead, WIP valuation, Variance.
- `/reports`: Yield, OEE only if reliable data exists, scrap, variance, throughput, margin.

**Industry data:** BOM version, routing, work center, capacity, lot, serial, operation sequence, planned/actual consumption, scrap reason.

**Buttons:** `Create production order`, `Check material`, `Reserve material`, `Release order`, `Start operation`, `Pause`, `Record output`, `Record consumption`, `Record scrap`, `Submit QC`, `Pass QC`, `Quarantine`, `Receive finished goods`, `Close order`.

**Engine chain:** Sales demand → Planning/BOM → Purchasing/inventory → Production/WIP → QC → Finished goods → Finance.

**Offline:** Work-center events and output records can be local on a trusted device. Material reservations shared across stations require authoritative allocation. Recipe/BOM version is pinned to the production order. Conflicts must not duplicate output or consumption.

### 33. Auto parts — لوازم یدکی

**Primary lifecycle:** part catalog/fitment → supplier receiving → vehicle-compatible search → counter sale → returns/core exchange → RMA.

**Routes and tabs**

- `/dashboard`: Fast-moving parts, Fitment searches, Backorders, RMA.
- `/inventory`: Parts, OEM/aftermarket codes, Cross references, Bins, Serial/batch.
- `/sales`: Counter search, Quotations, Orders, Returns.
- `/purchases`: Suppliers, RFQs, Orders, Receipts.
- `/operations`: RMA, Warranty, Core returns, Testing.
- `/reports`: Sales by vehicle/part, dead stock, supplier fill, RMA rate.

**Industry data:** OEM code, aftermarket cross-reference, make/model/year/engine fitment, dimensions, position, part condition.

**Buttons:** `Search by vehicle`, `Search OEM code`, `Compare alternatives`, `Reserve part`, `Create quote`, `Sell part`, `Record fitment confirmation`, `Receive core`, `Create RMA`, `Return to supplier`.

**Engine chain:** Technical catalog/fitment → Inventory → Sales → RMA/purchasing → Finance.

**Offline:** Cached fitment data must show its version/date. Local sale is allowed only when the part is identified confidently; uncertain compatibility requires explicit confirmation and may require online lookup.

### 34. Car dealer — نمایشگاه موتر/خودرو

**Primary lifecycle:** vehicle intake → inspection and documentation → listing → lead/test drive → negotiation/reservation → sale/transfer → after-sales.

**Routes and tabs**

- `/dashboard`: Available vehicles, Leads, Test drives, Reservations, Sales pipeline.
- `/inventory`: Vehicles, VIN/chassis, Documents, Condition, Photos, Locations.
- `/customers`: Leads, Buyers, Trade-ins, Interactions.
- `/sales`: Listings, Quotations, Reservations, Sale contracts, Trade-ins.
- `/booking`: Test drives, Inspections, Appointments.
- `/operations`: Vehicle inspection, Reconditioning, Handover.
- `/reports`: Days in stock, gross profit/vehicle, lead conversion, price changes.

**Industry data:** VIN/chassis, make/model/year, mileage, condition, ownership/document status, options, inspection, photos.

**Buttons:** `Register vehicle`, `Verify VIN`, `Upload documents`, `Publish listing`, `Book test drive`, `Create offer`, `Reserve vehicle`, `Record deposit`, `Complete sale`, `Handover`, `Record trade-in`.

**Engine chain:** Unique asset inventory → CRM/leads → Booking → Quotation/contract → Finance → Handover.

**Offline:** Vehicle inspection, photos, and draft offers work locally. Ownership/document verification and final transfer are online-only or require authorized external process. A local reservation is visibly provisional.

### 35. Mechanic — مکانیکی

**Primary lifecycle:** booking/intake → vehicle inspection → diagnosis/estimate → customer approval → parts/labor → repair stages → QC → invoice → handover → service history.

**Routes and tabs**

- `/dashboard`: New jobs, In repair, Waiting approval, Parts shortage, Ready for pickup.
- `/booking`: Calendar, Bays/lifts, Mechanics, Services, Waitlist.
- `/operations`: Intake, Work orders, Vehicle inspection, Diagnosis, Estimate, Repair stages, QC, Warranty, Handover.
- `/inventory`: Parts, Fluids, Tires, Consumables, Reservations, Movements.
- `/customers`: Customers, Vehicles, Service history, Approvals.
- `/engagement`: Estimate approval, Visual inspection room, Status link.
- `/sales`: Estimates, Invoices, Parts/labor, Returns.
- `/finance`: Deposits, Receipts, Expenses, Shift close.
- `/reports`: Labor revenue, parts margin, turnaround, comeback rate, mechanic productivity.

**Industry data:** vehicle plate/VIN, make/model/year, mileage, symptoms, inspection checklist, photos, diagnosis, labor hours, parts, warranty.

**Buttons:** `Book service`, `Check in vehicle`, `Create work order`, `Capture before photos`, `Record diagnosis`, `Create estimate`, `Send approval link`, `Approve estimate`, `Reject/change request`, `Reserve part`, `Start repair`, `Log labor`, `Mark ready`, `Run QC`, `Create invoice`, `Print job card`, `Hand over vehicle`, `Close job`.

**Engine chain:** Booking → Vehicle/customer → Work order → Estimate/approval → Inventory → Sales/finance → Service history.

**Offline:** Intake, inspection, photos, diagnosis, local estimate, labor logs, and parts requests may be locally recorded. A customer approval link requires internet. Final server invoice number and shared stock reservation may be deferred. The local UI must never claim that a customer has approved a quote until the signed/verified approval response is received.

### 36. Fuel station — پمپ‌بنزین

**Primary lifecycle:** fuel delivery/ tank measurement → pump/shift reconciliation → sale by volume/value → cash/card/fleet account → variance and safety reporting.

**Routes and tabs**

- `/dashboard`: Tank levels, Pump status, Shift sales, Variance, Deliveries.
- `/inventory`: Tanks, Fuel products, Dip measurements, Deliveries, Loss/gain.
- `/sales`: Pump transactions, Fleet accounts, Cash sales, Returns/adjustments.
- `/operations`: Pump shifts, Meter readings, Tank readings, Safety checks.
- `/finance`: Cash drawers, Card settlement, Fleet receivables, Reconciliation.
- `/reports`: Volume variance, margin/liter, pump performance, shift reconciliation.

**Industry data:** fuel type, tank, pump, meter start/end, liters, temperature correction only if legally/technically supported, delivery ticket, fleet account.

**Buttons:** `Record delivery`, `Record tank dip`, `Open pump shift`, `Close pump shift`, `Record meter`, `Record sale`, `Reconcile volume`, `Record variance`, `Block pump` with proper authority.

**Engine chain:** Measurement/tank inventory → Pump sales → Cash/receivables → Reconciliation/audit.

**Offline:** Pump transactions require a verified local integration and a carefully bounded offline policy. If the pump controller is not connected/verified, do not fabricate pump readings. High-risk overrides, safety shutdown and legally required reporting follow approved procedures.

### 37. Furniture — مبلمان

**Primary lifecycle:** product/configuration setup → material purchasing → custom order → production/assembly → delivery scheduling → installation/handover.

**Routes and tabs**

- `/dashboard`: Orders by stage, Production, Deliveries, Materials, Receivables.
- `/catalog`: Furniture, Models, Fabrics/finishes, Configurations, Options.
- `/sales`: Showroom POS, Custom quotes, Orders, Deposits, Returns.
- `/operations`: Customization, Assembly, Quality, Delivery preparation, Installation.
- `/inventory`: Finished furniture, Components, Materials, Reserved stock.
- `/booking`: Delivery/installation schedule.
- `/reports`: Margin by model, production time, delivery delay, defect/return.

**Industry data:** model, dimensions, material, finish, upholstery, options, production lead time, room/site, delivery requirements.

**Buttons:** `Configure item`, `Create custom quote`, `Record deposit`, `Approve design`, `Reserve materials`, `Start assembly`, `QC`, `Schedule delivery`, `Assign team`, `Confirm installation`, `Handover`.

**Engine chain:** Configurable catalog → Order/deposit → Material/production → Delivery → Finance.

**Offline:** Showroom quotes and site measurements can be local. Production/material reservation and delivery slot confirmation are queued or online according to resource contention.

### 38. Kitchenware — لوازم آشپزخانه

**Primary lifecycle:** SKU/sets setup → receiving → retail/wholesale sale → bundle/kit → return/warranty.

**Routes and tabs**

- `/dashboard`: Sales, Stock, Set completeness, Warranty.
- `/inventory`: Products, Sets, Components, Variants, Stock, Warranty.
- `/sales`: POS, Bundles, Quotations, Orders, Returns.
- `/purchases`: Suppliers, Orders, Receipts.
- `/customers`: Retail/wholesale groups, Warranty history.
- `/reports`: Set sales, margin, component shortages, returns.

**Industry data:** material, size, set components, capacity, color, brand, warranty.

**Buttons:** `Create set`, `Check set completeness`, `Receive goods`, `Sell set`, `Split set` only under controlled inventory rules, `Register warranty`, `Return item`, `Print label`.

**Engine chain:** Catalog/bundles → Inventory → Sales/returns → Customer/finance.

**Offline:** Standard local POS and stock movements; bundle component integrity must be enforced locally and reconciled idempotently.

### 39. Home appliances — لوازم خانگی

**Primary lifecycle:** serialized appliance receiving → sale/install delivery → warranty registration → repair/service → parts consumption.

**Routes and tabs**

- `/dashboard`: Stock, Deliveries, Installations, Warranty claims, Repairs.
- `/inventory`: Appliances, Serial numbers, Models, Accessories, Spare parts.
- `/sales`: POS, Quotes, Delivery orders, Returns.
- `/booking`: Delivery/installation slots, Technician schedule.
- `/operations`: Installation, Warranty, Repairs, Diagnostics, Handover.
- `/customers`: Ownership, Warranty, Service history.
- `/reports`: Model margin, installation cost, warranty failure, service SLA.

**Industry data:** serial, model, capacity/specs, delivery address, installation checklist, warranty, spare part.

**Buttons:** `Register serial`, `Sell appliance`, `Schedule delivery`, `Assign installer`, `Complete installation`, `Register warranty`, `Open repair`, `Record diagnosis`, `Consume part`, `Close service`.

**Engine chain:** Serialized catalog → Sales → Dispatch/booking → Service → Inventory/finance.

**Offline:** Delivery proof, installation checklist, and repair notes can be local. Warranty activation and external service authorization remain pending until verified online.

### 40. Stationery — لوازم‌التحریر

**Primary lifecycle:** SKU and school-season setup → receiving → retail/corporate sale → custom print/copy order where enabled → seasonal replenishment.

**Routes and tabs**

- `/dashboard`: School-season sales, Low stock, Bulk orders, Print queue.
- `/inventory`: Items, Packs, Variants, Stationery bundles, Stock.
- `/sales`: POS, School lists, Corporate orders, Returns.
- `/operations`: Print/copy jobs if enabled, Customization, Pickup.
- `/purchases`: Suppliers, Orders, Receipts.
- `/reports`: Seasonal sales, bundle margin, stock aging, category demand.

**Industry data:** brand, grade/size, pack quantity, school list, print specification where enabled.

**Buttons:** `Create school list`, `Build bundle`, `Scan item`, `Receive stock`, `Create bulk quote`, `Submit print job`, `Mark ready`, `Record pickup`, `Return`.

**Engine chain:** Catalog → Inventory → POS/order → Optional print operations → Finance.

**Offline:** POS and list preparation work locally. Print output only works if local printer support is configured; do not claim a job was physically printed without device confirmation.

### 41. Toys — اسباب‌بازی

**Primary lifecycle:** age/category catalog → stock receiving → retail sale/gift order → returns → seasonal demand analysis.

**Routes and tabs**

- `/dashboard`: Sales, Age categories, Popular toys, Low stock, Returns.
- `/inventory`: Toys, Age groups, Brands, Variants, Bundles, Stock.
- `/sales`: POS, Gift orders, Bundles, Returns.
- `/customers`: Customer profiles, Consent, Gift preferences where appropriate.
- `/purchases`: Suppliers, Orders, Receipts.
- `/reports`: Sales by age/category, seasonality, bundle margin, stock aging.

**Industry data:** age suitability, category, brand, model, safety/certification metadata when supplied, bundle components.

**Buttons:** `Register toy`, `Filter by age`, `Create gift bundle`, `Reserve item`, `Sell`, `Print gift receipt`, `Return`, `Record recall/quarantine`.

**Engine chain:** Catalog → Inventory → Sales/CRM → Reports.

**Offline:** Standard local retail flow. Product recall or safety status may require online refresh; stale status must be visible.

### 42. Gift shop — هدیه‌فروشی

**Primary lifecycle:** gift catalog → customization/wrapping → order/message → delivery/pickup → payment → repeat occasion reminders with consent.

**Routes and tabs**

- `/dashboard`: Orders due, Customization queue, Deliveries, Occasion orders.
- `/catalog`: Gifts, Bundles, Customization options, Wrapping.
- `/sales`: POS, Gift orders, Custom orders, Returns.
- `/operations`: Wrapping, Personalization, Quality, Pickup.
- `/booking`: Pickup/delivery windows where capacity-based.
- `/customers`: Occasion reminders with consent, Preferences.
- `/engagement`: Public catalog, Inquiry, Gift approval preview.
- `/reports`: Gift bundle margin, order lead time, seasonal demand.

**Industry data:** recipient message, wrapping style, personalization, delivery/pickup date, sender privacy preference.

**Buttons:** `Create gift order`, `Add message`, `Choose wrapping`, `Personalize`, `Preview`, `Request approval`, `Schedule pickup`, `Assign delivery`, `Mark ready`, `Complete order`.

**Engine chain:** Catalog/bundle → Custom operation → Sales → Dispatch/booking → CRM.

**Offline:** Gift order drafts and customization instructions are local. Customer notification and public approval are queued. Sensitive sender/recipient details must not be exposed in public links.

### 43. Pharmacy — داروخانه

**Primary lifecycle:** authorized medicine catalog → supplier receiving → batch/expiry control → dispensing/sale → returns/quarantine → controlled inventory and reports.

**Routes and tabs**

- `/dashboard`: Near-expiry, Low stock, Reorder, Quarantine, Daily transactions.
- `/inventory`: Medicines, Batches, Expiry, Storage, Controlled items only if legally supported, Stock movements.
- `/purchases`: Licensed suppliers, Orders, Receipts, Batch verification.
- `/sales`: Counter sales, Prescription-linked workflow only if legally and technically authorized, Returns.
- `/operations`: Recall, Quarantine, Temperature logs if supported.
- `/reports`: Expiry, batch traceability, stock variance, sales, compliance exports where authorized.

**Industry data:** medicine identifier, strength, dosage form, batch, expiry, storage conditions, prescription requirement metadata from authoritative sources.

**Buttons:** `Receive batch`, `Verify batch`, `Quarantine`, `Release batch`, `Dispense/sell` subject to applicable checks, `Record return`, `Recall batch`, `Export authorized report`.

**Engine chain:** Regulated catalog → Batch inventory → Sale/dispensing → Finance → Audit/compliance.

**Offline:** Do not permit offline dispensing of items requiring live prescription, controlled-substance, recall, or regulatory checks unless a formally approved jurisdiction-specific policy explicitly allows it. Basic draft/stock count may be local. Sensitive customer data must be protected and excluded from public engagement.

### 44. Cosmetics — لوازم آرایشی

**Primary lifecycle:** product/variant and batch intake → expiry-aware shelf stock → retail sale → shade/skin preference CRM with consent → returns.

**Routes and tabs**

- `/dashboard`: Sales, Expiry, Popular shades, Low stock, Returns.
- `/inventory`: Products, Shades, Variants, Batches, Expiry, Brands.
- `/sales`: POS, Bundles, Promotions, Returns.
- `/customers`: Purchase history, Preferences/consent, Loyalty if enabled.
- `/purchases`: Suppliers, Orders, Receipts.
- `/reports`: Shade sales, expiry loss, repeat purchases, margin.

**Industry data:** brand, shade, batch, expiry, size, ingredient/product metadata supplied by manufacturer.

**Buttons:** `Register shade`, `Receive batch`, `Check expiry`, `Create bundle`, `Sell`, `Record return`, `Quarantine batch`, `Record customer preference` with consent.

**Engine chain:** Catalog/variants → Batch inventory → POS → CRM → Finance.

**Offline:** Local POS and batch lookup work. Recall/expiry updates from external source are only as fresh as last sync; show last refresh.

### 45. Health clinic — کلینیک سلامت

**Primary lifecycle:** patient registration → appointment → check-in → clinical encounter → authorized documentation → billing → follow-up → secure record closure.

**Routes and tabs**

- `/dashboard`: Appointments, Waiting room, Capacity, Operational alerts; never expose sensitive clinical details in generic KPI cards.
- `/booking`: Calendar, Providers, Rooms, Services, Waitlist, Cancellations.
- `/operations`: Check-in, Encounters, Clinical notes, Orders/referrals only if supported, Discharge/close.
- `/customers` or dedicated `/patients`: Patient directory, Contact, Appointments, Billing; clinical chart access is separate.
- `/finance`: Billing, Receipts, Receivables, Payer settlement if supported.
- `/team`: Providers, Reception, Billing staff, Permissions.
- `/reports`: Capacity, appointment attendance, revenue, service utilization; clinical reports only with explicit authorization and lawful basis.
- `/settings`: Privacy, retention, access policy, consent.

**Industry data:** patient identifier, appointment, provider, room, consent, clinical record references. Clinical information is highly sensitive and must not be placed in general CRM notes.

**Buttons:** `Register patient`, `Book appointment`, `Check in`, `Start encounter`, `Save clinical note`, `Sign/lock note` only if supported, `Create bill`, `Record payment`, `Schedule follow-up`, `Close encounter`, `Export authorized record`.

**Engine chain:** Identity/consent → Booking → Encounter record → Billing → Audit.

**Offline:** Offline scheduling drafts and non-sensitive operational queue may be allowed. Clinical record access requires encrypted local storage, device trust, strict role checks, retention policy, and explicit offline authorization. If those protections are not implemented and tested, clinical content is online-only. Public links must never reveal clinical notes, diagnoses, or patient lists. This product specification does not establish clinical or regulatory compliance by itself.

### 46. Barber — آرایشگاه مردانه

**Primary lifecycle:** service/staff setup → appointment or walk-in queue → service delivery → add-on/product sale → payment → staff performance.

**Routes and tabs**

- `/dashboard`: Queue, Appointments, Staff availability, Daily sales.
- `/booking`: Calendar, Barbers, Chairs, Services, Waitlist.
- `/operations`: Walk-in queue, In service, Completed, Rework/complaint.
- `/customers`: Client history, Preferences with consent, Visits.
- `/sales`: Service POS, Product sales, Packages.
- `/team`: Barbers, Shifts, Commission rules if supported.
- `/reports`: Services by barber, utilization, repeat visits, revenue.

**Industry data:** service duration, barber, chair, appointment, service package, customer preference.

**Buttons:** `Add walk-in`, `Book slot`, `Assign barber`, `Start service`, `Complete service`, `Add product`, `Apply package`, `Take payment`, `Rebook`, `Close shift`.

**Engine chain:** Booking/capacity → Service operations → POS/finance → CRM/team reports.

**Offline:** Walk-in queue and appointments can be local on one device. Shared chair/staff availability across disconnected devices is provisional; prevent double booking after sync through conflict resolution.

### 47. Beauty salon — سالن زیبایی

**Primary lifecycle:** service/provider/resource booking → consultation/consent → service stages → product consumption → payment → follow-up.

**Routes and tabs**

- `/dashboard`: Appointments, Provider utilization, Waiting clients, Product alerts.
- `/booking`: Calendar, Staff, Rooms/chairs, Services, Packages, Waitlist.
- `/operations`: Check-in, Consultation, Service steps, Before/after media with consent, Completion.
- `/inventory`: Consumables, Retail products, Batches/expiry.
- `/customers`: Visit history, Preferences, Consent, Follow-up.
- `/sales`: Service bills, Packages, Retail products, Deposits.
- `/reports`: Revenue/provider, utilization, product consumption, rebooking.

**Industry data:** service, provider, duration, resource, package, consented photos, product usage, allergy notes only with suitable privacy controls.

**Buttons:** `Book service`, `Assign provider`, `Record consultation`, `Capture photo with consent`, `Start service`, `Record product use`, `Complete`, `Take payment`, `Book follow-up`, `Revoke media consent`.

**Engine chain:** Booking → Service operations → Inventory → Sales/finance → CRM.

**Offline:** Appointment and service notes may be local with access control. Photos require encrypted storage and consent; upload resumes safely. Do not expose photos via public links by default.

### 48. Optician — عینک‌فروشی و بینایی‌سنجی

**Primary lifecycle:** frame/lens catalog → customer prescription record → lens configuration → order to lab → fitting → delivery → adjustment/warranty.

**Routes and tabs**

- `/dashboard`: Orders in lab, Ready for fitting, Appointments, Warranty.
- `/inventory`: Frames, Lenses, Accessories, Serial, Lab materials.
- `/customers`: Customers, Prescription records with restricted access, Purchase history.
- `/booking`: Eye test/fitting appointments, Staff/resources.
- `/operations`: Measurements, Lens configuration, Lab orders, Fitting, Adjustments.
- `/sales`: Quotes, Lens/frame orders, Deposits, Invoices.
- `/reports`: Lab turnaround, remake rate, frame margin, order status.

**Industry data:** prescription fields, pupillary distance, lens type/coating, frame measurements, fitting notes. Prescription data requires restricted access and retention controls.

**Buttons:** `Register customer`, `Record prescription`, `Update prescription version`, `Configure lenses`, `Create lab order`, `Receive lab result`, `Book fitting`, `Record adjustment`, `Complete order`, `Print care/warranty`.

**Engine chain:** Customer/consent → Booking → Technical order → Purchasing/lab → Inventory → Sales/finance.

**Offline:** Draft prescriptions and fitting notes only on trusted encrypted devices with role access. External lab submission and final verification are online-only. Public engagement exposes order status only, never prescription values.

### 49. Agriculture — کشاورزی

**Primary lifecycle:** farm/field setup → season/crop plan → input procurement → field activities → harvest measurement → storage/sale → cost/area/yield analysis.

**Routes and tabs**

- `/dashboard`: Fields, Seasonal tasks, Inputs, Harvest forecast, Weather data status if integrated.
- `/operations`: Farms, Fields, Crop cycles, Planting, Irrigation, Fertilization, Treatments, Harvest.
- `/inventory`: Seeds, Fertilizer, Chemicals, Equipment, Harvest lots.
- `/purchases`: Input suppliers, Orders, Receipts.
- `/sales`: Harvest sales, Contracts, Buyer orders.
- `/finance`: Field costs, Advances, Receivables/payables.
- `/reports`: Yield/area, cost/kg, input usage, field profitability, season comparison.

**Industry data:** farm, field area, crop, season, activity date, input dosage/unit, harvest weight, grade, lot.

**Buttons:** `Create field`, `Start crop cycle`, `Plan activity`, `Issue input`, `Record irrigation`, `Record treatment`, `Record harvest`, `Grade harvest`, `Create lot`, `Sell harvest`, `Close season`.

**Engine chain:** Farm/field → Planning → Input inventory → Activity records → Harvest lots → Sales/finance.

**Offline:** Field activities, geotagged notes where permitted, and harvest measurements are local-first. Weather or external advisory is online-only. Offline timestamps and device provenance are retained; conflicting activity events are not silently overwritten.

### 50. Livestock — دامداری

**Primary lifecycle:** animal/herd registration → feeding/health events → breeding/production → weighing → sale/transfer → cost and yield analysis.

**Routes and tabs**

- `/dashboard`: Herd count, Health alerts, Feed stock, Production, Sales.
- `/operations`: Herd, Animals, Groups, Feeding, Health events, Breeding, Weighing, Production.
- `/inventory`: Feed, Medicines if legally appropriate, Equipment, Animal lots.
- `/purchases`: Feed/supplier purchases, Animal purchases.
- `/sales`: Animal sales, Milk/egg/other output sales as profile subtype.
- `/reports`: Weight gain, feed conversion, production, mortality, cost/animal.

**Industry data:** animal ID/tag, species/breed, birth/acquisition date, group, weight, feed ration, health event, production records.

**Buttons:** `Register animal`, `Assign tag`, `Move group`, `Record weight`, `Record feed`, `Record health event`, `Record production`, `Schedule vet visit`, `Sell/transfer animal`, `Close cycle`.

**Engine chain:** Animal registry → Activity/production → Feed inventory → Sales/finance → Analytics.

**Offline:** Animal identification, weight, feed, and health notes can be locally recorded on trusted devices. External veterinary or regulatory verification is pending. Health data access must be limited to authorized roles.

### 51. Seeds and fertilizer — بذر و کود

**Primary lifecycle:** supplier lot receiving → batch/certification/expiry → storage → customer/agronomy order → sale by unit/weight → traceability.

**Routes and tabs**

- `/dashboard`: Lots, Expiry, Certificates, Seasonal demand, Reorder.
- `/inventory`: Seeds, Fertilizers, Lots, Certificates, Expiry, Storage.
- `/purchases`: Suppliers, RFQs, Orders, Receipts, Quality.
- `/sales`: Retail, Bulk, Customer orders, Returns.
- `/customers`: Farmers, Farms, Purchase history, Credit if enabled.
- `/reports`: Lot traceability, seasonal sales, margin, expiry, supplier quality.

**Industry data:** seed variety, germination/certification metadata, fertilizer composition, batch, expiry, storage conditions, unit/weight.

**Buttons:** `Receive lot`, `Attach certificate`, `Verify lot`, `Quarantine`, `Release`, `Sell lot`, `Trace customer deliveries`, `Recall lot`, `Reorder`.

**Engine chain:** Purchasing → Batch/quality inventory → Sales → Customer traceability → Audit.

**Offline:** Lot sales may be locally queued if the product is not under an online-only restriction. Certificate verification freshness must be visible. Recall status requires refresh before a restricted sale.

### 52. Flowers — گل‌فروشی

**Primary lifecycle:** perishable flower intake → stem/bunch grading → bouquet recipe/custom order → event/delivery booking → fulfillment → waste.

**Routes and tabs**

- `/dashboard`: Fresh stock, Orders due, Event jobs, Delivery queue, Waste.
- `/inventory`: Flowers, Stems, Bunches, Cold storage, Expiry, Waste.
- `/sales`: POS, Bouquets, Custom orders, Event quotes.
- `/operations`: Bouquet design, Preparation, Quality, Packaging.
- `/booking`: Delivery slots, Event calendar, Pickup.
- `/dispatch`: Drivers, Delivery proof, Route.
- `/customers`: Occasions with consent, Preferences.
- `/reports`: Waste, bouquet margin, on-time delivery, seasonal demand.

**Industry data:** flower type, stem count, grade, freshness, cold storage, bouquet recipe, color palette, event date, recipient details.

**Buttons:** `Receive flowers`, `Grade stems`, `Create bouquet`, `Reserve stems`, `Record waste`, `Create event quote`, `Schedule delivery`, `Assign driver`, `Mark ready`, `Confirm delivery`.

**Engine chain:** Perishable inventory → Custom operation → Sales/booking → Dispatch → CRM/finance.

**Offline:** Bouquet drafts, stock counts, and delivery proof can be local. Delivery notifications and public order tracking are queued. Do not promise a delivery slot if shared capacity is not reserved.

### 53. Transport — ترانسپورت

**Primary lifecycle:** transport request → route/vehicle capacity → booking → assignment → trip milestones → delivery/passenger completion → settlement.

**Routes and tabs**

- `/dashboard`: Trips today, Vehicles, Delays, Bookings, Driver alerts.
- `/booking`: Routes, Seats/capacity, Time slots, Reservations.
- `/dispatch`: Trips, Drivers, Vehicles, Assignments, Milestones, Exceptions.
- `/operations`: Fleet maintenance, Inspections, Fuel/expenses.
- `/customers`: Shippers/passengers, Contracts, History.
- `/finance`: Fares, Receivables, COD if applicable, Driver settlement.
- `/reports`: Occupancy/load factor, on-time rate, cost/trip, vehicle profitability.

**Industry data:** vehicle, route, capacity, seat/load, driver, trip, departure/arrival, fare, cargo/passenger category.

**Buttons:** `Create trip`, `Publish availability`, `Book seat/capacity`, `Assign vehicle`, `Assign driver`, `Start trip`, `Record checkpoint`, `Report delay`, `Complete trip`, `Settle driver`.

**Engine chain:** Booking/capacity → Dispatch → Fleet operations → Finance → Reports.

**Offline:** Driver trip events and proof may be queued locally. Seat/cargo capacity cannot be guaranteed across disconnected booking channels; offline reservations must be clearly tentative unless capacity is exclusively allocated.

### 54. Freight transport — باربری

**Primary lifecycle:** shipment request → quote → pickup → consignment/waybill → load allocation → route → POD → COD/freight settlement.

**Routes and tabs**

- `/dashboard`: Shipments, Loads, Delayed deliveries, COD pending, Claims.
- `/sales`: Freight quotes, Customer orders, Invoices.
- `/dispatch`: Shipments, Loads, Drivers, Vehicles, Routes, POD, Exceptions.
- `/operations`: Pickup, Weighing, Sorting, Warehousing, Claims.
- `/customers`: Shippers, Consignees, Contracts, Statements.
- `/finance`: Freight receivables, COD, Carrier payables, Reconciliation.
- `/reports`: Cost/kg or shipment, on-time rate, loss/damage, route margin.

**Industry data:** consignment ID, shipper, consignee, packages, weight/volume, declared value, route, handling instructions, POD.

**Buttons:** `Create shipment`, `Quote freight`, `Book pickup`, `Generate waybill`, `Scan package`, `Create load`, `Assign carrier`, `Dispatch`, `Record checkpoint`, `Capture POD`, `Record damage`, `Reconcile COD`, `Close shipment`.

**Engine chain:** CRM/order → Shipment → Warehouse/load → Dispatch → POD → Finance.

**Offline:** Scanning and delivery events can be local with monotonic device sequence. Public tracking shows last confirmed update, not fabricated live status. COD settlement remains pending until reconciled.

### 55. Passenger transport — مسافربری

**Primary lifecycle:** route/schedule setup → seat inventory → booking/ticket → passenger check-in → departure/arrival → refund/settlement.

**Routes and tabs**

- `/dashboard`: Departures, Occupancy, Cancellations, Delays.
- `/booking`: Timetable, Seat map, Reservations, Waitlist, Cancellations.
- `/sales`: Tickets, Group bookings, Refunds, Receipts.
- `/dispatch`: Vehicles, Drivers, Departure checks, Trip status.
- `/customers`: Passengers, Travel history, Consent.
- `/finance`: Fare collection, Refunds, Agent settlement.
- `/reports`: Occupancy, route revenue, no-show, on-time performance.

**Industry data:** route, stop, departure, seat, passenger manifest, fare class, ticket number, check-in status.

**Buttons:** `Create schedule`, `Open seat map`, `Reserve seat`, `Issue ticket`, `Change seat`, `Check in`, `Board passenger`, `Depart`, `Arrive`, `Cancel ticket`, `Refund`, `Close trip`.

**Engine chain:** Schedule/capacity → Booking → Ticketing → Dispatch → Finance.

**Offline:** Passenger manifest and boarding scan can work from a signed/cached trip manifest on an assigned device. Cross-channel seat sales and refunds require online reconciliation; device must show manifest age and remaining offline authority.

### 56. Courier — پیک

**Primary lifecycle:** pickup request → parcel registration → sorting → courier assignment → delivery attempt → proof/failed attempt → COD reconciliation.

**Routes and tabs**

- `/dashboard`: Pickups, Parcels in transit, Out for delivery, Failed attempts, COD due.
- `/operations`: Pickup queue, Parcel intake, Sorting, Bagging, Handover.
- `/dispatch`: Courier board, Routes, Stops, POD, Failed attempts.
- `/customers`: Senders, Recipients, Business accounts.
- `/finance`: COD, Courier settlement, Charges, Refunds.
- `/reports`: First-attempt success, delivery time, route productivity, COD variance.

**Industry data:** tracking number, sender/recipient, package dimensions/weight, service class, address, delivery attempt, signature/photo, COD.

**Buttons:** `Create pickup`, `Register parcel`, `Print label`, `Scan`, `Sort`, `Assign courier`, `Start route`, `Record attempt`, `Capture proof`, `Mark failed`, `Reschedule`, `Reconcile COD`, `Close route`.

**Engine chain:** Customer/order → Parcel → Sorting → Dispatch → POD → COD/finance.

**Offline:** Scanning and POD can be stored locally with encrypted media and sequence numbers. Tracking pages show last server-confirmed milestone. COD must not be marked settled until cash is reconciled.

### 57. Travel agency — آژانس مسافرتی

**Primary lifecycle:** inquiry → itinerary/quote → supplier availability → booking/confirmation → traveler documents → payment → voucher/ticket → post-trip support.

**Routes and tabs**

- `/dashboard`: New inquiries, Pending supplier confirmation, Departures, Payment due.
- `/customers`: Travelers, Groups, Preferences, Consent.
- `/operations`: Itineraries, Packages, Document checklist, Supplier confirmations, Changes.
- `/booking`: Tours, Seats/rooms where integrated, Reservations, Cancellations.
- `/sales`: Quotes, Packages, Invoices, Vouchers.
- `/finance`: Deposits, Balances, Supplier payments, Refunds.
- `/engagement`: Itinerary approval, Inquiry links, Customer status.
- `/reports`: Conversion, margin/package, cancellation, supplier performance.

**Industry data:** itinerary, traveler manifest, document status, supplier confirmation, booking reference, cancellation terms.

**Buttons:** `Create inquiry`, `Build itinerary`, `Request supplier availability`, `Send quote`, `Collect deposit`, `Confirm booking`, `Upload document`, `Issue voucher`, `Change itinerary`, `Cancel`, `Refund`, `Close trip`.

**Engine chain:** CRM → Itinerary/booking → Supplier operations → Sales/finance → Engagement.

**Offline:** Itinerary drafts and customer notes may be local. Live availability, ticket issuance, supplier confirmation, and external booking are online-only unless a supported provider has a verified offline protocol. Never imply a reservation is confirmed from a local draft.

### 58. Real estate — املاک

**Primary lifecycle:** property/owner onboarding → listing verification → inquiry → viewing appointment → offer/negotiation → contract/deposit → handover/commission.

**Routes and tabs**

- `/dashboard`: Active listings, New leads, Viewings, Offers, Closing pipeline.
- `/inventory` or `/properties`: Properties, Units, Owners, Documents, Availability.
- `/customers`: Buyers, Renters, Owners, Leads, Interactions.
- `/booking`: Viewings, Agent calendar, Property access.
- `/sales`: Offers, Rental/sale contracts, Commission, Deposits.
- `/engagement`: Public listings, Inquiry links, Viewing requests, Approval room.
- `/finance`: Deposits, Rent receivables, Commission, Expenses.
- `/reports`: Days listed, lead conversion, viewing-to-offer, commission, vacancy.

**Industry data:** property ID, address, type, rooms, area, ownership/authorization documents, price/rent, availability, viewing rules.

**Buttons:** `Register property`, `Verify owner authority`, `Upload listing media`, `Publish listing`, `Receive inquiry`, `Schedule viewing`, `Record viewing`, `Create offer`, `Submit counteroffer`, `Approve terms`, `Create contract`, `Record deposit`, `Close deal`, `Unpublish listing`.

**Engine chain:** Property registry → Public engagement/CRM → Booking/viewing → Contract/sales → Finance.

**Offline:** Property notes, inspections, and draft offers can be local. Public listing publication, ownership verification, and contract execution need online/authorized workflow. Never expose owner identity or private documents on public pages unless explicitly permitted.

### 59. Printing — چاپخانه

**Primary lifecycle:** customer brief → specification/quote → artwork proof → approval → material planning → print production → QC/finishing → delivery/invoice.

**Routes and tabs**

- `/dashboard`: Jobs due, Proofs awaiting approval, Production queue, Material shortages.
- `/customers`: Clients, Brand assets, Job history.
- `/sales`: Quotes, Job orders, Invoices, Deposits.
- `/operations`: Job tickets, Artwork, Proofs, Press queue, Finishing, QC, Delivery.
- `/inventory`: Paper, Ink, Plates, Consumables, Remnants.
- `/engagement`: Proof approval room, Revision requests, Status links.
- `/reports`: Machine utilization, waste, reprint rate, margin/job, on-time delivery.

**Industry data:** trim size, bleed, pages, color mode, paper stock, GSM, quantity, finishing, artwork version, proof approval.

**Buttons:** `Create print job`, `Calculate quote`, `Upload artwork`, `Generate proof`, `Send proof`, `Approve proof`, `Request revision`, `Lock approved version`, `Reserve material`, `Start print`, `Record waste`, `QC`, `Mark ready`, `Dispatch`.

**Engine chain:** CRM → Quote/job → Proof/approval → Materials → Production → QC → Invoice/dispatch.

**Offline:** Job notes, production logs, and locally stored artwork can work. Proof publication and customer approval require network. Artwork files need checksums/versioning; do not overwrite approved artwork.

### 60. Photography — عکاسی

**Primary lifecycle:** inquiry → booking/session → package and deposit → shoot checklist → media ingest → editing/selection → customer approval → delivery → archive.

**Routes and tabs**

- `/dashboard`: Upcoming shoots, Editing queue, Pending selections, Delivery due.
- `/booking`: Sessions, Studios, Photographers, Equipment.
- `/customers`: Clients, Event details, Consent, Delivery history.
- `/operations`: Shoot jobs, Shot list, Media ingest, Editing, Selection, Retouch, Delivery.
- `/sales`: Packages, Quotes, Deposits, Invoices, Add-ons.
- `/engagement`: Gallery link, Favorites, Selection approval, Download access.
- `/reports`: Session profitability, editing time, package conversion, delivery SLA.

**Industry data:** session date, package, shot list, model release/consent, media IDs, gallery access, expiry, download rights.

**Buttons:** `Book session`, `Create package`, `Collect deposit`, `Create shoot checklist`, `Mark shoot complete`, `Ingest media`, `Generate gallery`, `Publish private gallery`, `Request selection`, `Approve selection`, `Deliver files`, `Revoke link`, `Archive`.

**Engine chain:** Booking → Sales/deposit → Work order/media → Engagement approval → Delivery → Finance.

**Offline:** Shoot checklist, notes, and local media ingest can work. Uploads must resume with hashes and chunk verification. Public galleries are private by default, token-scoped, expiring, and revocable.

### 61. Education — آموزشگاه

**Primary lifecycle:** course setup → student enrollment → class/teacher scheduling → attendance → assessment/progress → fee collection → term close.

**Routes and tabs**

- `/dashboard`: Classes today, Attendance, Enrollment, Fee due, Teacher workload.
- `/booking` or `/operations`: Timetable, Rooms, Classes, Make-up sessions.
- `/customers` or `/students`: Students, Guardians, Enrollment, Consent.
- `/operations`: Courses, Cohorts, Attendance, Assessments, Progress, Certificates if supported.
- `/team`: Teachers, Skills, Shifts, Workload.
- `/finance`: Tuition, Installments, Receipts, Discounts, Refunds.
- `/reports`: Enrollment, attendance, completion, fee collection, class utilization.

**Industry data:** course, cohort, student, guardian, class session, attendance, assessment, progress, fee plan.

**Buttons:** `Create course`, `Open enrollment`, `Enroll student`, `Assign teacher`, `Schedule class`, `Take attendance`, `Record assessment`, `Send progress update`, `Record installment`, `Issue certificate` only if supported, `Close term`.

**Engine chain:** Student/consent → Course scheduling → Attendance/assessment → Billing → Reports.

**Offline:** Attendance and lesson notes can be recorded locally on assigned devices. Student personal data is restricted. Online enrollment capacity and payment confirmation must be revalidated after sync.

### 62. Laundry — خشکشویی

**Primary lifecycle:** customer drop-off → item tagging/count → service selection → processing stages → quality/packaging → pickup/delivery → payment/claim.

**Routes and tabs**

- `/dashboard`: Items due, Processing queue, Ready for pickup, Delayed, Claims.
- `/operations`: Intake, Tagging, Sorting, Washing, Drying, Pressing, QC, Packaging, Handover.
- `/customers`: Customer history, Preferences, Claims.
- `/sales`: Service tickets, Add-ons, Payments, Refunds.
- `/booking`: Pickup/delivery slots if supported.
- `/inventory`: Chemicals, Packaging, Consumables.
- `/reports`: Items/day, rewash rate, loss/damage, turnaround, margin.

**Industry data:** ticket, garment count, item type, stain/damage notes, care instructions, tag/barcode, promised date, service.

**Buttons:** `Create intake ticket`, `Count items`, `Print tags`, `Record pre-existing damage`, `Assign batch`, `Move stage`, `Record rewash`, `QC`, `Mark ready`, `Notify customer`, `Record pickup`, `Open claim`.

**Engine chain:** Customer → Intake/work order → Batch operations → Inventory consumables → Payment/handover.

**Offline:** Intake, tags, and stage events can be local. Cross-device garment custody must use unique scan events and conflict detection; never silently lose an item from the custody chain.

### 63. Repairs — تعمیرات عمومی

**Primary lifecycle:** item intake → condition/photos → diagnosis → estimate/approval → parts/labor → repair → QC → handover/warranty.

**Routes and tabs**

- `/dashboard`: New intake, Diagnosis, Waiting approval, In repair, Ready.
- `/operations`: Intake, Assets, Work orders, Diagnosis, Estimates, Repair stages, QC, Warranty, Handover.
- `/inventory`: Spare parts, Consumables, Reservations, Movements.
- `/customers`: Customer assets, Service history, Approvals.
- `/booking`: Service appointments.
- `/sales`: Estimates, Invoices, Parts/labor.
- `/reports`: Repair turnaround, labor margin, repeat faults, warranty claims.

**Industry data:** asset category, serial, condition, fault, photos, parts, labor, repair warranty.

**Buttons:** `Receive item`, `Record condition`, `Capture photos`, `Diagnose`, `Create estimate`, `Request approval`, `Reserve part`, `Start repair`, `Record labor`, `QC`, `Mark ready`, `Handover`, `Close case`.

**Engine chain:** Customer/asset → Work order → Estimate/approval → Inventory → Invoice/finance.

**Offline:** Intake, diagnosis, photos, and repair notes can be local. Customer approval and external warranty checks remain pending. Custody changes must be auditable.

### 64. Wedding services — خدمات عروسی

**Primary lifecycle:** inquiry → event brief → package/quote → date/resource reservation → vendor coordination → milestone delivery → event completion → final settlement.

**Routes and tabs**

- `/dashboard`: Upcoming events, Pending approvals, Vendor tasks, Payment milestones.
- `/booking`: Event calendar, Venues/resources, Staff, Capacity.
- `/customers`: Couples/clients, Contacts, Event preferences, Consent.
- `/operations`: Event plans, Checklists, Vendors, Timelines, Tasks, Media, Completion.
- `/sales`: Packages, Quotes, Contracts, Deposits, Invoices.
- `/engagement`: Mood boards, Visual approvals, Guest/customer links, Status.
- `/finance`: Deposits, Installments, Vendor payables, Final settlement.
- `/reports`: Event margin, vendor performance, on-time tasks, conversion.

**Industry data:** event date/time, venue, package, guest count, vendors, milestones, media consent, payment schedule.

**Buttons:** `Create event`, `Build package`, `Check date`, `Hold date`, `Send proposal`, `Approve mood board`, `Assign vendor`, `Create timeline`, `Mark milestone`, `Record deposit`, `Close event`.

**Engine chain:** CRM → Booking/resources → Project operations → Vendor procurement → Sales/finance → Engagement.

**Offline:** Event plans, checklists, and media notes work locally. Date/resource confirmation and vendor acceptance must be revalidated online. Public event pages reveal only approved content.

### 65. Security services — خدمات امنیتی

**Primary lifecycle:** client/site contract → risk/coverage plan → staff/shift assignment → patrol/checkpoint or service execution → incident report → timesheet → invoice.

**Routes and tabs**

- `/dashboard`: Sites covered, Shifts active, Unfilled shifts, Incidents, Contract renewals.
- `/customers`: Clients, Sites, Contracts, Contacts.
- `/operations`: Site plans, Posts, Patrols, Checkpoints, Incidents, Equipment.
- `/team`: Guards/staff, Skills, Rosters, Attendance, Certifications where tracked.
- `/dispatch`: Assignments, Shift handover, Field status.
- `/finance`: Contract billing, Timesheets, Expenses.
- `/reports`: Coverage, attendance, incidents, SLA, contract margin.

**Industry data:** site, post, shift, staff assignment, checkpoint, incident severity, evidence, escalation path.

**Buttons:** `Create site`, `Assign post`, `Publish roster`, `Clock in`, `Scan checkpoint`, `Record incident`, `Escalate`, `Handover shift`, `Approve timesheet`, `Generate invoice`.

**Engine chain:** Contract/CRM → Staff scheduling → Field operations → Incident/audit → Billing.

**Offline:** Patrol checkpoints and incident notes may be locally captured with device identity, timestamps, and tamper-evident sequence. Live escalation requires network; offline incidents are marked not yet transmitted. Sensitive location and incident evidence must be tightly permissioned.

### 66. Consulting — مشاوره

**Primary lifecycle:** inquiry → discovery → proposal → engagement/contract → sessions/tasks/time → deliverables → client approval → invoice/retainer close.

**Routes and tabs**

- `/dashboard`: Active engagements, Sessions, Deliverables due, Unbilled time, Approvals.
- `/customers`: Clients, Contacts, Contracts, Interactions.
- `/booking`: Consultation calendar, Consultants, Session types.
- `/operations`: Engagements, Work plans, Tasks, Milestones, Time logs, Deliverables.
- `/engagement`: Client portal, Deliverable approval, Status, Inquiry.
- `/sales`: Proposals, Retainers, Invoices, Change requests.
- `/finance`: Receivables, Expenses, Payments.
- `/reports`: Utilization, engagement margin, time realization, client retention.

**Industry data:** engagement scope, consultant, session, deliverable version, billable time, milestone, confidentiality level.

**Buttons:** `Create lead`, `Book consultation`, `Create proposal`, `Accept engagement`, `Start timer`, `Log time`, `Upload deliverable`, `Request approval`, `Request revision`, `Issue invoice`, `Close engagement`.

**Engine chain:** CRM → Booking → Project/time → Engagement approval → Sales/finance.

**Offline:** Notes, time logs, and draft deliverables can be local. Client approval and contract acceptance require verified receipt. Confidential documents are not published by default.

### 67. Other / general business — سایر کسب‌وکارها

**Primary lifecycle:** guided profile setup → select only relevant shared capabilities → configure custom fields/labels → run supported sales/service/order workflow → review data and reports.

**Routes and tabs**

- `/dashboard`: Owner selects from available shared KPIs; no fake industry-specific KPIs.
- `/settings/industry`: Business description, enabled shared capabilities, terminology, optional custom fields.
- `/sales`: Sales/quotes/invoices only if selected and supported.
- `/operations`: Generic work items only if selected.
- `/inventory`: Stock only if selected.
- `/customers`: Customer directory and interactions.
- `/finance`: Shared financial operations.
- `/reports`: Reports generated only from enabled, real data.
- `/control`: Capability configuration and role access.

**Industry data:** only fields from enabled, supported shared capabilities plus validated custom metadata. Custom fields cannot change financial semantics or bypass permissions.

**Buttons:** `Choose capability`, `Configure terminology`, `Add custom field`, `Preview workflow`, `Enable capability`, `Disable capability` subject to dependency checks, `Create first record`.

**Engine chain:** Resolver → selected shared engines → finance/audit/sync.

**Offline:** Same offline policy as the selected capabilities. Unsupported or unconfigured workflows must be absent, not simulated.

---

# 5. Shared specialized workflow templates

The ten workflow families are compositions across industry profiles. They are not ten separate applications.

## 5.1 Retail/POS workflow

`Catalog → Opening stock → POS draft → Discount/approval → Payment allocation → Stock movement → Receipt → Shift close → Reconciliation → Margin report`

## 5.2 Service/work-order workflow

`Customer/asset intake → Condition evidence → Diagnosis → Estimate → Customer approval → Assignment → Parts/labor → Quality check → Handover → Invoice → Warranty history`

## 5.3 Restaurant/cafe workflow

`Menu/recipe → Table/order → Kitchen ticket → Preparation → Service → Bill split/merge → Payment → Ingredient consumption → Table release → Shift close`

## 5.4 Wholesale/supply workflow

`RFQ → Supplier quote → Purchase order → Goods receipt → Stock allocation → Customer price tier → Sales order → Pick/pack → Dispatch → Collection`

## 5.5 Project/professional service workflow

`Lead → Scope → Proposal → Contract → Project/task → Time/expense → Deliverable → Approval → Invoice/retainer → Project close`

## 5.6 Clinic workflow

`Patient identity/consent → Appointment → Check-in → Restricted encounter → Billing → Follow-up → Secure close`

## 5.7 Manufacturing workflow

`Demand → BOM/routing → Material planning → Reservation → Production order → WIP → QC/scrap → Finished goods → Delivery → Cost close`

## 5.8 Transport/courier workflow

`Request → Quote/booking → Capacity → Assignment → Pickup/load → Route milestones → POD → COD/settlement → Close`

## 5.9 Agriculture/weighted trade workflow

`Farm/lot intake → Measurement → Grade → Batch/field activity → Harvest/processing → Sale → Quantity/money reconciliation → Yield report`

## 5.10 Public commerce/engagement workflow

`Owner enables public surface → Scoped public link → Customer inquiry/booking/approval → Validation → Convert to internal record → Fulfillment → Customer status → Close`

---

# 6. Additional shared engines and owner-controlled engagement capabilities

These capabilities must be embedded in relevant records and contextual pages. They must not become twenty extra top-level navigation items.

## 6.1 Ten advanced ERP engine groups

1. **Recurring billing:** subscriptions, recurring invoices, schedules, failed-payment state, pause/resume, proration only if supported, cancellation and audit.
2. **Dynamic pricing:** price rules by customer tier, volume, time, branch, promotion and currency; rule preview, precedence, expiry, approval and audit.
3. **Vendor RFQ:** request, supplier response, comparison, approval, purchase conversion, expiry.
4. **Quality/NPS/RMA:** inspection checklists, defects, returns, warranty claims, quality trends; customer satisfaction only with consent.
5. **CRM retention/referrals:** segments, consented follow-ups, referrals, loyalty liability, customer lifecycle.
6. **Last-mile dispatch:** delivery job, driver, route, proof, failed attempt, COD, settlement.
7. **Wallet/gift/store credit:** liability-backed balances in the existing ledger, issuance, redemption, expiry policy, reversal, reconciliation. Never create an unbacked balance.
8. **Asset maintenance:** asset register, service schedule, downtime, maintenance orders, parts, cost.
9. **Compliance/document vault:** access-controlled documents, versioning, expiry, retention, access logs, export restrictions.
10. **Predictive BI/anti-fraud:** explainable signals from real data, confidence and data freshness, review queue; never auto-accuse or silently block legitimate users.

## 6.2 Ten public-engagement engine groups

1. **Public Link Service:** scoped links, token expiry, revocation, rate limiting, allowed actions, audit.
2. **Customer identity/phone/consent:** verified contact where supported, explicit consent purpose, revoke, retention.
3. **Media/evidence:** signed upload, hash, watermark, access policy, expiry, internal-price hiding, private storage.
4. **Live status:** server-confirmed status projection, last updated time, no internal notes, no false live indicator.
5. **Three-question decision guide:** owner-authored questions, relevance, unavailable item removal, optional price display.
6. **Demand registry/aggregation:** opt-in requests, privacy-preserving counts, capacity and expiry.
7. **Inbound card builder:** convert structured inquiry/chat data into a reviewable draft; voice transcription is online-only unless a supported local model exists.
8. **Instant inquiry:** exact price, range, or contact gate according to owner policy; never expose cost/margin.
9. **Visual approval room:** images/proofs/estimates, version, approve/reject/request revision, watermark, expiry.
10. **Live pulse/status board:** queue status, approximate wait time or exact time only when grounded, auto-disable and owner control.

## 6.3 Owner settings and default-off rules

Owner settings are grouped under `/settings/engagement` and each public capability has its own preview and audit history.

- Instant inquiry: exact price / range / request contact / hide price.
- Visual approval: watermark, expiry, allowed media, hide internal purchase cost, approval scope.
- Live pulse: show queue color or wait estimate, show/hide quantities, auto-disable.
- Three-question guide: remove unavailable options, show/hide price, result count.
- Digital product passport: show serial/batch only if safe, hide purchase cost, ownership transfer.
- Group consulting basket: voting, participant visibility, hide individual contribution, lock edits.
- Notify-me/find-for-me queue: VIP policy, expiry, stock visibility, contact consent.
- Chat/voice confirmation card: itemized/total, edit lock, confirmation state; voice is not assumed offline.
- Group buy/demand aggregation: participant count without names, capacity close, cancellation/refund through existing ledger.
- Peer trade network: invitation/approval, availability-only sharing, no private quantity/price, revoke, online-only, audited access, no catalog scraping.

No public engagement option is enabled automatically. Every setting must state what data becomes visible, to whom, and for how long.

---

# 7. Full online/offline architecture and behavior

## 7.1 Three operating modes

### `LOCAL_ONLY`

- Business data lives on the selected device or supported local network, according to the current product's actual local database architecture.
- No automatic cloud copy is implied.
- Cloud-only features, remote collaboration, public live availability, external verification, and server-dependent approvals are unavailable or explicitly marked.
- Local backup and restore are mandatory product workflows.
- The UI must explain that loss of the device without a valid backup can cause data loss.
- Local-only must not quietly upload business data in the background.

### `SYNCED`

- The local database is the immediate UI read/write surface for supported operational workflows.
- Local write + outbox insert occur in one database transaction.
- Server PostgreSQL is authoritative for shared identity, tenancy, permissions, final financial posting, cross-device shared state, and server-assigned identifiers where required.
- Server responses are applied through the same local repository/query contracts.
- UI does not switch to a separate online-only screen when connectivity returns.
- The same screen transitions from local-pending to server-confirmed.

### `ONLINE_ONLY`

- Used for actions that require live authority, external validation, legally required checks, global uniqueness, payment provider confirmation, or safe shared capacity.
- The UI may still allow a local draft, but the final action is not completed until server confirmation.
- The action must say why internet is required and preserve the draft when connectivity is absent.

## 7.2 State model

A record/action may use states such as:

- `LOCAL_DRAFT`
- `LOCAL_PENDING`
- `SUBMITTING`
- `SERVER_CONFIRMED`
- `PENDING_REVIEW`
- `CONFLICT`
- `REJECTED`
- `FAILED_RETRYABLE`
- `FAILED_PERMANENT`
- `CANCELLED`
- `ARCHIVED`

These are semantic examples. Reuse existing state enums where equivalent; do not introduce duplicate status vocabularies.

The UI must distinguish:

- Saved on this device.
- Waiting to sync.
- Sent to server.
- Confirmed by server.
- Needs review.
- Rejected and why.
- Failed and whether retry is safe.

A local save must never be described as a server-confirmed save.

## 7.3 Transactional local write

For an offline-eligible command:

1. Validate locally against current profile, role snapshot, local record state, and available data.
2. Execute the local domain transaction.
3. Insert an idempotent outbox event in the same transaction.
4. Update local read models.
5. Return a local-pending result to the UI.
6. Display pending status and preserve user context.
7. When online, send the event using the existing sync protocol.
8. Server validates tenant, permissions, profile version, business invariants, idempotency key, and concurrency.
9. Server commits authoritative effects once.
10. Client receives/applies canonical result and updates local state.
11. If conflict, route to conflict queue; never silently discard either side.

## 7.4 Outbox and idempotency requirements

- Every command has a stable idempotency key.
- Retries must not create duplicate invoices, payments, inventory movements, bookings, or notifications.
- Outbox records carry workspace, device, actor, aggregate, command type, schema version, created time, sequence/cursor, and payload hash as required by existing contracts.
- Retry uses bounded backoff and jitter where supported; no infinite tight loop.
- Permanent validation errors move to a reviewable failed state.
- Transient network/server errors remain retryable.
- A dead-letter/quarantine path must preserve payload and diagnostic metadata without leaking secrets.
- Local outbox cleanup must never delete server destination data.
- Realtime notifications may wake the client, but the canonical sync cursor and server change feed remain the source of truth.

## 7.5 Conflict policy by domain

| Domain                     | Conflict policy                                                                                                |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Financial posting          | Server-authoritative; no last-write-wins. Local draft may be retained; final posting requires valid authority. |
| Inventory quantity         | Ledger/event reconciliation; no blind overwrite of quantity. Negative stock follows explicit owner policy.     |
| Unique serial/VIN/IMEI     | Server uniqueness check; local duplicate check is advisory only.                                               |
| Booking/capacity           | Atomic server reservation; offline request is tentative unless capacity is exclusively allocated.              |
| Customer profile           | Field-level merge only for safe non-sensitive fields; conflicting identity/contact changes require review.     |
| Work-order notes           | Append-only events or versioned notes; preserve both edits where possible.                                     |
| Clinical/regulated records | Strict versioning and restricted access; no automatic merge of sensitive content.                              |
| Staff attendance           | Append event with device time and server receipt time; corrections require reason and permission.              |
| Media                      | Content hash, upload session, resumable chunks, metadata version; never treat incomplete upload as complete.   |
| Configuration/profile      | Versioned; incompatible versions block unsafe command replay pending migration/review.                         |

Owner conflict queue target:
`PENDING_REVIEW → ACCEPTED / REJECTED`
with actor, reason, original local version, server version, resolution command, and audit event.

## 7.6 Operational dataset hydration

Do not download the entire workspace database to every device.

Hydrate only the data required for the device's assigned operational scope:

- Active products/services and permitted variants.
- Required prices and price-rule snapshot.
- Permitted customer subset and recent/open customer records.
- Recent/open invoices and operational documents.
- Branch/warehouse stock needed for assigned work.
- Required suppliers and purchase orders.
- Staff, shifts, and role scopes needed on the device.
- Currency/unit definitions and applicable rate snapshots.
- Open bookings/work orders/orders assigned to the device.
- Required media thumbnails/documents according to explicit policy.
- Reference data and profile version.

Hydration must be incremental, cursor-based, permission-filtered, cancellable, resumable, and measurable. Do not re-download unchanged data on every login. A device must not receive data it cannot access.

## 7.7 Cursor and server change feed

- Reuse the current stable cursor implementation if it exists.
- If cursor design is being added, use a stable ordered cursor such as `(updated_at, id)` only if it is safe for the repository's mutation semantics.
- Use server-issued cursor/sequence where available.
- Handle deletes/tombstones, permission changes, and records that move out of the device scope.
- Cursor updates occur only after the corresponding page is safely applied.
- A partially applied page must be replayable without duplication.
- Realtime is a wake-up hint; missed notifications must not break eventual sync.

## 7.8 Offline authentication and authorization

- Cached session must be time-bounded and device-bound according to existing auth architecture.
- Device revocation and role changes must take effect on next successful server contact; high-risk offline actions must fail closed when the authorization snapshot is stale.
- Local encryption and key storage must use platform-appropriate secure storage already supported by the project.
- No credentials, refresh tokens, secrets, or sensitive PII in logs.
- Offline access to sensitive data requires explicit policy, device trust, encrypted storage, and local lock timeout.
- If a user is removed from a workspace, the next sync must revoke access and purge/cryptographically invalidate scoped local data according to retention policy without deleting server records.

## 7.9 Offline printing and peripherals

- Windows: local printer/scanner/scale integration only through existing supported desktop bridge; report actual device result.
- Android: use supported native/device integration already in the app; never assume a browser API exists.
- Web: browser-supported print dialog and connected device capabilities only; no claim of silent local printer control.
- Print jobs have queued/printed/failed status when the platform can verify it.
- If printing is unavailable, provide a valid printable document/PDF path where supported and explain the limitation.

## 7.10 Backup, restore, migration, and device transfer

- Backups are versioned, encrypted where supported, integrity-checked, and include required schema/profile metadata.
- Restore is a preview-and-validate operation before replacing local state.
- Never restore one workspace over another without explicit confirmation and identity validation.
- Local schema migration must be transactional or recoverable and must preserve data.
- Device replacement requires backup verification, device trust, workspace verification, hydration, and reconciliation.
- Offline-to-cloud handoff:
  `LOCAL_ONLY → backup → manifest/hash → server dry-run → conflict review → owner approval → atomic import → SYNCED`.
- Cloud-to-device handoff:
  `SYNCED → backup → scoped snapshot → verify manifest/hash → hydrate device → owner approval → DEVICE/LOCAL_ONLY if supported`.
- Do not delete the source copy until the destination is verified and the owner has explicitly confirmed the transition.
- Preserve old backups according to retention policy; never silently overwrite the only known-good backup.

---

# 8. Platform-specific target behavior

The business rules and domain contracts are shared. The interaction model and device integration are platform-adapted.

## 8.1 Web application

**Primary role:** workspace access, management, reporting, administration, customer/public portals, multi-user collaboration.

**Online behavior**

- Server-render or fetch authorized data according to existing Next.js architecture.
- Use local browser persistence only where already supported and safe; do not assume the web app has the same durable local database guarantees as Windows/Android.
- When online, show authoritative state and sync status.
- Public pages use scoped server-side data projections, not direct access to internal workspace APIs.
- Booking, payment, external verification, and public link actions require server confirmation.

**Offline behavior**

- Show an explicit offline banner and last successful update.
- If the existing web client has a supported local persistence path, permit only actions explicitly marked offline-capable.
- Otherwise preserve drafts in supported browser storage only when safe and documented; do not advertise full offline mode.
- Disable online-only actions with a clear explanation.
- Avoid caching sensitive health, finance, or identity data in an insecure browser cache.
- On reconnect, reconcile using the canonical sync protocol; do not build a separate web sync engine.

**Web UI**

- Desktop browser: compact sidebar, command palette, keyboard shortcuts, tables, multi-panel record details.
- Tablet: collapsible navigation, responsive tables/cards, touch-safe controls.
- Mobile browser: same routes and semantics, compact header, bottom navigation, stacked forms, horizontally scrollable data grids only when necessary.
- Public portal: fast, accessible, mobile-first, no internal app shell or staff-only controls.

## 8.2 Windows desktop application

**Primary role:** high-throughput operational work, POS, warehouse, printing/scanning, accounting, and long-running local-first usage.

**Online behavior**

- Local database remains the UI source for supported local-first flows.
- Sync runs in background through the existing local engine.
- Desktop shell provides device identity, secure local storage, app update state, printer/scanner integration where already supported.
- Multi-window behavior must not create duplicate command execution or stale local state.
- Keyboard-first workflows, barcode scanner input, focus management, and shortcut discoverability are first-class.

**Offline behavior**

- Full offline workflows are available only for the data and commands hydrated/authorized for that device.
- Local transactions and outbox writes are atomic.
- Show local pending count, last sync, conflicts, and device health.
- Do not require a web request to open local operational screens.
- Local print queue must report actual success/failure.
- Device backup and restore are accessible from settings.
- On reconnect, sync does not freeze the UI; large media uploads are resumable and backgrounded.

**Windows UI**

- Resizable workspace, compact sidebar, dense tables, multi-column detail views.
- POS: keyboard-first, barcode-first, minimal modal depth, persistent basket, clear payment/receipt state.
- Warehouse: scan-first movement, bin/location, batch/serial scan, count mode.
- Accounting: precise decimal display, drill-down from balance to source entry, period close.
- Respect 1366×768 baseline; no KPI/chart area that pushes primary task below the fold.
- Support Windows high-DPI and keyboard accessibility.
- Do not add a new desktop framework or upgrade Electron/Vite/React architecture without explicit need.

## 8.3 Android mobile application

**Primary role:** field operations, quick sales, barcode/QR scanning where supported, attendance, delivery, receiving, approvals, photos, and mobile owner overview.

**Online behavior**

- Use shared domain contracts and existing local engine.
- Fetch only assigned operational data.
- Background sync respects Android lifecycle, battery, network, and app restrictions.
- Upload media with resumable sessions and clear queue status.
- Push/realtime notifications are hints; opening a notification revalidates permission and record state.

**Offline behavior**

- Local database serves supported workflows.
- Show offline state at app shell and per-record pending status.
- Quick actions must be safe for touch and reachable one-handed.
- Camera/photo evidence is queued securely and linked to the originating record.
- Do not rely on background execution to complete an operation; pending work must resume when app opens.
- If local data is stale, show its last refresh and disable unsafe actions.
- Conflict resolution must be usable on a small screen, with a full detail view for complex cases.

**Android UI**

- Bottom navigation for 4–5 frequent destinations.
- One primary CTA per screen, large touch targets, compact cards, progressive disclosure.
- Scan/search should be immediately available for inventory, parcel, device serial, and other relevant profiles.
- Forms use appropriate numeric keyboards and locale-aware input.
- Offline media queue and sync center must be discoverable.
- Do not upgrade Expo SDK/RN or enable New Architecture as part of this product work unless explicitly approved; maintain current app compatibility.

## 8.4 Cross-platform parity matrix

| Capability                    | Web                                            | Windows                                                   | Android                                    |
| ----------------------------- | ---------------------------------------------- | --------------------------------------------------------- | ------------------------------------------ |
| Account/workspace onboarding  | Full online                                    | Full online; local workspace access after setup           | Full online; resume onboarding             |
| Shared UI/domain semantics    | Required                                       | Required                                                  | Required                                   |
| Local database durability     | Only if current web architecture supports it   | Primary local-first surface                               | Primary local-first surface                |
| POS offline                   | Only if implemented and safely persisted       | Target supported                                          | Target supported for assigned scope        |
| Booking confirmation          | Server-authoritative                           | Server-authoritative                                      | Server-authoritative                       |
| Draft booking                 | Local draft                                    | Local draft                                               | Local draft                                |
| Inventory operations          | Online or supported local cache                | Local-first                                               | Local-first                                |
| Financial final posting       | Server/authorized policy                       | Server confirmation or explicitly approved offline policy | Same                                       |
| Reports                       | Online authoritative; cached only if safe      | Local/last-synced reports clearly labeled                 | Compact, scoped, last-synced where safe    |
| Public engagement             | Primary public surface                         | Owner management                                          | Owner/staff management                     |
| Media upload                  | Online/resumable                               | Background/resumable                                      | Background/resumable                       |
| Printing                      | Browser print capabilities                     | Local supported devices                                   | Supported device integration only          |
| Sync conflict resolution      | Review UI                                      | Full review UI                                            | Compact review + detail                    |
| Backup/restore                | Export/managed browser support only            | Full local backup workflow                                | Full local backup workflow where supported |
| Sensitive health data offline | Disabled unless security policy is implemented | Same                                                      | Same                                       |

---

# 9. UI detail standards for every route

Every page in every industry profile must implement the following applicable sections.

## 9.1 List pages

- Title, short purpose, primary action.
- Search with scoped fields.
- Filters relevant to the industry.
- Sort and stable pagination.
- Columns appropriate to screen size and role.
- Saved views only if backed by a real persistence model.
- Bulk actions only when every selected record is eligible.
- Empty state with a useful first action.
- Loading skeleton that matches layout.
- Error state with retry and diagnostic reference.
- Offline state and data freshness.
- Export with permission and privacy filtering.

## 9.2 Create/edit forms

- Required vs optional fields.
- Localized validation.
- Unit/currency-aware input.
- Field-level permission where necessary.
- Unsaved-change protection.
- Draft save where supported.
- Duplicate detection where safe.
- Dependency-aware conditional fields.
- No irrelevant fields from other industries.
- Clear distinction between save locally, submit, approve, and finalize.

## 9.3 Record detail

- Header: identity, status, owner/assignee, branch, date.
- Contextual actions based on record state.
- Tabs: Overview, Items/Details, Related records, Documents, Timeline, Audit as permitted.
- Status transition history.
- Linked financial and inventory effects.
- Conflict/pending sync badge.
- Sensitive fields hidden or masked by role.
- Close/archive/reopen semantics.

## 9.4 Dashboard

- Real KPIs with query provenance and date range.
- Maximum 4–6 desktop cards; 2–3 mobile.
- One meaningful chart at a time where possible.
- No fabricated sample numbers in production.
- Every KPI drills down to the source records.
- Stale/offline data is labeled.
- Dashboard configuration cannot bypass role/industry scope.

## 9.5 Dialogs and confirmations

- Confirm destructive or irreversible operations.
- Explain the consequence, not generic “Are you sure?”
- Show affected record/count/amount.
- Require reason for adjustment, reversal, override, or rejection where policy demands it.
- Do not use confirmation dialogs for routine harmless actions.
- Preserve form state if the dialog is cancelled.

---

# 10. Security, privacy, and financial correctness

## 10.1 Tenant and record isolation

- Workspace ID must be enforced at every API and local repository boundary.
- Branch scope must be enforced where applicable.
- Public token access is a separate capability, not staff membership.
- Search, export, reports, files, notifications, and sync must all enforce the same scope.
- Switching workspace clears or re-scopes all local caches.

## 10.2 Role model

Suggested role templates: Owner, Manager, Accountant, Cashier, Warehouse, Operator/Technician, Dispatcher, Reception, Staff, Auditor, Custom role.

Permission dimensions:

- View
- Create
- Edit
- Submit
- Approve
- Finalize
- Reverse
- Export
- Configure
- Delegate

Permissions may be scoped by branch, amount, record category, and approval threshold. Maker-checker rules apply to sensitive actions. Owners may delegate only within their own authority.

## 10.3 Financial invariants

- Double-entry ledger balances.
- Posted entries are immutable; corrections use reversals/compensating entries.
- Money uses exact precision.
- Currency is explicit on every amount.
- FX conversion stores source rate, rate timestamp, and rounding policy.
- Inventory cost and selling price are separate.
- Unknown cost is unknown, not zero.
- Customer credit and store credit are liabilities/receivables with ledger backing.
- Split payments and partial settlements reconcile to source documents.
- Offline draft does not equal final posting.

## 10.4 Privacy

- Public features default off.
- Hide purchase cost, margin, internal notes, supplier identity, private customer data, clinical information, staff personal data, and sensitive attachments unless explicitly authorized.
- Every public link has scope, expiry, revocation, and audit.
- Consent is purpose-specific and revocable.
- Logs redact credentials, tokens, secrets, and sensitive payloads.
- Data retention and export are explicit.

---

# 11. Performance and reliability targets

These are acceptance targets to measure, not claims that they are already achieved.

- Keep the first usable screen responsive on low-end Android devices, including a 2 GB RAM class device.
- Avoid loading all 67 profile definitions and all module data into the initial route bundle if the existing architecture supports scoped loading.
- Use server-side indexes and keyset pagination for large lists.
- Avoid N+1 queries and unbounded dashboard aggregation.
- Dashboard KPI targets: p95 under 500 ms for prepared/optimized queries in the measured environment.
- Common API target: p95 under 300 ms for appropriately indexed operations in the measured environment.
- Measure cold start, warm start, memory, bundle size, database size, sync throughput, outbox age, conflict rate, and media upload recovery.
- Mobile Lighthouse target where applicable: 90+; dashboard target 85+; desktop target 90+. These are goals and must be measured on defined devices/network profiles.
- 50,000 concurrent users is an aspirational scale target, not a claim. It requires load tests, connection limits, database sizing, queue/worker capacity, realtime fanout tests, and cost analysis.
- Avoid adding Redis or another infrastructure dependency unless an evidence-based bottleneck and explicit owner approval justify it.
- Use bounded concurrency and backpressure for sync and media uploads.

---

# 12. Acceptance test matrix — prove all 67 profiles

A profile is not complete because it appears in a dropdown. It is complete only when its end-to-end business workflow is executable.

## 12.1 Required tests for every industry

For each of the 67 profiles, create tests covering:

1. Profile can be selected and persisted.
2. Correct dashboard widgets appear.
3. Correct primary navigation appears.
4. Correct routes load and direct URL access is guarded.
5. Every profile-specific tab renders with correct fields.
6. Every visible button invokes a real action.
7. Every action checks permission and entitlement.
8. Required setup blocks only dependent workflows.
9. An unrelated industry's fields/actions are absent.
10. An unrelated industry's API/domain command is rejected.
11. Valid online workflow reaches its terminal state.
12. Offline-eligible workflow saves locally and creates one outbox event.
13. Retry does not duplicate the effect.
14. Reconnect updates the same record to server-confirmed state.
15. Conflict follows the domain policy.
16. Export and public link respect privacy.
17. Reports reconcile to source transactions.
18. RTL and LTR layouts work.
19. Mobile and desktop responsive behavior works.
20. Accessibility and keyboard/touch interaction work.

## 12.2 Cross-industry negative tests

Examples:

- Mechanic-only vehicle intake, lift, diagnostic, and repair warranty controls do not appear in grocery, tailoring, pharmacy, or education.
- Pharmacy batch/expiry/dispensing controls do not appear in barber or real estate.
- Currency exchange rate lock and currency drawer controls do not appear in bakery.
- Restaurant table/KDS/course controls do not appear in construction.
- Manufacturing BOM/work-center controls do not appear in photography.
- Tailoring measurements do not appear in public customer records or unrelated profiles.
- Clinic clinical records do not appear in general CRM or public portal.
- Jewellery fine-metal weight and purity calculations do not appear in general retail.
- Fabric roll length allocation does not appear in a phone shop.
- Passenger seat manifest does not appear in freight courier workflows.

## 12.3 Platform test matrix

For each representative profile and each action policy:

- Web online.
- Web offline, only if the current web architecture claims support.
- Windows online.
- Windows offline.
- Android online.
- Android offline.
- Network drop during save.
- Network drop after server commit but before client acknowledgment.
- App/browser restart with pending outbox.
- Device clock drift.
- Duplicate retry.
- Permission revoked while offline.
- Workspace switched while pending changes exist.
- Local database migration with pending outbox.
- Backup and restore with pending outbox.
- Attachment interrupted and resumed.
- Server conflict and owner review.

## 12.4 Financial and inventory golden tests

- Sale creates correct invoice, inventory movement, payment allocation, and ledger entries.
- Return reverses the correct quantities and amounts without deleting history.
- Partial payment leaves correct receivable.
- Purchase receipt and supplier bill mismatch is visible.
- Weighted sale preserves quantity precision and amount precision.
- Multi-currency transaction preserves source and converted values.
- Stock transfer has sent/in-transit/received semantics where supported.
- Unknown cost never becomes zero.
- Period close refuses unresolved critical issues.
- Reconciliation can drill from variance to source events.

## 12.5 Booking and public engagement tests

- Concurrent reservation attempts cannot both confirm the same capacity.
- Hold expires correctly.
- Cancel/reschedule releases or reallocates capacity correctly.
- Public token expires and revocation takes effect.
- Public response contains only approved fields.
- Rate limiting prevents abusive enumeration.
- Approval action is bound to the intended record/version.
- Replayed approval token is idempotent.
- Public inquiry converts once into an internal record.
- Public live status displays last confirmed update and never invents live state.

---

# 13. Final definition of done

Hisabche reaches this target only when all applicable conditions below are demonstrated with evidence.

## Product and UI

- All 67 profiles have explicit composition definitions.
- Every profile has a complete route/tab/field/action catalog.
- No unrelated industry controls leak into another profile.
- Every visible action is functional, permissioned, tested, and has clear result/failure states.
- Every primary workflow reaches its business terminal state.
- Responsive Web, Windows, and Android UI preserve domain semantics.
- RTL/LTR and all supported locales are complete.

## Domain engines

- Shared engines have one canonical implementation each.
- Industry-specific behavior is configuration/composition, not duplicated domain logic.
- Inventory, finance, booking, production, service, dispatch, public engagement, and CRM invariants are enforced at the domain boundary.
- No second sync engine, second ledger, or parallel permission system exists.

## Offline and sync

- Offline policy exists per action.
- Local write and outbox insertion are atomic.
- Idempotency prevents duplicate effects.
- Conflict policies are domain-specific.
- Operational hydration is scoped and incremental.
- Reconnect converges without data loss.
- Device backup/restore and migration are verified.
- Server destination data is never deleted by local cleanup.

## Security and correctness

- Tenant/branch isolation is proven.
- Backend and local permissions are enforced.
- Public links are scoped, expiring, revocable, and audited.
- Sensitive data has explicit offline and public-sharing policies.
- Financial postings are balanced and exact.
- Reports reconcile to source records.

## Quality and evidence

- Typecheck, lint, unit, integration, database, API, UI, and E2E tests pass for the changed scope.
- PostgreSQL behavior is tested against a real disposable PostgreSQL environment where required.
- SQLite/local behavior is tested against the real supported local database.
- Cross-platform workflows are exercised on actual supported targets or accurately reported as not run.
- Performance claims include environment, workload, and measurements.
- Final report lists each route, tab, action, engine, platform, and test result with evidence. No unsupported “100% complete” claim.

---

# 14. Implementation guardrails for the existing Hisabche repository

This blueprint is the destination, not permission to replace the current architecture.

1. Inspect the repository and current route tree first. Source code is the source of truth; old reports and this document are target requirements, not proof of implementation.
2. Inventory current industry keys, route groups, UI packages, domain services, API endpoints, local repositories, sync protocol, permissions, database schema, and tests.
3. Map every target concept to the existing implementation. Classify each as `EXISTS`, `EXTEND`, `MISSING`, `CONFLICT`, or `NEEDS_OWNER_DECISION`.
4. Reuse existing `packages/ui`, `packages/local-engine`, auth, RBAC, ledger, inventory, booking, and sync contracts where present.
5. Do not create parallel pages, domain engines, sync engines, ledgers, capability resolvers, or permission systems.
6. Keep strict TypeScript. No `any`, `@ts-ignore`, `eslint-disable`, unsafe casts, or fake success paths.
7. No hardcoded colors or user-facing strings. Use design tokens and i18n.
8. Use CSS logical properties for RTL/LTR.
9. Keep functions small and focused; target no function above 20 lines unless a documented existing convention or generated code makes that impractical.
10. No Redis, Prisma, new ORM, Expo/RN upgrade, or React Native New Architecture as part of this work without explicit approval.
11. No commits, pushes, deployments, production database changes, production DDL, destructive Git commands, or modifications to `.env`/secrets.
12. Any required migration proposal belongs in `docs/*-migration.sql` with matching `docs/VERIFY-*.sql` and real disposable PostgreSQL `*.pg.test.ts` verification. Do not run it against production.
13. Preserve unrelated user changes. Do not reset, clean, stash, or overwrite user work.
14. Use CLI-first inspection and verification (`tree`, `rg`, typecheck, lint, targeted tests, full relevant suites).
15. Maintain `PROGRESS.md` with completed work, current state, commands, results, blockers, and next steps.
16. Use `NEEDS_OWNER_DECISION` only for a genuine product/legal/business choice. Use `BLOCKED_EXTERNAL` for an unavailable provider or external dependency. Do not stop for ordinary engineering decisions that can be made from source evidence.
17. No real payment, email, SMS, voice, or external provider integration unless it already exists and is configured. Do not claim provider success when using a test double.
18. Execute the work to completion within the authorized scope. Do not stop after writing more audit documents. Implement the verified gaps, run tests, and report exact evidence.
19. Do not claim a route/button/engine/platform is complete unless the implementation and test evidence prove it.
20. Do not use the 67-industry catalog to make every feature available to every industry. The profile matrix must actively exclude irrelevant capabilities.

---

# 15. Required final evidence package

The final delivery should include, as applicable:

- `docs/architecture/HISABCHE-67-INDUSTRY-PRODUCT-MATRIX.md`
- `docs/architecture/HISABCHE-ROUTE-TAB-ACTION-CATALOG.md`
- `docs/architecture/HISABCHE-ENGINE-OWNERSHIP-MATRIX.md`
- `docs/architecture/HISABCHE-ONLINE-OFFLINE-POLICY-MATRIX.md`
- `docs/architecture/HISABCHE-PLATFORM-PARITY-MATRIX.md`
- `docs/architecture/HISABCHE-CROSS-INDUSTRY-NEGATIVE-TESTS.md`
- `docs/architecture/HISABCHE-ACCEPTANCE-EVIDENCE.md`
- `PROGRESS.md`

These filenames are deliverable suggestions, not permission to create duplicate documents if equivalent canonical documents already exist.

The route/tab/action catalog must include one row per actionable UI control, not merely one row per page. Each action row must link to the domain command, permission, offline policy, and test.

The final report must distinguish:

- Implemented and tested.
- Implemented but not fully tested.
- Existing and verified.
- Partially implemented.
- Missing.
- Blocked by external dependency.
- Needs owner decision.

No percentage completion without a defined denominator. No “production-ready” statement without production-like test evidence, security review, backup/restore verification, and measured operational performance.

---

# Appendix A — minimum role-oriented workflow examples

## Owner

- Complete workspace setup.
- Choose industry profile and operating mode.
- Configure branches, currency, units, and opening balances.
- Invite team and assign least-privilege roles.
- Enable only relevant capabilities.
- Review public engagement privacy.
- Review daily operations, cash, stock, receivables, and exceptions.
- Approve sensitive operations and resolve conflicts.
- Reconcile and close periods.
- Manage devices, backups, exports, and subscription/entitlement.

## Manager

- Open dashboard for assigned branches.
- Review queue, stock, bookings, orders, and staff workload.
- Assign work and resolve operational exceptions within authority.
- Approve discounts/returns/adjustments within configured limits.
- Review shift close and operational reports.
- Escalate high-value or restricted actions.

## Accountant

- Review invoices, receipts, payments, expenses, receivables, payables.
- Match source documents and allocations.
- Reconcile cash/bank and branch transfers.
- Review journal and trial balance.
- Prepare period close and resolve discrepancies.
- Export authorized reports.

## Cashier

- Open assigned shift.
- Execute allowed sales and receipts.
- Suspend/resume basket.
- Print/share receipt through supported channel.
- Handle authorized return/refund.
- Count cash and submit shift close.
- Cannot override own restricted approval thresholds.

## Warehouse operator

- Receive goods.
- Scan item/lot/serial.
- Put away to location.
- Pick/pack/transfer.
- Perform count and submit variance.
- Cannot post unauthorized financial adjustments.

## Field operator / technician / driver

- View assigned work only.
- Start/pause/complete permitted tasks.
- Capture evidence.
- Record parts/material/time.
- Work offline within the assigned scope.
- Sync and resolve required review tasks.

---

# Appendix B — canonical route inventory (target families)

These are route families to map to existing source routes, not a command to create all routes independently.

| Route family                             | Main purpose                                      |
| ---------------------------------------- | ------------------------------------------------- |
| `/signup`, `/login`, `/account/recovery` | Identity                                          |
| `/workspace/select`, `/onboarding/*`     | Workspace and industry setup                      |
| `/dashboard`                             | Overview                                          |
| `/sales`, `/sales/new`, `/orders`        | Sales and orders                                  |
| `/catalog`                               | Products and services                             |
| `/inventory`                             | Stock and warehouses                              |
| `/purchases`, `/suppliers`               | Procurement                                       |
| `/customers`, `/crm`                     | Customers and relationships                       |
| `/operations`                            | Service/work orders and generic operations        |
| `/booking`                               | Reservations and capacity                         |
| `/production`                            | Manufacturing and recipe production               |
| `/dispatch`                              | Fleet, courier, delivery                          |
| `/team`                                  | Staff, roles, attendance                          |
| `/finance`, `/accounting`, `/cash`       | Money and ledger                                  |
| `/reports`, `/analytics`                 | Insights                                          |
| `/engagement`, `/p/*`                    | Public engagement and portals                     |
| `/sync-center`                           | Sync and conflict review                          |
| `/reconciliation`                        | Cash/stock/ledger reconciliation                  |
| `/audit`                                 | Audit trail                                       |
| `/settings/*`                            | Workspace, devices, backup, privacy, capabilities |

---

# Appendix C — final product promise

The finished Hisabche experience should feel like one coherent operating system:

- A business owner signs up once and configures one workspace.
- The selected industry shapes the language, navigation, data model, operational screens, and relevant actions.
- A mechanic sees vehicles, inspections, estimates, parts, repairs, approvals, and handover—not restaurant tables or pharmacy batches.
- A restaurant sees tables, menu, kitchen tickets, recipes, ingredients, and shift close—not vehicle diagnostics.
- A jeweller sees purity, weight, workmanship, rate history, certificates, and custody—not generic quantity-only stock.
- A clinic sees privacy-controlled patient scheduling and records—not an unrestricted customer CRM.
- A courier sees parcels, scans, routes, proof of delivery, and COD—not manufacturing work centers.
- The owner can configure relevant optional capabilities without exposing irrelevant modules to staff.
- Web is the access, management, public portal, and collaboration surface.
- Windows is the high-throughput local-first operational workstation.
- Android is the mobile field and quick-operation companion.
- All platforms use the same domain rules and authorization contracts.
- Offline work is honest, bounded, durable, and visible.
- Online synchronization is idempotent, incremental, conflict-aware, and recoverable.
- Financial and inventory truth is never guessed, fabricated, or silently overwritten.

**That is the target state: one Hisabche, 67 genuinely differentiated industry experiences, shared trustworthy engines, and consistent online/offline operation across Web, Windows, and Android.**
"""

---

## 16. Amendments: Layered Core Architecture, DNA Onboarding, Industry Packs, Country Pack

### 3.1 Principle and capability resolution

One app, one domain core, one permission model, one sync system. An industry is a PACK (data), not a composition written in code. The Spec's "67 explicit industry compositions" is implemented as 67 packs + DNA defaults + feature flags over shared cores. Adding an industry adds one data file, never a module, route, page or handler.
Layers:

- L0 Fixed foundation (always on): identity/tenancy/access, ledger and accounting, invoices, basic customers/suppliers, currencies and periods, sync/local engine/backup, audit.
- L1 Operational cores (enabled by capability, never per industry).
- L2 Feature flags inside cores.
- L3 Country pack.
- L4 Industry pack (defaults + marketing skin).
  Resolution (replaces Spec §0.3 and supersedes Spec §3.2/§4.1 where they conflict):
  `Capabilities = closure(DNAAnswers ⊕ PackDefaults ⊕ OwnerOverrides, dependencies)`
  `Visible = CapabilityResolved AND RoleAllows AND EntitlementAllows AND OwnerConfigAllows AND RecordStateAllows AND PlatformSupports AND CountryPackAllows`
  This is a display rule only. The backend and sensitive local-engine paths re-check the real permission; capabilities that do not resolve are rejected by API and local engine, not just hidden.

### 3.2 The 12 operational cores (map onto Spec §3 engines; reuse existing implementations)

C1 Trade & Inventory (catalog, stock ledger, locations, purchasing, suppliers, RFQ) · C2 POS & Cash (counter sales, shifts, drawers, receipts) · C3 Orders & Fulfillment (quotes, orders, deposits, pick/pack, returns, credit notes) · C4 Booking & Resources (capacity, holds, calendar, waitlist) · C5 Service & Work Orders (intake, estimate, approval, parts/labor, QC, handover, warranty) · C6 Production (BOM/recipe, WIP, QC, scrap, finished goods) · C7 Projects & Time (projects, milestones, tasks, timesheets, progress billing) · C8 Recurring, Contracts & Installments (retainers, subscriptions, tuition, installment plans) · C9 Workforce (shifts, attendance, timesheets, payroll inputs) · C10 Engagement & Public (links, approval room, inquiries, status, demand registry) · C11 Assets, Maintenance & Document Vault · C12 Dispatch & Fleet (routes, trips, POD, COD, passenger/cargo manifests).
Rule: a core appears in the UI only as tabs/sections inside the Spec's 8 primary sections, never as a new top-level menu item.

### 3.3 Feature flags (live inside cores; each defined once)

measured quantity with per-unit precision (weight/length/area/volume) and tare/gross/net · variant matrix (size/color) · serial/IMEI/VIN tracking · batch/lot and expiry (FEFO) · unique piece · roll/length allocation and remnants · dual balance (money + metal weight, fine weight, rate timestamp) · multi-currency drawer and rate lock · recipe consumption · restricted data class (clinical, prescription, body measurements) with its own permission and offline policy · regulated checks (pharmacy rules, KYC) · consent-based media/evidence · resource types (table, chair, room, bay, vehicle seat) · fitment/compatibility catalog · recurring billing. If a Spec §4.2 entry needs behavior no core/flag provides, add it ONCE as a flag in the owning core; never as industry-specific code.

### 3.4 DNA onboarding (extend the existing Operational DNA / adaptive question registry if present)

The user is NOT forced to choose among cores. Flow: a search box "what is your business?" (matches pack synonyms in fa/en) → pack → DNA answers prefilled → ONE confirmation screen ("We set you up as X. Change anything?") → advanced edits optional. If no match, ask the DNA questions directly (6–8, skippable ones hidden).
Eight axes: (1) offer: goods / services / both / made-by-me / rented-or-time-based; (2) measurement: count / weight / length-area-volume / dual (money+weight); (3) stock tracking: none / quantity / batch+expiry / serial / unique piece; (4) fulfillment: counter / table / appointment / work order / delivery / production order / project; (5) payment pattern: immediate / on credit / deposit / installments / subscription; (6) resources to schedule: none / staff / rooms-chairs-tables / vehicles-seats / machines-sites; (7) customer relationship: walk-in / repeat / contract-based; (8) sensitive or regulated data: none / personal measurements / health / regulated products or KYC.
Rules: the owner can change answers later; enabling a core never loses data; disabling a core that holds data ARCHIVES it (hidden, data preserved, restorable), never deletes; dependency checks run before any change; every change is audited.

### 3.5 Industry Pack schema (data only; stored in the existing Industry Registry profile)

`industry_key` (existing keys only, never renamed) · `synonyms_fa/af/en` · `dna_defaults` · `capability_defaults` and `capability_exclusions` (the Spec §4.2 positives and negatives) · `primary_action` (must resolve to a real route + handler) · `dashboard_widgets` (4–6) · `terminology_overrides` (i18n keys only) · `starter_pack` (categories, units, common services, expense heads, sample rows) · `demo_seed` (removable with one action, flagged as demo) · `first_win_checklist` (steps that point to real flows) · `welcome_copy`, `accent_token` (design token only) · `print_templates` (references to existing document templates) · `report_names` (labels over existing reports) · `landing_slug` and SEO metadata.
Pack rules: a pack never grants a capability the resolver does not produce; every reference inside a pack must exist (guard-enforced); pack copy may only describe capabilities that actually resolve for that pack; no per-industry routes, pages, handlers or domain logic; terminology overrides live only in the i18n layer; demo data never leaks into real reports.

### 3.6 "Made for me" marketing layer (generated from pack data, no per-industry code)

Industry landing page from one template (pain points, vocabulary, screenshots rendered from the demo seed) · static SEO pages for all 67 packs · terminology skin in the app · starter pack import on one click · demo workspace · first-win checklist (first order, first booking, etc.) · welcome message with business name and accent token · printed documents with industry templates. Anything not backed by a real capability must not appear.

### 3.7 Country Pack (separate from industry)

Tax (VAT/GST) and rounding rules, fiscal calendar, e-invoice formats, currency precision defaults, legally required fields, locale/calendars (fa-IR, fa-AF, en and others), restrictions on regulated workflows. Unknown country → generic pack with tax OFF and an explicit notice. Country rules may only restrict or extend defaults; they never bypass permissions.

### 3.8 Completeness gates (replace "67 explicit compositions are complete")

(a) Every DNA answer combination in the supported matrix (generated from the 8 axes, excluding impossible pairs) resolves to a valid, dependency-closed capability set with at least one primary action. (b) Each of the 67 packs resolves to a capability set that contains every §4.2 required item and none of its negatives. (c) Navigation ≤ 8 primary sections, derived from the resolver. (d) All pack references are valid (units, templates, routes, handlers, i18n keys in fa-IR, fa-AF, en). (e) Every action in a resolved set maps to a registered handler and a permission key. (f) Public/engagement surfaces resolve to OFF by default.
