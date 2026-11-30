// ============================================
// docs/journal-line-currency-scale-01-migration.sql — TWICE on a real Postgres,
// then the rule it fixes: the journal FX check divides the foreign minor amount
// by the CURRENCY's ISO 4217 scale, not by a constant 100.
//
// Before the fix a 0-decimal line (AFN/IRT/IRR) was 100× too small and a
// 3-decimal line (IQD/metals) 10× too big, so `JOURNAL_LINE_FX_MISMATCH` fired on
// correct entries and stayed silent on wrong ones. The cases below are the ones a
// person actually posts: toman, dollar and dinar.
//
// Engine-agnostic on purpose: `openRealDatabase()` reports the engine and the
// exact `server_version` it opened (external disposable · embedded · PGlite) and
// never labels one as another. With no engine the file SKIPS with SKIP_REASON.
// ============================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { engine, openRealDatabase, SKIP_REASON, type RealDatabase } from './helpers/real-postgres'

const DOCS = join(__dirname, '..', '..', '..', 'docs')
const migration = readFileSync(join(DOCS, 'journal-line-currency-scale-01-migration.sql'), 'utf8')

const SHOP = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const ACTOR = '66666666-6666-4666-8666-666666666666'
const DEBIT_ACCOUNT = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1'
const CREDIT_ACCOUNT = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2'

let db: RealDatabase | null = null

/** The database opened in `beforeAll`; a missing one is a broken test, not a skip. */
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

/** Post a two-line entry: the book amount is debited and credited in the book currency. */
function post(bookAmount: number, line: Record<string, unknown> = {}) {
  const entry = { date: '2026-11-01', description: 'currency scale' }
  const lines = [
    { account_id: DEBIT_ACCOUNT, debit: bookAmount, credit: 0, ...line },
    { account_id: CREDIT_ACCOUNT, debit: 0, credit: bookAmount },
  ]
  return open().runner.query(
    `SELECT public.accounting_post_journal_entry(
       '${SHOP}'::uuid, '${ACTOR}'::uuid,
       $entry$${JSON.stringify(entry)}$entry$::jsonb,
       $lines$${JSON.stringify(lines)}$lines$::jsonb
     ) AS id`,
  )
}

const SETUP = `
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
END $$;

CREATE TABLE public.accounts (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  is_group boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  kind text NOT NULL DEFAULT 'standard',
  deleted_at timestamptz
);
CREATE TABLE public.journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  user_id uuid,
  date date NOT NULL,
  description text,
  reference text,
  status text,
  entry_number text,
  source_type text,
  source_id uuid,
  reversal_of uuid,
  posted_at timestamptz,
  posted_by uuid,
  branch_id uuid
);
CREATE TABLE public.journal_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  journal_id uuid NOT NULL,
  account_id uuid NOT NULL,
  debit numeric(18, 2),
  credit numeric(18, 2),
  user_id uuid,
  currency text,
  amount_currency_minor bigint,
  exchange_rate numeric(18, 8)
);
`

