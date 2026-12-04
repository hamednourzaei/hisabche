# HISABCHE — Operational Calendar, 10/10 Design (Wave C)

- **pinned_commit:** `5d5e5e06`
- **pinned_date:** `2026-12-03`
- **status:** `IMPLEMENTED_NOT_VERIFIED` — the migration, service, routes, hooks and
  dashboard view exist and are tested. The migration has **not** been applied to any
  database (`PENDING HUMAN CONFIRMATION`), there are no screenshots, and the
  route-level HTTP test and offline parity are not written.
- **spec:** `docs/product/ideas/116-operational-calendar.md`

## 1. Why this is a core and not a second appointments engine

`appointments` already exists (`docs/universal-core-migration.sql:L120`,
`backend/src/services/crm/appointment.service.ts`,
`backend/src/routes/appointment.routes.ts`). It is the **record** of a booking:
who, for which service, at what time, with which resource.

The calendar is not a second booking record. It is a **projection**: one time
axis on which the records that already exist are visible together. Building a
second booking store would create two truths about the same 09:00 slot — exactly
what §0 Q1 of the execution prompt forbids.

So Wave C adds one small cross-cutting core (**C5**), and every other core keeps
owning its own records:

| Source of truth      | Core (§2)                  | What the calendar reads                                                                                                  | Status        |
| -------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------- |
| `appointments`       | 3 `appointments_resources` | service bookings (`start_time`, `end_time`, `status`)                                                                    | **projected** |
| `delivery_notes`     | 7 `delivery_logistics`     | promised delivery dates (`delivery_date`, `note_number`)                                                                 | **projected** |
| `courier_deliveries` | 7 `delivery_logistics`     | courier hand-offs (`delivery_timestamp`, `tracking_number`)                                                              | **projected** |
| `freight_trips`      | 7 `delivery_logistics`     | trips (`start_date`, `end_date`, origin → destination)                                                                   | **projected** |
| `operational_events` | **C5 (new)**               | everything that has no other home: team meetings, stock counts, audits, closures, maintenance, training, shift handovers | **owned**     |

### 1.1 What the earlier design named and this clone does not have

The first draft of this document projected `deliveries`, `project_tasks`,
`work_orders` and `leave_requests`. Those names are **not tables** in this
repository. The real tables are `delivery_notes`, `courier_deliveries` and
`freight_trips` (`docs/universal-core-migration.sql`); project tasks live in
`project_tasks` under the projects service but are not exposed with a date the
calendar can trust; work orders and leave are not yet a stored calendar source.
Inventing those reads would have produced a calendar that fails at runtime, so
this change projects only what exists and says so here rather than in a comment.

## 2. Data model (migration `docs/operational-calendar-01-migration.sql`)

```sql
create table if not exists public.operational_events (
  id               uuid primary key default gen_random_uuid(),
  workspace_id     uuid not null,
  branch_id        uuid null,
  event_type       text not null check (event_type in (
                     'team_meeting','stock_count','audit','closure','maintenance',
                     'training','handover','other')),
  title            text not null check (char_length(btrim(title)) between 1 and 200),
  starts_at        timestamptz not null,
  ends_at          timestamptz not null,
  all_day          boolean not null default false,
  status           text not null default 'scheduled'
                     check (status in ('scheduled','done','cancelled')),
  assignee_user_id uuid null,
  location         text null,
  notes            text null,
  -- projection guard: one row per source record, ever
  source_table     text null,
  source_id        uuid null,
  created_by       uuid not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  archived_at      timestamptz null,
  constraint operational_events_time_order check (ends_at >= starts_at)
);

create unique index if not exists operational_events_source_uniq
  on public.operational_events (workspace_id, source_table, source_id)
  where source_id is not null;

create index if not exists operational_events_window_idx
  on public.operational_events (workspace_id, starts_at)
  where archived_at is null;
```

### 2.1 Where this differs from the first draft, and why

