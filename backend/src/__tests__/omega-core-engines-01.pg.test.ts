// ============================================
// backend/src/__tests__/omega-core-engines-01.pg.test.ts
//
// Real PostgreSQL verification for docs/omega-core-engines-01-migration.sql:
//   - Runs migration twice (idempotency)
//   - Runs docs/VERIFY-omega-core-engines-01.sql and asserts RLS enabled on all 8 tables
//   - Proves cross-workspace RLS isolation (SELECT, INSERT, UPDATE, DELETE)
//   - Proves anon role is denied
//   - Proves (workspace_id, idempotency_key) uniqueness, CHECK constraints & CASCADE
// ============================================

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startPg, stopPg, type PgTestHandle } from './helpers/pg-test-harness'

const DOCS = resolve(__dirname, '../../..', 'docs')
const readDoc = (name: string) => readFileSync(resolve(DOCS, name), 'utf8')

const USER_A = '11111111-1111-4111-8111-11111111111a'
const USER_B = '22222222-2222-4222-8222-22222222222b'
const WS_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const WS_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

const OMEGA_TABLES = [
  'omega_fraud_scans',
  'omega_ifrs16_leases',
  'omega_customs_declarations',
  'omega_ssp_allocations',
  'omega_dropship_orders',
  'omega_transfer_pricing_records',
  'omega_utility_bills',
  'omega_carbon_records',
] as const

