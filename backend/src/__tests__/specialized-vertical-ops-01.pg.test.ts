import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  createDisposableDatabase,
  disposableEnabled,
  SKIP_REASON,
  type DisposableDatabase,
} from './helpers/disposable-pg'

const enabled = disposableEnabled()
const DOCS = join(__dirname, '..', '..', '..', 'docs')
const sql = readFileSync(join(DOCS, 'specialized-vertical-ops-01-migration.sql'), 'utf8')

const WS_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const WS_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const USER_A = 'f0000000-0000-4000-8000-000000000001'
const USER_B = 'f0000000-0000-4000-8000-000000000002'

const CAPABILITIES = [
  'room_nights',
  'pharmacy_prescription',
  'pharmacy_dispensing',
  'insurance_claims',
  'optical_prescription',
  'lens_order',
  'laundry_item_tracking',
  'fuel_tank_reconciliation',
  'print_job',
  'travel_booking',
  'supplier_settlement',
  'clinical_record',
  'health_data_access',
] as const

let database: DisposableDatabase | undefined

describe.skipIf(!enabled)(
  `specialized-vertical-ops migration (${enabled ? 'disposable server' : SKIP_REASON})`,
  () => {
    beforeAll(async () => {
      database = await createDisposableDatabase()
      const db = database.connect(1)
      await db.unsafe(`
        CREATE SCHEMA IF NOT EXISTS auth;
        CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
          SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
        $$;
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
        EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; END $$;
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
        EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; END $$;
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
        EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; END $$;
        CREATE TABLE IF NOT EXISTS public.workspaces (
          id uuid PRIMARY KEY,
          owner_id uuid NOT NULL,
          name text NOT NULL DEFAULT 'Shop'
        );
        CREATE TABLE IF NOT EXISTS public.workspace_members (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
          user_id uuid NOT NULL,
          role text NOT NULL DEFAULT 'owner'
        );
        INSERT INTO public.workspaces (id, owner_id, name) VALUES
          ('${WS_A}', '${USER_A}', 'Shop A'),
          ('${WS_B}', '${USER_B}', 'Shop B')
        ON CONFLICT (id) DO NOTHING;
        INSERT INTO public.workspace_members (workspace_id, user_id, role) VALUES
          ('${WS_A}', '${USER_A}', 'owner'),
          ('${WS_B}', '${USER_B}', 'owner');
        GRANT USAGE ON SCHEMA public, auth TO authenticated;
        GRANT SELECT ON public.workspace_members TO authenticated;
      `)
      // Idempotency rule: run the migration TWICE on real PostgreSQL
      await db.unsafe(sql)
      await db.unsafe(sql)
    })

    afterAll(async () => {
      await database?.drop()
    })

    it('records all 13 capabilities atomically and replays idempotently on duplicate client_request_id', async () => {
      const db = database!.connect(1)
      for (const cap of CAPABILITIES) {
        const meta =
          cap === 'health_data_access' ? { accessReason: 'Clinical review' } : { source: 'pg-test' }
        const first = await db.unsafe(
          `SELECT id, capability_key, status FROM public.record_vertical_operation(
             $1::uuid, $2::text, $3::text, $4::text, NULL, NULL, 1500, 'AFN', 2000, 'open', CURRENT_DATE, ($5::text)::jsonb, $6::uuid, $7::text
           )`,
          [WS_A, cap, `REF-${cap}`, `Record ${cap}`, JSON.stringify(meta), USER_A, `req-${cap}-1`],
        )
        const replay = await db.unsafe(
          `SELECT id FROM public.record_vertical_operation(
             $1::uuid, $2::text, $3::text, $4::text, NULL, NULL, 1500, 'AFN', 2000, 'open', CURRENT_DATE, ($5::text)::jsonb, $6::uuid, $7::text
           )`,
          [WS_A, cap, `REF-${cap}`, `Record ${cap}`, JSON.stringify(meta), USER_A, `req-${cap}-1`],
        )
        expect(first[0]?.id).toBeTruthy()
        expect(replay[0]?.id).toBe(first[0]?.id)
      }
    })

    it('refuses negative amount_minor, empty reference_code, and health_data_access without accessReason', async () => {
      const db = database!.connect(1)
      await expect(
        db.unsafe(
          `SELECT public.record_vertical_operation($1::uuid, 'room_nights', 'RM-1', 'Night', NULL, NULL, -10, 'AFN', 1000, 'open', CURRENT_DATE, '{}'::jsonb, $2::uuid, 'req-neg')`,
          [WS_A, USER_A],
        ),
      ).rejects.toThrow()

      await expect(
        db.unsafe(
          `SELECT public.record_vertical_operation($1::uuid, 'print_job', '   ', 'Flyer', NULL, NULL, 100, 'AFN', 1000, 'open', CURRENT_DATE, '{}'::jsonb, $2::uuid, 'req-empty-ref')`,
          [WS_A, USER_A],
        ),
      ).rejects.toThrow()

      await expect(
        db.unsafe(
          `SELECT public.record_vertical_operation($1::uuid, 'health_data_access', 'HDA-1', 'Chart view', NULL, NULL, NULL, NULL, NULL, 'verified', CURRENT_DATE, '{}'::jsonb, $2::uuid, 'req-hda-empty')`,
          [WS_A, USER_A],
        ),
      ).rejects.toThrow(/HEALTH_DATA_ACCESS_REASON_REQUIRED/)
    })

    it('enforces RLS isolation across workspaces', async () => {
      const db = database!.connect(1)
      const visibleToB = await db.begin(async (tx) => {
        await tx.unsafe(`SET LOCAL ROLE authenticated`)
        await tx.unsafe(`SELECT set_config('request.jwt.claim.sub', '${USER_B}', true)`)
        return tx.unsafe(
          `SELECT count(*)::int AS cnt FROM public.vertical_operation_records WHERE workspace_id = '${WS_A}'`,
        )
      })
      expect(visibleToB[0]?.cnt).toBe(0)
    })
  },
)
