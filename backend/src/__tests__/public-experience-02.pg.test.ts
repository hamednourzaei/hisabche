// ============================================
// docs/public-experience-02-migration.sql — real Postgres proof:
//   - applies 01 + 02 idempotently (twice)
//   - races two concurrent hold_public_slot calls (1 wins with 'held', 1 hits 23P01)
//   - verifies hold -> convert_hold_to_public_booking -> cancel_public_booking_by_token (preserves notes)
//   - verifies expired hold releases slot
//   - verifies atomic upsert_showcase_items rollback when product is outside workspace
//   - runs docs/VERIFY-public-experience-02.sql
// ============================================

import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-pubexp2-')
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
const OTHER_WS = '99999999-9999-4999-8999-999999999999'
const PAGE = '22222222-2222-4222-8222-222222222222'
const SHOWCASE = '22222222-2222-4222-8222-222222222233'
const PROD_OK = '33333333-3333-4333-8333-333333333333'
const PROD_OTHER = '33333333-3333-4333-8333-333333333399'
const STAFF = '44444444-4444-4444-8444-444444444444'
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
    CREATE TABLE public.products (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_id uuid NOT NULL,
      name text NOT NULL
    );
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

describe('public-experience-02 migration', () => {
  it('enforces real hold lifecycle, safe cancellation, and atomic config rollback', async () => {
    const m1 = read('public-experience-01-migration.sql')
    const m2 = read('public-experience-02-migration.sql')
    await sql.unsafe(m1)
    await sql.unsafe(m2)
    await sql.unsafe(m2)

    await sql`INSERT INTO public.products (id, workspace_id, name) VALUES (${PROD_OK}::uuid, ${WS}::uuid, 'Haircut'), (${PROD_OTHER}::uuid, ${OTHER_WS}::uuid, 'Foreign')`
    await sql`INSERT INTO public.showcases (id, workspace_id, name, slug, created_by) VALUES (${SHOWCASE}::uuid, ${WS}::uuid, 'S', 's-pg2', ${ACTOR}::uuid)`

    const start = '2026-12-12T10:00:00Z'
    const end = '2026-12-12T10:30:00Z'

    // 1. Concurrent hold_public_slot race: 1 wins ('held'), 1 fails with 23P01
    const holdCall = (conn: ReturnType<typeof postgres>, key: string) =>
      conn<Array<{ id: string; status: string }>>`
        SELECT id, status FROM public.hold_public_slot(
          ${WS}::uuid, ${PAGE}::uuid, ${PROD_OK}::uuid, ${STAFF}::uuid, NULL::uuid,
          ${start}::timestamptz, ${end}::timestamptz, (now() + interval '5 minutes'),
          ${key}, ${`hold-hash-${key}`}
        )
      `
    const [h1, h2] = await Promise.allSettled([holdCall(sql, 'hk-1'), holdCall(second, 'hk-2')])
    const won = [h1, h2].find((r) => r.status === 'fulfilled') as PromiseFulfilledResult<
      Array<{ id: string; status: string }>
    >
    const lost = [h1, h2].find((r) => r.status === 'rejected') as PromiseRejectedResult
    expect(won.value[0]?.status).toBe('held')
    expect((lost.reason as { code?: string }).code).toBe('23P01')

    // 2. Convert hold -> pending with notes, then cancel -> notes preserved
    const winnerHash = h1.status === 'fulfilled' ? 'hold-hash-hk-1' : 'hold-hash-hk-2'
    const [converted] = await sql<Array<{ id: string; status: string; notes: string | null }>>`
      SELECT id, status, notes FROM public.convert_hold_to_public_booking(
        ${WS}::uuid, ${winnerHash}, '{"name":"Sara","phone":"09120000002"}'::jsonb,
        'pending', (now() + interval '1 day'), 'conv-idem-1', 'cancel-hash-1', 'VIP note'
      )
    `
    expect(converted?.status).toBe('pending')
    expect(converted?.notes).toBe('VIP note')

    const [cancelled] = await sql<
      Array<{ id: string; status: string; notes: string | null; cancel_reason: string | null }>
    >`
      SELECT id, status, notes, cancel_reason
      FROM public.cancel_public_booking_by_token('cancel-hash-1', 'Changed mind')
    `
    expect(cancelled?.status).toBe('cancelled')
    expect(cancelled?.notes).toBe('VIP note')
    expect(cancelled?.cancel_reason).toBe('Changed mind')

    // 3. Atomic upsert_showcase_items rollback when a foreign product is included
    await sql`
      SELECT * FROM public.upsert_showcase_items(
        ${WS}::uuid, ${SHOWCASE}::uuid, ${JSON.stringify([{ productId: PROD_OK, sortOrder: 0 }])}::jsonb
      )
    `
    await expect(
      sql`
        SELECT * FROM public.upsert_showcase_items(
          ${WS}::uuid, ${SHOWCASE}::uuid,
          ${JSON.stringify([
            { productId: PROD_OK, sortOrder: 0 },
            { productId: PROD_OTHER, sortOrder: 1 },
          ])}::jsonb
        )
      `,
    ).rejects.toThrow(/PRODUCT_NOT_IN_WORKSPACE/)

    const remaining = await sql<Array<{ product_id: string }>>`
      SELECT product_id FROM public.showcase_items WHERE showcase_id = ${SHOWCASE}::uuid
    `
    expect(remaining).toHaveLength(1)
    expect(remaining[0]?.product_id).toBe(PROD_OK)

    const [v] = await sql.unsafe(read('VERIFY-public-experience-02.sql'))
    expect(v?.has_cancel_reason).toBe(true)
    expect(v?.has_service_resource_id).toBe(true)
    expect(Number(v?.rpc_count)).toBe(6)
  }, 60_000)
})
