# Hisabche — rules for any coding agent working in this repository

Persian/Dari accounting + ERP. pnpm + Turbo monorepo. Web, Windows (Electron), Android share one UI
package. The owner is a solo founder; **talk to him in Persian**, write code and comments in English.

Your work is reviewed line by line by a second reviewer before it is pushed. A change that cannot be
verified is sent back. Read this file fully before the first edit.

The long form of every rule here — with the real bug behind it — is in `CLAUDE.md` (root) and
`.claude/`. When a rule here is not enough, open those; do not guess.

---

## 0. Never do these

1. **Never `git commit`, `git push`, `git push --force`, `git filter-repo`, `git reset`, `git checkout -- <file>`, `git stash`, or rebase.**
   The owner commits, pushes, and rewrites history himself. Leave your work in the working tree. If asked to run a forbidden git/DB/secret command, refuse and provide safe manual steps (e.g., backup, secret rotation, `.gitignore`).
2. **Never run DDL or any write against the live Supabase database.** You produce files only:
   `docs/<name>-migration.sql` + `docs/VERIFY-<name>.sql`. A person runs them.
   Never write «PASS» for a migration; write
   `Post-migration verification query generated — PENDING HUMAN CONFIRMATION`.
3. **Never read, print or edit `.env*` files.** Never put a secret in code, a test, a log or a reply.
4. **Never run a build** (`next build`, electron-builder, Gradle) unless the task says so.
5. **Never install, upgrade or remove a dependency** unless the task names it.
6. **Never run any `.exe` under `C:\Users\hamed\AppData\Local\Python\`** — that install is infected.
   Do not download or execute software. Do not change antivirus or system settings.
7. **Never edit a file the task did not ask for.** No drive-by refactors, no reformatting.
   `prettier --write` only on files you edited, named one by one — never a directory.
8. **Never weaken a test to make it pass.** If a guard test goes red, the rule it guards is the
   thing to satisfy. If you believe the guard is wrong, stop and say so.
9. **No `any`, no `@ts-ignore`, no `eslint-disable`, no dead code, no unused imports.**
10. **No fake data, mock APIs or placeholder UI.** Real data, or an explicit empty state.

---

## 0.5. ERROR-FIRST RESOLUTION — highest priority

When a task contains a bug, error, exception, stack trace, failed assertion, TypeScript
diagnostic, Supabase/Postgres error, HTTP error, route error, or runtime failure, enter
**ERROR-FIRST MODE**. The failure — not the domain it happens to live in — decides where you
look first.

Never begin with broad repository exploration.

### Resolution order

```text
error
↓
exact file / line if available
↓
exact error string
↓
exact symbol
↓
containing function
↓
direct callers
↓
direct dependencies
↓
relevant test
↓
minimal root-cause subgraph
```

### If a file and line are provided

Open that exact file and line **first**.

Do not inspect the repository map, unrelated domains, or neighbouring packages before
inspecting the reported location.

### If only an error string is provided

Search the code-intel index (`pnpm code-intel search` / MCP `code_intel_search_code`, §0.6) for:

1. exact error string
2. exact symbol
3. relevant route/function
4. known dependency edge

Then open the highest-confidence result.

### If a stack trace is provided

Parse every application-owned frame.

Rank frames:

1. exact application frame with line number
2. nearest application frame
3. direct caller
4. direct dependency

Ignore framework internals unless the application frame does not explain the failure.

### Root-cause expansion

After opening the primary source, only expand the graph one edge at a time:

```text
PRIMARY FILE
    ↓
FUNCTION
    ↓
CALLER / DEPENDENCY
    ↓
DATA CONTRACT / SCHEMA
    ↓
TEST
```

Do not recursively inspect unrelated consumers.

Stop expanding as soon as the root cause is established with sufficient evidence.

### Bug investigation does NOT have a fixed file-read limit

The feature-mode read discipline (§10) does not apply to debugging.

For bugs:

- Start with the exact failure location.
- Expand only when evidence requires it.
- Never read files merely because they are in the same domain.
- Never read the entire domain by default.

### Confidence

For every bug investigation, classify the source candidate internally:

```text
HIGH
MEDIUM
LOW
```

HIGH means:

- exact stack frame
- exact line
- exact symbol
- direct failing operation

MEDIUM means:

- direct caller/dependency strongly implicated

LOW means:

- inferred from indirect evidence

Never claim a root cause as certain when confidence is LOW.

### Example

Given:

```text
TypeError: Cannot read properties of undefined
    at reserveStockTransaction
    at src/lib/inventory.ts:87
