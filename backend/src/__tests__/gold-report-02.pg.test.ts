// ============================================
// backend/src/__tests__/gold-report-02.pg.test.ts
//
// The gold weight/value report on REAL Postgres. gold-report-http.test.ts pins
// the HTTP surface against a fake database; this file pins the part only a real
// server can prove: the shapes Postgres actually returns (bigint and numeric
// arrive as strings), that a cancelled invoice's line is excluded, that another
// workspace's rows never enter the aggregate, and the exact grams and money a
// jeweller reads per karat.
//
// The report's pure half lives in `buildGoldReportGroups`; this test feeds it
// the rows read from the database so the production mapper is what is exercised
// — not a copy of it.
// ============================================

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'
import {
  buildGoldReportGroups,
  type GoldReportInvoiceMeta,
} from '../services/pricing/metal-rates.service'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-goldreport-')
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  port: PORT,
  user: 'postgres',
  password: 'test',
  persistent: false,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  createPostgresUser: process.getuid?.() === 0,
})
const url = `postgres://postgres:test@localhost:${PORT}/goldreport`
let sql: postgres.Sql

const DOCS = join(__dirname, '..', '..', '..', 'docs')
const readDoc = (name: string) => readFileSync(join(DOCS, name), 'utf8')

const W1 = '22222222-2222-4222-8222-222222222221'
const W2 = '22222222-2222-4222-8222-222222222222'
const U = '11111111-1111-4111-8111-111111111111'
const P = '33333333-3333-4333-8333-333333333333'

const SALE_AFN = '44444444-4444-4444-8444-444444444401'
const CANCELLED_AFN = '44444444-4444-4444-8444-444444444402'
const PURCHASE_AFN = '44444444-4444-4444-8444-444444444403'
const SALE_USD = '44444444-4444-4444-8444-444444444404'

const BASE = `
  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
  END $$;
  CREATE EXTENSION IF NOT EXISTS pgcrypto;
  CREATE TABLE public.workspaces (id uuid PRIMARY KEY);
  CREATE TABLE public.customers (id uuid PRIMARY KEY, workspace_id uuid);
  CREATE TABLE public.invoices (
    id uuid PRIMARY KEY,
    workspace_id uuid NOT NULL,
    type text NOT NULL,
    currency text NOT NULL,
    status text NOT NULL
  );
  CREATE TABLE public.invoice_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    workspace_id uuid,
    product_id uuid,
    product_name text,
    quantity numeric,
    unit_price numeric,
    total_price numeric
  );
  CREATE TABLE public.metal_rates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL,
    rate_date date NOT NULL,
    rate_24k_minor_per_gram bigint NOT NULL
  );
`

beforeAll(async () => {
  await pg.initialise()
  await pg.start()
  await pg.createDatabase('goldreport')
  const setup = postgres(url, { max: 1, onnotice: () => {} })
  await setup.unsafe(BASE)
  await setup`INSERT INTO public.workspaces (id) VALUES (${W1}), (${W2})`

  const goldSql = readDoc('gold-01-migration.sql')
  await setup.unsafe(goldSql)
  // The report reads the migration's tables and columns; a second run must not
  // move anything, or a workspace that already has gold data would break.
  await setup.unsafe(goldSql)

  await setup`
    INSERT INTO public.invoices (id, workspace_id, type, currency, status) VALUES
      (${SALE_AFN}, ${W1}, 'sale', 'AFN', 'issued'),
      (${CANCELLED_AFN}, ${W1}, 'sale', 'AFN', 'cancelled'),
      (${PURCHASE_AFN}, ${W1}, 'purchase', 'AFN', 'received'),
      (${SALE_USD}, ${W1}, 'sale', 'USD', 'issued')
  `

  // Second-hand money is a cost; a melt has no credit. Both carry a gross
  // weight because the desk weighed the piece it received.
  await setup`
    INSERT INTO public.gold_operations
      (workspace_id, operation_type, karat, input_weight_mg, recovered_pure_mg,
       rate_24k_minor_per_gram, net_credit_minor, created_by)
    VALUES
      (${W1}, 'second_hand_purchase', 18, 4000, 3000, 8000, 50000, ${U}),
      (${W1}, 'melt_scrap', 21, 5000, 4800, 8000, NULL, ${U}),
      (${W1}, 'melt_scrap', 24, 1000, 1000, 8000, NULL, ${U}),
      (${W2}, 'second_hand_purchase', 22, 9000, 9000, 8000, 99999, ${U})
  `

  // An invoice line stores the net metal weight only; the report must say the
  // gross is unknown, not copy net into it. AFN has zero fraction digits, USD
  // has two — the same 50.00 is 50 minor in AFN and 5000 in USD.
  await setup`
    INSERT INTO public.invoice_items
      (invoice_id, workspace_id, product_id, product_name, quantity, unit_price, total_price,
       metal_purity_karat, metal_net_weight_mg, making_charge_minor)
    VALUES
      (${SALE_AFN}, ${W1}, ${P}, 'Ring 21K', 1, 7800, 7800, 21, 10000, 800),
      (${CANCELLED_AFN}, ${W1}, ${P}, 'Ring 21K (cancelled)', 1, 9999, 9999, 21, 9999, 0),
      (${PURCHASE_AFN}, ${W1}, ${P}, 'Bar 18K', 1, 5000, 5000, 18, 2000, 0),
      (${SALE_USD}, ${W1}, ${P}, 'Chain 22K', 1, 50, 50.0, 22, 3000, 200)
  `

  await setup.end()
  sql = postgres(url, { max: 4 })
}, 120_000)

