// ============================================
// backend/src/__tests__/helpers/pg-supabase-roles.ts
//
// The three roles every migration may name (`anon`, `authenticated`, `service_role`)
// exist on Supabase but not on a fresh PostgreSQL cluster. Several migrations create
// policies `TO authenticated` or run `REVOKE … FROM PUBLIC, anon, authenticated`, so a
// bare embedded/external cluster fails with `role "anon" does not exist` before the
// test reaches an assertion.
//
// Every Postgres bootstrap therefore creates them first, idempotently, with the
// attributes Supabase gives them: `service_role` bypasses RLS (the backend connects
// with it); `anon`/`authenticated` do not.
//
// Roles are cluster-global, so running this once per cluster is enough; it is safe to
// run again for every isolated database a test creates.
// ============================================

import type { Sql } from 'postgres'

export const SUPABASE_TEST_ROLES_SQL = `
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
  END IF;
END $$;
`

export async function ensureSupabaseRoles(sql: Sql): Promise<void> {
  await sql.unsafe(SUPABASE_TEST_ROLES_SQL)
}
