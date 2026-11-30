// ============================================
// docs/restaurant-tables-01-migration.sql — TWICE on a real Postgres, then the
// rules: one open session per table (two waiters, one seat); the caller's key
// makes a retry the same seating; the kitchen only moves forward; closing frees
// the table; and another workspace's table or session does not exist here.
//
// A session never posts money or stock — the shared sales-order flow owns the
// invoice. Nothing below asserts a total, because nothing here computes one.
// ============================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { engine, openRealDatabase, SKIP_REASON, type RealDatabase } from './helpers/real-postgres'

const DOCS = join(__dirname, '..', '..', '..', 'docs')
const migration = readFileSync(join(DOCS, 'restaurant-tables-01-migration.sql'), 'utf8')

const SHOP = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const ACTOR = '66666666-6666-4666-8666-666666666666'
const OTHER_ACTOR = '77777777-7777-4777-8777-777777777777'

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

const createTable = (workspace = SHOP, name = 'میز ۱', seats = 4, area: string | null = 'سالن') =>
  open().runner.query(
    `SELECT public.restaurant_table_create('${workspace}'::uuid, '${ACTOR}'::uuid,
       $n$${name}$n$, $a$${area ?? ''}$a$, ${seats}) AS result`,
  )

const seat = (workspace = SHOP, tableId: string, guests = 2, requestId: string | null = null) =>
  open().runner.query(
    `SELECT public.table_session_open('${workspace}'::uuid, '${ACTOR}'::uuid,
       '${tableId}'::uuid, ${guests}, ${requestId === null ? 'NULL' : `'${requestId}'`}) AS result`,
  )

const advance = (sessionId: string, stage: string, workspace = SHOP) =>
  open().runner.query(
    `SELECT public.table_session_advance('${workspace}'::uuid, '${ACTOR}'::uuid,
       '${sessionId}'::uuid, '${stage}') AS result`,
  )

const close = (sessionId: string, workspace = SHOP) =>
  open().runner.query(
    `SELECT public.table_session_close('${workspace}'::uuid, '${OTHER_ACTOR}'::uuid,
       '${sessionId}'::uuid) AS result`,
  )

const sessionIdOf = (row: { result?: unknown } | undefined) =>
  String((row?.result as Record<string, unknown> | undefined)?.session_id ?? '')

const countSessions = async (where = 'true') =>
  Number(
    (
      await open().runner.query(
        `SELECT count(*)::int AS n FROM public.table_sessions WHERE ${where}`,
      )
    )[0]?.n,
  )

let tableId: string

describe.skipIf(engine === null)(
  `restaurant-tables-01${engine === null ? ` — ${SKIP_REASON}` : ''}`,
  () => {
    beforeAll(async () => {
      db = await openRealDatabase()
      // Twice: a migration that is not re-runnable is one nobody dares re-run.
      await open().runner.exec(migration)
      await open().runner.exec(migration)
    })

    afterAll(async () => {
      await db?.close()
      db = null
    })

    beforeEach(async () => {
      await open().runner.exec(`
        DELETE FROM public.table_sessions;
        DELETE FROM public.restaurant_tables;
      `)
      const [row] = await createTable()
      tableId = String((row?.result as Record<string, unknown> | undefined)?.table_id ?? '')
    })

    it('creates a table, and refuses a second one with the same name', async () => {
      expect(tableId).toMatch(/^[0-9a-f-]{36}$/)
      expect(await refusal(() => createTable(SHOP, 'میز ۱'))).toContain('TABLE_NAME_TAKEN')
      // Case and stray spaces are the same table on the floor.
      expect(await refusal(() => createTable(SHOP, '  میز ۱  '))).toContain('TABLE_NAME_TAKEN')
    })

    it('refuses a table with no name or impossible seats', async () => {
      expect(await refusal(() => createTable(SHOP, '   '))).toContain('TABLE_NAME_REQUIRED')
      expect(await refusal(() => createTable(SHOP, 'میز ۲', 0))).toContain('TABLE_SEATS_INVALID')
      expect(await refusal(() => createTable(SHOP, 'میز ۲', 201))).toContain('TABLE_SEATS_INVALID')
    })

    it('seats a table once: the second waiter is told the table is occupied', async () => {
      const first = await seat(SHOP, tableId, 2)
      expect(sessionIdOf(first[0])).toMatch(/^[0-9a-f-]{36}$/)
      expect(await refusal(() => seat(SHOP, tableId, 3))).toContain('TABLE_OCCUPIED')
      expect(await countSessions()).toBe(1)
    })

    it('a retry with the same key is the same seating, not a second one', async () => {
      const first = await seat(SHOP, tableId, 2, 'seat-key-1')
      const again = await seat(SHOP, tableId, 2, 'seat-key-1')
      expect(sessionIdOf(again[0])).toBe(sessionIdOf(first[0]))
      expect((again[0]?.result as Record<string, unknown>).status).toBe('already_open')
      expect(await countSessions()).toBe(1)
    })

    it('the kitchen only moves forward: seated → ordered → served', async () => {
      const session = sessionIdOf((await seat(SHOP, tableId))[0])
      expect(
        ((await advance(session, 'ordered'))[0]?.result as Record<string, unknown>).stage,
      ).toBe('ordered')
      expect(((await advance(session, 'served'))[0]?.result as Record<string, unknown>).stage).toBe(
        'served',
      )
      expect(await refusal(() => advance(session, 'ordered'))).toContain('TABLE_STAGE_INVALID')
      expect(await refusal(() => advance(session, 'seated'))).toContain('TABLE_STAGE_INVALID')
    })

    it('closing frees the table, and closing twice is the same state', async () => {
      const session = sessionIdOf((await seat(SHOP, tableId))[0])
      expect(((await close(session))[0]?.result as Record<string, unknown>).status).toBe('closed')
      expect(((await close(session))[0]?.result as Record<string, unknown>).status).toBe(
        'already_closed',
      )
      // The table is free again.
      expect(sessionIdOf((await seat(SHOP, tableId))[0])).not.toBe(session)
      expect(await countSessions('closed_at IS NULL')).toBe(1)
    })

    it('a closed session cannot advance', async () => {
      const session = sessionIdOf((await seat(SHOP, tableId))[0])
      await close(session)
      expect(await refusal(() => advance(session, 'served'))).toContain('TABLE_SESSION_CLOSED')
    })

    it('another workspace sees neither the table nor the session', async () => {
      expect(await refusal(() => seat(OTHER, tableId))).toContain('TABLE_NOT_FOUND')

      const session = sessionIdOf((await seat(SHOP, tableId))[0])
      expect(await refusal(() => close(session, OTHER))).toContain('TABLE_SESSION_NOT_FOUND')
      expect(await refusal(() => advance(session, 'served', OTHER))).toContain(
        'TABLE_SESSION_NOT_FOUND',
      )
    })

    it('a retired table takes no new guests', async () => {
      await open().runner.query(
        `UPDATE public.restaurant_tables SET is_active = false WHERE id = '${tableId}'::uuid`,
      )
      expect(await refusal(() => seat(SHOP, tableId))).toContain('TABLE_NOT_FOUND')
    })

    it('refuses an impossible guest count', async () => {
      expect(await refusal(() => seat(SHOP, tableId, 0))).toContain('TABLE_GUESTS_INVALID')
      expect(await refusal(() => seat(SHOP, tableId, 201))).toContain('TABLE_GUESTS_INVALID')
    })
  },
)