```

Correct:

```text
1. Open src/lib/inventory.ts:87
2. Identify reserveStockTransaction
3. Inspect its immediate inputs
4. Inspect direct caller
5. Inspect relevant schema/test
6. Fix root cause
```

Incorrect:

```text
1. Read CODEBASE_MAP
2. Read inventory domain
3. Read all inventory routes
4. Read all admin pages
5. Read all API routes
6. Read unrelated packages
```

### Feature mode remains separate

For normal feature requests use:

```text
Task
→ domain classification
→ index lookup
→ existing implementation
→ minimal dependency graph
→ implementation
```

For bugs use:

```text
Error
→ exact source
→ minimal root-cause graph
→ fix
→ verification
```

These are intentionally different workflows.

### Final rule

The repository index is a navigation accelerator.

It must reduce repository exploration, not become another reason to explore the entire
repository.

When an exact source location is available:

> TRUST THE ERROR LOCATION FIRST.
> THEN USE THE INDEX TO UNDERSTAND ONLY WHAT SURROUNDS IT.

---

## 0.6. CODEBASE INTELLIGENCE V3.0: MANDATORY CROSS-HARNESS PREFLIGHT & POSTFLIGHT PROTOCOL

> **CANONICAL STATUS:** This file (`AGENTS.md`) is the canonical instruction file for **every coding agent and AI harness** working in this repository (Antigravity, Claude Code, Cursor, OpenCode, Codex, etc.). All other instruction files (`CLAUDE.md`, harness rules, skills) inherit directly from this protocol. For full operational details, see `docs/ai/CODE-INTELLIGENCE-WORKFLOW-GUIDE.md`.

### The Canonical Index & Access Interfaces

Four canonical artifacts live in `.ai/codebase/`:

- `CODEBASE_MAP.md` — human-readable architectural map (<300 lines)
- `graph.json` — compiler-backed AST symbol and relationship graph (with `domain`, `platform`, `layer`, `fileHash`, `isTest`)
- `cache.json` — per-file SHA-256 fingerprint manifest & config hashes for incremental staleness/update tracking
- `lexical.json` — BM25 full-text & Persian/English synonym inverted index (`search`, error strings, routes)

**Auto-Setup for Any Harness:** Run `node scripts/setup-mcp.mjs` (workspace `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`; pass `--global` to also register user-level Claude Code / Cursor / OpenCode / Antigravity configs, or `--dry-run` to preview).

Access interfaces (**Single Query Engine** `CodeIntelQueryEngine` in `scripts/lib/code-intel-query.mjs`):

- **CLI Cheat Sheet:**
  - `pnpm code-intel prepare` — check status and incrementally refresh index if stale/dirty (run at start)
  - `pnpm code-intel context-pack "<task>"` — bounded `<= 4000` token context pack (files, symbols, callers, guards, tests)
  - `pnpm code-intel feature "<name>"` — end-to-end vertical map (schema -> backend -> api -> ui -> mobile -> tests)
  - `pnpm code-intel search "<query>"` — BM25 keyword / error-string / Persian-English concept search
  - `pnpm code-intel symbol find <name> [--returns <type>]` — exact AST symbol lookup
  - `pnpm code-intel symbol show <id>` / `callers <id>` / `callees <id>` / `impact <target> --depth 2` / `source <id>`
  - `pnpm code-intel update` — **incremental post-edit rebuild** (also `pnpm code-intel doctor` for health checks)
- **MCP Server (stdio):** `node scripts/code-intel-mcp.mjs` (or `pnpm code-intel:mcp`) exposing read-only tools `code_intel_status`, `code_intel_find_symbols`, `code_intel_get_symbol`, `code_intel_get_relationships`, `code_intel_impact`, `code_intel_impact_analysis`, `code_intel_get_source`, `code_intel_search_code`, `code_intel_feature`, `code_intel_get_context_pack`.

---

### MANDATORY PREFLIGHT (Execute Before Planning, Exploring, or Editing Code — ALL Harnesses)

1. **Preserve User Work & Working Tree Check:**
   - Inspect `git status --short`, current branch, and HEAD.
   - Never reset, checkout `--`, stash, or overwrite existing user modifications.
   - **Rule 0:** Never `git commit`, `git push`, `git reset`, or rebase. Leave work in the working tree.
2. **Ensure Fresh Index (`prepare` first):**
   - Run `pnpm code-intel prepare` (or MCP `code_intel_status`; if `STALE` or `MISSING`, refresh via `pnpm code-intel update` before querying).
   - Never burn context grepping thousands of files when the index is available.
3. **One-Call Bounded Discovery (Zero Hallucination, Token-Efficient):**
   - **Task orientation:** Start with `pnpm code-intel context-pack "<task>"` (or MCP `code_intel_get_context_pack`) or `pnpm code-intel feature "<name>"` (`code_intel_feature`) or `pnpm code-intel search "<error-or-concept>"` (`code_intel_search_code`).
   - **Find existing code before building:** `pnpm code-intel symbol find <name> [--returns <type>]` (`code_intel_find_symbols`). Never invent a function or duplicate an existing service (Rule 2).
   - **Inspect signatures & blast radius:** `symbol show <id>`, `callers <id>`, `impact <target> --depth 2` (`code_intel_impact_analysis`).
   - **Retrieve exact source:** `pnpm code-intel source <id> --context 3` (`code_intel_get_source`).
4. **Honest Fallback Protocol (Explicit `INSUFFICIENT_EVIDENCE` Rule):**
   - If `get_context_pack` / `search` returns `INSUFFICIENT_EVIDENCE`, or MCP/CLI is unavailable/stale, record the limitation honestly and fall back to **scoped** `rg -n "exact_symbol" <target-package>`.
   - Never inspect `.env*`, `.pem`, `.key`, or secret files, and never interpret an empty index query as proof code does not exist.

---

### MANDATORY POSTFLIGHT (Execute Once at the End of Every Task That Edited Code — ALL Harnesses)

> Token budget (owner, 5 Dec 2026): questions and read-only turns skip this postflight entirely; run it once per finished task, not after every message.

1. **Verify Actual Changes:**
   - Run `git diff --check` to catch whitespace or formatting errors.
   - Inspect `git status --short` and `git diff --stat`. Confirm that **only** task-related files changed.
   - Confirm no user changes were overwritten and no temporary artifacts were created.
2. **Run Verification Gates:**
   - From each modified package: `npx tsc --noEmit` and `npx vitest run <relevant-tests>`.
   - Run `npx eslint <modified-file>`: **0 errors**.
   - Do not claim tests passed unless the exit code was 0.
3. **MANDATORY Index Sync & Completeness Reports After Every Edit (`update` always):**
   - **Every agent and every harness (Antigravity, Claude Code, Cursor, OpenCode, Codex) MUST run `pnpm code-intel update` after finishing edits in ANY prompt or task** (and then verify `pnpm code-intel status` reports `FRESH`).
   - This keeps `.ai/codebase/{graph.json,cache.json,lexical.json,CODEBASE_MAP.md}` permanently fresh across switches between harnesses **and automatically regenerates all 13 industry completeness reports** in `docs/architecture/industry/` (`PHASE0-VERIFICATION.md`, `{jewellery,pharmacy,restaurant,mechanic,currencyExchange}-{SPEC,EVIDENCE}.md`, `HISABCHE-100-COMPLETENESS-GAP-BASELINE.md`, `HISABCHE-100-READINESS-REPORT.md`) via `syncCompletenessReports()` (`pnpm industry:reports`).
   - Because `completeness-reports-sync.test.ts` (and `pnpm industry:reports:check`) enforces exact parity with the live codebase in CI, **no manual audit is needed to keep completeness reports up to date** — never hand-edit generated completeness reports; always let `pnpm code-intel update` or `pnpm industry:reports` update them.
   - Never manually hand-edit `.ai/codebase/graph.json`, `cache.json`, or `lexical.json` — always use `pnpm code-intel update` (or `node scripts/build-ai-index.mjs --full` if `doctor` requests a full rebuild).
4. **Standardized Status Reporting (Rule 9 Parity):**
   - Report exactly one of: `VERIFIED_COMPLETE` (only with live HTTP/DB verification) · `IMPLEMENTED_NOT_LIVE_VERIFIED` · `VERIFIED_WITH_LIMITATIONS` · `BLOCKED` · `NOT_IMPLEMENTED`.
   - Report separate statuses for: (1) Implementation, (2) Automated tests, (3) Runtime/device verification, (4) Production verification, (5) Harness/MCP integration, (6) Index freshness.

---

## 0.7. MANDATORY OUTCOME-DRIVEN SYSTEM INTEGRITY STANDARD

> **PERMANENT ARCHITECTURAL LAW:** Every operational core, feature, onboarding step, and background workflow in Hisabche is evaluated strictly by its **real operational outcome** — never by process health, HTTP 200, green test badges, or dashboard status alone.
> Canonical Skill: `.agents/skills/outcome-driven-system-integrity/SKILL.md` (and `.claude/skills/...`).
> Detailed Protocol: `docs/architecture/OUTCOME-DRIVEN-INTEGRITY-STANDARD.md`.

### The Five-Layer Invariant Mandate

Every feature or operational capability must prove:

1. **Layer 1 — Availability:** Handlers, database connections, and endpoints exist and respond.
2. **Layer 2 — Execution:** The intended domain handler ran, committed, and prevented duplicate/replay actions.
3. **Layer 3 — Outcome Correctness:** Records, computed minor units, accounting entries, and stock effects match domain invariants.
4. **Layer 4 — Durability & Consistency:** Persistence in PostgreSQL with tenancy, FK constraints, outbox queues, and offline sync integrity.
5. **Layer 5 — User-Visible Proof:** The result is accurately rendered in the UI with correct numbers, states, and permissions.

### Capability Outcome Registration Table

In every development mission and audit, each capability must be documented with this exact record:

| Field                 | Description & Example                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| **Capability**        | Exact feature name (e.g., `Invoice Finalization`)                                               |
| **Owner Core**        | Canonical domain core (e.g., `Sales`)                                                           |
| **Dependencies**      | Downstream cores (e.g., `Accounting, Inventory, Payments`)                                      |
| **Expected Outcome**  | Real business effect (e.g., finalized invoice committed, inventory deducted, receivable posted) |
| **Persistence Proof** | PostgreSQL records, FKs, and tenancy verified in database                                       |
| **Replay Proof**      | Idempotency key / state checks prevent duplicate execution/logging                              |
| **Offline Proof**     | Seamless local-engine persistence and post-sync convergence                                     |
| **User Proof**        | Rendered on screen with correct state, amounts, and localization                                |
| **Failure Recovery**  | Detectable partial failure and safe deterministic recovery                                      |
| **Alert Owner**       | Dedicated operational core owner responsible for alerting                                       |

---

## 1. Five rules everything rests on

1. **`workspace_id` is the only security boundary.** `user_id` says who did something; it is never
   a filter. Services take a `TenancyContext`, not a `userId`. Every `.eq('id', …)` on a tenant
   table also has `.eq('workspace_id', …)`. Every row you insert carries `workspace_id`.
2. **Read the role from `request.tenancy.role`**, never `request.userRole`. A route that writes
   needs `requireWorkspaceContext` and the right `requireCapability(...)`.
3. **Money is integer minor units on the money path. No floats.** The server derives amounts from
   lines; it never trusts a total the client sent.
4. **supabase-js has no transactions.** A multi-table write is a Postgres function called with
   `.rpc()`. A compensating `DELETE` is forbidden.
5. **A green test is not proof.** Proof is real HTTP (`buildServer()` + `app.inject`) or a real
   Postgres (`*.pg.test.ts` with embedded-postgres).

---

## 2. One of everything — extend, never duplicate

Before writing anything, find what already exists and extend it. A second model, component, store,
service or formula beside the first one is a rejected change.

| Need                                         | The one place                                                                                                                                                                                                                           |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Profit / margin / cost of a sale             | `AccountingService.getProfitReport` / `getInvoiceMargins` / `explainInvoiceProfit` → `backend/src/services/accounting/profit-report.domain.ts`                                                                                          |
| Posting to the ledger                        | `ledger.postDocument` / `reverseDocument` (`services/accounting`). Never insert into `journal_lines`                                                                                                                                    |
| Cost layers (FIFO/AVCO)                      | `costing` (`services/inventory-costing`). Never price from `products.buy_price` at sale time                                                                                                                                            |
| Books currency                               | `baseCurrencyOf()` (`services/base-currency.ts`) · UI: `useBookCurrency()`                                                                                                                                                              |
| Creating an invoice / product / customer     | `InvoiceService.create` / `ProductService.create` / `CustomerService.create` — also for imports and automations                                                                                                                         |
| Payments and allocations                     | `services/payments`                                                                                                                                                                                                                     |
| A list on screen                             | `DataTable` · filter: `TableFilterSelect` · dropdown: `SelectField` (raw `<select>` is banned)                                                                                                                                          |
| A page                                       | a hub: `PageHub` / `HubTabs` + one `SegmentedControl`. A new route is the last resort. **All future pages MUST use `PageTemplate` (and `PageShellHeader` when a header is needed) from `packages/ui`. No custom page headers allowed.** |
| Formatting money, dates, digits              | `packages/formatting` · in components `useDateFormat()`                                                                                                                                                                                 |
| Reading a server error                       | `apiErrorMessage()` / `apiErrorFields()` from `@hisabche/api`                                                                                                                                                                           |
| Rendering a list from an API                 | pass it through `asList<T>()` (`packages/api/src/lib/as-list.ts`)                                                                                                                                                                       |
| Navigation in shared UI                      | `useLocalePush` / `useLocaleReplace` — never bare `router.push('/…')`                                                                                                                                                                   |
| Cache invalidation after money/stock changes | `invalidateMoneyCaches(workspaceId)`                                                                                                                                                                                                    |

---

## 3. Values that must never be invented

- **Unknown is not zero.** A cost, price, balance or count that could not be read or does not exist
  is `null`, and the screen says «cannot be calculated» / «could not be read». Never write
  `profit ?? 0`, `marginPercent || 0`, `cost ?? 0`. (Guard: `unknown-is-not-zero.test.ts`.)
- **Error and empty are two branches.** `if (error || rows.length === 0) return empty` is a bug:
  a failed read must throw, never render as «you have no data», never be cached.
- **No hardcoded currency.** Not `'AFN'`, not a default in a zod schema, not in a store. The server
  fills it from the books currency. (Guard: `no-hardcoded-currency.test.ts`.)
- **Never sum money across currencies.** Group by currency, or filter to one.
- **No capped reads feeding a number someone decides on.** No `.limit(N)` under a total; use
  `selectAllPages` / `count: 'exact', head: true`.
- **No guessed backfill.** Old incomplete data stays unknown and is reported.
- **Currency, warehouse and branch are never assumed** in an import or an automation.

---

## 4. Layout

```
backend/            Fastify + supabase-js + zod + vitest        routes → services → *.domain.ts (pure)
packages/api        React Query hooks (one hook per endpoint)
packages/ui         every shared component (web + desktop + mobile shell)
packages/validation zod schemas + domain rules shared by server and client
packages/formatting money, dates, digits, CSV
packages/store      zustand
packages/i18n       messages/{fa,af,en}/common.json
packages/app-shell  the desktop/mobile shell and its routes
apps/web            Next.js App Router, `[lang]` prefix
apps/desktop        Electron
apps/mobile         Expo (cannot import packages/ui)
hisabche-promo-reel 9:16 vertical SaaS promo film engine (rules: PROMO_REEL_WORKFLOW.md, .claude/reel-plugin/)
docs/               SQL files only: migrations, VERIFY, FINDING
```

A capability is finished when it exists in: migration (if needed) → pg test → service → route →
hook → shared UI → three languages → guard test → both shells (web route **and**
`packages/app-shell/src/app/app.tsx`).

---

## 5. Things that break silently here

**i18n** — `fa`, `af`, `en` are all live. Every new key goes in all three files; `t()` on a missing
key throws and takes the whole page down. Dari wording: `.claude/DARI-GLOSSARY.md`.
A message with `{placeholder}` needs its values passed.

**Types** — `exactOptionalPropertyTypes` is on: write `prop?: string | undefined`.
A type annotation is not a runtime check; read the real response shape from the service before
typing it (`GET /api/employees` returns snake_case rows).

**Styling** — design tokens only: `hsl(var(--color-primary))`. No hex, no Tailwind palette colours.
RTL logical properties only: `ms-`/`me-`/`ps-`/`pe-`/`text-start`/`border-e`. Never `left`/`right`.

**React** — no hook after an early return. No `document`/`window` during render.
A web page file is `metadata + <XContainer />` — no `'use client'`, no second `<main>`.

**Backend**

- A new request header must be added to `allowedHeaders` in `backend/src/index.ts` in the same change.
- Fastify response schemas drop any field they do not name, and turn `null` into `""` on
  `{type:'string'}`. Nullable = `['string','null']`.
- A route that maps the body field by field drops every field it does not name — add the new field
  to the mapping, not only to the schema.
- `.eq('col', null)` matches nothing. Use `.is('col', null)`.
- Read column names and types from the migration SQL, not from memory
  (`journal_entries.source_id` is `uuid`; `invoices` has no `deleted_at`).
- A new mutating route must be added to `backend/src/utils/concurrency-safety-map.ts`, and a POST
  route in a file listed in `reversal-ledger.test.ts` must be registered there with its way back.
- Do not import a shared constant from a service (module cycles): constants live in a file that
  imports nothing.

**Database**

- Migrations are additive and idempotent, with a Rollback block. `NOT VALID` then `VALIDATE`.
  No constraint before a read-only `docs/FINDING-*.sql` has shown how many rows break it.
- On Supabase every new table is born with ALL granted to `anon`/`authenticated`/`service_role`:
  `REVOKE ALL` first, then grant what is needed. Functions: `SET search_path = public, pg_temp`
  and revoke EXECUTE from `PUBLIC, anon, authenticated`.
- Every `docs/*-migration.sql` and every `docs/FINDING-*.sql` gets a `*.pg.test.ts` that runs the
  file on a real Postgres — the migration **twice** — and, for each rule, sends the write it must
  refuse and the write it must allow.

---

## 6. Tests

- Write the test from the path a real user takes, not the path that is easiest to set up.
- Assert the number a person reads, not the warning flag beside it.
- Money fixtures have at least **two currencies**; «more than one» features are tested with two
  (workspaces, warehouses, branches).
- A reverse/delete test checks **balances**, not row counts.
- Compute expected numbers by hand and add one scale assertion beside the exact one.
- Source-assertion tests strip comments first and flatten whitespace before `toContain`.
- After writing a guard, undo the fix once and confirm the test goes red; then restore it.
- In `src/__tests__`, `vi.mock` paths resolve from the test file. Import services dynamically
  (`await import(...)`) when the mocked `db` is filled in `beforeAll`.

---

## 7. Shell and tooling (Windows, Git Bash)

- Write scripts to a file and run `node file.js`. Heredocs and `node -e "…"` containing a backtick,
  `$` or a backslash get mangled by the shell and corrupt files silently.
- A formatter rewrites files on save: re-read a file before a second exact-match edit.
- Do not edit backend source while a `vitest run` is in progress.
- `embedded-postgres` tests occasionally fail to bind a port (`EACCES` / `ECONNREFUSED`); rerun
  that one file before concluding anything.
- The single code index is code-intel (`.ai/codebase/`, §0.6). Query it before a wide grep:
  `pnpm code-intel context-pack "<task>"` / `search` / `symbol find`, or the `hisabche-intel` MCP.
  `graphify-out/` is no longer required (owner, 5 Dec 2026): do not run or update graphify per task —
  pip-made `.exe` launchers on this machine are suspect (infected Python install).

---

## 8. Verification — run before you say «done»

From the package you changed:

```bash
cd backend      && npx tsc --noEmit && npx vitest run
cd packages/ui  && npx tsc --noEmit && npx vitest run
cd packages/api && npx tsc --noEmit
cd apps/web     && npx tsc --noEmit
```

Then `npx eslint <each file you changed>` from that package's folder: **0 errors**.

Known red tests that are not yours (do not «fix» them, do not count them):
`backend … sales-chart-window.test.ts` (1) · `packages/ui` — 9 tests: `i18n-keys-exist` (3),
`customers-hub` (1), `sales-funnel` (1), `personal-view` (1), `sales-hub` (1), `warehouse-hub` (2)
— measured 12 Oct 2026. Any other red test is yours.

---

## 9. Your final message for each task

In Persian, in this order:

1. **Status** — exactly one of: `IMPLEMENTED_NOT_LIVE_VERIFIED` · `BLOCKED_BY_EXISTING_SYSTEM` ·
   `BLOCKED_EXTERNAL_CREDENTIAL` · `FAILED`. Never `VERIFIED_COMPLETE` (you have no live database).
2. **Files changed** — every path, one line each on what changed and why.
3. **Numbers you measured** — the exact commands you ran and their real totals. If you did not run
   something, write «not run» («اجرا نشد»). Never report a number you did not see.
4. **What you did not do** — anything from the task left out, and why.
5. **Assumptions** — every decision the task did not make for you.
6. **For the owner («کارهای سمت شما»)** — ordered scripts/migrations to run, env vars to set, and
   deploy order (backend before web).
7. **Edit accounting** — include `files edited: N, total edit operations: M`.

Execution & acceptance rules:

- **No subagents** — perform the task directly yourself.
- **No mid-task phase check-ins** — do not ask «which phase next?»; complete all phases in priority order unless blocked on a credential or irreversible owner decision.
- **Evidence-only answers** — for analytical, valuation, or architecture questions, cite only counts, symbols, and paths directly observed in the repository; never invent numbers.

If the task is ambiguous, or doing it correctly needs a schema change, a new dependency, or
touching a file outside its scope: **stop and ask**. A correct question is worth more than a
plausible guess.

---

## 10. Editing discipline (WORKING RULE for every task)

Editing discipline applies to every task: read each file once, one edit per file, no verify re-reads, batch tsc/tests at the end. Report files edited / edit operations.

1. **Read once, plan once.** Before editing a file, read ALL the parts you need in one pass (whole file if < 800 lines; otherwise every relevant range at once). Write down in your head the complete list of changes for that file. Do NOT start editing until the full change list for the file is known.
2. **One write per file.** Apply all changes to a file in ONE edit operation (a single multi-part edit, or one full-file write when more than ~30% of the file changes). Never: read → edit 10 lines → re-read the whole file → edit 10 lines.
3. **No re-reading to "verify".** After a successful edit, do not re-read the file to check it. The edit tool already confirms success; tsc/tests are the check. Re-read only if the edit tool reports a failure — and then only the failing range.
4. **Many files with the same change → one script.** Write a node script (Write tool, run with `node file.mjs`) that applies all replacements to all files and asserts the match count of each replacement (insertions too). One run, one report.
5. **Batch the work:** finish ALL edits of the step, THEN run tsc, THEN tests — not tsc after every file.
6. **Formatter note:** a formatter may rewrite the file after save. If an exact-match edit then fails, re-read ONLY the region you need, never the whole file again.
7. **In each report, add one line:** «files edited: N, total edit operations: M». M should be close to N. If M is much larger than N, explain why.

---

## 11. Hisabche Engineering Agency (Teams A–E & Harness Integration)

Structured AI engineering, security, verification, and release-governance system adapted cleanly from `msitarzewski/agency-agents` (MIT) and strictly subordinate to all rules in this file (`§0–§10`):

- **Governance, Roster & Workflows:** [hisabche-agency/README.md](./hisabche-agency/README.md) · [ORGANIZATION.md](./hisabche-agency/ORGANIZATION.md) · [GOVERNANCE.md](./hisabche-agency/GOVERNANCE.md) · [AGENT-SELECTION.md](./hisabche-agency/AGENT-SELECTION.md) · [EVIDENCE-STANDARD.md](./hisabche-agency/EVIDENCE-STANDARD.md) · `hisabche-agency/workflows/`
- **Teams:** Architecture (`Team A`) · Security & Financial Integrity (`Team B`) · Platform, Offline & Mobile (`Team C`) · Product, Experience & i18n (`Team D`) · Quality & Release (`Team E`) + `Agents Orchestrator`
- **Task Profiles:** Select `LIGHTWEIGHT`, `STANDARD`, or `CRITICAL` per [ORCHESTRATION.md](./hisabche-agency/ORCHESTRATION.md); assign exactly one write owner per overlapping file and invoke `Reality Checker` for independent release gates.
- **Installed Harnesses:** Antigravity user plugin `~/.gemini/config/plugins/hisabche-agency/` (`27` skills + `rules/AGENTS.md`), Claude Code user agents `~/.claude/agents/hisabche-*.md` (preserving existing `seo-*.md` and workspace `.claude/agents/*.md`), and pre-converted Codex TOMLs in `hisabche-agency/integrations/codex/agents/`.

---

## 12. Permanent Engineering Algorithm & Project Lessons (V100 Remediation Standard)

### 12.1 Mandatory Pre-Implementation Algorithm (10 Steps)

Before changing any business logic, an agent must:

1. Inspect the relevant existing implementation (do not code from a bug summary alone).
2. Identify the single authoritative source of truth.
3. Trace all callers, hooks, and UI/API/worker consumers.
4. Read the relevant database schema, RPCs, and migrations.
5. Read the backend RBAC/capability checks and `workspace_id` tenant boundaries.
6. Identify online and offline (`local-engine` / outbox) behavior.
7. Identify money units (`major` vs `minor`), currency codes, and `FRACTION_DIGITS` scale (`0 | 2 | 3`).
8. Identify existing unit, integration, and `*.pg.test.ts` tests.
9. Define the exact invariant(s) being preserved or enforced.
10. Define a regression test that fails against the defective behavior before applying the fix.

### 12.2 Mandatory Post-Implementation Algorithm (10 Steps)

After every meaningful change, an agent must:

1. Run targeted Vitest/Jest suites (including new regression tests).
2. Run `tsc --noEmit` in every modified package.
3. Run `npx eslint <modified-files>` (0 errors).
4. Inspect `git diff --stat` and `git diff --check`.
5. Search for duplicate logic, parallel engines, and trust-boundary bypasses.
6. Verify API, database, and UI semantic consistency.
7. Verify `workspace_id` tenant isolation and capability enforcement.
8. Verify idempotency, row locking (`FOR UPDATE`), and atomic state+event writes.
9. Verify currency units and scale (`majorToMinor` in `backend/src/utils/money-units.ts`).
10. Update `PROGRESS.md` and run `pnpm code-intel update`.

### 12.3 Permanent Domain Rules & Stop Conditions

- **Financial Precision & Units:** Never mix major decimal units and integer minor units; never mix currencies without conversion or per-currency grouping; never assume 2 decimals (XAU/XAG/XPT/XPD/IQD = 3, AFN/IRT/IRR = 0); never check only journal existence instead of actual posted debit/credit amounts; never let one customer's overpayment create negative debt offsetting another customer.
- **Security & Trust Boundaries:** UI checks are not authorization; final payment states (`captured`, `declined`, `voided`) require an HMAC-verified provider webhook or an explicit capability-checked (`payment.cancel` / `workspace.manage`), reason-bearing `adminOverride`; project budget decisions require `projects.change_orders.decide` + Step-Up (never `operations.jobs.run`); invalid webhook signatures must be logged as `rejected_signature` without mutating payment state.
- **Database & Migrations:** Multi-step state+event+audit mutations belong in atomic `SECURITY DEFINER` RPCs with `FOR UPDATE` locking before idempotency checks; system SLA sweeps must record `actor_id = NULL` (system) and real `notification_status` (`sent` / `failed`), never `COALESCE(p_actor_id, created_by)`; migration dependency graphs must be cycle-free and never hardcode `'USD'` defaults over existing schemas.
- **UI Semantics & Query Reliability:** Failed background refetches must not hide valid cached data (`invoice-drafts-button.tsx`); failed queries must not render as `0`; admin metrics must match their true semantic source (`pendingReviews !== activeDevices`); clear stale reports when switching target workspace IDs; scale `amount_minor` by `FRACTION_DIGITS` and localize all statuses in `fa`/`af`/`en`.
- **Mandatory Stop Conditions:** Never claim completion if a required test failed/skipped, a financial unit mismatch remains, a security boundary is unverified, a migration dependency is broken, or a duplicate engine was created. Mark unverified environments `BLOCKED` or `NEEDS_OWNER_DECISION`.

### 12.4 Hard-Won Project Lessons (Live Production & Audit Incidents)

1. **Storage Bucket Auto-Ensure & Signed `<img>` URLs:** `business-assets` lacked a SQL bucket migration and caused `503 STORAGE_UNAVAILABLE` (`Bucket not found`) until `SupabaseStorageProvider.upload()` auto-ensured missing buckets (`createBucket`). Additionally, `GET /api/workspaces/:id/brand-assets/:type/content?sig=...` is requested by browser `<img>` tags without an `Authorization` header — the global `preHandler` in `backend/src/index.ts` must exempt `GET .../brand-assets/.../content` **only when non-empty `sig=` is present** so `verifyBrandAssetSignature` runs instead of returning `401`.
2. **ES256 JWKS Deployments & Signing Secret Derivation:** Supabase projects using asymmetric ES256 JWTs may omit symmetric `JWT_SECRET`. `BrandAssetService.getSigningSecret()` derives a domain-separated HMAC subkey from `SUPABASE_SERVICE_KEY` when explicit secrets are absent, validated _before_ uploading to prevent orphaned objects.
3. **Next.js `NEXT_PUBLIC_*` Inlining & Realtime StrictMode Hygiene:** Destructuring `const env = process.env; env.NEXT_PUBLIC_SUPABASE_URL` defeats Next.js/Turbopack static env inlining. Always reference `process.env.NEXT_PUBLIC_*` directly (with `typeof process !== 'undefined'` guard for Electron Vite). Gate `useRealtime` and `usePresence` on `!isOfflineTokenMode() && hasToken()` plus a `50ms` settle delay so React StrictMode and tokenless states do not abort WebSockets mid-handshake (`WebSocket is closed before the connection is established`).
4. **Restore Preview Row Classification:** Classify every row into exactly one mutually exclusive bucket (`CREATE`, `SKIP`, `REJECT`) so `wouldCreate + wouldSkip + wouldReject === totalInputRows`, validate UUIDs before `.in('id', ...)`, and never emit `BROKEN_FOREIGN_KEY` when the parent lookup query itself failed.
5. **Migration Generator Suffix Matching:** `scripts/migrations/generate-registry.mjs` previously matched only `-NN` at the end of filenames and scanned `-- Rollback:` comments for `DROP`, dropping dependencies for `*-02-any-unit` / `*-03-atomic` migrations. Always match `^(.*?)-(\d{2}[a-z]?)(?:-.+)?$` and strip `-- Rollback:` before destructive classification.

---

## 13. Self-Updating Core, Independent Modules & Staged Rollout Algorithm

Every future change to application functionality MUST follow:

`DISCOVER (inspect real code, contracts, versions) → CLASSIFY (Native Bootstrap / Core Runtime / Optional Module / Industry Pack / Asset-Data Pack / Backend / Database) → COMPATIBILITY (Bootstrap, runtime, API, DB, modules, offline devices) → CONTRACT (typed interfaces, version requirements, permissions, migrations) → IMPLEMENT in the smallest correct boundary → PACKAGE only artifacts of the changed layer → VERIFY (signatures, hashes, compatibility, offline behavior, rollback) → ROLLOUT through channels and rings → OBSERVE → RECOVER → PREVENT (regression test and gate for every new failure class).`

**Permanent Self-Updating Rules:**

- A compatible Core or optional module change must not force a full application installation where the platform supports independent layer delivery (`packages/updater-core`).
- If a native change needs a new binary (e.g. Electron native/main shell or Android native module/permission/Expo SDK change), document the technical reason, update the compatibility model and native fingerprint (`apps/mobile/src/host/updater-adapter.ts`), and use the platform's supported binary update path.
- Never silently add a native dependency or runtime requirement without updating the compatibility matrix (`docs/architecture/UPDATE-COMPATIBILITY-MATRIX.md`) and native fingerprint.

<!-- registry-protocol:start -->

Registry-first audit protocol (token-saving)
Product surface registry: docs/registry/INDEX.md (UI routes/actions/components, backend API, domain core, DB schema, sync/offline).

When the user says "audit" / "ممیزی" / "check duplicates", and ALWAYS before adding any route, page, button/action, service/core, endpoint, table or RPC:

Read ONLY docs/registry/INDEX.md, then ONLY the shard(s) relevant to the task, and use `pnpm code-intel context-pack` / `search` / `symbol` instead of scanning the repo.

Search the shard for the name/intent (rg by keyword, synonyms, i18n key, route path). Then verify every hit in real code (open the cited path:symbol). The registry is an index; the code is the truth.

Decide: exists -> reuse/extend; partial -> extend the canonical owner; missing -> add. Never create a second route/core/button for something already registered. If you find a duplicate, log it in duplicates-register.md; do not silently refactor it unless asked.

If the shard's last_verified_commit is behind HEAD, run the registry check script and re-verify only the changed files in that shard's scope, never the whole project.

Definition of done: update affected registry entries and run `pnpm code-intel update` (auto-syncs `.ai/codebase/*` and `docs/registry/*`).

A full-project audit happens only when the user explicitly says "FULL AUDIT" / "ممیزی کامل".

<!-- registry-protocol:end -->

---

## Hisabche Living Completion Source of Truth

> **Canonical Completion Reference:** `docs/architecture/completion/README.md` (and sibling files under `docs/architecture/completion/`).

### A. Before starting work

Every future agent MUST:

1. Read `docs/architecture/completion/README.md`.
2. Read `docs/architecture/completion/IMPLEMENTATION-STATUS.md`.
3. Read `docs/architecture/completion/NEXT-ACTIONS.md`.
4. Read only the specific requirement, industry, engine, or platform records relevant to the requested task.
5. Inspect the relevant current source code and tests.

### B. No unnecessary full-project audits

Future agents MUST NOT re-audit the entire repository merely to understand the current architecture or completion state. Use the living completion documentation as the first reference and inspect only the code files directly related to the requested change.

A full repository audit is required only when:

- The task explicitly requests it.
- A cross-cutting architectural change affects multiple domains.
- The living documentation is stale or contradictory.
- A requirement cannot be verified through its referenced sources.
- The canonical implementation has moved or been replaced.
- A security or data-integrity risk requires wider inspection.

### C. Mandatory documentation updates with code changes

Whenever an agent changes implementation relevant to a registered requirement, it MUST update the corresponding living documentation (`docs/architecture/completion/*`) in the same task (status, industry matrix, engine matrix, interaction completion, online/offline verification, security verification, `NEXT-ACTIONS.md`, `EVIDENCE-INDEX.md`). Do not postpone these updates to a future task.

### D. Status integrity

- An agent MUST NOT upgrade a requirement to `IMPLEMENTED_AND_VERIFIED` without new, reproducible evidence.
- If code changes but tests were not run, preserve the appropriate unverified state.
- If only part of a requirement changes, do not mark the whole requirement complete.

### E. Documentation freshness

Every affected record must include: last verified commit, verification date, relevant source files, relevant tests, verification command, result, and remaining limitations. Do not update timestamps merely to make documentation appear fresh.

### F. Conflict handling

If code and documentation disagree: (1) trust the actual current code for implementation facts, (2) re-run relevant tests, (3) update the living documentation, (4) record the discrepancy and its resolution, (5) never modify source code merely to make an old report appear correct.

### G. Avoid duplicate documentation

The living completion system (`docs/architecture/completion/`) is the canonical completion-status reference. Do not create additional competing progress trackers, acceptance reports, or architecture registries without an explicit reason. Keep original product requirements and architecture specifications intact.

### H. Nested instruction files

Nested `AGENTS.md` / `CLAUDE.md` files (e.g., `documents/CLAUDE.md`, `hisabche-promo-reel/`) must not contradict this policy and should reference `docs/architecture/completion/README.md` concisely rather than duplicating this section.

### I. Future-agent mandatory checklist

- [ ] Read the living completion README.
- [ ] Read current implementation status.
- [ ] Read only the relevant requirement records.
- [ ] Inspect the actual code and tests for the requested change.
- [ ] Implement using the existing architecture.
- [ ] Run relevant verification.
- [ ] Update affected living completion records in the same task.
- [ ] Update evidence and verification status honestly.
- [ ] Report remaining blockers.
- [ ] Do not claim unverified work is complete.

---

## 14. Owner Acceptance & Response Algorithm (Session Hardened Rules)

Rules distilled from production incidents and owner feedback in this repository (do not duplicate §0–§13 above):

### Do's & Don'ts (Non-Negotiable)

- **Execute end-to-end without premature stops:** When asked to fix or complete a task, finish the entire loop (root-cause fix → `tsc --noEmit` → `vitest`/`jest` → `eslint` → `pnpm code-intel update`) before reporting. Stop early only for real external blockers or §0 forbidden actions.
- **No silent 403s or placeholder WebSockets across the 67 industries:** Never call a `requireProfileCapability`-gated hook (e.g. `useManufacturingReport`, `useCropCycles`, `useLivestockGroups`, `useVerticalOps`, `useFxSettings` in non-FX trades, `useServiceResources` without salon gate) until `settled && declared` is true and `profileAllowsCapability(...)` + `blockedModules` permit it. Never open Supabase Realtime WebSockets when `isSupabaseConfigured()` is false (empty or placeholder URL/key).
- **Verify every claim against live source before stating or prompting:** Never invent or assume locale codes (`fa`, `af`, `en` — never `fa-IR`/`fa-AF`), file paths (`packages/i18n/messages/{fa,af,en}/common.json`), or missing routes/capabilities without checking actual files first.
- **Type-skew fixes without `any` or unasked upgrades:** When transitive dependency version skew causes `#private` type errors (e.g. `@tanstack/query-core` in `persisted-query-cache.ts`), extract structural/parameter types from the consuming library (`Parameters<typeof ...>[0]`) rather than using `any`, `@ts-ignore`, or unrequested dependency changes.
- **E2E & local browser testing hygiene:** `browser-origins.ts` permits `http://localhost:<port>` (not `127.0.0.1`), workspace persistence key in `workspace.slice.ts` is `'hisabche-workspace'` (not `'hisabche-workspace-storage'`), and rapid workspace switches can hit backend `429` rate limits — pace E2E switches instead of misdiagnosing as UI bugs.
- **Windows PowerShell compatibility:** Windows PowerShell 5.1 does not support `&&` for chaining or `rg` if absent from PATH; use `;` with `Set-Location` and `Select-String` when needed.
- **Git & Secret Hygiene (Including Pasted History Commands):** `.gitignore` must keep `**/.env` and `**/.env.*` ignored (`!**/.env.example`), and `git ls-files *.env* **/*.env*` must list only `.env.example`. If an `.env*` file is tracked, untrack it with `git rm --cached`; if the owner pastes `git filter-repo` or `git push --force --all`, **never execute them** (§0) — protect dirty uncommitted working-tree changes and give the owner the safe checklist (mirror/backup first, isolate local edits, scrub only on a clean clone, rotate leaked credentials, verify `git ls-files *.env* **/*.env*` before pushing).
- **Netlify / CI Cache & `virtualStoreDir: '.p'`:** Because `pnpm-workspace.yaml` stores packages in `/.p`, CI/Netlify caches that restore `node_modules` without `/.p` leave `node_modules/.modules.yaml` stale and symlinks broken (`Cannot find module '.../turbo/bin/turbo'`). Keep the symlink-check guard in `netlify.toml`.
- **Single-use Onboarding:** Onboarding completion must persist server-side and sync into client auth state (`mirrorSignedInUser`) so returning across web, desktop, or mobile never re-triggers onboarding.
- **Single-Engine Parity Across Document Modes:** Never build parallel pricing or state engines for `sale`/`purchase` vs `pre_sale`/`pre_purchase`; store dual-side (`sellBooksPrice`/`buyBooksPrice`) state in the persisted draft store, preserve manual edits, and drop incompatible `partyType` entries on trading-side switches so customer-only endpoints (`/price-lists/for-customer/:id`, `/customers/:id/profile`) never 404 on supplier UUIDs.
- **Zero Browser Console Errors (ARIA & Capability Gating):** Never place focusable `<button tabIndex={-1}>` elements inside `aria-hidden="true"` (`NumberStepper` — use `onMouseDown={(e) => e.preventDefault()}` instead). Gate capability-restricted queries (`provider-commissions`, etc.) strictly on `=== true` (never `!== false` or `access === undefined || ...`) plus profile capability checks to prevent premature `403` bursts.
- **Live DB Truth for Billing & Admin Controls:** Keep subscription, entitlement, and usage reads (`billing.routes.ts`, `billing.service.ts`, `entitlement.service.ts`) uncached against PostgreSQL so admin renewals/resets apply immediately. Admin workspace cards (`workspace-row.tsx`) must always render subscription management and reset controls (including `بدون اشتراک` via `PUT /api/admin/workspaces/:id/subscription` and expired `trialEndsAt` detection), and every `AuditService.log()` call (including `AdminService.auditedSubscriptionUpdate`) must pass `workspaceId` to satisfy `audit_logs_ws_not_null_chk`.
- **Migration & Skill-Mirroring Discipline:** Never emit unguarded `UPDATE audit_logs` (violates `audit_logs_immutable_guard`) or narrower `CHECK` constraints (`accounts_role_check`) in combined migrations without a `*.pg.test.ts` proof first. Capture new root causes in `.agents/skills/hisabche-*/SKILL.md` + `hisabche-knowledge-index/SKILL.md`, run Prettier on `.agents/skills/` first (`.prettierignore` skips `.claude/`), and mirror exact bytes to `.claude/skills/`.
- **Real App & Docker-PG17 Verification Over Mockups:** Never substitute AI-generated UI mockups when real app screenshots or Before/After UI work is requested; boot the local test stack (`journey-server` on `4100` using Docker `hisabche-qa-pg17` via `HISABCHE_TEST_PG_URL` + `HISABCHE_ALLOW_EXTERNAL_TEST_PG=1`, and `next dev -p 3039` with `NEXT_PUBLIC_API_URL=http://127.0.0.1:4100/api`) and capture real Playwright screenshots on `http://localhost:3039` (not `127.0.0.1:3039` due to CORS).
- **Seed Every Domain Before Capturing (Zero Empty Pages):** Never populate only the dashboard when asked to fill data across pages; complete signup + onboarding, verify every seed `POST` returns `2xx` (inspect `openapi.json` `required` fields immediately if any returns `400`), and seed all core domains (products, customers, suppliers, invoices, price lists, promotions, branches, employees, interactions, projects/tasks, developer keys, till) before crawling routes, hubs, `[role="tab"]` tabs, and `[id]` detail pages.
- **Visual & Error Self-Inspection Before Reporting:** Always inspect captured screenshots with `read_file` and check API/console responses before replying — never hand over screenshots containing 404s, incomplete onboarding, error boundaries, or unfixed `400` seed failures. For Before/After comparisons, keep the Before image as the untouched real screenshot; for multi-page/tab captures in one file, bundle all screenshots into a single self-contained offline HTML atlas in the artifact directory.
- **Scoped Gated Runs (`RUN R0 ONLY` / `OWNER_GATE`):** When a runbook or prompt defines sequential gates (e.g. `R0`–`R9`) or an explicit owner UI approval gate (e.g. Dashboard approval in `R8`), stop strictly at the active gate, never bypass owner approval even under `RUN ALL`, and never declare PostgreSQL checks green without live DB execution.
- **Windows Host Test & Blocker Rules:** Never run `*.pg.test.ts` in an elevated (Administrator) Windows shell (`pg-binaries.ts` refuses admin tokens); if `embedded-postgres` `initdb` fails natively (`3221225794` / `0xC0000142`) or `electron.exe` / `adb.exe` is blocked/quarantined without external Docker PG, classify strictly as `BLOCKED` and report exact paths for owner action without touching Defender/security settings. Run `@hisabche/local-engine` SQLite tests with `--no-file-parallelism`. For deterministic headless Web Playwright checks, build & serve with `$env:NEXT_STANDALONE = '0'` (`next start --workers=1`, ephemeral shell-only `NEXT_PUBLIC_ENCRYPTION_KEY`) and kill spawned server trees in `finally` (`taskkill /F /T /PID`).
- **Web Mobile / iPad / Computer Responsive Contract (`360px`–`1920px`):** Clamp drawers and floating panels (`w-full max-w-[480px]`, `w-[min(400px,calc(100vw-2rem))]`); keep interactive targets `min-h-[44px]` (`min-w-[44px]` for icon buttons) below `lg` while compacting at `lg:` for the `1366×768` laptop budget; cap `IdentityMenu` pill width (`max-w-[140px] sm:max-w-[185px] lg:max-w-[240px]`) so `GlobalSearch` fits `768px` iPad portrait; stack narrow two-column grids (`grid-cols-1 sm:grid-cols-2`); use `[touch-action:pan-x_pan-y]` inside horizontal table scrollers; and never claim Web Playwright replaces native Electron/Android bridge tests or live-DB dashboard E2E.

