// Posting completeness (5 Dec 2026): the recovery tick, a replayed request and
// the «post to ledger» button may reach the same invoice. The DATABASE keeps it
// to one live journal entry per source document — journal_entries_source_key in
// docs/accounting-core-migration.sql — so whichever arrives second is refused
// (23505 → the service's «already_posted»), never booked twice.

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { startPg, stopPg, type PgTestHandle } from './helpers/pg-test-harness'

const WS = '11111111-1111-4111-8111-111111111111'
const ACTOR = '22222222-2222-4222-8222-222222222222'
const INVOICE = '33333333-3333-4333-8333-333333333333'

describe('one journal entry per invoice (PG)', () => {
  let pg: PgTestHandle

  beforeAll(async () => {
    pg = await startPg()
    const read = (name: string) => readFileSync(resolve(__dirname, '../../../docs', name), 'utf8')
    await pg.sql.unsafe(read('base-schema-migration.sql'))
    await pg.sql.unsafe(read('accounting-core-migration.sql'))
  }, 120_000)

  afterAll(async () => {
    await stopPg(pg)
  })

  const post = (entryNumber: string, status = 'posted') =>
    pg.sql`
      INSERT INTO public.journal_entries
        (workspace_id, user_id, date, description, reference, status, entry_number,
         source_type, source_id, posted_at, posted_by)
      VALUES
        (${WS}, ${ACTOR}, CURRENT_DATE, 'invoice', 'INV-1', ${status}, ${entryNumber},
         'invoice', ${INVOICE}, now(), ${ACTOR})`

  const codeOf = async (run: () => PromiseLike<unknown>) => {
    try {
      await run()
      return null
    } catch (error) {
      return (error as { code?: string }).code ?? 'unknown'
    }
  }

  it('the second poster of the same invoice is refused; one live entry remains', async () => {
    const results = await Promise.all([codeOf(() => post('JE-1')), codeOf(() => post('JE-2'))])
    expect(results.filter((r) => r === null)).toHaveLength(1)
    expect(results.filter((r) => r === '23505')).toHaveLength(1)
    const [row] = await pg.sql`
      SELECT count(*)::int AS count FROM public.journal_entries
       WHERE workspace_id = ${WS} AND source_type = 'invoice' AND source_id = ${INVOICE}
         AND status <> 'cancelled'`
    expect(row?.count).toBe(1)
  })

  it('a cancelled entry does not block the invoice being posted again', async () => {
    await pg.sql`
      UPDATE public.journal_entries SET status = 'cancelled'
       WHERE workspace_id = ${WS} AND source_id = ${INVOICE}`
    expect(await codeOf(() => post('JE-3'))).toBeNull()
  })
})