describe.skipIf(engine === null)(
  `journal-line-currency-scale-01${engine === null ? ` — ${SKIP_REASON}` : ''}`,
  () => {
    beforeAll(async () => {
      db = await openRealDatabase()
      await open().runner.exec(SETUP)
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
      DELETE FROM public.journal_lines;
      DELETE FROM public.journal_entries;
      DELETE FROM public.accounts;
    `)
      await open().runner.query(
        `INSERT INTO public.accounts (id, workspace_id) VALUES
           ('${DEBIT_ACCOUNT}'::uuid, '${SHOP}'::uuid),
           ('${CREDIT_ACCOUNT}'::uuid, '${SHOP}'::uuid)`,
      )
    })

    it('answers the ISO 4217 scale for every class of currency', async () => {
      const rows = await open().runner.query(
        `SELECT c AS currency, public.currency_minor_scale(c) AS scale
         FROM (VALUES ('AFN'),('IRT'),('IRR'),('PKR'),('JPY'),
                      ('USD'),('EUR'),('INR'),
                      ('IQD'),('XAU'),('xau')) AS t(c)`,
      )
      const scale = new Map(rows.map((row) => [String(row.currency), Number(row.scale)]))
      expect(scale.get('AFN')).toBe(1)
      expect(scale.get('IRT')).toBe(1)
      expect(scale.get('IRR')).toBe(1)
      expect(scale.get('PKR')).toBe(1)
      expect(scale.get('JPY')).toBe(1)
      expect(scale.get('USD')).toBe(100)
      expect(scale.get('EUR')).toBe(100)
      expect(scale.get('IQD')).toBe(1000)
      expect(scale.get('XAU')).toBe(1000)
      expect(scale.get('xau')).toBe(1000)
    })

    it('is not executable by the anon or authenticated role', async () => {
      const [row] = await open().runner.query(
        `SELECT
         has_function_privilege('anon', 'public.currency_minor_scale(text)', 'EXECUTE') AS anon_ok,
         has_function_privilege('authenticated', 'public.currency_minor_scale(text)', 'EXECUTE') AS auth_ok`,
      )
      expect(row?.anon_ok).toBe(false)
      expect(row?.auth_ok).toBe(false)
    })

    it('accepts a 0-decimal (toman) foreign line: 50,000 IRT × 0.06 = 3,000', async () => {
      const [row] = await post(3000, {
        currency: 'IRT',
        amount_currency_minor: 50_000,
        exchange_rate: 0.06,
      })
      expect(String(row?.id)).toMatch(/^[0-9a-f-]{36}$/)
    })

    it('accepts a 2-decimal (dollar) foreign line: 100.50 USD × 70 = 7,035', async () => {
      const [row] = await post(7035, {
        currency: 'USD',
        amount_currency_minor: 10_050,
        exchange_rate: 70,
      })
      expect(String(row?.id)).toMatch(/^[0-9a-f-]{36}$/)
    })

    it('accepts a 3-decimal (dinar) foreign line: 1.250 IQD × 7 = 8.75', async () => {
      const [row] = await post(8.75, {
        currency: 'IQD',
        amount_currency_minor: 1250,
        exchange_rate: 7,
      })
      expect(String(row?.id)).toMatch(/^[0-9a-f-]{36}$/)
    })

    it('still refuses a line whose foreign amount contradicts the book amount', async () => {
      const message = await refusal(() =>
        post(7035, { currency: 'USD', amount_currency_minor: 10_050, exchange_rate: 71 }),
      )
      expect(message).toContain('JOURNAL_LINE_FX_MISMATCH')
      const [count] = await open().runner.query(
        'SELECT COUNT(*)::int AS n FROM public.journal_entries',
      )
      expect(count?.n).toBe(0)
    })

    it('refuses a 0-decimal line whose rate is wrong too', async () => {
      const message = await refusal(() =>
        post(3000, { currency: 'IRT', amount_currency_minor: 50_000, exchange_rate: 0.07 }),
      )
      expect(message).toContain('JOURNAL_LINE_FX_MISMATCH')
    })

    it('refuses a foreign line with no minor amount or no rate', async () => {
      expect(
        await refusal(() =>
          post(3000, { currency: 'USD', amount_currency_minor: null, exchange_rate: 70 }),
        ),
      ).toContain('JOURNAL_LINE_FX_MISMATCH')
      expect(
        await refusal(() =>
          post(3000, { currency: 'USD', amount_currency_minor: 4200, exchange_rate: null }),
        ),
      ).toContain('JOURNAL_LINE_FX_MISMATCH')
    })

    it('keeps the balance rule unchanged', async () => {
      const lines = JSON.stringify([{ account_id: DEBIT_ACCOUNT, debit: 10, credit: 0 }])
      const unbalanced = await refusal(() =>
        open().runner.query(
          `SELECT public.accounting_post_journal_entry(
             '${SHOP}'::uuid, '${ACTOR}'::uuid,
             '{"date":"2026-11-01"}'::jsonb,
             $lines$${lines}$lines$::jsonb
           )`,
        ),
      )
      expect(unbalanced).toContain('JOURNAL_ENTRY_UNBALANCED')
    })

    it('writes the foreign fields onto the stored lines', async () => {
      await post(3000, { currency: 'IRT', amount_currency_minor: 50_000, exchange_rate: 0.06 })
      const [line] = await open().runner.query(
        `SELECT currency, amount_currency_minor, exchange_rate
         FROM public.journal_lines
        WHERE currency IS NOT NULL`,
      )
      expect(line?.currency).toBe('IRT')
      expect(Number(line?.amount_currency_minor)).toBe(50_000)
      expect(Number(line?.exchange_rate)).toBe(0.06)
    })
  },
)