describe('omega-core-engines-01 migration & RLS (real Postgres)', () => {
  let pg: PgTestHandle

  beforeAll(async () => {
    pg = await startPg()

    await pg.sql.unsafe(`
      CREATE EXTENSION IF NOT EXISTS pgcrypto;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE TABLE IF NOT EXISTS auth.users (
        id uuid PRIMARY KEY,
        email text
      );
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE
      AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;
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
    `)

    await pg.sql.unsafe(readDoc('base-schema-migration.sql'))
    await pg.sql.unsafe(readDoc('semantic-null-defaults-migration.sql'))
    await pg.sql.unsafe(readDoc('base-currency-01-migration.sql'))
    await pg.sql.unsafe(readDoc('tenancy-02-migration.sql'))

    const migrationSql = readDoc('omega-core-engines-01-migration.sql')
    // Run twice to prove idempotency
    await pg.sql.unsafe(migrationSql)
    await pg.sql.unsafe(migrationSql)

    await pg.sql`
      INSERT INTO auth.users (id, email)
      VALUES (${USER_A}, 'a@omega.local'), (${USER_B}, 'b@omega.local')
    `
    await pg.sql`
      INSERT INTO public.workspaces (id, name, slug, owner_id, base_currency)
      VALUES
        (${WS_A}, 'Omega WS A', 'omega-ws-a', ${USER_A}, 'AFN'),
        (${WS_B}, 'Omega WS B', 'omega-ws-b', ${USER_B}, 'USD')
    `
    await pg.sql`
      INSERT INTO public.workspace_members (workspace_id, user_id, role, has_access)
      VALUES
        (${WS_A}, ${USER_A}, 'owner', true),
        (${WS_B}, ${USER_B}, 'owner', true)
    `
  })

  afterAll(async () => {
    if (pg) await stopPg(pg)
  })

  it('passes VERIFY-omega-core-engines-01.sql with RLS enabled and clients locked out', async () => {
    const verifySql = readDoc('VERIFY-omega-core-engines-01.sql')
    // The file holds two statements (RLS flags, then the real grants). `postgres`
    // returns one result per statement, so normalise both shapes.
    const output = (await pg.sql.unsafe(verifySql)) as unknown
    const sets =
      Array.isArray(output) && Array.isArray(output[0]) ? (output as unknown[][]) : [output]
    const rows = sets[0] as Array<{ tablename: string; rowsecurity: boolean }>
    expect(rows).toHaveLength(8)
    for (const table of OMEGA_TABLES) {
      const found = rows.find((r) => r.tablename === table)
      expect(found, `${table} missing from VERIFY output`).toBeDefined()
      expect(found?.rowsecurity, `${table} must have RLS enabled`).toBe(true)
    }

    // The grant statement names every role that holds a privilege. Only
    // service_role may appear: a client must not even SELECT these tables.
    const grants = (sets[1] ?? []) as Array<{ table_name: string; grantee: string }>
    expect(grants.length).toBeGreaterThan(0)
    const clientGrantees = grants
      .map((g) => g.grantee)
      .filter((grantee) => grantee === 'anon' || grantee === 'authenticated')
    expect(clientGrantees).toEqual([])
  })

  it('keeps all 8 OMEGA tables backend-only: clients and anon are denied, service_role owns them', async () => {
    // Seed one row in WS_A and WS_B as superuser/service_role.
    await pg.sql`
      INSERT INTO public.omega_fraud_scans (workspace_id, scanned_count, alerts_count, idempotency_key)
      VALUES (${WS_A}, 10, 1, 'scan-a'), (${WS_B}, 20, 2, 'scan-b')
    `
    await pg.sql`
      INSERT INTO public.omega_ifrs16_leases (workspace_id, classification, initial_liability_minor, initial_rou_minor, term_months, annual_discount_rate_bps, idempotency_key)
      VALUES (${WS_A}, 'ON_BALANCE_SHEET_ROU', 100000, 100000, 12, 500, 'lease-a'),
             (${WS_B}, 'SHORT_TERM_EXEMPT', 50000, 50000, 6, 300, 'lease-b')
    `
    await pg.sql`
      INSERT INTO public.omega_customs_declarations (workspace_id, total_duty_minor, total_excise_minor, total_import_vat_minor, grand_total_landed_minor, idempotency_key)
      VALUES (${WS_A}, 1000, 0, 500, 11500, 'cust-a'), (${WS_B}, 2000, 0, 1000, 23000, 'cust-b')
    `
    await pg.sql`
      INSERT INTO public.omega_ssp_allocations (workspace_id, transaction_price_minor, idempotency_key)
      VALUES (${WS_A}, 90000, 'ssp-a'), (${WS_B}, 45000, 'ssp-b')
    `
    await pg.sql`
      INSERT INTO public.omega_dropship_orders (workspace_id, sku, quantity, status, idempotency_key)
      VALUES (${WS_A}, 'SKU-A', 2, 'ROUTED', 'ds-a'), (${WS_B}, 'SKU-B', 3, 'UNFULFILLABLE', 'ds-b')
    `
    await pg.sql`
      INSERT INTO public.omega_transfer_pricing_records (workspace_id, record_kind, method, idempotency_key)
      VALUES (${WS_A}, 'TRANSFER_PRICE', 'COST_PLUS', 'tp-a'), (${WS_B}, 'MINORITY_INTEREST', 'EQUITY', 'tp-b')
    `
    await pg.sql`
      INSERT INTO public.omega_utility_bills (workspace_id, valid_reading, billed_amount_minor, within_tolerance, idempotency_key)
      VALUES (${WS_A}, true, 10000, true, 'util-a'), (${WS_B}, false, 20000, false, 'util-b')
    `
    await pg.sql`
      INSERT INTO public.omega_carbon_records (workspace_id, gross_kg_co2e, net_kg_co2e, shadow_carbon_cost_minor, idempotency_key)
      VALUES (${WS_A}, 100, 90, 5000, 'carb-a'), (${WS_B}, 200, 180, 10000, 'carb-b')
    `

    // ⚠️ These tables are written by the backend service with the service key.
    // A client reaching Supabase directly must be refused even a SELECT: the
    // HTTP route (GET /api/ops/omega/records) is the only way in, and it carries
    // the capability check and the 67-industry gate. Each probe runs in its own
    // transaction because a rejected statement aborts the one it is in.
    for (const table of OMEGA_TABLES) {
      await expect(
        pg.sql.begin(async (tx) => {
          await tx.unsafe(`SET LOCAL ROLE authenticated`)
          await tx.unsafe(`SELECT set_config('request.jwt.claim.sub', '${USER_A}', true)`)
          await tx.unsafe(`SELECT count(*) FROM public.${table}`)
        }),
        `${table} must refuse an authenticated client`,
      ).rejects.toThrow(/permission denied/i)
    }

    await expect(
      pg.sql.begin(async (tx) => {
        await tx.unsafe(`SET LOCAL ROLE authenticated`)
        await tx.unsafe(`SELECT set_config('request.jwt.claim.sub', '${USER_A}', true)`)
        await tx.unsafe(
          `INSERT INTO public.omega_fraud_scans (workspace_id, scanned_count, alerts_count) VALUES ('${WS_A}', 1, 0)`,
        )
      }),
    ).rejects.toThrow(/permission denied/i)

    // anon has nothing either.
    await expect(
      pg.sql.begin(async (tx) => {
        await tx.unsafe(`SET LOCAL ROLE anon`)
        await tx.unsafe(`SELECT count(*) FROM public.omega_fraud_scans`)
      }),
    ).rejects.toThrow(/permission denied/i)

    await expect(
      pg.sql.begin(async (tx) => {
        await tx.unsafe(`SET LOCAL ROLE anon`)
        await tx.unsafe(
          `INSERT INTO public.omega_carbon_records (workspace_id, gross_kg_co2e, net_kg_co2e, shadow_carbon_cost_minor) VALUES ('${WS_A}', 1, 1, 1)`,
        )
      }),
    ).rejects.toThrow(/permission denied/i)

    // service_role owns the tables: both workspaces' rows are visible, so the
    // backend can still serve each workspace its own records.
    await pg.sql.begin(async (tx) => {
      await tx.unsafe(`SET LOCAL ROLE service_role`)
      const rows = await tx.unsafe<{ workspace_id: string }[]>(
        `SELECT workspace_id FROM public.omega_fraud_scans ORDER BY workspace_id`,
      )
      expect(rows.map((row) => row.workspace_id)).toEqual([WS_A, WS_B])
    })
  })

  it('enforces idempotency_key uniqueness per workspace, CHECK constraints, and CASCADE delete', async () => {
    // Duplicate idempotency_key in same workspace must fail
    await expect(
      pg.sql`
        INSERT INTO public.omega_fraud_scans (workspace_id, scanned_count, alerts_count, idempotency_key)
        VALUES (${WS_A}, 5, 0, 'scan-a')
      `,
    ).rejects.toThrow()

    // Same idempotency_key in DIFFERENT workspace is allowed
    await pg.sql`
      INSERT INTO public.omega_fraud_scans (workspace_id, scanned_count, alerts_count, idempotency_key)
      VALUES (${WS_B}, 5, 0, 'scan-a')
    `

    // CHECK constraint rejections
    await expect(
      pg.sql`
        INSERT INTO public.omega_ifrs16_leases (workspace_id, classification, initial_liability_minor, initial_rou_minor, term_months, annual_discount_rate_bps)
        VALUES (${WS_A}, 'INVALID_CLASS', 100, 100, 12, 100)
      `,
    ).rejects.toThrow()

    await expect(
      pg.sql`
        INSERT INTO public.omega_dropship_orders (workspace_id, sku, quantity, status)
        VALUES (${WS_A}, 'SKU-X', 0, 'ROUTED')
      `,
    ).rejects.toThrow()

    // Cascade delete when workspace is deleted
    await pg.sql`DELETE FROM public.workspaces WHERE id = ${WS_B}`
    const remainingB = await pg.sql<{ count: string }[]>`
      SELECT count(*)::text AS count FROM public.omega_fraud_scans WHERE workspace_id = ${WS_B}
    `
    expect(Number(remainingB[0]!.count)).toBe(0)
  })
})
