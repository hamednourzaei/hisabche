// docs/appointments-sync-01-migration.sql, run for real — twice.
// A booking carries a version and every change lands in the sync change log.

import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-apptsync-')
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
    CREATE TABLE public.sync_change_log (
      id bigserial PRIMARY KEY, workspace_id uuid, entity_type text, entity_id uuid,
      operation text, entity_version bigint, origin_device text
    );
    CREATE TABLE public.appointments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL,
      customer_id uuid NOT NULL, service_product_id uuid NOT NULL,
      start_time timestamptz NOT NULL, end_time timestamptz NOT NULL,
      status text NOT NULL DEFAULT 'scheduled'
    );
  `)
  await sql.unsafe(read('appointments-sync-01-migration.sql'))
  await sql.unsafe(read('appointments-sync-01-migration.sql'))
}, 120_000)

afterAll(async () => {
  await sql?.end()
  await pg.stop()
  rmSync(dir, { recursive: true, force: true })
})

describe('appointments-sync-01', () => {
  it('insert, update and delete each log one change; update bumps the version', async () => {
    const [row] = await sql<[{ id: string; version: number }]>`
      INSERT INTO public.appointments (workspace_id, customer_id, service_product_id, start_time, end_time)
      VALUES (${WS}, gen_random_uuid(), gen_random_uuid(), now(), now() + interval '1 hour')
      RETURNING id, version`
    expect(Number(row.version)).toBe(1)
    await sql`UPDATE public.appointments SET status = 'completed' WHERE id = ${row.id}`
    const [after] = await sql<
      [{ version: number }]
    >`SELECT version FROM public.appointments WHERE id = ${row.id}`
    expect(Number(after.version)).toBe(2)
    await sql`DELETE FROM public.appointments WHERE id = ${row.id}`
    const log = await sql<
      Array<{ operation: string; entity_type: string; entity_version: number }>
    >`
      SELECT operation, entity_type, entity_version FROM public.sync_change_log WHERE entity_id = ${row.id} ORDER BY id`
    expect(log.map((l) => [l.entity_type, l.operation, Number(l.entity_version)])).toEqual([
      ['appointments', 'create', 1],
      ['appointments', 'update', 2],
      ['appointments', 'delete', 2],
    ])
  })

  it('VERIFY says PASS on every row', async () => {
    const rows = await sql.unsafe(read('VERIFY-appointments-sync-01.sql'))
    for (const r of rows) expect(r.status, String(r.item)).toBe('PASS')
  })
})
