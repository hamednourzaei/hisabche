// ============================================
// docs/public-booking-customer-01-migration.sql, run for real — twice — and raced.
//
// A visitor's booking becomes a customer: linked when exactly one customer of
// the workspace has that phone, created when none does, and left alone when
// two do (a person chooses; nothing is guessed).
// ============================================

import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-pubcust-')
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

const WS = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const OTHER_WS = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const ACTOR = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'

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
    CREATE TABLE public.customers (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_id uuid,
      full_name text NOT NULL,
      phone text,
      email text,
      notes text,
      is_active boolean DEFAULT true,
      type text,
      user_id uuid,
      created_at timestamptz DEFAULT now()
    );
    CREATE TABLE public.appointments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_id uuid NOT NULL,
      customer_id uuid,
      customer_snapshot jsonb,
      start_time timestamptz NOT NULL DEFAULT now(),
      end_time timestamptz NOT NULL DEFAULT now() + interval '1 hour',
      status text NOT NULL DEFAULT 'pending'
    );
  `)
  // Twice: the file must be safe to re-run.
  await sql.unsafe(read('public-booking-customer-01-migration.sql'))
  await sql.unsafe(read('public-booking-customer-01-migration.sql'))
}, 120_000)

afterAll(async () => {
  await sql?.end()
  await second?.end()
  await pg.stop()
  rmSync(dir, { recursive: true, force: true })
})

beforeEach(async () => {
  await sql`DELETE FROM public.appointments`
  await sql`DELETE FROM public.customers`
})

const visitorBooking = async (name: string, phone: string, workspaceId = WS) => {
  const [row] = await sql`
    INSERT INTO public.appointments (workspace_id, customer_snapshot)
    VALUES (${workspaceId}, ${sql.json({ name, phone })})
    RETURNING id`
  return row!.id as string
}

const link = async (appointmentId: string, db = sql, workspaceId = WS) => {
  const [row] = await db`
    SELECT public.link_public_booking_customer(${workspaceId}, ${appointmentId}, ${ACTOR}) AS result`
  return row!.result as { outcome: string; customer_id?: string; candidates?: string[] }
}

describe('public-booking-customer-01', () => {
  it('a new visitor becomes a new customer of this workspace, with who acted', async () => {
    const id = await visitorBooking('شرکت الف', '0700 123 456')
    const result = await link(id)
    expect(result.outcome).toBe('created')
    const [customer] = await sql`SELECT * FROM public.customers WHERE id = ${result.customer_id!}`
    expect(customer).toMatchObject({ workspace_id: WS, full_name: 'شرکت الف', user_id: ACTOR })
    const [booking] = await sql`SELECT customer_id FROM public.appointments WHERE id = ${id}`
    expect(booking?.customer_id).toBe(result.customer_id)
  })

  it('a returning visitor is linked to the one customer with that phone (Persian digits folded)', async () => {
    const [known] = await sql`
      INSERT INTO public.customers (workspace_id, full_name, phone)
      VALUES (${WS}, 'امین', '0700123456') RETURNING id`
    const id = await visitorBooking('امین جان', '۰۷۰۰-۱۲۳-۴۵۶')
    const result = await link(id)
    expect(result).toMatchObject({ outcome: 'linked', customer_id: known!.id })
    const [counted] = await sql`SELECT count(*)::int AS count FROM public.customers`
    expect(counted?.count).toBe(1)
  })

  it('⚠️ two customers with that phone: nothing is guessed, nothing changes', async () => {
    await sql`
      INSERT INTO public.customers (workspace_id, full_name, phone)
      VALUES (${WS}, 'امین', '0700123456'), (${WS}, 'زهرا', '0700123456')`
    const id = await visitorBooking('امین', '0700123456')
    const result = await link(id)
    expect(result.outcome).toBe('ambiguous')
    expect(result.candidates).toHaveLength(2)
    const [booking] = await sql`SELECT customer_id FROM public.appointments WHERE id = ${id}`
    expect(booking?.customer_id).toBeNull()
  })

  it('another workspace’s customer with the same phone is never used', async () => {
    await sql`
      INSERT INTO public.customers (workspace_id, full_name, phone)
      VALUES (${OTHER_WS}, 'دیگری', '0700123456')`
    const id = await visitorBooking('امین', '0700123456')
    expect((await link(id)).outcome).toBe('created')
    // And a booking of this workspace cannot be linked from another one.
    expect((await link(id, sql, OTHER_WS)).outcome).toBe('not_found')
  })

  it('a merged-away customer is not a match', async () => {
    await sql`
      INSERT INTO public.customers (workspace_id, full_name, phone, merged_into_id)
      VALUES (${WS}, 'قدیمی', '0700123456', gen_random_uuid())`
    const id = await visitorBooking('امین', '0700123456')
    expect((await link(id)).outcome).toBe('created')
  })

  it('linking twice is a no-op; two calls at once create one customer', async () => {
    const id = await visitorBooking('ترجمه ب', '0799000111')
    const [a, b] = await Promise.all([link(id, sql), link(id, second)])
    const outcomes = [a.outcome, b.outcome].sort()
    expect(outcomes).toEqual(['already_linked', 'created'])
    const [counted] = await sql`SELECT count(*)::int AS count FROM public.customers`
    expect(counted?.count).toBe(1)
    expect((await link(id)).outcome).toBe('already_linked')
  })

  it('the VERIFY queries run and say the function is guarded', async () => {
    const blocks = read('VERIFY-public-booking-customer-01.sql')
      .split(/;\s*\n/)
      .filter((block) => /SELECT/i.test(block))
    const [first] = await sql.unsafe(blocks[0] ?? '')
    expect(first).toMatchObject({
      function_exists: true,
      security_definer: true,
      public_can_execute: false,
    })
    await sql.unsafe(blocks[1] ?? '')
  })
})
