// ============================================
// docs/plan-limits-atomicity-01-migration.sql — real Postgres proof.
//
// The defect: createPublicLink counted the live links, compared the count to the
// plan ceiling and then INSERTed. Two requests arriving together both read «4 of
// 5» and both inserted — a plan of 5 ended with 6.
//
// This file proves the replacement function, on a real server:
//   - the migration applies TWICE (idempotency);
//   - the boundary is exact (cap-1, cap, cap+1);
//   - N concurrent creates at cap-1 grant EXACTLY one (repeated 10×);
//   - one workspace's ceiling never blocks another workspace;
//   - revoked and expired links release a slot;
//   - NULL means unlimited;
//   - anon/authenticated cannot execute it, service_role can;
//   - docs/VERIFY-plan-limits-atomicity-01.sql answers every row `ok = true`.
// ============================================

import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-plan-limits-')

const pg = new EmbeddedPostgres({
  databaseDir: dir,
  port: PORT,
  user: 'postgres',
  password: 'test',
  persistent: false,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  createPostgresUser: process.getuid?.() === 0,
})

const DOCS = join(__dirname, '..', '..', '..', 'docs')
const read = (name: string) => readFileSync(join(DOCS, name), 'utf8')

const WS_A = '11111111-1111-4111-8111-111111111111'
const WS_B = '22222222-2222-4222-8222-222222222222'
const TARGET_A = '33333333-3333-4333-8333-333333333333'
const ACTOR = '44444444-4444-4444-8444-444444444444'
const FUNCTION_SIGNATURE =
  'public.create_public_link_within_limit(uuid,uuid,text,uuid,text,timestamptz,text,uuid,integer)'

type Sql = ReturnType<typeof postgres>
let sql: Sql
/** max: 1 — migration files carry their own BEGIN/COMMIT (postgres.js refuses otherwise). */
let ddl: Sql
let hashCounter = 0

/** One create through the shipped function. Throws the function's own P0001. */
async function createLink(
  conn: Sql,
  options: {
    ws?: string
    max: number | null
    target?: string
    hash?: string
    expiresAt?: string | null
  },
): Promise<{ id: string; workspace_id: string; target_type: string }> {
  hashCounter += 1
  const hash = options.hash ?? `hash-${hashCounter}`
  const rows = await conn<Array<{ id: string; workspace_id: string; target_type: string }>>`
    SELECT id, workspace_id, target_type
      FROM public.create_public_link_within_limit(
        ${options.ws ?? WS_A}::uuid,
        ${ACTOR}::uuid,
        'showcase',
        ${options.target ?? TARGET_A}::uuid,
        ${hash},
        ${options.expiresAt ?? null}::timestamptz,
        'link',
        NULL::uuid,
        ${options.max}::integer
      )
  `
  const row = rows[0]
  if (!row) throw new Error('create_public_link_within_limit returned no row')
  return row
}

async function liveCount(conn: Sql, ws: string): Promise<number> {
  const rows = await conn<Array<{ n: number }>>`
    SELECT count(*)::int AS n
      FROM public.public_links
     WHERE workspace_id = ${ws}::uuid
       AND revoked_at IS NULL
       AND (expires_at IS NULL OR expires_at > now())
  `
  return rows[0]?.n ?? 0
}

beforeAll(async () => {
  await pg.initialise()
  await pg.start()
  sql = postgres({ host: 'localhost', port: PORT, user: 'postgres', password: 'test', max: 12 })
  ddl = postgres({ host: 'localhost', port: PORT, user: 'postgres', password: 'test', max: 1 })

  // The one base table public-experience-01 extends; it is not what this file tests.
  await ddl.unsafe(`
    CREATE TABLE public.appointments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_id uuid NOT NULL,
      customer_id uuid NOT NULL,
      staff_employee_id uuid,
      service_product_id uuid NOT NULL,
      start_time timestamptz NOT NULL,
      end_time timestamptz NOT NULL,
      status text NOT NULL DEFAULT 'scheduled',
      invoice_id uuid,
      notes text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `)

  // public_links is created by the public-experience migration, not by this one.
  await ddl.unsafe(read('public-experience-01-migration.sql'))

  const migration = read('plan-limits-atomicity-01-migration.sql')
  await ddl.unsafe(migration)
  await ddl.unsafe(migration)
}, 180_000)

afterAll(async () => {
  await sql?.end({ timeout: 2 })
  await ddl?.end({ timeout: 2 })
  await pg.stop()
  rmSync(dir, { recursive: true, force: true })
}, 30_000)

beforeEach(async () => {
  await ddl.unsafe('TRUNCATE public.public_links')
})