- **No foreign keys** on `workspace_id` / `branch_id` / `assignee_user_id`. The
  same reason as `docs/entity-notes-01-migration.sql`: the migration must run on
  a bare PostgreSQL for its own test, and the backend checks membership before
  every read and write. Tenancy is enforced twice — by the service
  (`workspace_id` on every statement) and by RLS.
- **The browser is not granted the table.** Every calendar read goes through the
  backend, which merges four tables the browser has no grant on. A direct
  PostgREST select would return the meetings and none of the bookings — a screen
  that lies. So `REVOKE ALL` from `PUBLIC, anon, authenticated, service_role`
  first, then `GRANT SELECT, INSERT, UPDATE, DELETE TO service_role`.
- **RLS is enabled with no client policy**, which denies every role that is not
  `service_role`. The PG test proves this with a probe role that _has_ a SELECT
  grant and still reads zero rows.
- **A dedicated `operational_events_touch()` trigger function**, not the shared
  `set_updated_at()`. The migration must not depend on a helper that a bare
  cluster may not have; the function is two lines.
- **`service_role` is revoked before it is granted.** On Supabase a new table in
  `public` arrives with ALL already granted; a narrower GRANT on top changes
  nothing. This has failed on the live database before (entity-notes-01).

### 2.2 Verify

`docs/VERIFY-operational-calendar-01.sql` returns `ok = true` for: table exists,
RLS enabled, no `anon`/`authenticated` grant, the four verbs for `service_role`,
unique projection index, window index, the touch trigger, the function is
`SECURITY DEFINER`, no client EXECUTE, `service_role` EXECUTE.

## 3. Reschedule (the only operation that needs a lock)

`public.reschedule_operational_event(p_workspace_id, p_event_id, p_starts_at,
p_ends_at)` — `SECURITY DEFINER`, `SET search_path = public, pg_temp`,
`SELECT … FOR UPDATE` **before** the window is validated, `CALENDAR_EVENT_NOT_FOUND`
and `CALENDAR_INVALID_WINDOW` raised with `ERRCODE = 'P0001'`. The `UPDATE` also
carries `workspace_id`, so a lock taken on the wrong tenant cannot write.

`FOR UPDATE` before the validation is the same shape as the atomic plan-limit
RPC already proven in `docs/plan-limits-atomicity-01-migration.sql`. Without it,
two managers dragging the same event produce the last-writer-wins bug that
`concurrency-safety-map.ts` exists to prevent.

## 4. Routes (as built)

| Method | Path                                             | Capability        | Notes                                                                                                                                  |
| ------ | ------------------------------------------------ | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/operational-events?from&to&types&branchId` | `calendar.read`   | merges `operational_events` with the four source reads; every source filtered by `workspace_id`; `truncated` is reported, never hidden |
| POST   | `/api/operational-events`                        | `calendar.manage` | creates a row; a client-made `id` makes an offline retry the same event                                                                |
| PATCH  | `/api/operational-events/:id`                    | `calendar.manage` | title/type/notes/assignee/branch/status                                                                                                |
| POST   | `/api/operational-events/:id/reschedule`         | `calendar.manage` | calls the RPC above                                                                                                                    |
| POST   | `/api/operational-events/:id/cancel`             | `calendar.manage` | `status = 'cancelled'`; twice is the same state                                                                                        |
| DELETE | `/api/operational-events/:id`                    | `calendar.manage` | soft delete (`archived_at`); twice is the same state                                                                                   |

Differences from the first draft: the paths are `/api/operational-events…` rather
than `/api/operations/calendar/…` (the resource is an event, and the merge is a
read of it); the `POST …/project` backfill is **not built** — the projection is
read-through at query time, so there is nothing to backfill; and the GET is not
cached, so a booking that moves cannot leave a stale calendar behind.

Every mutating route is in `backend/src/utils/concurrency-safety-map.ts`
(idempotency key, unique constraint, db-function, state-idempotent), and every
route names its capability, which `write-routes-have-a-capability.test.ts`
enforces.

Two new capabilities (`calendar.read` viewer+, `calendar.manage` manager+) are a
**permission change** and landed in the same change: `CAPABILITY_CONTRACTS`
(validation), `CAPABILITIES` / `MIN_ROLE` (backend), and a new `calendar` module
in `PERMISSION_MODULES` (the matrix guard requires every capability in exactly
one module). They are additive: no existing role loses access.

## 5. UI (no new top-level surface)

`/dashboard` already switches views with `SegmentedControl` (chart | funnel). Wave
C adds a **third view, `schedule`**, and nothing else:

- month grid + week view + agenda list, one component family, no new route;
- the panel does not fetch: the items arrive merged from the one endpoint, so the
  screen cannot show a calendar the API did not produce;
- the panel's arrows stop at the window that was actually read, so an unread
  month can never be shown as an empty one;
- empty state is a sentence, a failed read is an alert — they never look alike;
- «new event» is offered only when `calendar.manage` is held.

Mobile/desktop parity: the same component ships through `packages/ui`, so
Windows and Android get it without a second implementation. `apps/mobile` cannot
import `packages/ui`; it gets the view through `packages/app-shell`, whose
dashboard page mounts the same `DashboardContainer`.

## 6. Gating and industry scope

The calendar rides the profile capabilities its source engines already declare:

```
requireAnyProfileCapability(['resource_capacity', 'clinical_record',
                             'delivery_pod', 'fleet_dispatch'])
