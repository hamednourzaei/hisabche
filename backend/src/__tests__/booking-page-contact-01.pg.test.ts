// docs/booking-page-contact-01-migration.sql, run for real — twice.
// Opt-in contact columns; the database itself refuses a malformed value.

import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-bpcontact-')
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
    CREATE TABLE public.booking_pages (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_id uuid NOT NULL,
      slug text NOT NULL
    );
    INSERT INTO public.booking_pages (workspace_id, slug) VALUES (gen_random_uuid(), 'existing');
  `)
  await sql.unsafe(read('booking-page-contact-01-migration.sql'))
  await sql.unsafe(read('booking-page-contact-01-migration.sql'))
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

describe('booking-page-contact-01', () => {
  it('an existing page shows no contact until its owner opts in', async () => {
    const [row] = await sql`
      SELECT contact_whatsapp, contact_telegram FROM public.booking_pages WHERE slug = 'existing'`
    expect(row).toEqual({ contact_whatsapp: null, contact_telegram: null })
  })

  it('accepts normalised values and refuses malformed ones (23514)', async () => {
    expect(
      await code(
        () => sql`UPDATE public.booking_pages SET contact_whatsapp = '93700123456',
                   contact_telegram = 'amin_teacher' WHERE slug = 'existing'`,
      ),
    ).toBeNull()
    expect(
      await code(
        () =>
          sql`UPDATE public.booking_pages SET contact_whatsapp = '+93 700' WHERE slug = 'existing'`,
      ),
    ).toBe('23514')
    expect(
      await code(
        () => sql`UPDATE public.booking_pages SET contact_telegram = '@x' WHERE slug = 'existing'`,
      ),
    ).toBe('23514')
  })

  it('the VERIFY queries say ok', async () => {
    const blocks = read('VERIFY-booking-page-contact-01.sql')
      .split(/;\s*\n/)
      .filter((block) => /SELECT/i.test(block))
    const [first] = await sql.unsafe(blocks[0] ?? '')
    expect(first).toEqual({
      whatsapp_column: true,
      telegram_column: true,
      whatsapp_check: true,
      telegram_check: true,
    })
  })
})
