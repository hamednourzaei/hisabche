-- ============================================================================
-- docs/restaurant-tables-01-migration.sql
--
-- V8 Wave 4 — restaurant / cafe: table service on the canonical sales core.
--
-- WHAT THIS OWNS
--   · `restaurant_tables` — the floor plan a workspace draws once.
--   · `table_sessions`    — who sits where, right now.
--
-- WHAT THIS DOES NOT OWN
--   Money, stock and the invoice. `packages/local-engine` already states the
--   rule (`routes/table-service.ts`): a table order never posts money or changes
--   stock; the shared sales-order flow still owns the invoice. This migration
--   keeps that boundary: a session records occupancy and the kitchen stage, and
--   the invoice is created by the existing sales path.
--
-- THE RACE THIS CLOSES
--   Two waiters seat the same table at the same moment. `supabase-js` has no
--   transaction, so a read-then-insert in Node is a check the second device can
--   win. Two things are enforced inside Postgres instead:
--     · a partial UNIQUE index — ONE open session per (workspace, table);
--     · `table_session_open` locks the table row FOR UPDATE before it decides,
--       and the caller's idempotency key is stored in the same transaction, so a
--       retry returns the first session rather than seating a second one.
--
-- Additive and idempotent. Safe to re-run.
-- Post-migration verification query generated — PENDING HUMAN CONFIRMATION.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.restaurant_tables (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  name         text NOT NULL CHECK (length(btrim(name)) > 0),
  area         text,
  seats        integer NOT NULL DEFAULT 2 CHECK (seats > 0 AND seats <= 200),
  is_active    boolean NOT NULL DEFAULT true,
  created_by   uuid,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz
);

-- Two tables called «میز ۴» in one room are a person standing at the wrong table.
CREATE UNIQUE INDEX IF NOT EXISTS idx_restaurant_tables_name
  ON public.restaurant_tables (workspace_id, lower(btrim(name)))
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_restaurant_tables_workspace
  ON public.restaurant_tables (workspace_id, area);

CREATE TABLE IF NOT EXISTS public.table_sessions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id      uuid NOT NULL,
  table_id          uuid NOT NULL REFERENCES public.restaurant_tables(id),
  stage             text NOT NULL DEFAULT 'seated'
                    CHECK (stage IN ('seated', 'ordered', 'served')),
  guest_count       integer NOT NULL DEFAULT 1 CHECK (guest_count > 0 AND guest_count <= 200),
  client_request_id text,
  opened_by         uuid,
  opened_at         timestamptz NOT NULL DEFAULT now(),
  closed_by         uuid,
  closed_at         timestamptz,
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_table_sessions_request
  ON public.table_sessions (workspace_id, client_request_id)
  WHERE client_request_id IS NOT NULL;

-- One open session per table. The database says it, not a check in Node.
CREATE UNIQUE INDEX IF NOT EXISTS idx_table_sessions_open
  ON public.table_sessions (workspace_id, table_id)
  WHERE closed_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_table_sessions_history
  ON public.table_sessions (workspace_id, table_id, opened_at DESC);

-- ─── restaurant_table_create ────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.restaurant_table_create(
  p_workspace uuid,
  p_actor     uuid,
  p_name      text,
  p_area      text DEFAULT NULL,
  p_seats     integer DEFAULT 2
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $table_create$
DECLARE
  v_row restaurant_tables;
BEGIN
  IF p_workspace IS NULL THEN
    RAISE EXCEPTION 'TABLE_WORKSPACE_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  IF p_name IS NULL OR length(btrim(p_name)) = 0 THEN
    RAISE EXCEPTION 'TABLE_NAME_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  IF p_seats IS NULL OR p_seats < 1 OR p_seats > 200 THEN
    RAISE EXCEPTION 'TABLE_SEATS_INVALID' USING ERRCODE = 'P0001';
  END IF;

  BEGIN
    INSERT INTO public.restaurant_tables (workspace_id, name, area, seats, created_by)
    VALUES (p_workspace, btrim(p_name), nullif(btrim(coalesce(p_area, '')), ''), p_seats, p_actor)
    RETURNING * INTO v_row;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'TABLE_NAME_TAKEN' USING ERRCODE = 'P0001';
  END;

  RETURN jsonb_build_object(
    'status', 'created',
    'table_id', v_row.id,
    'name', v_row.name,
    'seats', v_row.seats
  );
END;
$table_create$;

-- ─── table_session_open ─────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.table_session_open(
  p_workspace    uuid,
  p_actor        uuid,
  p_table_id     uuid,
  p_guests       integer DEFAULT 1,
  p_request_id   text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $session_open$
DECLARE
  v_existing table_sessions;
  v_table    restaurant_tables;
  v_row      table_sessions;
BEGIN
  IF p_workspace IS NULL THEN
    RAISE EXCEPTION 'TABLE_WORKSPACE_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  IF p_guests IS NULL OR p_guests < 1 OR p_guests > 200 THEN
    RAISE EXCEPTION 'TABLE_GUESTS_INVALID' USING ERRCODE = 'P0001';
  END IF;

  -- Idempotent first: the same key returns the session it already opened.
  IF p_request_id IS NOT NULL THEN
    SELECT * INTO v_existing
      FROM public.table_sessions
     WHERE workspace_id = p_workspace AND client_request_id = p_request_id;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'status', 'already_open',
        'session_id', v_existing.id,
        'table_id', v_existing.table_id,
        'stage', v_existing.stage,
        'closed_at', v_existing.closed_at
      );
    END IF;
  END IF;

  -- Lock the table: every seating of this table queues here, so the "is it free"
  -- question and the insert are one atomic step against the other device.
  SELECT * INTO v_table
    FROM public.restaurant_tables
   WHERE id = p_table_id
     AND workspace_id = p_workspace
     AND deleted_at IS NULL
     AND is_active
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TABLE_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.table_sessions
     WHERE workspace_id = p_workspace AND table_id = p_table_id AND closed_at IS NULL
  ) THEN
    RAISE EXCEPTION 'TABLE_OCCUPIED' USING ERRCODE = 'P0001';
  END IF;

  BEGIN
    INSERT INTO public.table_sessions
      (workspace_id, table_id, guest_count, client_request_id, opened_by)
    VALUES (p_workspace, p_table_id, p_guests, p_request_id, p_actor)
    RETURNING * INTO v_row;
  EXCEPTION WHEN unique_violation THEN
    -- The partial index caught a second device that slipped past the EXISTS.
    RAISE EXCEPTION 'TABLE_OCCUPIED' USING ERRCODE = 'P0001';
  END;

  RETURN jsonb_build_object(
    'status', 'opened',
    'session_id', v_row.id,
    'table_id', v_row.table_id,
    'stage', v_row.stage,
    'closed_at', v_row.closed_at
  );
