# Phase 0 — Repository Reality & Baseline

- **Date:** 2026-12-02
- **Scope:** Presentation layer (`packages/design-tokens`, `packages/ui`, `packages/app-shell`, `apps/web`, `apps/desktop`, `apps/mobile`, `apps/admin`).

## 1. Verified Counts (Measured by `scripts/ui-refactor/audit-reality.mjs`)

- **Web (`apps/web/app/[lang]/`):** **75** `page.tsx` routes (`32` authenticated `(dashboard)` routes + `43` public/auth/blog/legal/market/portal routes).
- **App Shell (`packages/app-shell/src/app/app.tsx`):** **75** route entries (covering the shared authenticated & public routes plus legacy compatibility redirects).
- **Admin (`apps/admin/app/[lang]/`):** **27** `page.tsx` routes.
- **UI Components (`packages/ui/src/components/ui/`):** **514** `.tsx` component/container files.
- **Design Tokens (`packages/design-tokens/src/`):** **5** files (`color.ts`, `scale.ts`, `css.ts`, `index.ts`, `parity.test.ts`), synced to `packages/ui/src/styles/globals.css`.
- **Authoritative Industry Registry (`packages/validation/src/schemas/industry-profiles.ts`):** **67** registered industries (`INDUSTRY_KEYS`, verified via `industry-isolation-67.test.ts`).

## 2. Baseline Seed & Visual Capture Status

- **Seed script:** `scripts/ui-refactor/seed-baseline.mjs` (generates `500` invoices + `2,000` products with long Persian names and 10-digit minor-unit amounts into `docs/ui-refactor/shots/baseline/seed-fixture.json`).
- **Capture script:** `scripts/ui-refactor/capture-baseline.mjs` (captures `360`, `390`, `768`, `1366` viewports).
- **Capture status in this Windows sandbox:** `UNCAPTURED` — headless Chromium/Edge execution is blocked/timed out in this sandbox environment (verified earlier during desktop debugging); baseline audit is therefore conducted directly from source code (`PROVEN` via static/AST inspection and existing guard tests).
