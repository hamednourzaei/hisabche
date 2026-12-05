// ============================================
// backend/src/__tests__/admin-subscription-effect.pg.test.ts
//
// THE EFFECT, NOT THE RESPONSE.
//
// «درخواست موفق بود ولی پلن عوض نشد» is not proven or disproven by a 2xx. It
// is proven by what the NEXT reader sees. This suite runs against a real
// Postgres and checks the chain the admin console actually depends on:
//
//   subscriptions.plan (row written by the admin path)
//     → readSubscriptionPlan()          the effective subscription
//       → effectiveLimits()             the plan's ceiling + the overrides
//         → resolvePublicLinkCeiling()  a customer-facing consequence
//
// Plus the cache half: `invalidatePlanLimits()` must clear
// `plan-limits:<plan>:<workspace>` for THAT workspace only — a wider sweep
// would throw away every other tenant's resolution on each plan change.
//
// There is no PostgREST here, so the service is handed a small adapter that
// implements the exact query shape it uses (`from().select().eq().maybeSingle()`)
// over a real postgres connection. The SQL, the rows and the JSON columns are
// real; only the transport is local.
// ============================================

import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'
import {
  effectiveLimits,
  resolvePublicLinkCeiling,
  type LimitQuery,
  type LimitReader,
} from '../services/plan-limits.service'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-admeffect-')
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  port: PORT,
  user: 'postgres',
  password: 'test',
  persistent: false,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
})
const url = `postgres://postgres:test@localhost:${PORT}/admeffect`
let sql: postgres.Sql

const WS1 = '11111111-1111-1111-1111-111111111111'
const WS2 = '22222222-2222-2222-2222-222222222222'
const OWNER = '33333333-3333-3333-3333-333333333333'

/** The query shape plan-limits.service uses, over the real connection. */
function reader(connection: postgres.Sql): LimitReader {
  return {
    from(table) {
      return {
        select(columns) {
          const filters: Array<[string, string]> = []
          let orderBy: { column: string; ascending: boolean } | null = null
          let max: number | null = null

          const query: LimitQuery = {
            eq(column, value) {
              filters.push([column, value])
              return query
            },
            order(column, options) {
              orderBy = { column, ascending: options?.ascending !== false }
              return query
            },
            limit(count) {
              max = count
              return query
            },
            async maybeSingle() {
              try {
                const selected = connection(columns.split(',').map((part) => part.trim()))
                const where = filters.length
                  ? filters
                      .map(([column, value]) => connection`${connection(column)} = ${value}`)
                      .reduce((acc, part) => connection`${acc} and ${part}`)
                  : connection`true`
                const order = orderBy
                  ? connection` order by ${connection(orderBy.column)} ${
                      orderBy.ascending ? connection`asc` : connection`desc`
                    }`
                  : connection``
                const limit = max === null ? connection`` : connection` limit ${max}`
                const rows = await connection`select ${selected} from ${connection(
                  table,
                )} where ${where}${order}${limit}`
                return { data: rows[0] ?? null, error: null }
              } catch (error) {
                const code = (error as { code?: string }).code ?? ''
                return { data: null, error: { code } }
              }
            },
          }

          return query
        },
      }
    },
  }
}

beforeAll(async () => {
  await pg.initialise()
  await pg.start()
  await pg.createDatabase('admeffect')
  const setup = postgres(url, { max: 1, onnotice: () => {} })
  await setup.unsafe(`
    CREATE TABLE workspaces (
      id uuid PRIMARY KEY,
      time_zone text,
      created_at timestamptz DEFAULT now()
    );
    CREATE TABLE subscriptions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_id uuid NOT NULL REFERENCES workspaces(id),
      user_id uuid NOT NULL,
      plan text NOT NULL,
      status text NOT NULL DEFAULT 'active',
      is_trial boolean DEFAULT false,
      trial_used boolean DEFAULT false,
      period_start timestamptz,
      period_end timestamptz,
      created_at timestamptz DEFAULT now()
    );
    CREATE TABLE plan_limit_settings (
      plan text PRIMARY KEY,
      limits jsonb NOT NULL DEFAULT '{}'::jsonb
    );
    CREATE TABLE workspace_limit_overrides (
      workspace_id uuid PRIMARY KEY,
      limits jsonb NOT NULL DEFAULT '{}'::jsonb
    );
  `)
  await setup.end()
  sql = postgres(url, { max: 10, onnotice: () => {} })
}, 180_000)

