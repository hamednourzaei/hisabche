// docs/class-sessions-01-migration.sql, run for real — twice.
// A weekly group series lands whole or not at all; each student is a participant once.

import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-classes-')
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
const SERVICE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const ALI = '11111111-1111-4111-8111-111111111111'
const SARA = '22222222-2222-4222-8222-222222222222'
const STRANGER = '33333333-3333-4333-8333-333333333333'

let sql: ReturnType<typeof postgres>

beforeAll(async () => {
  await pg.initialise()
  await pg.start()
  sql = postgres({ host: 'localhost', port: PORT, user: 'postgres', password: 'test', max: 1 })
  await sql.unsafe(`
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
    CREATE TABLE public.workspace_members (
      workspace_id uuid, user_id uuid, has_access boolean, suspended_at timestamptz
    );
    CREATE TABLE public.customers (id uuid PRIMARY KEY, workspace_id uuid NOT NULL, full_name text);
    INSERT INTO public.customers VALUES
      ('${ALI}', '${WS}', 'Ali'), ('${SARA}', '${WS}', 'Sara'), ('${STRANGER}', '${OTHER_WS}', 'X');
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
    INSERT INTO public.appointments (workspace_id, customer_id, service_product_id, start_time, end_time)
    VALUES ('${WS}', '${ALI}', '${SERVICE}', now(), now() + interval '1 hour');
  `)
  await sql.unsafe(read('class-sessions-01-migration.sql'))
  await sql.unsafe(read('class-sessions-02-migration.sql'))
  await sql.unsafe(read('class-sessions-02-migration.sql'))
}, 120_000)

afterAll(async () => {
  await sql?.end()
  await pg.stop()
  rmSync(dir, { recursive: true, force: true })
})

const weekly = (weeks: number) =>
  JSON.stringify(
    Array.from({ length: weeks }, (_, i) => ({
      start: new Date(Date.UTC(2027, 0, 4 + 7 * i, 10)).toISOString(),
      end: new Date(Date.UTC(2027, 0, 4 + 7 * i, 11)).toISOString(),
    })),
  )

const call = (
  students: string[],
  kind: string,
  windows: string,
  capacity: number | null = null,
  ws = WS,
) =>
  sql<[{ r: unknown }]>`SELECT public.create_class_sessions(
    ${ws}::uuid, ${students}::uuid[], ${SERVICE}::uuid, NULL::uuid, ${kind},
    'https://meet.example/abc', ${capacity}::int, NULL, ${windows}::text::jsonb) AS r`

const refusal = async (run: () => PromiseLike<unknown>) => {
  try {
    await run()
    return null
  } catch (error) {
    return (error as { message?: string }).message ?? 'unknown'
  }
}