describe('plan-limits-atomicity-01 migration (real Postgres)', () => {
  it('applies twice without duplicating the function', async () => {
    const rows = await sql<Array<{ n: number }>>`
      SELECT count(*)::int AS n
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public'
         AND p.proname = 'create_public_link_within_limit'
    `
    expect(rows[0]?.n).toBe(1)
  })

  it('is exact at cap-1, cap and cap+1', async () => {
    const cap = 2

    await expect(createLink(sql, { max: cap })).resolves.toMatchObject({
      workspace_id: WS_A,
      target_type: 'showcase',
    })
    await expect(createLink(sql, { max: cap })).resolves.toBeTruthy()
    expect(await liveCount(sql, WS_A)).toBe(cap)

    await expect(createLink(sql, { max: cap })).rejects.toMatchObject({
      code: 'P0001',
      message: `PLAN_LIMIT_REACHED:public_links:${cap}:${cap}`,
    })
    expect(await liveCount(sql, WS_A)).toBe(cap)
  })

  it('grants exactly one of 10 simultaneous creates at cap-1, ten times over', async () => {
    const cap = 5

    for (let round = 0; round < 10; round++) {
      await sql.unsafe('TRUNCATE public.public_links')
      // cap-1 links already exist, all DISTINCT token hashes.
      for (let seed = 0; seed < cap - 1; seed++) {
        await createLink(sql, { max: null, hash: `seed-${round}-${seed}` })
      }

      const attempts = await Promise.allSettled(
        Array.from({ length: 10 }, (_, index) =>
          createLink(sql, { max: cap, hash: `race-${round}-${index}` }),
        ),
      )
      const fulfilled = attempts.filter((attempt) => attempt.status === 'fulfilled')
      const rejected = attempts.filter(
        (attempt): attempt is PromiseRejectedResult => attempt.status === 'rejected',
      )

      expect(fulfilled, `round ${round}: exactly one create may win`).toHaveLength(1)
      expect(rejected, `round ${round}: every other create must be refused`).toHaveLength(9)
      for (const attempt of rejected) {
        expect((attempt.reason as { code?: string }).code).toBe('P0001')
        expect((attempt.reason as Error).message).toBe(
          `PLAN_LIMIT_REACHED:public_links:${cap}:${cap}`,
        )
      }
      // The number a customer reads: the plan is NOT exceeded.
      expect(await liveCount(sql, WS_A), `round ${round}: live links`).toBe(cap)
    }
  }, 120_000)

  it("one workspace's ceiling never blocks another workspace", async () => {
    await createLink(sql, { max: 1 })
    await expect(createLink(sql, { max: 1 })).rejects.toMatchObject({ code: 'P0001' })

    await expect(createLink(sql, { ws: WS_B, max: 1, target: TARGET_A })).resolves.toMatchObject({
      workspace_id: WS_B,
    })

    expect(await liveCount(sql, WS_A)).toBe(1)
    expect(await liveCount(sql, WS_B)).toBe(1)
  })

  it('revoking or expiring a link releases its slot', async () => {
    await sql`
      INSERT INTO public.public_links
        (workspace_id, target_type, target_id, token_hash, created_by, revoked_at)
      VALUES (${WS_A}::uuid, 'showcase', ${TARGET_A}::uuid, 'revoked-1', ${ACTOR}::uuid, now()),
             (${WS_A}::uuid, 'showcase', ${TARGET_A}::uuid, 'revoked-2', ${ACTOR}::uuid, now())
    `
    await sql`
      INSERT INTO public.public_links
        (workspace_id, target_type, target_id, token_hash, created_by, expires_at)
      VALUES (${WS_A}::uuid, 'showcase', ${TARGET_A}::uuid, 'expired-1', ${ACTOR}::uuid, now() - interval '1 hour')
    `
    expect(await liveCount(sql, WS_A)).toBe(0)

    // Two slots, two creations, even though three rows already exist.
    await createLink(sql, { max: 2 })
    await createLink(sql, { max: 2 })
    await expect(createLink(sql, { max: 2 })).rejects.toMatchObject({ code: 'P0001' })

    // Expiring a live link frees exactly one slot again.
    await sql`
      UPDATE public.public_links
         SET expires_at = now() - interval '1 minute'
       WHERE workspace_id = ${WS_A}::uuid
         AND revoked_at IS NULL
    `
    await expect(createLink(sql, { max: 3 })).resolves.toBeTruthy()
  })

  it('NULL means unlimited', async () => {
    for (let index = 0; index < 30; index++) {
      await createLink(sql, { max: null, hash: `unlimited-${index}` })
    }
    expect(await liveCount(sql, WS_A)).toBe(30)
  })

  it('anon and authenticated cannot execute it; service_role can', async () => {
    const rows = await sql<
      Array<{ anon_ok: boolean; authenticated_ok: boolean; service_ok: boolean }>
    >`
      SELECT has_function_privilege('anon', ${FUNCTION_SIGNATURE}, 'EXECUTE') AS anon_ok,
             has_function_privilege('authenticated', ${FUNCTION_SIGNATURE}, 'EXECUTE') AS authenticated_ok,
             has_function_privilege('service_role', ${FUNCTION_SIGNATURE}, 'EXECUTE') AS service_ok
    `
    expect(rows[0]).toEqual({ anon_ok: false, authenticated_ok: false, service_ok: true })

    for (const role of ['anon', 'authenticated']) {
      await expect(
        sql.begin(async (tx) => {
          await tx.unsafe(`SET LOCAL ROLE ${role}`)
          await tx.unsafe(
            `SELECT * FROM public.create_public_link_within_limit(
               gen_random_uuid(), gen_random_uuid(), 'showcase', gen_random_uuid(),
               'denied-${role}', NULL::timestamptz, 'link', NULL::uuid, 1::integer)`,
          )
        }),
      ).rejects.toThrow(/permission denied/i)
    }
  })

  it('VERIFY-plan-limits-atomicity-01.sql answers every row ok', async () => {
    const rows = await sql.unsafe<Array<{ check_name: string; ok: boolean }>>(
      read('VERIFY-plan-limits-atomicity-01.sql'),
    )
    expect(rows.length).toBeGreaterThanOrEqual(4)
    for (const row of rows) expect(row, row.check_name).toMatchObject({ ok: true })
  })
})