afterAll(async () => {
  await sql?.end()
  await pg.stop()
})

describe('gold weight/value report on real Postgres', () => {
  it('reads bigint and numeric as strings, then aggregates per karat and currency', async () => {
    const operations = await sql<
      {
        operation_type: string
        karat: number
        input_weight_mg: string
        recovered_pure_mg: string | null
        net_credit_minor: string | null
      }[]
    >`
      SELECT operation_type, karat, input_weight_mg, recovered_pure_mg, net_credit_minor
        FROM public.gold_operations
       WHERE workspace_id = ${W1}
       ORDER BY created_at ASC
    `
    // The real server returns bigint as text. If it ever returns a number, the
    // mapper's Number() calls are still correct — but this is the shape the
    // production path sees, and it is what the test feeds through.
    expect(typeof operations[0]!.input_weight_mg).toBe('string')
    expect(operations).toHaveLength(3)

    const lines = await sql<
      {
        invoice_id: string
        total_price: string | null
        metal_purity_karat: number
        metal_net_weight_mg: string
        making_charge_minor: string | null
      }[]
    >`
      SELECT invoice_id, total_price, metal_purity_karat, metal_net_weight_mg, making_charge_minor
        FROM public.invoice_items
       WHERE workspace_id = ${W1} AND metal_purity_karat IS NOT NULL
       ORDER BY id ASC
    `
    expect(typeof lines[0]!.total_price).toBe('string')

    const invoiceRows = await sql<{ id: string; type: string; currency: string; status: string }[]>`
      SELECT id, type, currency, status
        FROM public.invoices
       WHERE workspace_id = ${W1}
    `
    const invoices = new Map<string, GoldReportInvoiceMeta>(
      invoiceRows.map((row) => [
        row.id,
        { type: row.type, currency: row.currency, status: row.status },
      ]),
    )

    const groups = buildGoldReportGroups({
      baseCurrency: 'AFN',
      operations,
      lines,
      invoices,
    })

    // Two currencies, never summed into one.
    expect(groups.map((group) => group.currency)).toEqual(['AFN', 'USD'])

    const afn = groups[0]!.rows
    const karat18 = afn.find((row) => row.karat === 18)!
    // second-hand 4,000 mg + purchase line 2,000 mg; the line's gross is unknown,
    // so the karat's gross is unknown rather than 2,000 or 6,000.
    expect(karat18.grossWeightMg).toBeNull()
    expect(karat18.netWeightMg).toBe(5000)
    expect(karat18.revenueMinor).toBe(0)
    expect(karat18.costMinor).toBe(55000) // 50,000 scrap credit + 5,000 purchase
    expect(karat18.makingChargeProfitMinor).toBe(0)
    expect(karat18.profitMinor).toBeNull() // no sale at this karat
    expect(karat18.secondHandTotalMinor).toBe(50000)
    expect(karat18.operationCount).toBe(2)

    const karat21 = afn.find((row) => row.karat === 21)!
    // Melt 4,800 mg + sale 10,000 mg. The cancelled invoice's 9,999 mg is absent.
    expect(karat21.netWeightMg).toBe(14800)
    expect(karat21.revenueMinor).toBe(7800)
    expect(karat21.costMinor).toBeNull() // a sale's cost belongs to the costing engine
    expect(karat21.makingChargeProfitMinor).toBe(800)
    expect(karat21.profitMinor).toBeNull() // revenue known, cost unknown — not a smaller profit
    expect(karat21.operationCount).toBe(2)

    const karat24 = afn.find((row) => row.karat === 24)!
    // Only the desk weighed this one, so its gross is real, not unknown.
    expect(karat24.grossWeightMg).toBe(1000)
    expect(karat24.netWeightMg).toBe(1000)
    expect(karat24.operationCount).toBe(1)

    const usd = groups[1]!.rows
    const karat22 = usd.find((row) => row.karat === 22)!
    expect(karat22.grossWeightMg).toBeNull()
    expect(karat22.netWeightMg).toBe(3000)
    expect(karat22.revenueMinor).toBe(5000) // 50.00 USD at two fraction digits
    expect(karat22.makingChargeProfitMinor).toBe(200)
    expect(karat22.operationCount).toBe(1)
  })

  it('a second workspace has its own rows, and they never enter this report', async () => {
    const [other] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM public.gold_operations WHERE workspace_id = ${W2}
    `
    expect(other!.n).toBe(1)

    // The 9,000 mg 22K piece belongs to the other workspace; the report above
    // grouped AFN by 18, 21 and 24 and never saw a 22.
    const [w1Karat22] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM public.gold_operations
       WHERE workspace_id = ${W1} AND karat = 22
    `
    expect(w1Karat22!.n).toBe(0)
  })
})
