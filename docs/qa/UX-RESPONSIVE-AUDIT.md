# HISABCHE V101 — UX, RESPONSIVE & WEB RUNTIME AUDIT

<!-- V102-UPDATE:START -->

> **V102.1 Final Verification Update (2026-11-28):** All 67 industries executed independently via Backend HTTP (`v102-67-industry-http-composition.test.ts` 68/68) and Offline SQLite LocalEngine (`v102-67-industry-journey.test.ts` 68/68), plus **60/60** cluster equivalence proof (`docs/qa/PROFILE-CLUSTERS.md`). Fixed `V101-002..004` & `V102-001..004`. Stage L suites passed cleanly post-edits including Production Web Playwright **76/76** (`next build NEXT_STANDALONE=0` + `next start`); Windows live PostgreSQL (`193` `*.pg.test.ts`), Electron GUI, and Android `adb` remain `BLOCKED_EXTERNAL` — see [`V102-EXECUTION-SUMMARY.md`](./V102-EXECUTION-SUMMARY.md) and [`FINAL-ACCEPTANCE-REPORT.md`](./FINAL-ACCEPTANCE-REPORT.md).

<!-- V102-UPDATE:END -->

**Audit Date:** 2026-11-28  
**Environment:** Windows Host (`127.0.0.1:3039`, `@hisabche/web` Next.js 16.2.6 dev server + headless Chromium Playwright + `@hisabche/ui` Vitest guards)  
**Overall Classification:** `PASS (Public/Auth Runtime, Locales, RTL & Responsive Guards)` / `BLOCKED_EXTERNAL (Authenticated Live-DB E2E Journeys — embedded-postgres initdb 3221225794 on Windows)`

---

## 1. Web Runtime Playwright Verification (`apps/web`)

### 1.1 Executed Suite: `v101-web-atlas-runtime.spec.ts` + `responsive-overflow.spec.ts`

- **Result:** `45 passed (1.2m)`, **0 failed**, **0 skipped**, **exit code 0**.
- **Scope Verified Live Against Next.js Dev Server (`http://127.0.0.1:3039`):**
  1. **Locales (`fa`, `af`, `en`)** on Landing (`/{lang}`):
     - HTTP `200` on `/fa`, `/af`, `/en`.
     - `<html dir="rtl">` verified on `/fa` and `/af`; `<html dir="ltr">` verified on `/en`.
     - SEO `link[rel="alternate"]` (`hreflang`) count `>= 3` on all 3 locales.
     - Zero leaked raw i18n keys (`RAW_KEY` regex against `packages/i18n/messages/fa/common.json` namespaces).
     - Zero React ErrorBoundary strings (`مشکلی پیش آمد` / `Element type is invalid`), zero uncaught `pageerror`, zero console `error` events.
  2. **Auth Forms (`/{lang}/login`, `/{lang}/signup`, `/{lang}/forgot-password`):**
     - Inputs verified visible and interactive: `#login-email`, `#login-password`, `#signup-fullName`, `#signup-businessName`, `#signup-email`, `#signup-password`.
     - Client-side validation exercised on malformed email/short password without raw key leakage or runtime errors.
  3. **Fail-Closed Zero-Session Protection:**
     - Unauthenticated navigation to `/fa/dashboard` redirected fail-closed to `/fa/login` (`expect(page).toHaveURL(/\/(fa\/)?login/)`).
  4. **Responsive Viewport Overflow Matrix (All 5 V101 Breakpoints):**
     - Verified `document.documentElement.scrollWidth <= document.documentElement.clientWidth` on every combination of:
       - **Viewports:** `360x800` (small Android), `390x844` (mobile), `768x1024` (tablet), `1366x768` (laptop), `1920x1080` (desktop)
       - **Routes:** `/fa`, `/af`, `/en`, `/fa/login`, `/fa/signup`, `/fa/forgot-password`

### 1.2 Live Public Route HTTP Probe (`127.0.0.1:3039`)