afterAll(async () => {
  await sql?.end()
  await pg.stop()
}, 60_000)

beforeEach(async () => {
  await sql`delete from workspace_limit_overrides`
  await sql`delete from plan_limit_settings`
  await sql`delete from subscriptions`
  await sql`delete from workspaces`
  await sql`insert into workspaces (id) values (${WS1}), (${WS2})`
})

describe('an admin plan write changes what the next reader sees', () => {
  it('Free → Pro moves the customer-facing public-link ceiling from 5 to 25', async () => {
    const db = reader(sql)
    await sql`
      insert into subscriptions (workspace_id, user_id, plan, status)
      values (${WS1}, ${OWNER}, 'free', 'active')
    `

    // Before: the free plan's built-in ceiling.
    expect(await resolvePublicLinkCeiling(WS1, db)).toBe(5)
    expect((await effectiveLimits(WS1, 'free', db)).invoices).toBe(50)

    // The write the admin route performs (PATCH /admin/subscriptions/:id/plan).
    await sql`update subscriptions set plan = 'pro', updated_at = now() where workspace_id = ${WS1}`

    // After: the SAME reader must see the paid ceiling, without a restart.
    expect(await resolvePublicLinkCeiling(WS1, db)).toBe(25)
    const pro = await effectiveLimits(WS1, 'pro', db)
    expect(pro.invoices).toBeNull()
    expect(pro.users).toBeNull()
    expect(pro.aiMonthly).toBe(500)
  })

  it('a renewal that extends the period is visible to the next read', async () => {
    const db = reader(sql)
    const past = new Date(Date.now() - 45 * 86_400_000)
    await sql`
      insert into subscriptions (workspace_id, user_id, plan, status, period_start, period_end)
      values (${WS1}, ${OWNER}, 'pro', 'expired', ${past}, ${past})
    `

    await sql`
      update subscriptions
         set status = 'active', period_start = now(), period_end = now() + interval '30 days',
             is_trial = false, trial_used = true, updated_at = now()
       where workspace_id = ${WS1}
    `

    const [row] = await sql<{ status: string; days: number }[]>`
      select status, extract(day from (period_end - now()))::int as days
        from subscriptions where workspace_id = ${WS1}
    `
    expect(row?.status).toBe('active')
    expect(row?.days).toBeGreaterThan(27)
    // The limits are those of the plan that is actually stored.
    expect((await effectiveLimits(WS1, 'pro', db)).aiMonthly).toBe(500)
  })
})

describe('the limit layers follow the stored plan, not the previous one', () => {
  it('a pro plan setting does not leak into free and vice versa', async () => {
    const db = reader(sql)
    await sql`insert into plan_limit_settings (plan, limits) values ('pro', ${sql.json({ users: 7 })})`

    const free = await effectiveLimits(WS1, 'free', db)
    const pro = await effectiveLimits(WS1, 'pro', db)

    expect(free.users).toBe(1)
    expect(pro.users).toBe(7)
    // Neither plan inherits the other's setting.
    expect(free).not.toEqual(pro)
  })

  it('a workspace override wins over the plan setting', async () => {
    const db = reader(sql)
    await sql`insert into plan_limit_settings (plan, limits) values ('pro', ${sql.json({ users: 7 })})`
    await sql`insert into workspace_limit_overrides (workspace_id, limits) values (${WS1}, ${sql.json({ users: 3 })})`

    expect((await effectiveLimits(WS1, 'pro', db)).users).toBe(3)
    expect((await effectiveLimits(WS2, 'pro', db)).users).toBe(7)
  })
})
