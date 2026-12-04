-- ============================================================================
-- OPERATIONAL CALENDAR — 01 (Wave C / cross-cutting core C5). Additive, idempotent.
--
-- ⚠️ PENDING HUMAN CONFIRMATION — NOT RUN ON THE LIVE DATABASE.
--    After running, run docs/VERIFY-operational-calendar-01.sql.
--
-- WHAT THIS IS. One time axis on which the records that already exist are
-- visible together — appointments, delivery notes, courier deliveries, freight
-- trips — plus the things that have no other home: a team meeting, a stock
-- count, an audit, a closure, maintenance, training, a shift handover.
--
-- WHAT THIS IS NOT. It is not a second booking store. `appointments` stays the
-- record of a booking; the calendar READS it. Only `operational_events` is new,
-- and a unique index refuses a second calendar row for the same source record
-- (`workspace_id, source_table, source_id`), so a projection cannot silently
-- become a copy.
--
-- WHY NO FOREIGN KEYS on workspace_id / branch_id / assignee_user_id: the same
-- reason as docs/entity-notes-01-migration.sql — this script must run on a bare
-- PostgreSQL for its own test, and the backend checks membership before every
-- read and write. Tenancy is enforced twice: by the service (`workspace_id` on
-- every statement) and by RLS below.
--
-- WHY THE BROWSER IS NOT GRANTED THE TABLE: every calendar read goes through
-- the backend, which merges four other tables the browser has no grant on. A
-- direct PostgREST select on this table would return a calendar with the
-- meetings and none of the appointments — a screen that lies. So only
-- `service_role` is granted, and `anon`/`authenticated` are revoked.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.operational_events (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     uuid NOT NULL,
  branch_id        uuid,
  event_type       text NOT NULL CHECK (event_type IN (
                     'team_meeting', 'stock_count', 'audit', 'closure',
                     'maintenance', 'training', 'handover', 'other')),
  title            text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  starts_at        timestamptz NOT NULL,
  ends_at          timestamptz NOT NULL,
  all_day          boolean NOT NULL DEFAULT false,
  status           text NOT NULL DEFAULT 'scheduled'
                     CHECK (status IN ('scheduled', 'done', 'cancelled')),
  assignee_user_id uuid,
  location         text,
  notes            text,
  -- Projection guard: a calendar row may point at one source record, once.
  source_table     text,
  source_id        uuid,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  archived_at      timestamptz,
  CONSTRAINT operational_events_time_order CHECK (ends_at >= starts_at)
);

COMMENT ON TABLE public.operational_events IS
  'Calendar-only events (meetings, counts, audits, closures). Bookings, deliveries and trips stay in their own tables and are projected, never copied.';

-- One calendar row per source record, ever.
CREATE UNIQUE INDEX IF NOT EXISTS operational_events_source_uniq
  ON public.operational_events (workspace_id, source_table, source_id)
  WHERE source_id IS NOT NULL;

-- The window read the calendar makes on every open.
CREATE INDEX IF NOT EXISTS operational_events_window_idx
  ON public.operational_events (workspace_id, starts_at)
  WHERE archived_at IS NULL;

ALTER TABLE public.operational_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operational_events FROM PUBLIC, anon, authenticated;
-- ⚠️ `service_role` is revoked FIRST. On Supabase a new table in `public`
-- arrives with ALL privileges already granted to it (default privileges), so a
-- narrower GRANT on top changes nothing. Same defect as entity-notes-01.
REVOKE ALL ON public.operational_events FROM service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.operational_events TO service_role;

-- updated_at is written by the caller AND by this trigger; the trigger is the
-- one that cannot be forgotten by a future route.
CREATE OR REPLACE FUNCTION public.operational_events_touch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS operational_events_touch_trg ON public.operational_events;
CREATE TRIGGER operational_events_touch_trg
  BEFORE UPDATE ON public.operational_events
  FOR EACH ROW EXECUTE FUNCTION public.operational_events_touch();

-- ─── Reschedule: the one operation that must hold a row lock ────────────────
-- Two managers dragging the same event must not produce last-writer-wins.
-- `FOR UPDATE` is taken BEFORE the validation, so the second caller waits and
-- then reads the first caller's committed window — the same shape as the
-- atomic plan-limit RPC (docs/plan-limits-atomicity-01-migration.sql).
CREATE OR REPLACE FUNCTION public.reschedule_operational_event(
  p_workspace_id uuid,
  p_event_id     uuid,
  p_starts_at    timestamptz,
  p_ends_at      timestamptz
) RETURNS public.operational_events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.operational_events;
BEGIN
  SELECT * INTO v_row
    FROM public.operational_events
   WHERE id = p_event_id
     AND workspace_id = p_workspace_id
     AND archived_at IS NULL
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'CALENDAR_EVENT_NOT_FOUND:%', p_event_id USING ERRCODE = 'P0001';
  END IF;

  IF p_ends_at < p_starts_at THEN
    RAISE EXCEPTION 'CALENDAR_INVALID_WINDOW' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.operational_events
     SET starts_at = p_starts_at,
         ends_at   = p_ends_at,
         updated_at = now()
   WHERE id = p_event_id
     AND workspace_id = p_workspace_id;

  SELECT * INTO v_row FROM public.operational_events WHERE id = p_event_id;
  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.reschedule_operational_event(uuid, uuid, timestamptz, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reschedule_operational_event(uuid, uuid, timestamptz, timestamptz)
  TO service_role;

NOTIFY pgrst, 'reload schema';

-- ═══════════════════════════════════════════════════════════════════════════
-- ROLLBACK
-- ═══════════════════════════════════════════════════════════════════════════
-- Removes the calendar-only events and the reschedule function. Nothing else
-- depends on them; appointments and deliveries are untouched.
--
--   DROP TRIGGER IF EXISTS operational_events_touch_trg ON public.operational_events;
--   DROP FUNCTION IF EXISTS public.reschedule_operational_event(uuid, uuid, timestamptz, timestamptz);
--   DROP FUNCTION IF EXISTS public.operational_events_touch();
--   DROP TABLE IF EXISTS public.operational_events;