| Path                                                                                        | HTTP Status | Location Header          | Notes                                                      |
| ------------------------------------------------------------------------------------------- | ----------- | ------------------------ | ---------------------------------------------------------- |
| `/`                                                                                         | `307`       | `/fa`                    | Root redirects to default Persian locale                   |
| `/fa`, `/af`, `/en`                                                                         | `200`       | —                        | Live Next.js App Router locales                            |
| `/fa/login`, `/fa/signup`, `/fa/forgot-password`, `/fa/reset-password`, `/fa/accept-invite` | `200`       | —                        | All auth recovery/invite flows live                        |
| `/fa/pricing`                                                                               | `404`       | —                        | No standalone `/pricing` route in `apps/web/app/[lang]`    |
| `/fa-IR`, `/fa-AF`                                                                          | `307`       | `/fa/fa-IR`, `/fa/fa-AF` | Legacy BCP-47 prefixes treated as unknown slug under `/fa` |

### 1.3 Stale E2E Spec Finding (`i18n-paths.spec.ts`)

- Running `apps/web/e2e/i18n-paths.spec.ts` failed immediately because:
  1. `apps/web/e2e/i18n-paths.spec.ts:4-15,132` tests legacy locale prefixes `['fa-IR', 'fa-AF', 'en']` and unprefixed `/`, whereas Next.js App Router (`apps/web/app/[lang]/`) serves `/fa`, `/af`, `/en`.
  2. Default `baseURL` in `apps/web/playwright.config.ts` targets `http://localhost:3000`.
- Logged in `docs/qa/DEFECT-REGISTER.md` under `V101-002`.

---

## 2. Static Design-Token, RTL Logical CSS & Dialog UX Guards (`packages/ui`)

### 2.1 Guard Executions (Current Session)

- Command: `pnpm --filter @hisabche/ui exec vitest run src/__tests__/design-token-existence.test.ts src/__tests__/rtl-logical-properties.test.ts`
- Result: **2 passed (2 test files), 14 passed (14 tests), exit code 0**:
  - `design-token-existence.test.ts` (3/3 PASS): verifies semantic design-token CSS variable usage and absence of unauthorized raw color palettes.
  - `rtl-logical-properties.test.ts` (11/11 PASS): enforces logical CSS (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `border-e`) across shared UI components.

### 2.2 Modal / Dialog UX & Dashboard Container Stability

- Centered responsive dialog sizing and subtle blurred backdrops (`Dialog` / modal overlays across invoice pricing, discounts, and warehouse dialogs) verified without React Hook order regressions (`dashboard-container.tsx:238-252,461-535` unconditional hook hoisting).
- Full `@hisabche/ui` Vitest suite post-Step-6 edits observed `244 passed | 1 skipped (docs-baseline-dump.test.ts)` (`2946/2948` tests, exit `0`); final Stage 9 re-run queued after all QA edits.

---

## 3. Authenticated Workspace / 67-Industry Browser Journeys — Honest Blocker Status

- **Target Spec:** `apps/web/e2e/journey-industries.spec.ts` (`apps/web/playwright.journey.config.ts`).
- **Blocker:** `journey-industries.spec.ts` boots `backend/src/__tests__/helpers/journey-server.ts`, which relies on `backend/src/__tests__/helpers/real-postgres.ts` (`embedded-postgres`). On this Windows host, `embedded-postgres` `initdb` terminates with native exit code `3221225794` (`0xC0000142`), and `@electric-sql/pglite` (`PGLITE_DIR`) is not installed (`AGENTS.md` Rule 0.5 prohibits installing packages unasked).
- **Compliance Status:** Per V101 §1 ("no mocks standing in for required integration tests, no skipped test counted as PASS"), authenticated end-to-end browser flows requiring real PostgreSQL persistence remain classified **`BLOCKED(embedded-postgres initdb exit 3221225794 on Windows & no PGLITE_DIR)`** and are verifiable by running the journey suite in CI/Linux PostgreSQL.

---

## 4. Web Mobile, iPad & Computer Responsive Pass (2026-11-29)

### 4.1 Repaired Responsive & Touch-Target Defects

