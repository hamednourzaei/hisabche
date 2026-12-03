// ============================================
// docs/public-experience-01-migration.sql — real Postgres proof:
//   - runs the migration TWICE (idempotency)
//   - races two concurrent create_public_booking calls (1 wins, 1 hits 23P01)
//   - verifies idempotency_key replay returns the existing booking
//   - verifies declined & expired bookings release the slot
//   - runs docs/VERIFY-public-experience-01.sql
// ============================================

import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-pubexp-')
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

const WS = '11111111-1111-4111-8111-111111111111'
const PAGE = '22222222-2222-4222-8222-222222222222'
const SERVICE = '33333333-3333-4333-8333-333333333333'
const STAFF = '44444444-4444-4444-8444-444444444444'
const RESOURCE = '55555555-5555-4555-8555-555555555555'
const ACTOR = '66666666-6666-4666-8666-666666666666'

let sql: ReturnType<typeof postgres>
let second: ReturnType<typeof postgres>

beforeAll(async () => {
  await pg.initialise()
  await pg.start()
  const connect = () =>
    postgres({ host: 'localhost', port: PORT, user: 'postgres', password: 'test', max: 1 })
  sql = connect()
  second = connect()
  await sql.unsafe(`
    CREATE TABLE public.appointments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_id uuid NOT NULL,
      customer_id uuid NOT NULL,
      staff_employee_id uuid,
      service_product_id uuid NOT NULL,
      start_time timestamptz NOT NULL,
      end_time timestamptz NOT NULL,
      status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'confirmed', 'completed', 'cancelled', 'no_show')),
      invoice_id uuid,
      notes text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `)
}, 120_000)

afterAll(async () => {
  await sql?.end({ timeout: 2 })
  await second?.end({ timeout: 2 })
  await pg.stop()
  rmSync(dir, { recursive: true, force: true })
}, 30_000)

describe('public-experience-01 migration', () => {
  it('applies twice idempotently, prevents double-booking races, and releases declined/expired slots', async () => {
    const migration = read('public-experience-01-migration.sql')
    await sql.unsafe(migration)
    await sql.unsafe(migration)

    const start = '2026-12-10T10:00:00Z'
    const end = '2026-12-10T10:30:00Z'

    // Race two concurrent public bookings on the same staff + slot
    const call = (conn: ReturnType<typeof postgres>, key: string) =>
      conn<Array<{ id: string }>>`
        SELECT id, status FROM public.create_public_booking(
          ${WS}::uuid, ${PAGE}::uuid, ${SERVICE}::uuid, ${STAFF}::uuid, NULL::uuid,
          NULL::uuid, '{"name":"Ali","phone":"09120000001"}'::jsonb,
          ${start}::timestamptz, ${end}::timestamptz, 'pending',
          (now() + interval '10 minutes'), ${key}, ${`hash-${key}`}, NULL
        )
      `

    const [a, b] = await Promise.allSettled([call(sql, 'idem-1'), call(second, 'idem-2')])
    const fulfilled = [a, b].filter((r) => r.status === 'fulfilled')
    const rejected = [a, b].filter((r) => r.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    const err = (rejected[0] as PromiseRejectedResult).reason as { code?: string }
    expect(err.code).toBe('23P01')

    const winnerId = (fulfilled[0] as PromiseFulfilledResult<Array<{ id: string }>>).value[0]!.id

    // Idempotency replay returns the existing booking
    const winnerKey = a.status === 'fulfilled' ? 'idem-1' : 'idem-2'
    const replay = await call(sql, winnerKey)
    expect(replay[0]?.id).toBe(winnerId)

    // Declining releases the slot for a new booking
    const declined = await sql`
      SELECT id, status FROM public.decide_public_booking(
        ${WS}::uuid, ${winnerId}::uuid, ${ACTOR}::uuid, 'decline', 'Staff unavailable'
      )
    `
    expect(declined[0]?.status).toBe('declined')

    const rebooked = await sql`
      SELECT id, status FROM public.create_public_booking(
        ${WS}::uuid, ${PAGE}::uuid, ${SERVICE}::uuid, ${STAFF}::uuid, ${RESOURCE}::uuid,
        NULL::uuid, '{"name":"Sara","phone":"09120000002"}'::jsonb,
        ${start}::timestamptz, ${end}::timestamptz, 'confirmed',
        NULL, 'idem-3', 'hash-3', NULL
      )
    `
    expect(rebooked[0]?.status).toBe('confirmed')

    // Expired hold also releases the slot
    const holdStart = '2026-12-10T11:00:00Z'
    const holdEnd = '2026-12-10T11:30:00Z'
    await sql`
      SELECT id FROM public.create_public_booking(
        ${WS}::uuid, ${PAGE}::uuid, ${SERVICE}::uuid, ${STAFF}::uuid, NULL::uuid,
        NULL::uuid, '{"name":"Hold","phone":"09120000003"}'::jsonb,
        ${holdStart}::timestamptz, ${holdEnd}::timestamptz, 'pending',
        (now() - interval '1 minute'), 'idem-hold-expired', 'hash-hold', NULL
      )
    `
    const claimedAfterExpiry = await sql`
      SELECT id, status FROM public.create_public_booking(
        ${WS}::uuid, ${PAGE}::uuid, ${SERVICE}::uuid, ${STAFF}::uuid, NULL::uuid,
        NULL::uuid, '{"name":"Next","phone":"09120000004"}'::jsonb,
        ${holdStart}::timestamptz, ${holdEnd}::timestamptz, 'confirmed',
        NULL, 'idem-after-expiry', 'hash-after', NULL
      )
    `
    expect(claimedAfterExpiry[0]?.status).toBe('confirmed')

    // Run VERIFY queries
    const verifySql = read('VERIFY-public-experience-01.sql')
    const blocks = verifySql
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith('--'))
    for (const block of blocks) {
      const rows = await sql.unsafe(block)
      expect(rows.length).toBeGreaterThan(0)
    }
  }, 60_000)
})
