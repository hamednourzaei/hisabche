// docs/translation-projects-01-migration.sql, run for real — twice.
// Languages on a project; a delivery link counts a download only while alive.

import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { freePortSync } from './helpers/free-port'
import { pgTempDir } from './helpers/pg-temp-dir'

const PORT = freePortSync()
const dir = pgTempDir('hisabche-pg-translation-')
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
    CREATE TABLE public.workspace_members (
      workspace_id uuid, user_id uuid, has_access boolean, suspended_at timestamptz
    );
    CREATE TABLE public.projects (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_id uuid NOT NULL,
      name text NOT NULL,
      end_date date
    );
    INSERT INTO public.projects (workspace_id, name) VALUES ('${WS}', 'existing');
  `)
  await sql.unsafe(read('translation-projects-01-migration.sql'))
  await sql.unsafe(read('translation-projects-01-migration.sql'))
}, 120_000)

afterAll(async () => {
  await sql?.end()
  await pg.stop()
  rmSync(dir, { recursive: true, force: true })
})

const refusal = async (run: () => PromiseLike<unknown>) => {
  try {
    await run()
    return null
  } catch (error) {
    return (error as { message?: string }).message ?? 'unknown'
  }
}

describe('translation-projects-01', () => {
  it('an existing project keeps NULL languages; codes are checked', async () => {
    const [row] = await sql<
      [{ source_language: string | null }]
    >`SELECT source_language FROM public.projects`
    expect(row.source_language).toBeNull()
    expect(
      await refusal(
        () => sql`UPDATE public.projects SET source_language = 'fa', target_language = 'en-US'`,
      ),
    ).toBeNull()
    expect(
      await refusal(() => sql`UPDATE public.projects SET target_language = 'English; DROP'`),
    ).toContain('projects_languages_check')
  })

  it('a live link counts downloads; an expired or unknown one answers NULL', async () => {
    const [project] = await sql<[{ id: string }]>`SELECT id FROM public.projects LIMIT 1`
    await sql`INSERT INTO public.project_deliveries
      (workspace_id, project_id, file_path, file_name, mime_type, size_bytes, download_token_hash, link_expires_at)
      VALUES
      (${WS}, ${project.id}, 'p/live.pdf', 'final.pdf', 'application/pdf', 100, 'live-hash', now() + interval '1 day'),
      (${WS}, ${project.id}, 'p/old.pdf', 'old.pdf', 'application/pdf', 100, 'old-hash', now() - interval '1 day')`
    const [live] = await sql<
      [{ r: { file_path: string } | null }]
    >`SELECT public.claim_project_delivery_download('live-hash') AS r`
    expect(live.r?.file_path).toBe('p/live.pdf')
    const [old] = await sql<
      [{ r: unknown }]
    >`SELECT public.claim_project_delivery_download('old-hash') AS r`
    expect(old.r).toBeNull()
    const [none] = await sql<
      [{ r: unknown }]
    >`SELECT public.claim_project_delivery_download('nope') AS r`
    expect(none.r).toBeNull()
    const [count] = await sql<
      [{ download_count: number }]
    >`SELECT download_count FROM public.project_deliveries WHERE download_token_hash = 'live-hash'`
    expect(count.download_count).toBe(1)
  })

  it('a file over 5 MB or a duplicate token is refused', async () => {
    const [project] = await sql<[{ id: string }]>`SELECT id FROM public.projects LIMIT 1`
    expect(
      await refusal(
        () => sql`INSERT INTO public.project_deliveries
        (workspace_id, project_id, file_path, file_name, mime_type, size_bytes, download_token_hash, link_expires_at)
        VALUES (${WS}, ${project.id}, 'x', 'x.pdf', 'application/pdf', 6000000, 'big', now())`,
      ),
    ).toContain('size_bytes')
    expect(
      await refusal(
        () => sql`INSERT INTO public.project_deliveries
        (workspace_id, project_id, file_path, file_name, mime_type, size_bytes, download_token_hash, link_expires_at)
        VALUES (${WS}, ${project.id}, 'x', 'x.pdf', 'application/pdf', 10, 'live-hash', now())`,
      ),
    ).toContain('project_deliveries_token_unique')
  })

  it('VERIFY (plain-Postgres part) says PASS on every row', async () => {
    const first = read('VERIFY-translation-projects-01.sql').split('-- Supabase only')[0] ?? ''
    const rows = await sql.unsafe(first)
    for (const row of rows) expect(row.status, String(row.item)).toBe('PASS')
  })
})
