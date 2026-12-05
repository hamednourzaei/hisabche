-- ============================================================================
-- docs/appointments-sync-02-migration.sql
--
-- A group class's students reach the device (owner, 5 Dec 2026: «attendance
-- offline»). `appointment_participants` joins the delta pull like
-- `appointments` did in appointments-sync-01: a `version` bumped on update and
-- a change-log row on every insert, update and delete.
--
-- PULL ONLY through /sync. A device's attendance mark travels by the route
-- PUT /api/appointments/:id/participants/:customerId/attendance, which issues
-- the student's invoice on the server (once, keyed by the participant).
--
-- Requires docs/class-sessions-01 and docs/appointments-sync-01.
-- SAFE TO RE-RUN. Additive. Run docs/VERIFY-appointments-sync-02.sql after.
-- NOT run by the assistant against any live database.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_missing TEXT;
BEGIN
  SELECT string_agg(t, ', ') INTO v_missing
  FROM unnest(ARRAY['sync_change_log', 'appointment_participants']) AS t
  WHERE to_regclass('public.' || t) IS NULL;
  IF v_missing IS NOT NULL THEN
    RAISE EXCEPTION 'Run the migrations that create these objects first: %', v_missing;
  END IF;
  IF to_regprocedure('public.sync_record_change()') IS NULL THEN
    RAISE EXCEPTION 'Run docs/appointments-sync-01-migration.sql first (sync_record_change)';
  END IF;
END $$;

ALTER TABLE public.appointment_participants ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1;
ALTER TABLE public.appointment_participants ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS appointment_participants_bump_version_trg ON public.appointment_participants;
CREATE TRIGGER appointment_participants_bump_version_trg
  BEFORE UPDATE ON public.appointment_participants
  FOR EACH ROW EXECUTE FUNCTION sync_bump_version();

DROP TRIGGER IF EXISTS appointment_participants_change_log_trg ON public.appointment_participants;
CREATE TRIGGER appointment_participants_change_log_trg
  AFTER INSERT OR UPDATE OR DELETE ON public.appointment_participants
  FOR EACH ROW EXECUTE FUNCTION sync_record_change('appointment_participants');

COMMIT;

-- ─── ROLLBACK BLOCK ────────────────────────────────────────────────────────
-- DROP TRIGGER IF EXISTS appointment_participants_change_log_trg ON public.appointment_participants;
-- DROP TRIGGER IF EXISTS appointment_participants_bump_version_trg ON public.appointment_participants;
-- ALTER TABLE public.appointment_participants DROP COLUMN IF EXISTS updated_at;
-- ALTER TABLE public.appointment_participants DROP COLUMN IF EXISTS version;
