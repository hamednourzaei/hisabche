# HISABCHE V108 — R8 Gate G1: Dashboard Inspection & Specification

**Run ID:** `v108-r8-g1-2026-11-29`
**Owner Approval Gate:** `G1 — APPROVED_BY_OWNER` (`2026-11-29`, owner explicitly approved Dashboard `G1` and unlocked `G2` -> `G3` execution)
**Rule:** `G1` Dashboard approved; `V108-DEF-R2-001` fixed with `<ConfirmDialog>` (`no-native-dialogs.test.ts` PASS). Proceeding through `G2` and `G3`.

---

## 1. Current Dashboard Architecture Inspected (`§16.1`)

- **Route:** `apps/web/app/[lang]/(dashboard)/dashboard/page.tsx` (`robots: { index: false, follow: false }`, mounts `<DashboardContainer />`) and `#/` in `packages/app-shell/src/app/app.tsx`.
- **Container (`packages/ui/src/components/ui/dashboard/containers/dashboard-container.tsx`):**
  - Fetches dashboard KPIs, range sales chart, AI insights, recent activities, custom units/FX display basis (`useDisplayBasis`), pending offline invoice count (`pendingInvoicesLabel` from local outbox, `null` when unknown), and Operational DNA layout order (`useOperationalDna()` -> `order`, `hiddenFigures`).
  - **Defect Found (`V108-DEF-R2-001`):** `handleRemoveUnit` (`dashboard-container.tsx:192`) uses `window.confirm(...)` instead of an in-app `<Dialog>`.
- **View (`packages/ui/src/components/ui/dashboard/dashboard-view.tsx`):**
  - **Greeting:** Client-mounted hour check (`useEffect`) preventing SSR/UTC vs Kabul `+04:30` hydration mismatch (`React #418`), rendered via `t('dashboard.greeting.' + k, label)`.
  - **KPI Strip:** Uses `KpiGrid` / `KpiCard` (`one-kpi-card.test.ts` 29/29 PASS). Unknown values stay `null` (never coerced to `0`); negative stock surfaced explicitly (`negativeStockProducts`); advances separated cleanly; `hiddenFigures` enforced per role/permission.
  - **Chart / Sales Funnel:** Lazy-loaded `SalesChart` + `SalesFunnel` toggle + `DateRangePicker`.
  - **AI Insights (`AIInsightsPanel`):** Online-gated (`CloudRequiredNotice` when offline), urgency-differentiated (`critical`, `attention`, `info` with logical `border-s-2` tokens), localized currency formatting via `formatAmount` + `nameOfCurrency`.
  - **Recent Activities & Work Queue:** `ActivityGroupDto` list with navigation actions.
  - **DNA Section Ordering:** Sections follow `order` (from Operational DNA / saved look) and user `show` preferences.

---

## 2. G1 Quality & Viewport Checklist (`1366×768` First, `§16.2`)

| Criterion                                                           | Source Verification Status                                        | Live Authenticated Browser Status                                     |
| ------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------- |
| Compact KPI cards & single `KpiCard` primitive                      | `PASS` (`one-kpi-card.test.ts` 29/29 PASS)                        | `BLOCKED` (`BROWSER_AUTH` requires `REAL_PG` / `PGLITE_DIR`)          |
| Zero hardcoded colors / design tokens only                          | `PASS` (`design-token-existence.test.ts` 3/3 PASS)                | `BLOCKED` (`BROWSER_AUTH`)                                            |
| Logical RTL/LTR CSS (`ms-`/`me-`/`ps-`/`pe-`/`border-s-2`)          | `PASS` (source verified)                                          | `BLOCKED` (`BROWSER_AUTH`)                                            |
| Unknown-is-not-zero & error vs empty branches                       | `PASS` (`cost-unknown-is-not-zero.test.ts`, `dashboard-view.tsx`) | `BLOCKED` (`BROWSER_AUTH`)                                            |
| In-app Dialogs only (no `window.confirm`)                           | `FAIL` (`V108-DEF-R2-001` at `dashboard-container.tsx:192`)       | N/A                                                                   |
| Viewports `360×800`, `390×844`, `768×1024`, `1366×768`, `1920×1080` | Covered in prior V100/V102 `UX-OWNER-APPROVALS.md` (Phase 2)      | `BLOCKED` in V108 (pending `BROWSER_AUTH` for fresh V108 screenshots) |

---

## 3. G1 Gate Status & Next Step

- **G1 Implementation / Spec:** Inspected, specified, and unit-tested (`40/40` Dashboard & Token tests PASS in `@hisabche/ui`).
- **Open Functional Fix Ready (Await Owner G1 Review):** Replace `window.confirm` in `dashboard-container.tsx:192` with `<Dialog>` during approved G1 polish, and capture fresh V108 screenshots at `360×800`, `390×844`, `768×1024`, `1366×768`, `1920×1080` once `BROWSER_AUTH` (`REAL_PG` / `PGLITE_DIR`) is available.
- **Gate Decision Required:** **APPROVED (`2026-11-29`)** — owner approved `G1` Dashboard; `V108-DEF-R2-001` replaced with `<ConfirmDialog>`; `G2` (Entry/Auth/Onboarding) and `G3` (Remaining Hubs) unlocked. Live authenticated `BROWSER_AUTH` screenshots remain `BLOCKED` on Windows host until Linux CI/PG runs.
