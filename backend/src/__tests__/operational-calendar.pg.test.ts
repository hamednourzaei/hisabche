// ============================================
// docs/operational-calendar-01-migration.sql — TWICE on a real Postgres, then
// the rules only the database can hold:
//
//   · one calendar row per source record (the projection cannot become a copy)
//   · a window that ends before it starts, an unknown type and an empty title
//     are refused by the table, not only by zod
//   · the reschedule function moves a row under a lock and refuses another
//     workspace's event
//   · a browser role reads nothing and executes nothing
//
// ⚠️ Every row here is the calendar's own. `appointments` and the delivery
// tables are READ by the service and are not touched by this migration.
// ============================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { SUPABASE_TEST_ROLES_SQL } from './helpers/pg-supabase-roles'
import { engine, openRealDatabase, SKIP_REASON, type RealDatabase } from './helpers/real-postgres'

const DOCS = join(__dirname, '..', '..', '..', 'docs')
const migration = readFileSync(join(DOCS, 'operational-calendar-01-migration.sql'), 'utf8')
const verify = readFileSync(join(DOCS, 'VERIFY-operational-calendar-01.sql'), 'utf8')

const SHOP = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const ACTOR = '66666666-6666-4666-8666-666666666666'
const SOURCE = '77777777-7777-4777-8777-777777777777'

let db: RealDatabase | null = null

function open(): RealDatabase {
  if (!db) throw new Error('the real database was not opened')
  return db
}

async function refusal(run: () => Promise<unknown>): Promise<string> {
  try {
    await run()
    return 'ALLOWED'
  } catch (error) {
    return String((error as Error).message)
  }
}

const insertEvent = (
  workspace = SHOP,
  {
    type = 'team_meeting',
    title = 'جلسه تیم',
    startsAt = '2026-12-05 09:00:00+00',
    endsAt = '2026-12-05 10:00:00+00',
    sourceTable = null as string | null,
    sourceId = null as string | null,
    archivedAt = null as string | null,
  } = {},
) =>
  open().runner.query(
    `INSERT INTO public.operational_events
       (workspace_id, event_type, title, starts_at, ends_at, created_by,
        source_table, source_id, archived_at)
     VALUES ('${workspace}'::uuid, '${type}', $t$${title}$t$,
             '${startsAt}'::timestamptz, '${endsAt}'::timestamptz, '${ACTOR}'::uuid,
             ${sourceTable === null ? 'NULL' : `'${sourceTable}'`},
             ${sourceId === null ? 'NULL' : `'${sourceId}'::uuid`},
             ${archivedAt === null ? 'NULL' : `'${archivedAt}'::timestamptz`})
     RETURNING id`,
  )

const reschedule = (workspace: string, id: string, startsAt: string, endsAt: string) =>
  open().runner.query(
    `SELECT * FROM public.reschedule_operational_event(
       '${workspace}'::uuid, '${id}'::uuid,
       '${startsAt}'::timestamptz, '${endsAt}'::timestamptz)`,
  )

const idOf = (rows: Array<{ id?: unknown }> | undefined) => String(rows?.[0]?.id ?? '')

