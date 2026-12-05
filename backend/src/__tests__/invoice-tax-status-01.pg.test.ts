// docs/invoice-tax-status-01-migration.sql, run for real — twice.
// Existing invoices read NULL; only failed/computed are accepted.

import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-taxstatus-')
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

beforeAll(async () => {
  await pg.initialise()
  await pg.start()
  sql = postgres({ host: 'localhost', port: PORT, user: 'postgres', password: 'test', max: 1 })
  await sql.unsafe(`
    CREATE TABLE public.invoices (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_id uuid NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    INSERT INTO public.invoices (workspace_id) VALUES (gen_random_uuid());
  `)
  await sql.unsafe(read('invoice-tax-status-01-migration.sql'))
  await sql.unsafe(read('invoice-tax-status-01-migration.sql'))
}, 120_000)

afterAll(async () => {
  await sql?.end()
  await pg.stop()
  rmSync(dir, { recursive: true, force: true })
})

const code = async (run: () => PromiseLike<unknown>) => {
  try {
    await run()
    return null
  } catch (error) {
    return (error as { code?: string }).code ?? 'unknown'
  }
}

describe('invoice-tax-status-01', () => {
  it('an existing invoice reads NULL; failed and computed are accepted; anything else is refused', async () => {
    const [row] = await sql<[{ tax_status: string | null }]>`SELECT tax_status FROM public.invoices`
    expect(row.tax_status).toBeNull()
    expect(await code(() => sql`UPDATE public.invoices SET tax_status = 'failed'`)).toBeNull()
    expect(await code(() => sql`UPDATE public.invoices SET tax_status = 'computed'`)).toBeNull()
    expect(await code(() => sql`UPDATE public.invoices SET tax_status = 'oops'`)).toBe('23514')
  })

  it('VERIFY says PASS on every row', async () => {
    const rows = await sql.unsafe(read('VERIFY-invoice-tax-status-01.sql'))
    for (const r of rows) expect(r.status, String(r.item)).toBe('PASS')
  })
})
