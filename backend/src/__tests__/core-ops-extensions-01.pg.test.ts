import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { startPg, stopPg, type PgTestHandle } from './helpers/pg-test-harness'

describe('core-ops-extensions-01 migration (real Postgres)', () => {
  it('runs migration twice idempotently and enforces table constraints', async () => {
    let pg: PgTestHandle | undefined
    try {
      pg = await startPg()
      await pg.sql.unsafe(`
        CREATE SCHEMA IF NOT EXISTS auth;
        CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID AS $$ SELECT gen_random_uuid(); $$ LANGUAGE sql;
        CREATE TABLE IF NOT EXISTS public.workspaces (id UUID PRIMARY KEY DEFAULT gen_random_uuid());
        CREATE TABLE IF NOT EXISTS public.warehouses (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id UUID NOT NULL);
        CREATE TABLE IF NOT EXISTS public.branches (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id UUID NOT NULL);
        CREATE TABLE IF NOT EXISTS public.workspace_members (workspace_id UUID NOT NULL, user_id UUID NOT NULL);
      `)

      const sqlPath = path.resolve(__dirname, '../../../docs/core-ops-extensions-01-migration.sql')
      const migrationSql = fs.readFileSync(sqlPath, 'utf8')
      await pg.sql.unsafe(migrationSql)
      await pg.sql.unsafe(migrationSql)

      const ws = await pg.sql<{ id: string }[]>`
        INSERT INTO public.workspaces DEFAULT VALUES RETURNING id
      `
      const wsId = ws[0]!.id

      // Valid cold storage log
      await pg.sql`
        INSERT INTO public.cold_storage_logs
          (workspace_id, zone_name, temperature_celsius, min_temp_celsius, max_temp_celsius, hygiene_passed, status)
        VALUES (${wsId}, 'Freezer A', -18.5, -22, -15, true, 'normal')
      `

      // Invalid status must be rejected by CHECK constraint
      await expect(
        pg.sql`
          INSERT INTO public.cold_storage_logs
            (workspace_id, zone_name, temperature_celsius, min_temp_celsius, max_temp_celsius, hygiene_passed, status)
          VALUES (${wsId}, 'Freezer A', -18.5, -22, -15, true, 'invalid_status')
        `,
      ).rejects.toThrow()

      // Valid operational checklist
      await pg.sql`
        INSERT INTO public.operational_checklists
          (workspace_id, checklist_type, checklist_date, items, completed_count, total_count, status)
        VALUES (${wsId}, 'opening', '2026-12-02', '[{"key":"till","label":"Till","checked":true}]'::jsonb, 1, 1, 'completed')
      `
    } finally {
      if (pg) await stopPg(pg)
    }
  }, 30_000)
})