describe('class-sessions-01', () => {
  it('an existing booking keeps NULL class fields and no participants', async () => {
    const [row] =
      await sql`SELECT class_kind, meeting_url, recurrence_group_id FROM public.appointments LIMIT 1`
    expect(row).toEqual({ class_kind: null, meeting_url: null, recurrence_group_id: null })
    const [{ n }] = await sql<
      [{ n: number }]
    >`SELECT count(*)::int AS n FROM public.appointment_participants`
    expect(n).toBe(0)
  })

  it('a 4-week group series writes 4 sessions x 2 students under one series id', async () => {
    const [{ r }] = await call([ALI, SARA, SARA], 'group', weekly(4), 10)
    const result = r as { recurrence_group_id: string; appointment_ids: string[] }
    expect(result.appointment_ids).toHaveLength(4)
    expect(result.recurrence_group_id).toMatch(/^[0-9a-f-]{36}$/)
    const [{ n }] = await sql<
      [{ n: number }]
    >`SELECT count(*)::int AS n FROM public.appointment_participants
      WHERE appointment_id = ANY(${result.appointment_ids}::uuid[])`
    expect(n).toBe(8)
    const rows =
      await sql`SELECT DISTINCT class_kind, meeting_url, capacity FROM public.appointments
      WHERE recurrence_group_id = ${result.recurrence_group_id}::uuid`
    expect(rows).toEqual([
      { class_kind: 'group', meeting_url: 'https://meet.example/abc', capacity: 10 },
    ])
  })

  it('a single session has no series id', async () => {
    const [{ r }] = await call([ALI], 'private', weekly(1))
    expect((r as { recurrence_group_id: string | null }).recurrence_group_id).toBeNull()
  })

  it('refuses, writing nothing: private with two, over capacity, another workspace’s student, bad window', async () => {
    const [{ before }] = await sql<
      [{ before: number }]
    >`SELECT count(*)::int AS before FROM public.appointments`
    expect(await refusal(() => call([ALI, SARA], 'private', weekly(2)))).toContain(
      'CLASS_PRIVATE_ONE_STUDENT',
    )
    expect(await refusal(() => call([ALI, SARA], 'group', weekly(2), 1))).toContain(
      'CLASS_OVER_CAPACITY',
    )
    expect(await refusal(() => call([ALI, STRANGER], 'group', weekly(2)))).toContain(
      'CLASS_CUSTOMER_NOT_FOUND',
    )
    expect(await refusal(() => call([ALI], 'group', weekly(53)))).toContain(
      'CLASS_TOO_MANY_SESSIONS',
    )
    const bad = JSON.stringify([
      { start: '2027-01-04T10:00:00Z', end: '2027-01-04T11:00:00Z' },
      { start: '2027-01-11T11:00:00Z', end: '2027-01-11T10:00:00Z' },
    ])
    expect(await refusal(() => call([ALI], 'group', bad))).toContain('CLASS_WINDOW_INVALID')
    const [{ after }] = await sql<
      [{ after: number }]
    >`SELECT count(*)::int AS after FROM public.appointments`
    expect(after).toBe(before)
  })

  it('constraints: a student once per session; link must be http(s); attendance values', async () => {
    const [appt] = await sql`SELECT id FROM public.appointments WHERE class_kind = 'group' LIMIT 1`
    expect(
      await refusal(
        () => sql`INSERT INTO public.appointment_participants (workspace_id, appointment_id, customer_id)
        VALUES (${WS}, ${appt!.id}, ${ALI})`,
      ),
    ).toContain('appointment_participants_once')
    expect(
      await refusal(
        () =>
          sql`UPDATE public.appointments SET meeting_url = 'javascript:alert(1)' WHERE id = ${appt!.id}`,
      ),
    ).toContain('appointments_meeting_url_check')
    expect(
      await refusal(
        () =>
          sql`UPDATE public.appointment_participants SET attendance = 'late' WHERE appointment_id = ${appt!.id}`,
      ),
    ).toContain('attendance')
  })

  it('VERIFY says PASS on every row', async () => {
    const rows = await sql.unsafe(read('VERIFY-class-sessions-01.sql'))
    for (const row of rows) expect(row.status, String(row.item)).toBe('PASS')
  })

  it('class-sessions-02: a series moves whole from a date on; a solo clash refuses all of it', async () => {
    const [{ r }] = await call([ALI], 'group', weekly(3))
    const group = (r as { recurrence_group_id: string }).recurrence_group_id
    const shift = (from: string, minutes: number, allow = false) =>
      sql<
        [{ n: number }]
      >`SELECT public.shift_class_series(${WS}::uuid, ${group}::uuid, ${from}::timestamptz, ${minutes}, ${allow}) AS n`
    // From the second week on, one hour later: two sessions move, the first stays.
    const [{ n }] = await shift('2027-01-10T00:00:00Z', 60)
    expect(n).toBe(2)
    const hours = await sql<
      Array<{ h: number }>
    >`SELECT extract(hour FROM start_time AT TIME ZONE 'UTC')::int AS h
      FROM public.appointments WHERE recurrence_group_id = ${group}::uuid ORDER BY start_time`
    expect(hours.map((x) => x.h)).toEqual([10, 11, 11])
    // A solo booking at the target hour: the whole move is refused, nothing moves.
    await sql`INSERT INTO public.appointments (workspace_id, customer_id, service_product_id, start_time, end_time)
      VALUES (${WS}, ${SARA}, ${SERVICE}, '2027-01-11T12:00:00Z', '2027-01-11T13:00:00Z')`
    expect(await refusal(() => shift('2027-01-10T00:00:00Z', 60))).toContain('SCHEDULE_OVERLAP')
    const again = await sql<
      Array<{ h: number }>
    >`SELECT extract(hour FROM start_time AT TIME ZONE 'UTC')::int AS h
      FROM public.appointments WHERE recurrence_group_id = ${group}::uuid ORDER BY start_time`
    expect(again.map((x) => x.h)).toEqual([10, 11, 11])
    expect(await refusal(() => shift('2027-01-10T00:00:00Z', 0))).toContain('CLASS_SHIFT_INVALID')
  })
})
