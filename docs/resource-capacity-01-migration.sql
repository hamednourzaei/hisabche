-- ============================================================================
-- docs/resource-capacity-01-migration.sql
--
-- V60 Slice 7 — Unified Resource & Capacity Engine
-- Generalizes `service_resources` to table/room/vehicle/machine/equipment/court
-- and introduces ONE atomic interval booking table (`resource_bookings`) backed
-- by `btree_gist` exclusion constraints (`during tstzrange WITH &&`) so no two
-- concurrent active bookings (or maintenance holds) can ever double-book a resource.
--
-- Re-runnable, additive, non-destructive (historical sessions without a booking stay intact).
-- ⚠️ NOT run by the assistant. Status: PENDING HUMAN CONFIRMATION.
-- After running, run `docs/VERIFY-resource-capacity-01.sql`.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;
-- Keep the extension out of the exposed public schema (extension_in_public).
-- `extensions` is Supabase's standard non-API schema. The move is idempotent and
-- preserves the OIDs that existing exclusion constraints depend on.
CREATE SCHEMA IF NOT EXISTS extensions;
-- resource_bookings is backend-only (locked down below), so only service_role
-- needs the extension schema; clients never resolve gist_uuid_ops themselves.
-- Conditional: a bare Postgres (the pg test harness) has no Supabase roles.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT USAGE ON SCHEMA extensions TO service_role;
  END IF;
END $$;
ALTER EXTENSION btree_gist SET SCHEMA extensions;
-- The exclusion constraint below uses btree_gist's gist_uuid_ops; keep the
-- extension schema visible so the operator class resolves after the move.
SET search_path = public, extensions;

-- ─── 1. Generalize resource kinds & exclusiveness on service_resources ────────
ALTER TABLE public.service_resources
  ADD COLUMN IF NOT EXISTS exclusive boolean NOT NULL DEFAULT true;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'service_resources_kind') THEN
    ALTER TABLE public.service_resources DROP CONSTRAINT service_resources_kind;
  END IF;
  ALTER TABLE public.service_resources
    ADD CONSTRAINT service_resources_kind CHECK (
      kind IN ('chair', 'room', 'bed', 'station', 'equipment', 'table', 'vehicle', 'machine', 'court')
    );

  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'service_catalog_kind') THEN
    ALTER TABLE public.service_catalog DROP CONSTRAINT service_catalog_kind;
  END IF;
  ALTER TABLE public.service_catalog
    ADD CONSTRAINT service_catalog_kind CHECK (
      resource_kind IS NULL OR resource_kind IN (
        'chair', 'room', 'bed', 'station', 'equipment', 'table', 'vehicle', 'machine', 'court'
      )
    );
END $$;

-- ─── 2. Unified interval booking table ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.resource_bookings (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces (id) ON DELETE CASCADE,
  resource_id  uuid NOT NULL REFERENCES public.service_resources (id) ON DELETE CASCADE,
  during       tstzrange NOT NULL,
  source_type  text NOT NULL CHECK (source_type IN ('session', 'appointment', 'rental', 'table', 'maintenance')),
  source_id    uuid,
  status       text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'released', 'cancelled')),
  notes        text,
  created_by   uuid,
  created_at   timestamptz NOT NULL DEFAULT now(),
  released_at  timestamptz,
  CONSTRAINT resource_bookings_valid_range CHECK (NOT isempty(during) AND lower(during) < upper(during))
);

CREATE INDEX IF NOT EXISTS resource_bookings_ws_res_idx
  ON public.resource_bookings (workspace_id, resource_id, status);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'resource_bookings_no_overlap') THEN
    ALTER TABLE public.resource_bookings
      ADD CONSTRAINT resource_bookings_no_overlap
      EXCLUDE USING gist (
        workspace_id WITH =,
        resource_id WITH =,
        during WITH &&
      )
      WHERE (status = 'active');
  END IF;
END $$;

-- ─── 3. Cross-tenant & active-resource integrity guard trigger ───────────────
CREATE OR REPLACE FUNCTION public.resource_bookings_guard_fn()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_ws uuid;
  v_active boolean;
BEGIN
  -- Serialize concurrent bookings on the same resource so GiST overlap check raises 23P01 instead of deadlocking.
  PERFORM pg_advisory_xact_lock(hashtext(NEW.workspace_id::text || ':' || NEW.resource_id::text));

  SELECT workspace_id, is_active INTO v_ws, v_active
    FROM public.service_resources
   WHERE id = NEW.resource_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'RESOURCE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;
  IF v_ws <> NEW.workspace_id THEN
    RAISE EXCEPTION 'TENANT_RESOURCE_MISMATCH' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'INSERT' AND NEW.status = 'active' AND NOT COALESCE(v_active, false) THEN
    RAISE EXCEPTION 'RESOURCE_INACTIVE' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $fn$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'resource_bookings_guard_trg') THEN
    CREATE TRIGGER resource_bookings_guard_trg
      BEFORE INSERT OR UPDATE ON public.resource_bookings
      FOR EACH ROW
      EXECUTE FUNCTION public.resource_bookings_guard_fn();
  END IF;
END $$;

-- ─── 4. RLS & Least-Privilege Grants (Supabase mandatory pattern) ────────────
ALTER TABLE resource_bookings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.resource_bookings FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.resource_bookings TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.resource_bookings TO service_role;


-- ─── ROLLBACK BLOCK ──────────────────────────────────────────────────────────
-- DROP TRIGGER IF EXISTS resource_bookings_guard_trg ON public.resource_bookings;
-- DROP FUNCTION IF EXISTS public.resource_bookings_guard_fn();
-- DROP TABLE IF EXISTS public.resource_bookings;
-- ALTER TABLE public.service_resources DROP COLUMN IF EXISTS exclusive;


-- ---------------------------------------------------------------------------
-- CLIENT LOCKDOWN (V61 audit, 12 Nov 2026).
--
-- These tables are reached ONLY through the backend (service_role), which
-- checks the capability of the person asking. A policy "FOR ALL TO
-- authenticated USING (workspace member)" let ANY member of the workspace —
-- a seller included — write these rows straight through the Supabase API and
-- skip every capability check (e.g. approve their own request, overwrite
-- another member's 2FA enrollment). RLS stays ON with NO policy; clients get
-- nothing. Idempotent: on a database where the earlier version of this file
-- already ran, it drops whatever policies exist on these tables.
-- ---------------------------------------------------------------------------
DO $lockdown$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT policyname, tablename FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = ANY (ARRAY['resource_bookings'])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $lockdown$;
ALTER TABLE public.resource_bookings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.resource_bookings FROM PUBLIC, anon, authenticated;