### Task Execution & Owner Acceptance Algorithm (Closed-Loop Gate)

Every task is accepted by the owner only when the agent completes all 5 steps in order:

1. **Preflight & Canonical Reuse:** Run `git status --short` + `pnpm code-intel prepare`, read target files once per edit plan (§10), and extend canonical owners (§2) rather than creating duplicate code.
2. **Direct Execution & Persian File Anchors:** Apply minimal root-cause edits directly (never spawn subagents; stop only at `OWNER_GATE`/`RUN R0 ONLY` stops, §0 rules, or real blockers) and reply concisely in Persian with clickable `file:///` links (forward slashes) to every modified/created file:line.
3. **Exact Root Cause & Scope Boundaries:** Cite only verified root causes, symbols, HTTP statuses, and logs actually observed in this session (never invented) and clearly distinguish Web coverage from native Windows/Android or live-DB gaps.
4. **Post-Edit Verification Proof:** Execute and report exact exit codes and pass/fail/skip counts from `tsc --noEmit`, `vitest`/`jest` (plus production Web Playwright / Docker PG when applicable), `npx eslint <modified-files>` (`0` errors), `git diff --check`, and `pnpm code-intel update` (`FRESH`/`HEALTHY`) run **after** the final edit (`files edited: N, total edit operations: M`, or explicitly state `اجرا نشد`).
5. **Honest Status & «کارهای سمت شما»:** Use only standardized status labels (`VERIFIED_COMPLETE`, `IMPLEMENTED_NOT_LIVE_VERIFIED`, `VERIFIED_WITH_LIMITATIONS`, `BLOCKED`, `NOT_IMPLEMENTED`, `PENDING_HUMAN_CONFIRMATION`), list any sandbox/external blockers honestly, and close with exact ordered manual owner commands only when action is required (git mutations, secret rotation/history scrub, SQL runs, Defender exclusions, release builds).
