# 116 — Operational calendar (Wave C, core C5)

- **wave:** C (core C5; attached ideas 116 · 132 · 33 · 47 · 64, merged target 267 → this core)
- **status:** IMPLEMENTED_NOT_VERIFIED
- **pinned_commit:** `5d5e5e06`
- **pinned_date:** `2026-12-03`

## 1. Attachment (compression rule §0)

- **Core (§2):** a new cross-cutting core, C5 — `backend/src/services/operations/operational-calendar.service.ts`.
  It **reads** the records other cores already own (`appointments`, `delivery_notes`,
  `courier_deliveries`, `freight_trips`) and owns exactly one table,
  `public.operational_events`, for the things that have no other home (a team meeting, a
  stock count, an audit, a closure, maintenance, training, a shift handover).
- **Surface (§3):** `/dashboard` — the **third view** (`chart | funnel | schedule`) of the
  sales-chart card that already exists (`dashboard-view.tsx`, `ViewTab`). No new route, no
  new page, no new header.
- **Why not a new engine:** the calendar is a _view of time_, not a second booking store.
  A copy of a booking would be two truths about one 09:00 slot — the exact defect §0 Q1
  forbids. The unique index `operational_events_source_uniq` makes a projection that
  becomes a copy impossible at the database.
- **Why not a new top-level surface:** the dashboard already carries the date range, the
  header and the permission. A `/calendar` route would duplicate all three and split the
  day's plan from the day's numbers.

## 2. Scope

- **Migration (file only — never run here):** `docs/operational-calendar-01-migration.sql`
  - `docs/VERIFY-operational-calendar-01.sql`. Additive, idempotent, `-- Rollback:` block,
    RLS enabled, `anon`/`authenticated` revoked, `service_role` granted the four verbs, an
    `updated_at` trigger, and `reschedule_operational_event(...)` — `SECURITY DEFINER`,
    `SET search_path = public, pg_temp`, `FOR UPDATE` taken **before** the window is
    validated.
- **Validation:** `packages/validation/src/schemas/operational-calendar.ts` — closed event
  types, create/update/reschedule/query schemas (`.strict()`), and the **one** merge
  function `mergeCalendarItems` (sort, half-open window, de-duplication by `kind:id`).
- **Backend:** `backend/src/services/operations/operational-calendar.service.ts` and
  `backend/src/routes/operational-calendar.routes.ts`
  (`GET/POST /api/operational-events`, `PATCH /:id`, `POST /:id/reschedule`,
  `POST /:id/cancel`, `DELETE /:id`). Every statement carries `workspace_id`.
- **Capabilities:** `calendar.read` (viewer and up) and `calendar.manage` (manager and up)
  added to `CAPABILITY_CONTRACTS` (validation), `CAPABILITIES`/`MIN_ROLE` (backend) and a
  new `calendar` entry in `PERMISSION_MODULES`. Additive: no existing role loses access.
- **API hooks:** `packages/api/src/hooks/operational-calendar.ts` — one hook per endpoint.
- **UI:** `packages/ui/src/components/ui/dashboard/operational-calendar-panel.tsx`, wired
  as the third view in `dashboard-view.tsx` and fed by `dashboard-container.tsx`.
- **i18n:** `dashboard.scheduleTitle`, `dashboard.viewSchedule`, and the `opsCalendar.*`
  namespace in `fa`, `af`, `en` (the `calendar.*` namespace was already taken by the date
  picker).
- **Offline:** not in this change. The calendar reads four tables the local engine does not
  yet project; the cloud route is the only writer. The device build keeps the view hidden
  because `calendarEnabled` requires a server capability read. Written down here rather
  than implied.
- **Gating:** two gates, both server-side —
  `requireCapability('calendar.read' | 'calendar.manage')` **and**
  `requireAnyProfileCapability(['resource_capacity', 'clinical_record', 'delivery_pod',
'fleet_dispatch'])`. The UI hides the view unless `may('calendar.read')` **and** one of
  those profile capabilities is declared, so no 403 burst and no empty view for a shop
  with no time axis.

## 3. Acceptance (§6)

- [x] core reuse — the four source tables and the dashboard card above; no parallel family
- [x] UI compression — third view of the existing card, not a new surface
- [x] gating in API + UI, server authoritative (Local Engine: not in this change — the
      view is hidden offline, see §2)
- [ ] unit + HTTP on real PostgreSQL 17 — **unit and real-PostgreSQL-17 SQL tests done;
      route-level `app.inject` (403 for a viewer, 201 for a manager) is not written yet**
- [x] tenancy (`workspace_id`) + permission tests — service test proves another
      workspace's event cannot be read, moved, cancelled or archived
- [x] no weakened assertions; no skip without a written reason (PG test skips only when no
      engine can start, with `SKIP_REASON`)
- [ ] evidence in `e2e-evidence/116/` (360 / 768 / 1366 px) — **not captured**
- [x] `fa`/`af`/`en` in the same change
- [ ] offline behaviour proven — not applicable in this change (see §2)

## 4. Evidence

| Command                                                                                                                           | Result                                                      | Date       |
| --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------- |
| `backend: npx tsc --noEmit`                                                                                                       | 0 errors                                                    | 2026-12-03 |
| `packages/validation: npx tsc --noEmit`                                                                                           | 0 errors                                                    | 2026-12-03 |
| `packages/api: npx tsc --noEmit`                                                                                                  | 0 errors                                                    | 2026-12-03 |
| `packages/ui: npx tsc --noEmit`                                                                                                   | 0 errors                                                    | 2026-12-03 |
| `backend: vitest run operational-calendar-service.test.ts`                                                                        | 10 passed                                                   | 2026-12-03 |
| `packages/validation: vitest run operational-calendar.test.ts`                                                                    | 11 passed                                                   | 2026-12-03 |
| `packages/ui: vitest run operational-calendar-panel.test.tsx`                                                                     | 5 passed                                                    | 2026-12-03 |
| `backend: vitest run operational-calendar.pg.test.ts` (Docker `hisabche-qa-pg17`)                                                 | 9 passed — `server_version=17.12 (Debian 17.12-1.pgdg13+1)` | 2026-12-03 |
| `backend: vitest run write-routes-have-a-capability · concurrency-safety-map · permission-matrix · viewer-authorization-contract` | 69 passed                                                   | 2026-12-03 |
| `npx eslint` on every file touched                                                                                                | 0 errors                                                    | 2026-12-03 |
| `node scripts/product/idea-ledger.mjs --check`                                                                                    | FRESH                                                       | 2026-12-03 |

## 5. Not done (and why)

- **The migration is not applied.** No DDL against the live database; the owner runs
  `docs/operational-calendar-01-migration.sql`, then `docs/VERIFY-operational-calendar-01.sql`.
- **No route-level HTTP test.** The service and the SQL are proven; the 403/201 path over
  `app.inject` is not.
- **No screenshots.** The view is built and unit-tested, not captured at 360/768/1366.
- **Local Engine parity** is not part of this change; the calendar view stays hidden on a
  device because it cannot be read there yet.

## 6. Known limits of the design

- The window is fetched once (~4.5 months around today) and the panel's arrows stop at its
  edges, so an unread month can never be shown as an empty one. Navigating further needs a
  refetch, which is deliberately not built yet.
- `appointments` rows appear with the generic label «نوبت» because the projection reads the
  booking's own columns and does not join the service name; that join is a follow-up, not a
  copy.
