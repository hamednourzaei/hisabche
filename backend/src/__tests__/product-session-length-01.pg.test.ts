// docs/product-session-length-01-migration.sql, run for real — twice.
// A service's usual length; NULL for every existing product; range enforced.

import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-sessionlen-')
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
    CREATE TABLE public.products (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_id uuid NOT NULL,
      name text NOT NULL,
      offering_type text NOT NULL DEFAULT 'goods'
    );
    INSERT INTO public.products (workspace_id, name, offering_type)
    VALUES (gen_random_uuid(), 'existing class', 'service');
  `)
  await sql.unsafe(read('product-session-length-01-migration.sql'))
  await sql.unsafe(read('product-session-length-01-migration.sql'))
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

describe('product-session-length-01', () => {
  it('an existing service is not given a length it never had', async () => {
    const [row] =
      await sql`SELECT session_duration_min FROM public.products WHERE name = 'existing class'`
    expect(row?.session_duration_min).toBeNull()
  })

  it('accepts 5–1440 minutes and refuses anything outside (23514)', async () => {
    const set = (minutes: number) => () =>
      sql`UPDATE public.products SET session_duration_min = ${minutes} WHERE name = 'existing class'`
    expect(await code(set(60))).toBeNull()
    expect(await code(set(5))).toBeNull()
    expect(await code(set(1440))).toBeNull()
    expect(await code(set(4))).toBe('23514')
    expect(await code(set(1441))).toBe('23514')
  })

  it('the VERIFY queries say ok', async () => {
    const blocks = read('VERIFY-product-session-length-01.sql')
      .split(/;\s*\n/)
      .filter((block) => /SELECT/i.test(block))
    const [first] = await sql.unsafe(blocks[0] ?? '')
    expect(first).toEqual({ column_exists: true, range_check_exists: true })
  })
})
