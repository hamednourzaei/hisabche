# S1: Lifecycle backbone

- **Goal:** S1: Lifecycle backbone
- **Real files/packages to touch:** packages/validation/src/schemas/onboarding-gate.domain.ts, packages/validation/src/schemas/universal-core/offline-onboarding.domain.ts, backend/src/middleware/onboarding.middleware.ts, backend/src/routes/onboarding*, apps/web/app/[lang]/(dashboard)/onboarding/page.tsx, packages/app-shell/src/app/app.tsx
- **Concrete code tasks:** Verify account/workspace state detection, zero-workspace routing, invitation acceptance path, resumable idempotent onboarding, LOCAL_ONLY/SYNCED mode choice, and trial hooks.
- **Done-when:** Zero-workspace user routes to /onboarding; invited user joins workspace; onboarding resumes idempotently; LOCAL_ONLY/SYNCED persists; typecheck passes.