```

A workspace with none of them keeps the view hidden (`may('calendar.read')` **and**
one of the four profile capabilities). The server check is authoritative; the UI
check exists so a member never sees a 403 burst.

The first draft proposed a new profile capability `operational_calendar`. The
industry profile registry is a closed list and adding a key is an owner decision,
so this change reuses the four existing keys instead. A retail workspace can still
use the calendar after declaring one of them — the gate is a default, not a wall.

## 7. Owner decisions — resolved in this implementation

1. **New cross-cutting core C5** — approved by the owner's master prompt (§5 of
   `HISABCHE-MASTER-EXECUTION-PROMPT.md` lists C5 as Wave C).
2. **Two new capabilities** — `calendar.read` = viewer and up, `calendar.manage` =
   manager and up. **Assumption:** no supervisor rung exists in the canonical role
   list, so manager is the lowest role that can move a closure the whole team
   plans around.
3. **Time zone policy** — stored `timestamptz`; the panel renders with the
   browser's locale/zone for now. Rendering in the workspace zone is a follow-up,
   not a second migration.
4. **Projection vs mirror** — projection only. No appointment is copied; the
   unique `(workspace_id, source_table, source_id)` index makes a copy impossible.

## 8. Definition of done for Wave C (10/10)

| #   | Dimension | State                                                                                                                                                                  |
| --- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Migration | written; runs **twice** on real PostgreSQL 17.12 in the PG test. Not applied to any database.                                                                          |
| 2   | Verify    | `VERIFY-operational-calendar-01.sql` returns every check `ok = true` in the PG test.                                                                                   |
| 3   | PG test   | `backend/src/__tests__/operational-calendar.pg.test.ts` — 9 tests: unique projection, CHECKs, reschedule lock/not-found/window, archived, trigger, RLS denial, grants. |
| 4   | Service   | projection + CRUD in one service; no SQL in routes.                                                                                                                    |
| 5   | Routes    | six endpoints, each capability-guarded, each in `concurrency-safety-map.ts`.                                                                                           |
| 6   | API hooks | one hook per endpoint in `packages/api`.                                                                                                                               |
| 7   | UI        | third dashboard view; month/week/agenda; no new route.                                                                                                                 |
| 8   | i18n      | `fa`/`af`/`en` in the same change; Dari wording uses «تقویم عملیاتی» / «شمارش انبار» / «تحویل شیفت».                                                                   |
| 9   | Offline   | **not done** — no outbox entry, no local-engine projection; the view stays hidden on a device.                                                                         |
| 10  | Evidence  | **partial** — test counts and engine version recorded in the spec; no 360/768/1366 screenshots, no route-level HTTP test.                                              |

Nine of ten are met at the code-and-test level; 9 and 10 are not, so the status
stays `IMPLEMENTED_NOT_VERIFIED`, not `VERIFIED_COMPLETE`.