- **`packages/ui/src/components/ui/customers/datagrid/drawer.tsx`:** Replaced fixed default `w-[480px]` (which overflowed `360x800` / `390x844` phones) with `w-full max-w-[480px]` + `max-w-full` container clamp and `>=44px` close trigger below `lg`.
- **`packages/ui/src/components/ui/notification-bell.tsx`:** Bounded panel width with `w-[min(400px,calc(100vw-2rem))]` so narrow/tablet widths never overflow horizontally, and enlarged bell trigger to `>=44px` below `lg`.
- **`packages/ui/src/components/ui/dashboard-header.tsx`:** Enlarged theme toggle, `LanguageSelect`, and landing `signIn` button to `min-h-[44px]` below `lg`; capped `IdentityMenu` pill width (`max-w-[140px] sm:max-w-[185px] lg:max-w-[240px]`) so long workspace titles truncate cleanly without crowding `<GlobalSearch>` at iPad portrait (`768px`).
- **`packages/ui/src/components/ui/navigation/top-nav.tsx`, `public-auth-actions.tsx`, `page-customizer.tsx`, `table-toolbar.tsx`, `auth/AuthShell.tsx`, `apps/web/app/[lang]/reset-password/ResetPasswordClient.tsx`, `apps/web/app/[lang]/legal/LegalPageClient.tsx`:** Raised mobile/tablet (`< lg` / `< md`) interactive button/toggle hit targets (`>=44px` on icon/CTA buttons and `>=36px` on auth flip links) while retaining desktop compactness (`1366x768`).
- **`packages/ui/src/components/ui/billing/containers/BillingContainer.tsx`, `add-product-modal.tsx`, `customers/AddCustomerModal.tsx`:** Updated bare `grid-cols-2` blocks to `grid-cols-1 sm:grid-cols-2` so mobile phone viewports stack cleanly without field/label collisions.
- **`packages/ui/src/components/ui/invoice-detail/invoice-document.tsx`:** Replaced solo `touch-pan-y` on the invoice items scroller with `[touch-action:pan-x_pan-y] [-webkit-overflow-scrolling:touch]` so horizontal swipes on wide tables work alongside page scrolling.

### 4.2 Post-Edit Verification Results

| Suite / Check                                                                                             | Result                                                                      | Scope & Honest Classification                                                                                                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@hisabche/ui` ESLint (13 modified/new files) + `tsc --noEmit`                                            | `0 errors` (exit 0)                                                         | Includes new guard `src/__tests__/web-responsive-mobile-tablet-desktop.test.ts` (`6/6` PASS)                                                                                                                                                                                                                      |
| `@hisabche/web` ESLint (3 modified files) + `tsc --noEmit`                                                | `0 errors` (exit 0)                                                         | `ResetPasswordClient.tsx`, `LegalPageClient.tsx`, `e2e/responsive-overflow.spec.ts`                                                                                                                                                                                                                               |
| `@hisabche/ui` full Vitest suite                                                                          | `246 passed \| 1 skipped (247)` / `2,956 passed \| 2 skipped (2,958)`       | Skipped: `docs-baseline-dump.test.ts` (2 tests)                                                                                                                                                                                                                                                                   |
| `@hisabche/desktop` full Jest suite                                                                       | `48 / 48` suites (`397 / 397` tests) PASS                                   | Shared `@hisabche/ui` changes preserve Electron & `@hisabche/app-bridge` parity                                                                                                                                                                                                                                   |
| `@hisabche/web` production build (`NEXT_STANDALONE=0`) + Playwright (`next start -p 3039`, `--workers=1`) | **`98 passed (98/98)`**, `0 failed`, `0 skipped` (`2.3m`)                   | Live Chromium across `360x800`, `390x844`, `768x1024`, `1024x1366`, `1366x768`, `1920x1080` on `/fa`, `/af`, `/en`, `/fa/about`, `/fa/docs`, `/fa/features/invoicing`, `/fa/legal/privacy`, `/fa/login`, `/fa/signup`, `/fa/reset-password`, `/fa/market`, `/en/market`, and fail-closed `/fa/dashboard` redirect |
| Authenticated live-DB Web E2E routes (`/dashboard`, `/invoices`, etc.)                                    | **`IMPLEMENTED_NOT_LIVE_VERIFIED`** (`BLOCKED` on Windows without Postgres) | Shared shell, responsive grids, cards, and modals checked in `@hisabche/ui` Vitest & source guards; live multi-route browser session requires running PostgreSQL backend (Linux CI / PostgreSQL host)                                                                                                             |
