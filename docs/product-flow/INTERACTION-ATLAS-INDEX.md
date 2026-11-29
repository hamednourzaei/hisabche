# HISABCHE V108 — Complete Interaction Atlas Index (`R2`)

**Run ID:** `v108-r2-2026-11-29`  
**Audit Date:** 2026-11-29  
**Objective (`HISABCHE V103.md §10`):** Prove what every meaningful UI control actually does (handler -> validation -> local/API -> guards -> service -> DB -> error mapping -> UI result), rather than listing files alone.

---

## 1. Three-Source + AST Discovery Reconciliation (`§10.1`)

| Source                           | Method                                                                                                                                                                    | Exact Result                                                                                                                                                                                                                                                                                | Agreement / Discrepancy                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **A. Source Registry**           | `INDUSTRY_KEYS` (`packages/validation/src/schemas/industry-profiles.ts`)                                                                                                  | **67** unique industry IDs; **53** capabilities (`4` available, `36` partial, `13` planned); **21** engines                                                                                                                                                                                 | Authoritative baseline.                                                                           |
| **B. Onboarding UI Catalog**     | `BUSINESS_TYPES` + `BUSINESS_MODELS` (`packages/ui-contract/src/business-types.ts`) + `industry-profile-registry.test.ts` (3/3 PASS) + `onboarding-container.tsx`         | **67** unique IDs matching Source A `1:1`; rendered Playwright DOM crawl of authenticated onboarding step 1 is `BLOCKED` (`BROWSER_AUTH` requires `REAL_PG` / `PGLITE_DIR` on Windows)                                                                                                      | **0** ID mismatches between A & B; live DOM crawl pending Linux/CI `BROWSER_AUTH`.                |
| **C. Authenticated Navigation**  | `NAV_CONTRACT` (`17` destinations, `23` paths) + `apps/web/(dashboard)` (`30` routes) + `packages/app-shell/src/app/app.tsx` (`74` entries: `40` active / `34` redirects) | `/marketplace` and `/market-seller` exist in route trees but are switched off in `DISABLED_PAGES` (`proxy.ts` 307 -> `/settings` & `app-shell` `<Navigate>`)                                                                                                                                | Parity verified (`apps/web` vs `app-shell`). Live authenticated crawl `BLOCKED` (`BROWSER_AUTH`). |
| **D. Static AST / Handler Scan** | Scanned **718** non-test `.tsx`/`.ts` files under `packages/ui/src/components/ui/` and `apps/web/app/[lang]/`                                                             | **2,943** interactive bindings: `1,242` `onClick`, `58` `onSubmit`, `961` `onChange`, `25` `onKeyDown`, `106` `href`, `122` router navs, `429` mutations (`useMutation`/`mutate`); **0** `() => {}` dead handlers; **0** raw `<select>` tags; **4** `window.confirm` native browser dialogs | **4 UX/Electron defects (`V108-DEF-R2-001`..`004`)** registered for `window.confirm` usage.       |

---

## 2. Shared Module Interaction Atlases (`docs/product-flow/shared/`)

The 12 deep 35-column shared-module atlases (`32` control groups) map the full client -> validation -> local/API -> guard -> service -> DB -> error -> UI chain:

1. [public-auth.md](./shared/public-auth.md) — Public landing, login, signup, forgot/reset password, invite acceptance, MFA, logout.
2. [onboarding.md](./shared/onboarding.md) — Zero-workspace gate, wizard steps, 15-axis Operational DNA, activation.
3. [navigation-shell.md](./shared/navigation-shell.md) — Sidebar, TopNav, BottomNav, Command Palette, `DISABLED_PAGES`.
4. [dashboard.md](./shared/dashboard.md) — Dashboard KPIs, FX display basis, trend/funnel chart, AI insights, work queue, DNA cards.
5. [sales-invoices.md](./shared/sales-invoices.md) — Sales/Purchases hub, Invoice Builder, pricing/promotions, Invoice Detail lifecycle.
6. [warehouse-inventory.md](./shared/warehouse-inventory.md) — Warehouse hub, product detail, stock transfers, cycle counts, manufacturing BOM/WO.
7. [customers-suppliers.md](./shared/customers-suppliers.md) — Customers/Suppliers, Customer 360, service sessions, repair tickets, salon, contracts, CRM outreach.
8. [accounting-till.md](./shared/accounting-till.md) — Accounting hub (Books/Treasury/Reports), journal posting/reversal, POS Till, Exchange.
9. [team-payroll.md](./shared/team-payroll.md) — Team, branches, sellers, attendance self-links, timesheets, payroll, expense claims.
10. [offline-sync.md](./shared/offline-sync.md) — Local SQLite engine (`60` routes), outbox, `dirty = 0` overwrite protection, conflict resolution, backup/restore.
11. [billing-settings.md](./shared/billing-settings.md) — Billing hub, trial, upgrade requests, wallet, referrals, offline licenses, settings.
12. [admin-governance.md](./shared/admin-governance.md) — Approvals, governance, activity/audit trail, AI assistant, 27-page Platform Admin (`apps/admin`).

See [shared/INDEX.md](./shared/INDEX.md) for module summaries.

---

## 3. Screen Specifications & Industry Deltas

- **Screen Specifications (`docs/product-flow/screens/`):** Auth, Entry, Onboarding, and Dashboard G1 Screen Specs created in Runs `R3`, `R4`, and `R8`.
- **67 Industry Delta Specifications (`docs/product-flow/industries/`):** All `67` `<actual-industry-id>.md` files audited and reconciled in Run `R7`.

---

## 4. R2 Defects Found (Static AST / Handler Inspection)

| Defect ID         | Severity | Location                                                                                                                       | Finding                                                                             | Runtime Status Impact                                             |
| ----------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `V108-DEF-R2-001` | `P2`     | `packages/ui/src/components/ui/dashboard/containers/dashboard-container.tsx:192`                                               | `handleRemoveUnit` uses blocking `window.confirm(...)` instead of in-app `<Dialog>` | Breaks Electron/WebView modal UX & accessibility focus management |
| `V108-DEF-R2-002` | `P2`     | `packages/ui/src/components/ui/customers/containers/customer-detail-container.tsx:269`                                         | Customer delete confirmation uses `window.confirm(...)`                             | Same native dialog defect                                         |
| `V108-DEF-R2-003` | `P2`     | `packages/ui/src/components/ui/customers/customer-profile-panel.tsx:469`                                                       | Attachment delete confirmation uses `window.confirm(...)`                           | Same native dialog defect                                         |
| `V108-DEF-R2-004` | `P2`     | `packages/ui/src/components/ui/warehouse/warehouse-dialogs.tsx:469`                                                            | Warehouse delete confirmation uses `window.confirm(...)`                            | Same native dialog defect                                         |
| `V108-DEF-R2-005` | `P1`     | `packages/i18n/messages/{fa,af,en}/common.json` (`faq.pay2A`, `faq.offline2A`, `faq.acc1A`, `faq.dev1A`) + `pricing-scene.tsx` | FAQ Q/A mismatches and pricing table limits diverging from `plan-limit-defaults.ts` | Registered from R1/R2 public control audit                        |
