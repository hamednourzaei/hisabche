-- ============================================================================
-- docs/appointments-sync-01-migration.sql
--
-- Bookings reach the device (owner, 5 Dec 2026: a teacher's calendar must open
-- offline). `appointments` joins the delta pull the same way the four tables of
-- docs/operational-pull-02-migration.sql did: a `version` column bumped on every
-- update, and a change-log row on every insert, update and delete.
--
-- PULL ONLY through /sync. A device's new booking or status change travels by
-- the appointment routes themselves (POST /api/appointments, PATCH …/status,
-- PATCH …/reschedule), which keep the clash rule and the state machine.
--
-- SAFE TO RE-RUN. Additive. Run docs/VERIFY-appointments-sync-01.sql after.
-- NOT run by the assistant against any live database.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_missing TEXT;
BEGIN
  SELECT string_agg(t, ', ') INTO v_missing
  FROM unnest(ARRAY['sync_change_log', 'appointments']) AS t
  WHERE to_regclass('public.' || t) IS NULL;
  IF v_missing IS NOT NULL THEN
    RAISE EXCEPTION 'Run the migrations that create these objects first: %', v_missing;
  END IF;
END $$;

ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1;

-- Same bodies as docs/operational-pull-02-migration.sql, so this file stands alone.
CREATE OR REPLACE FUNCTION sync_bump_version() RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.version := COALESCE(OLD.version, 1) + 1;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION sync_record_change() RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_workspace UUID;
  v_entity    UUID;
  v_op        TEXT;
  v_version   BIGINT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_workspace := OLD.workspace_id;
    v_entity    := OLD.id;
    v_op        := 'delete';
    v_version   := COALESCE(OLD.version, 1);
  ELSE
    v_workspace := NEW.workspace_id;
    v_entity    := NEW.id;
    v_op        := CASE WHEN TG_OP = 'INSERT' THEN 'create' ELSE 'update' END;
    v_version   := COALESCE(NEW.version, 1);
  END IF;
  IF v_workspace IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  INSERT INTO sync_change_log (workspace_id, entity_type, entity_id, operation, entity_version, origin_device)
  VALUES (v_workspace, TG_ARGV[0], v_entity, v_op, v_version, current_setting('hisabche.device_id', true));
  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE EXECUTE ON FUNCTION sync_bump_version() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION sync_record_change() FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE EXECUTE ON FUNCTION sync_bump_version() FROM anon;
    REVOKE EXECUTE ON FUNCTION sync_record_change() FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE EXECUTE ON FUNCTION sync_bump_version() FROM authenticated;
    REVOKE EXECUTE ON FUNCTION sync_record_change() FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION sync_bump_version() TO service_role;
    GRANT EXECUTE ON FUNCTION sync_record_change() TO service_role;
  END IF;
END $$;

DROP TRIGGER IF EXISTS appointments_bump_version_trg ON public.appointments;
CREATE TRIGGER appointments_bump_version_trg
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION sync_bump_version();

DROP TRIGGER IF EXISTS appointments_change_log_trg ON public.appointments;
CREATE TRIGGER appointments_change_log_trg
  AFTER INSERT OR UPDATE OR DELETE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION sync_record_change('appointments');

COMMIT;

-- ─── ROLLBACK BLOCK ────────────────────────────────────────────────────────
-- DROP TRIGGER IF EXISTS appointments_change_log_trg ON public.appointments;
-- DROP TRIGGER IF EXISTS appointments_bump_version_trg ON public.appointments;
-- ALTER TABLE public.appointments DROP COLUMN IF EXISTS version;
-- (sync_bump_version / sync_record_change are shared with other tables and stay.)
