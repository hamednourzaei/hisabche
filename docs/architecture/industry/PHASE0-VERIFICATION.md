# Phase 0 Verification — Public Showcase & Booking Visibility Gates

- **Commit SHA:** `793feed2e61883da8e004ab4d5d7061fd1e1726b`
- **Overall Status:** `PASS` (HTTP tests + 3 Playwright screenshots verified)

## F0-1 Backend Fix

- `backend/src/services/public-experience/public-experience.service.ts` (`resolveVisibilityAccess`, `getPublicShowcaseBySlug`, `getPublicBookingPage`)

## F0-2 HTTP Tests

- `backend/src/__tests__/public-showcase-gates.test.ts` (9 HTTP visibility gate tests)

## F0-3 Migrations (Owner Action Required)

- `docs/public-experience-01-migration.sql` — `PENDING HUMAN CONFIRMATION` (`service_role` lockdown)
- `docs/public-experience-02-migration.sql` — `PENDING HUMAN CONFIRMATION`
- `docs/VERIFY-public-experience-02.sql` — `PENDING HUMAN CONFIRMATION`

## F0-4 UI & i18n

- `packages/api/src/hooks/public-experience.ts` (`linkWarning`, `linkStatus`)
- `packages/i18n/messages/{fa,af,en}/common.json` (`publicShowcase.*`)
- `packages/ui/src/components/ui/public-experience/public-showcase-view.tsx`, `public-booking-view.tsx`

## F0-5 Real E2E

- Spec: `apps/web/e2e/phase0-showcase-gates.spec.ts` (present)
- Screenshots in `e2e-evidence/phase0/`: showcase-link-only-403.png, showcase-public-invalid-token-banner.png, showcase-public-no-token-360px.png
