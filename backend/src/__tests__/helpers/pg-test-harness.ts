import EmbeddedPostgres from 'embedded-postgres'
import postgres, { type Sql } from 'postgres'
import { freePortSync } from './free-port'
import { pgTempDir } from './pg-temp-dir'

export interface PgTestHandle {
  pg: EmbeddedPostgres
  sql: Sql
  port: number
}

export async function startPg(): Promise<PgTestHandle> {
  const port = freePortSync()
  const dir = pgTempDir('hisabche-pg-')
  const pg = new EmbeddedPostgres({
    databaseDir: dir,
    user: 'postgres',
    password: 'pw',
    port,
    persistent: false,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    createPostgresUser: process.getuid?.() === 0,
  })
  await pg.initialise()
  await pg.start()
  const sql = postgres(`postgres://postgres:pw@127.0.0.1:${port}/postgres`, {
    max: 1,
    onnotice: () => {},
  })
  await sql.unsafe(`
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE TABLE IF NOT EXISTS auth.users (
      id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb, created_at timestamptz DEFAULT now()
    );
    CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
    CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'service_role'::text $$;
    CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT '{}'::jsonb $$;
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
    END $$;
  `)
  return { pg, sql, port }
}

export async function stopPg(handle: PgTestHandle | undefined): Promise<void> {
  if (!handle) return
  try {
    await handle.sql.end({ timeout: 2 })
  } finally {
    await handle.pg.stop()
  }
}
