// docs/appointments-sync-02-migration.sql, run for real — twice, after class-sessions-01 and
// appointments-sync-01. A student's attendance mark is versioned and logged for the pull.

import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-apptsync2-')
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
let sql: ReturnType<typeof postgres>
const WS = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

beforeAll(async () => {
  await pg.initialise()
  await pg.start()
  sql = postgres({ host: 'localhost', port: PORT, user: 'postgres', password: 'test', max: 1 })
  await sql.unsafe(`
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
    CREATE TABLE public.workspace_members (workspace_id uuid, user_id uuid, has_access boolean, suspended_at timestamptz);
    CREATE TABLE public.customers (id uuid PRIMARY KEY, workspace_id uuid NOT NULL);
    CREATE TABLE public.sync_change_log (
      id bigserial PRIMARY KEY, workspace_id uuid, entity_type text, entity_id uuid,
      operation text, entity_version bigint, origin_device text
    );
    CREATE TABLE public.appointments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL,
      customer_id uuid NOT NULL, staff_employee_id uuid, service_product_id uuid NOT NULL,
      start_time timestamptz NOT NULL, end_time timestamptz NOT NULL,
      status text NOT NULL DEFAULT 'scheduled', invoice_id uuid, notes text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `)
  for (const file of [
    'class-sessions-01-migration.sql',
    'appointments-sync-01-migration.sql',
    'appointments-sync-02-migration.sql',
    'appointments-sync-02-migration.sql',
  ]) {
    await sql.unsafe(read(file))
  }
}, 120_000)

afterAll(async () => {
  await sql?.end()
  await pg.stop()
  rmSync(dir, { recursive: true, force: true })
})

describe('appointments-sync-02', () => {
  it('a participant row is logged on insert and its version moves on an attendance mark', async () => {
    const [appt] = await sql<[{ id: string }]>`
      INSERT INTO public.appointments (workspace_id, customer_id, service_product_id, start_time, end_time)
      VALUES (${WS}, gen_random_uuid(), gen_random_uuid(), now(), now() + interval '1 hour') RETURNING id`
    const [p] = await sql<[{ id: string }]>`
      INSERT INTO public.appointment_participants (workspace_id, appointment_id, customer_id)
      VALUES (${WS}, ${appt.id}, gen_random_uuid()) RETURNING id`
    await sql`UPDATE public.appointment_participants SET attendance = 'present' WHERE id = ${p.id}`
    const [row] = await sql<
      [{ version: number }]
    >`SELECT version FROM public.appointment_participants WHERE id = ${p.id}`
    expect(Number(row.version)).toBe(2)
    const log = await sql<Array<{ operation: string }>>`
      SELECT operation FROM public.sync_change_log WHERE entity_type = 'appointment_participants' AND entity_id = ${p.id} ORDER BY id`
    expect(log.map((l) => l.operation)).toEqual(['create', 'update'])
  })

  it('VERIFY says PASS on every row', async () => {
    const rows = await sql.unsafe(read('VERIFY-appointments-sync-02.sql'))
    for (const r of rows) expect(r.status, String(r.item)).toBe('PASS')
  })
})
