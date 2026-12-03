# Hisabche Live Product Surface Registry — INDEX

> **Canonical Product Surface Registry** (`last_verified_commit`: `a83d9e06`, `last_verified_date`: `2026-12-03`).
> Read **only this INDEX** + the **relevant shard(s)** before adding or auditing any feature. Never scan the whole repo.
> Freshness check: `pnpm registry:check` (`scripts/registry/check.mjs`).

## 1. Which Shard to Read for Each Task

| Task / Intent                                                        | Read First                                                   | Then (if needed)                                                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Add/audit a page, route, or redirect (Web/Admin/Desktop/Mobile)      | [ui-routes.md](./ui-routes.md)                               | [capabilities-permissions.md](./capabilities-permissions.md)                                     |
| Add/audit a button, tab, form submit, or menu action                 | [ui-actions.md](./ui-actions.md)                             | [ui-components.md](./ui-components.md), [backend-api.md](./backend-api.md)                       |
| Add/reuse a shared UI component or app-shell adapter                 | [ui-components.md](./ui-components.md)                       | [duplicates-register.md](./duplicates-register.md)                                               |
| Add/audit a Fastify API endpoint, middleware, or Zod route           | [backend-api.md](./backend-api.md)                           | [domain-core.md](./domain-core.md), [capabilities-permissions.md](./capabilities-permissions.md) |
| Add/extend business logic, hooks, validation, or store               | [domain-core.md](./domain-core.md)                           | [db-schema.md](./db-schema.md)                                                                   |
| Add/audit a DB table, column, RLS policy, RPC, or trigger            | [db-schema.md](./db-schema.md)                               | [backend-api.md](./backend-api.md)                                                               |
| Work on offline SQLite, outbox, sync FSM, or `online_required`       | [sync-offline.md](./sync-offline.md)                         | [domain-core.md](./domain-core.md)                                                               |
| Check RBAC roles, workspace capabilities, or nav gates               | [capabilities-permissions.md](./capabilities-permissions.md) | [ui-routes.md](./ui-routes.md)                                                                   |
| Check known duplicates, unmounted legacy pages, or cross-check items | [duplicates-register.md](./duplicates-register.md)           | Relevant shard                                                                                   |

## 2. Shard Inventory & Freshness

| Shard                                                        | Scope                                               | Entries | Verified |                                   Other | Status             |
| ------------------------------------------------------------ | --------------------------------------------------- | ------: | -------: | --------------------------------------: | ------------------ |
| [ui-routes.md](./ui-routes.md)                               | Web, Admin, App-Shell, Desktop, Mobile routes       |     169 |      169 |                                       0 | FRESH (`23e78bed`) |
| [ui-actions.md](./ui-actions.md)                             | Interactive handlers, tabs, forms, mutations        |   1,389 |    1,389 |                                       0 | FRESH (`23e78bed`) |
| [ui-components.md](./ui-components.md)                       | `@hisabche/ui` & `@hisabche/app-shell` components   |     553 |      547 | 3 `DUPLICATE_CANDIDATE`, 3 `DEPRECATED` | FRESH (`23e78bed`) |
| [backend-api.md](./backend-api.md)                           | Fastify routes (`backend/src/index.ts` + 133 files) |   1,165 |    1,165 |                                       0 | FRESH (`23e78bed`) |
| [domain-core.md](./domain-core.md)                           | Services, API hooks, validation, formatting, store  |     738 |      738 |                                       0 | FRESH (`23e78bed`) |
| [db-schema.md](./db-schema.md)                               | SQL tables (395), RPCs/fns (300), triggers (117)    |     812 |      812 |                                       0 | FRESH (`23e78bed`) |
| [sync-offline.md](./sync-offline.md)                         | `@hisabche/local-engine` & `@hisabche/sync`         |      87 |       87 |                                       0 | FRESH (`23e78bed`) |
| [capabilities-permissions.md](./capabilities-permissions.md) | Middleware, `ui-contract`, RBAC SQL                 |      38 |       38 |                                       0 | FRESH (`23e78bed`) |
| [duplicates-register.md](./duplicates-register.md)           | Cross-check findings & duplicate candidates         |      16 |        3 |    9 `DUP`, 3 `DEP`, 1 `NEEDS_DECISION` | FRESH (`23e78bed`) |

## 3. Cross-Check Summary (Agent 5)

- `packages/api` -> `backend-api.md`: **291 / 291** API route literals matched (`0` unmatched).
- `db-schema.md` RPCs/functions -> `backend/src` + SQL triggers: **276 / 300** directly referenced; **24** are RLS/internal SQL helpers or unreferenced (`DUP-016` in [duplicates-register.md](./duplicates-register.md)).

## 4. Step 0: Existing Docs Disposition

- `docs/product-flow/INTERACTION-ATLAS-INDEX.md` (2026-11-29): Retained as **UX Interaction & 67-Industry Flow Companion** (complements `ui-actions.md`).
- `docs/ux/ROUTE-REGISTRY.md` & `route-registry.json` (2026-11-27): **SUPERSEDED** for surface lookup by [ui-routes.md](./ui-routes.md) (historical Phase 0 UX audit).
- `docs/MIGRATIONS-REGISTRY.json` (2026-12-01): Retained as **Migration Ledger Companion**; schema objects indexed in [db-schema.md](./db-schema.md).
- `docs/architecture/CONSUMER-REGISTRY.json` (2026-11-26) & `docs/architecture/universal-core/CORE-INVENTORY.md` (2026-10-27): **SUPERSEDED** for surface lookup by [domain-core.md](./domain-core.md).
- `.claude/architecture/api-surface.md` (2026-08-31): **SUPERSEDED** by [backend-api.md](./backend-api.md).
- `.ai/codebase/CODEBASE_MAP.md` (2026-11-30): Retained as **AST Code-Intel Companion** (`pnpm code-intel`).
