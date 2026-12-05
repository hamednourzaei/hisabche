# Hisabche — Session Guide (slim)

> Loaded every turn — kept small on purpose to save tokens (owner, 5 Dec 2026).
> Canonical rules: `AGENTS.md` — read **only the section a task needs**, never the whole file.
> Full previous version of this file (knowledge table, all pitfalls, lessons): `.claude/CLAUDE-REFERENCE.md` — open the relevant part on demand.

Persian/Dari accounting & ERP. pnpm + Turbo monorepo. Locales `fa`, `af`, `en` all active — every new i18n key in all three (`t()` on a missing key throws).

## 0. Token discipline (owner priority)

- Discovery = code-intel only: MCP `code_intel_get_context_pack` / `code_intel_search_code` / `code_intel_find_symbols`, or `pnpm code-intel context-pack|search|symbol|feature`. No wide grep, no whole-file reads; read only the lines pointed to.
- Bug with `file:line` → open that line first. Max ~5 source files before naming the root cause.
- graphify is **not** used anymore; `.ai/codebase/` is the single index.
- Run `pnpm code-intel prepare` once per task (not per message); `pnpm code-intel update` once at the **end of a task that edited code** — not after questions.
- Questions get short Persian answers. The full report format (§6) is only for finished implementation tasks.
- Living docs (`docs/architecture/completion/`, `docs/registry/`), lessons and session caches: update only when a task changed a registered capability — at task end, not per message.

## 1. Never

- No git mutations (`commit`, `push`, `reset`, `stash`, `rebase`, `filter-repo`) — owner does git. `git status --short` is fine.
- No DDL/writes on live Supabase. Produce `docs/*-migration.sql` (additive, idempotent, rollback block) + a separate verification query; write `PENDING HUMAN CONFIRMATION` until a human reports results.
- No subagents. No builds until all work is done (and only when asked). Never read `.env*`, `.pem`, `.key`.
- No `any`, `@ts-ignore`, `eslint-disable`, dead code, drive-by edits, mockups/fake data, duplicate modules (extend the existing one).

## 2. Five rules

1. `workspace_id` is the only security boundary; `user_id` is never a filter. Services take `TenancyContext`.
2. Role from `request.tenancy.role`, never `request.userRole`.
3. Money = integer minor units; server derives totals from lines. Unknown is `null`, not `0`; sums partitioned by currency.
4. supabase-js has no transactions → multi-table writes are PG functions via `.rpc()`; no compensating DELETEs.
5. A green test is not proof: real HTTP (`buildServer()` + `app.inject`) or real PG (`*.pg.test.ts`).

## 3. Structure

`backend/` Fastify+zod+vitest · `packages/{api,ui,ui-contract,validation,formatting,store,i18n,auth-core,local-engine,sync}` · `apps/{web (Next 16, [lang]),desktop (Electron),mobile (Expo WebView on app-shell),admin}` · `docs/` SQL + reports.
Pages: `apps/web/app/[lang]/(dashboard)/**/page.tsx` = metadata + `<XContainer />` from `@hisabche/ui`; use `PageTemplate`/`PageShellHeader`; every page is a hub (`?tab=` / `?view=`). New legacy redirect → `moved` in `apps/web/next.config.js` **and** `<Navigate>` in `packages/app-shell/src/app/app.tsx`. Before adding a route/action/service/table: check `docs/registry/INDEX.md` + the relevant shard only.

## 4. Top pitfalls (full list in `.claude/CLAUDE-REFERENCE.md` §7–8)

- API lists through `asList<T>()`; keep error and empty states separate; never cache errors; no `.limit()` under financial aggregates/alerts.
- `exactOptionalPropertyTypes`: write `prop?: T | undefined`. No `window`/`document` during render. No hooks after early returns. No self-barrel imports.
- RTL: logical classes only (`ms-/me-/ps-/pe-/text-start`); design tokens only, no hex. Tailwind arbitrary values: `_` for spaces.
- Navigation in `packages/ui`: `useLocalePush`/`localizePath`, never bare `router.push`.
- Fastify response schemas: nullable = `['string','null']`; undeclared fields are dropped. New request header → `allowedHeaders` in `backend/src/index.ts`.
- After money/invoice/stock writes: `invalidateMoneyCaches(workspaceId)`. Server error text via `apiErrorMessage()`.
- Windows builds: `TMP`/`TEMP` = `.esbuild-tmp` in repo. Engineering agency (rarely needed): `hisabche-agency/README.md`.

## 5. Verify (only the packages you touched)

`cd <pkg> && npx tsc --noEmit && npx vitest run` (desktop: `npx jest`) → eslint on modified files → `git diff --check`.

## 6. Final report (implementation tasks only), in Persian, concise

Status (`VERIFIED_COMPLETE` · `IMPLEMENTED_NOT_LIVE_VERIFIED` · `BLOCKED_*` · `NOT_APPLICABLE` · `FAILED`) → files changed → real command results → scope → «کارهای سمت شما» (migrations, env, deploy) + `files edited: N`.