describe.skipIf(engine === null)(
  `operational-calendar-01${engine === null ? ` — ${SKIP_REASON}` : ''}`,
  () => {
    beforeAll(async () => {
      db = await openRealDatabase()
      await open().runner.exec(SUPABASE_TEST_ROLES_SQL)
      // As on Supabase, a new table in `public` arrives already granted to the
      // API roles; a migration that only GRANTs a narrower set passes on a bare
      // cluster and fails there.
      await open().runner.exec(`
        ALTER DEFAULT PRIVILEGES IN SCHEMA public
          GRANT ALL ON TABLES TO anon, authenticated, service_role;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public
          GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;`)
      // Twice: a migration that is not re-runnable is one nobody dares re-run.
      await open().runner.exec(migration)
      await open().runner.exec(migration)
    }, 240_000)

    afterAll(async () => {
      await db?.close()
      db = null
    })

    beforeEach(async () => {
      await open().runner.exec('DELETE FROM public.operational_events;')
    })

    it('VERIFY: every check is ok', async () => {
      const rows = await open().runner.query(verify)
      expect(rows.length).toBeGreaterThanOrEqual(10)
      expect(rows.filter((row) => row.ok !== true).map((row) => row.check)).toEqual([])
    })

    it('refuses a window that ends before it starts, an unknown type, an empty title and an unknown status', async () => {
      expect(
        await refusal(() =>
          insertEvent(SHOP, {
            startsAt: '2026-12-05 11:00:00+00',
            endsAt: '2026-12-05 10:00:00+00',
          }),
        ),
      ).toContain('operational_events_time_order')
      expect(await refusal(() => insertEvent(SHOP, { type: 'party' }))).toContain('event_type')
      expect(await refusal(() => insertEvent(SHOP, { title: '   ' }))).toContain('title')
      expect(
        await refusal(() =>
          open().runner.query(
            `INSERT INTO public.operational_events
               (workspace_id, event_type, title, starts_at, ends_at, status, created_by)
             VALUES ('${SHOP}'::uuid, 'audit', 'ممیزی', now(), now(), 'archived', '${ACTOR}'::uuid)`,
          ),
        ),
      ).toContain('status')
    })

    it('one calendar row per source record — the same booking cannot be projected twice', async () => {
      const first = await insertEvent(SHOP, { sourceTable: 'appointments', sourceId: SOURCE })
      expect(idOf(first)).toMatch(/^[0-9a-f-]{36}$/)

      expect(
        await refusal(() =>
          insertEvent(SHOP, { sourceTable: 'appointments', sourceId: SOURCE, title: 'دوباره' }),
        ),
      ).toContain('operational_events_source_uniq')

      // A second workspace may project the same source id; tenancy is part of the key.
      await expect(
        insertEvent(OTHER, { sourceTable: 'appointments', sourceId: SOURCE }),
      ).resolves.toHaveLength(1)

      // Rows the calendar owns (no source) are not constrained.
      await expect(insertEvent(SHOP, { title: 'جلسه ۱' })).resolves.toHaveLength(1)
      await expect(insertEvent(SHOP, { title: 'جلسه ۲' })).resolves.toHaveLength(1)
    })

    it('rescheduling moves the window, and an end before the start is refused by the function', async () => {
      const id = idOf(await insertEvent())
      const [moved] = await reschedule(SHOP, id, '2026-12-06 14:00:00+00', '2026-12-06 15:00:00+00')
      expect(new Date(String(moved!.starts_at)).toISOString()).toBe('2026-12-06T14:00:00.000Z')

      expect(
        await refusal(() =>
          reschedule(SHOP, id, '2026-12-06 15:00:00+00', '2026-12-06 14:00:00+00'),
        ),
      ).toContain('CALENDAR_INVALID_WINDOW')
    })

    it('another workspace cannot move the event, and an archived one is gone', async () => {
      const id = idOf(await insertEvent())
      expect(
        await refusal(() =>
          reschedule(OTHER, id, '2026-12-06 14:00:00+00', '2026-12-06 15:00:00+00'),
        ),
      ).toContain('CALENDAR_EVENT_NOT_FOUND')

      await open().runner.query(
        `UPDATE public.operational_events SET archived_at = now() WHERE id = '${id}'::uuid`,
      )
      expect(
        await refusal(() =>
          reschedule(SHOP, id, '2026-12-06 14:00:00+00', '2026-12-06 15:00:00+00'),
        ),
      ).toContain('CALENDAR_EVENT_NOT_FOUND')
    })

    it('updated_at is written by the trigger, not by whoever remembered to set it', async () => {
      const id = idOf(await insertEvent())
      const [before] = await open().runner.query(
        `SELECT extract(epoch from updated_at)::float8 AS at
           FROM public.operational_events WHERE id = '${id}'::uuid`,
      )
      // A caller that sets the column itself is overruled: the trigger is the
      // one that cannot be forgotten by a future route.
      await open().runner.query(
        `UPDATE public.operational_events
            SET title = 'جلسه تغییر کرد', updated_at = '2000-01-01T00:00:00Z'
          WHERE id = '${id}'::uuid`,
      )
      const [after] = await open().runner.query(
        `SELECT extract(epoch from updated_at)::float8 AS at
           FROM public.operational_events WHERE id = '${id}'::uuid`,
      )
      expect(Number(after!.at)).toBeGreaterThan(Number(before!.at))
      expect(Number(after!.at)).toBeGreaterThan(Date.parse('2020-01-01T00:00:00Z') / 1000)
    })

    it('a browser role can neither read the table nor execute the function', async () => {
      await insertEvent()
      const id = idOf(await insertEvent(SHOP, { title: 'دوم' }))

      await open().runner.query('SET ROLE authenticated')
      try {
        expect(
          await refusal(() => open().runner.query('SELECT * FROM public.operational_events')),
        ).toContain('permission denied')

        expect(
          await refusal(() =>
            open().runner.query(
              `SELECT * FROM public.reschedule_operational_event(
                 '${SHOP}'::uuid, '${id}'::uuid, now(), now())`,
            ),
          ),
        ).toContain('permission denied')
      } finally {
        await open().runner.query('RESET ROLE')
      }
    })

    it('RLS denies a role that holds a table grant but has no policy', async () => {
      await insertEvent()

      await open().runner.exec(`
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'calendar_rls_probe') THEN
            CREATE ROLE calendar_rls_probe NOLOGIN;
          END IF;
        END $$;
        GRANT SELECT ON public.operational_events TO calendar_rls_probe;`)

      await open().runner.query('SET ROLE calendar_rls_probe')
      try {
        const rows = await open().runner.query(
          'SELECT count(*)::int AS n FROM public.operational_events',
        )
        // A grant is not a policy: with RLS on and no policy, the row count is 0.
        expect(Number(rows[0]?.n)).toBe(0)
      } finally {
        await open().runner.query('RESET ROLE')
      }
    })

    it('the backend role holds the four verbs it needs', async () => {
      const rows = await open().runner.query(
        `SELECT privilege_type FROM information_schema.role_table_grants
          WHERE table_schema = 'public' AND table_name = 'operational_events'
            AND grantee = 'service_role'`,
      )
      expect(rows.map((row) => String(row.privilege_type)).sort()).toEqual([
        'DELETE',
        'INSERT',
        'SELECT',
        'UPDATE',
      ])
    })
  },
)