END;
$session_open$;

-- ─── table_session_advance ──────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.table_session_advance(
  p_workspace  uuid,
  p_actor      uuid,
  p_session_id uuid,
  p_stage      text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $session_advance$
DECLARE
  v_row  table_sessions;
  v_rank integer;
BEGIN
  IF p_stage IS NULL OR p_stage NOT IN ('ordered', 'served') THEN
    RAISE EXCEPTION 'TABLE_STAGE_INVALID' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_row
    FROM public.table_sessions
   WHERE id = p_session_id AND workspace_id = p_workspace
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TABLE_SESSION_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;
  IF v_row.closed_at IS NOT NULL THEN
    RAISE EXCEPTION 'TABLE_SESSION_CLOSED' USING ERRCODE = 'P0001';
  END IF;

  -- The kitchen only moves forward: pieced → ordered → served.
  v_rank := CASE v_row.stage WHEN 'seated' THEN 1 WHEN 'ordered' THEN 2 ELSE 3 END;
  IF (CASE p_stage WHEN 'ordered' THEN 2 ELSE 3 END) <= v_rank THEN
    RAISE EXCEPTION 'TABLE_STAGE_INVALID' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.table_sessions
     SET stage = p_stage, updated_at = now()
   WHERE id = v_row.id AND workspace_id = p_workspace
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('status', 'advanced', 'session_id', v_row.id, 'stage', v_row.stage);
END;
$session_advance$;

-- ─── table_session_close ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.table_session_close(
  p_workspace  uuid,
  p_actor      uuid,
  p_session_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $session_close$
DECLARE
  v_row table_sessions;
BEGIN
  SELECT * INTO v_row
    FROM public.table_sessions
   WHERE id = p_session_id AND workspace_id = p_workspace
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TABLE_SESSION_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;
  IF v_row.closed_at IS NOT NULL THEN
    -- Closing twice is the same state, not an error the waiter must understand.
    RETURN jsonb_build_object(
      'status', 'already_closed',
      'session_id', v_row.id,
      'closed_at', v_row.closed_at
    );
  END IF;

  UPDATE public.table_sessions
     SET closed_at = now(), closed_by = p_actor, updated_at = now()
   WHERE id = v_row.id AND workspace_id = p_workspace
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('status', 'closed', 'session_id', v_row.id, 'closed_at', v_row.closed_at);
END;
$session_close$;

-- ─── Privileges ─────────────────────────────────────────────────────────────

REVOKE ALL ON FUNCTION public.restaurant_table_create(uuid, uuid, text, text, integer)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.table_session_open(uuid, uuid, uuid, integer, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.table_session_advance(uuid, uuid, uuid, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.table_session_close(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;

ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.restaurant_tables FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.restaurant_tables TO service_role;

ALTER TABLE public.table_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.table_sessions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.table_sessions TO service_role;

-- ─── ROLLBACK BLOCK ─────────────────────────────────────────────────────────
-- DROP FUNCTION IF EXISTS public.table_session_close(uuid, uuid, uuid);
-- DROP FUNCTION IF EXISTS public.table_session_advance(uuid, uuid, uuid, text);
-- DROP FUNCTION IF EXISTS public.table_session_open(uuid, uuid, uuid, integer, text);
-- DROP FUNCTION IF EXISTS public.restaurant_table_create(uuid, uuid, text, text, integer);
-- DROP TABLE IF EXISTS public.table_sessions;
-- DROP TABLE IF EXISTS public.restaurant_tables;
