# Unwired Routes & Orphan Hooks — Before / After Report

## Summary Metrics

| Metric                                                                                       | Before           | After             | Notes                                                                |
| -------------------------------------------------------------------------------------------- | ---------------- | ----------------- | -------------------------------------------------------------------- |
| Total backend routes scanned (`audit-unwired-routes.mjs`)                                    | 1,251            | 1,251             | Full Fastify route inventory across `backend/src/routes/*.ts`        |
| Routes with no client caller                                                                 | 141              | 51                | Reduced by 90 routes wired to UI/Admin/AppShell                      |
| `INFRA_ONLY` allowlisted routes (streams, webhooks, public token, health/debug, OData/OAuth) | 52 (in baseline) | 51                | Explicitly documented in `scripts/audit-unwired-routes.mjs`          |
| Unexplained unwired routes (`--strict` exit check)                                           | 89               | **0**             | `node scripts/audit-unwired-routes.mjs --strict` exits 0             |
| Orphan exported `use*` hooks in `packages/api/src/hooks/`                                    | 104              | **0** unexplained | Guarded by `packages/ui/src/__tests__/all-hooks-wired-guard.test.ts` |

## Delivered Artifacts

- **Hooks (`packages/api` & `apps/admin`)**:
  - `packages/api/src/hooks/unwired-capabilities.ts` (exported via `packages/api/src/index.ts`)
  - `packages/api/src/hooks/core-ops-extensions.ts` & `packages/api/src/hooks/public-experience.ts` (path template fixes for static caller detection)
  - `apps/admin/hooks/use-admin-extensions.ts`
- **Shared UI & App Shell (`packages/ui`, `apps/web`, `packages/app-shell`, `apps/admin`)**:
  - `packages/ui/src/components/ui/unwired/table-service-container.tsx` (`/table-service`)
  - `packages/ui/src/components/ui/unwired/rolls-container.tsx` (`/rolls`)
  - `packages/ui/src/components/ui/unwired/advanced-engines-hub.tsx` (`/advanced-engines`)
  - `packages/ui/src/components/ui/unwired/capabilities-workbench-container.tsx` (`/capabilities-workbench`)
  - `apps/web/app/[lang]/(dashboard)/{table-service,rolls,advanced-engines,capabilities-workbench}/page.tsx`
  - `packages/app-shell/src/features/unwired/{table-service,rolls,advanced-engines,capabilities-workbench}-page.tsx` + `packages/app-shell/src/app/app.tsx`
  - `apps/admin/components/admin-extensions-panel.tsx` mounted in `apps/admin/app/[lang]/(admin)/operations/operations-client.tsx`
- **Localization (`packages/i18n`)**:
  - `unwired` namespace added across `fa`, `af`, and `en` `common.json` bundles.
- **CI Guards**:
  - `scripts/audit-unwired-routes.mjs --strict`
  - `packages/ui/src/__tests__/all-hooks-wired-guard.test.ts`
