# Core decoupling — architecture assessment (Part C, step 1)

> Owner, 5 Dec 2026: _"cores must not be so dependent on each other that they create a bottleneck"_ —
> first assess which cores are independent, which dependencies are necessary, which create bottlenecks.
> Read-only assessment. Every claim cites code; nothing here is implemented yet except where marked ✅.
> Spec: `docs/product/HISABCHE-INDUSTRY-WORKSPACES-MASTER-SPEC.md` Part C.

## 1. The invoice write path (the owner's example)

`InvoiceService.create()` — `backend/src/services/invoice.service.ts:980` (file is 4,998 lines).
The request awaits these steps **one after another** before it answers:

| #   | Step (line ≈)                                  | Core it touches     | On the request path because…  | Verdict                                                  |
| --- | ---------------------------------------------- | ------------------- | ----------------------------- | -------------------------------------------------------- |
| 1   | idempotency replay lookup (1014)               | invoice             | must answer a resend          | **necessary**                                            |
| 2   | seller override (1054), base currency (1055)   | identity, finance   | input to totals               | necessary (cacheable read)                               |
| 3   | warehouse checks (1109–1112)                   | inventory           | authorisation of the write    | necessary                                                |
| 4   | plan limit (1149), credit limit (1230)         | billing, CRM        | must refuse before writing    | necessary                                                |
| 5   | variant bindings (1246), invoice number (1248) | catalog, invoice    | input to the write            | necessary                                                |
| 6   | stock plan (1383), package grants (1395)       | inventory, CRM      | input to the write            | necessary                                                |
| 7   | payment preparation (1418)                     | payments            | input to the write            | necessary                                                |
| 8   | **document write** (1439, RPC)                 | invoice             | the commit                    | **necessary**                                            |
| 9   | negative-stock flag (1490)                     | inventory           | warning only                  | ⚠️ could be async                                        |
| 10  | approval workflows (1494)                      | workflow            | starts a workflow             | ⚠️ could be async (outbox)                               |
| 11  | stock update (1500)                            | inventory           | stock must move with the sale | necessary — but **after** the commit, not in it (see §3) |
| 12  | SoD action record (1554)                       | audit               | audit                         | ⚠️ could be async (outbox)                               |
| 13  | tax (1568)                                     | tax                 | changes the document          | needs reading — may belong in the write                  |
| 14  | auto-shelve (1595), buy-price refresh (1597)   | inventory, catalog  | bookkeeping of the catalog    | ⚠️ async candidates                                      |
| 15  | costing → ledger → mark posted (1605–1634)     | costing, accounting | the journal                   | necessary, but see §3                                    |
| 16  | creation payments (1659)                       | payments            | money received with the sale  | necessary                                                |
| 17  | re-read `getById` (1693)                       | invoice             | the response body             | necessary (one read)                                     |

**Finding C-1 (bottleneck):** about 20 sequential round-trips per invoice, each a PostgREST HTTP hop. The project's
own measured lesson is that latency is the region hop (Render Oregon ↔ Supabase Sydney), so time scales with the
_number_ of hops, not the SQL. Steps 9, 10, 12 and 14 add hops a cashier waits for, yet nothing the cashier sees
depends on them.

**Finding C-2 (consistency, the opposite risk):** steps 11, 13 and 15 run **after** the document commit as separate
calls. A crash between them leaves a committed invoice without its stock movement or journal until something repairs
it. Making them "more independent" would make this worse. The owner's rule 5, _no false independence_, applies here:
these belong **inside** one transaction (an RPC), or in a guaranteed post-commit consumer with retry and a visible
"not yet posted" state. A `posted` marker already exists (line ≈1611, "J3"); the gap is a retry path.

## 2. What already exists (extend, don't duplicate)

| Principle (owner)             | Existing piece                                                                                | Evidence                                              | Gap                                                                                                  |
| ----------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Command-based, idempotent     | `client_request_id` replay on invoice create                                                  | invoice.service.ts:1008–1016                          | per command only                                                                                     |
| Transactional outbox / events | device outbox (local-engine) + `email-outbox.ts`, `messaging_outbox`                          | services/email-outbox.ts; appointment.service enqueue | no server **domain-event** outbox for invoice side effects                                           |
| Stateless workers, leases     | `distributed-work.ts` `claimJobs` / `completeJob` / `failJob`, `runScheduledOnce` with leases | services/distributed-work.ts:40–102                   | a job type for "after invoice" does not exist                                                        |
| Rate limiting                 | global `@fastify/rate-limit`, bucket **per user** (or IP), one budget for all routes          | index.ts:933–975                                      | **no per-tenant limit**, **no priority classes**: a dashboard burst spends the same budget as a sale |
| Read models / caches          | server cache + `invalidateMoneyCaches(workspaceId)`                                           | CLAUDE.md §8, services                                | dashboards read write tables; no separate read models                                                |
| Monitoring per core           | `monitoring/core-registry.ts` `CORE_GROUPS` + duration buckets                                | services/monitoring/core-registry.ts:25–39            | metrics only, no budgets                                                                             |
| Bounded public work           | ✅ public slots window ≤ 42 days (5 Dec 2026)                                                 | validation/public-experience.ts                       | other anonymous endpoints not yet audited                                                            |
| No silent "free calendar"     | ✅ public slots read errors → 500 (5 Dec 2026)                                                | public-experience.service.ts                          | —                                                                                                    |

## 2b. Correction after reading the code in full (5 Dec 2026)

- **Stock movements and creation payments are already INSIDE the one write** (`writeInvoiceDocument`, the single
  transaction, line ≈1439: header, items, details, movementRows, grantRows, paymentRows). Step 11
  (`batchUpdateStock`) runs only when an approval workflow fails to start. C-2 was too broad on stock.
- After the commit: tax (failure → `tax_status='failed'`, recorded), then costing → ledger → `markPosted`, then the
  creation payments' journal. Recovery paths existed (replay with the same key, manual «post to ledger»,
  `postAllUnposted`, reconcile counts) but **nothing finished an unposted invoice on its own**, and a ledger failure
  answered **500 for a committed invoice**.
- **Bug found (§13):** `bookToLedger` (replay/repair path) did not pass `taxTotal` → a recovered invoice booked its whole
  total as revenue and no tax liability. Fixed and pinned (see the spec log).

## 3. Recommended order (smallest safe steps first)

1. **Post-commit side effects → job runtime** (C-1). Move steps 9, 10, 12 and 14 to a `invoice.after_create` job on
   the existing `distributed-work` runtime, enqueued in the same RPC as the document write. That is the transactional
   outbox: the job exists if and only if the invoice does. Expected gain: 4–6 fewer hops per sale. Risk: low, none of
   them is financial.
2. **Posting completeness** (C-2). Read `applyTax`, `batchUpdateStock` and `createAccountingEntries` in full, then
   either fold them into the write RPC or make them a retried job with an "unposted" state shown to the user. This
   is the financial core, so it needs a `*.pg.test.ts` proof on real PostgreSQL (Docker 5433 is available).
3. **Per-tenant and per-class limits**. Add a workspace bucket next to the user bucket, and give
   `reports/export/import` a smaller budget than `invoices/payments` (priority scheduling, owner idea 10). Everything
   lives inside the current Fastify server; no microservices.
4. **Audit the anonymous endpoints** for unbounded work, the way the public slots endpoint was fixed.
5. Read models only where a measurement shows dashboard reads slowing writes. No evidence of that has been collected yet.

## 4. Not claimed

- No load test has been run, so the latency figures in C-1 are hop counts, not milliseconds.
- Steps 11, 13 and 15 have not been read in full; their placement in C-2 is a reading of call order, not of their SQL.
- Owner chose step 2 (posting completeness) first — implemented 5 Dec 2026 (spec log, slice 8).

## 5. Status after the second pass (5 Dec 2026)

| Step                             | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Where                                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1. After-sale side effects → job | **done** — negative-stock flag, auto-shelve and buy-price refresh are one `INVOICE_AFTER_CREATE` job, the poller is woken at once, claim decides the instance; inline when the runtime is not running or the job cannot be written. Approval workflows and the SoD record stay on the request (they gate or must exist before a delete). Not in the same RPC as the document (would change the financial write function); a crash between commit and the insert loses only these non-financial effects. | `invoice.service.ts` scheduleAfterCreate/runAfterCreate, `invoice-after-create.ts`, job-scheduler.plugin.ts; test parity.test.ts |
| 2. Posting completeness          | done (slice 8)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | workers/invoice-posting-recovery.worker.ts                                                                                       |
| 2b. Tax failure auto-retry       | **done** — found that `tax_status` had no column and the failure mark was never stored; migration + awaited mark + 10-minute retry of the idempotent applyTax. Ledger untouched (it books the line-derived tax).                                                                                                                                                                                                                                                                                        | docs/invoice-tax-status-01-migration.sql, workers/invoice-tax-retry.worker.ts                                                    |
| 3. Per-tenant, per-class limits  | **done** — 120 heavy requests/min per verified workspace on report/export/import/analytics/backup/migration routes; core routes never counted                                                                                                                                                                                                                                                                                                                                                           | middleware/tenant-budget.middleware.ts; tenant-budget.test.ts                                                                    |
| 4. Anonymous endpoints audit     | **done** — one unbounded read (marketplace sitemap) fixed                                                                                                                                                                                                                                                                                                                                                                                                                                               | PUBLIC-ENDPOINT-AUDIT.md                                                                                                         |
| 5. Read models                   | **not done, on purpose** — the owner's rule: only when a measurement shows dashboard reads slowing writes. No such measurement exists.                                                                                                                                                                                                                                                                                                                                                                  | —                                                                                                                                |
