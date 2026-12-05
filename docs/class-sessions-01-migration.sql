-- ============================================================================
-- docs/class-sessions-01-migration.sql
--
-- A teacher's class, complete (owner, 5 Dec 2026):
--   · private or group                     → appointments.class_kind
--   · an online class has its link         → appointments.meeting_url
--   · «every week, N weeks»                → appointments.recurrence_group_id
--   · how many students a group takes      → appointments.capacity
--   · each student's attendance, and the
--     invoice issued when they attended    → appointment_participants
--
-- One booking = one session. A group session keeps its students in
-- appointment_participants; appointments.customer_id stays NOT NULL and holds
-- the first student, so every existing reader keeps working.
--
-- create_class_sessions() writes all sessions of a series and their students in
-- ONE transaction (supabase-js has none): a weekly series never lands half-made.
--
-- SAFE TO RE-RUN. Additive. Run docs/VERIFY-class-sessions-01.sql after.
-- NOT run by the assistant against any live database.
-- ============================================================================

ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS class_kind text;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS meeting_url text;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS recurrence_group_id uuid;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS capacity integer;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointments_class_kind_check') THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_class_kind_check
      CHECK (class_kind IS NULL OR class_kind IN ('private', 'group'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointments_meeting_url_check') THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_meeting_url_check
      CHECK (meeting_url IS NULL OR (meeting_url ~* '^https?://' AND length(meeting_url) <= 500));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointments_capacity_check') THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_capacity_check
      CHECK (capacity IS NULL OR capacity BETWEEN 1 AND 200);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS appointments_recurrence_idx
  ON public.appointments (workspace_id, recurrence_group_id)
  WHERE recurrence_group_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.appointment_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  appointment_id uuid NOT NULL REFERENCES public.appointments (id) ON DELETE CASCADE,
  customer_id uuid NOT NULL,
  attendance text NOT NULL DEFAULT 'expected'
    CHECK (attendance IN ('expected', 'present', 'absent', 'excused')),
  invoice_id uuid,
  marked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT appointment_participants_once UNIQUE (appointment_id, customer_id)
);

CREATE INDEX IF NOT EXISTS appointment_participants_appointment_idx
  ON public.appointment_participants (workspace_id, appointment_id);
CREATE INDEX IF NOT EXISTS appointment_participants_customer_idx
  ON public.appointment_participants (workspace_id, customer_id);

ALTER TABLE public.appointment_participants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.appointment_participants FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON public.appointment_participants FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointment_participants TO service_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointment_participants TO authenticated;
    DROP POLICY IF EXISTS appointment_participants_workspace_members ON public.appointment_participants;
    EXECUTE $p$
      CREATE POLICY appointment_participants_workspace_members ON public.appointment_participants
        FOR ALL
        USING (
          workspace_id IN (
            SELECT wm.workspace_id FROM public.workspace_members wm
             WHERE wm.user_id = (SELECT auth.uid())
               AND wm.has_access = true
               AND wm.suspended_at IS NULL
          )
        )
        WITH CHECK (
          workspace_id IN (
            SELECT wm.workspace_id FROM public.workspace_members wm
             WHERE wm.user_id = (SELECT auth.uid())
               AND wm.has_access = true
               AND wm.suspended_at IS NULL
          )
        )
    $p$;
  END IF;
END $$;

-- ─── create_class_sessions ─────────────────────────────────────────────────
-- p_windows: [{"start": "<iso>", "end": "<iso>"}, …] — one per session (1–52).
-- Answers {"recurrence_group_id": uuid|null, "appointment_ids": [uuid, …]}.
-- Refusals (RAISE, nothing written):
--   CLASS_NO_SESSIONS · CLASS_TOO_MANY_SESSIONS · CLASS_NO_STUDENTS
--   CLASS_PRIVATE_ONE_STUDENT · CLASS_OVER_CAPACITY · CLASS_CUSTOMER_NOT_FOUND
--   CLASS_WINDOW_INVALID
CREATE OR REPLACE FUNCTION public.create_class_sessions(
  p_workspace_id uuid,
  p_customer_ids uuid[],
  p_service_product_id uuid,
  p_staff_employee_id uuid,
  p_class_kind text,
  p_meeting_url text,
  p_capacity integer,
  p_notes text,
  p_windows jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_students uuid[];
  v_count int;
  v_found int;
  v_sessions int;
  v_group uuid;
  v_window jsonb;
  v_start timestamptz;
  v_end timestamptz;
  v_id uuid;
  v_ids uuid[] := ARRAY[]::uuid[];
BEGIN
  SELECT array_agg(DISTINCT s) INTO v_students FROM unnest(coalesce(p_customer_ids, ARRAY[]::uuid[])) s;
  v_count := coalesce(array_length(v_students, 1), 0);
  v_sessions := CASE WHEN jsonb_typeof(p_windows) = 'array' THEN jsonb_array_length(p_windows) ELSE 0 END;

  IF v_sessions = 0 THEN RAISE EXCEPTION 'CLASS_NO_SESSIONS'; END IF;
  IF v_sessions > 52 THEN RAISE EXCEPTION 'CLASS_TOO_MANY_SESSIONS'; END IF;
  IF v_count = 0 THEN RAISE EXCEPTION 'CLASS_NO_STUDENTS'; END IF;
  IF p_class_kind = 'private' AND v_count <> 1 THEN RAISE EXCEPTION 'CLASS_PRIVATE_ONE_STUDENT'; END IF;
  IF p_capacity IS NOT NULL AND v_count > p_capacity THEN RAISE EXCEPTION 'CLASS_OVER_CAPACITY'; END IF;

  SELECT count(*) INTO v_found
    FROM public.customers c
   WHERE c.workspace_id = p_workspace_id
     AND c.id = ANY (v_students);
  IF v_found <> v_count THEN RAISE EXCEPTION 'CLASS_CUSTOMER_NOT_FOUND'; END IF;

  v_group := CASE WHEN v_sessions > 1 THEN gen_random_uuid() ELSE NULL END;

  FOR v_window IN SELECT value FROM jsonb_array_elements(p_windows) LOOP
    v_start := (v_window ->> 'start')::timestamptz;
    v_end := (v_window ->> 'end')::timestamptz;
    IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN
      RAISE EXCEPTION 'CLASS_WINDOW_INVALID';
    END IF;

    INSERT INTO public.appointments (
      workspace_id, customer_id, staff_employee_id, service_product_id,
      start_time, end_time, status, notes,
      class_kind, meeting_url, recurrence_group_id, capacity
    ) VALUES (
      p_workspace_id, v_students[1], p_staff_employee_id, p_service_product_id,
      v_start, v_end, 'scheduled', p_notes,
      p_class_kind, p_meeting_url, v_group, p_capacity
    )
    RETURNING id INTO v_id;

    INSERT INTO public.appointment_participants (workspace_id, appointment_id, customer_id)
    SELECT p_workspace_id, v_id, s FROM unnest(v_students) s;

    v_ids := v_ids || v_id;
  END LOOP;

  RETURN jsonb_build_object('recurrence_group_id', v_group, 'appointment_ids', to_jsonb(v_ids));
END;
$$;

REVOKE ALL ON FUNCTION public.create_class_sessions(uuid, uuid[], uuid, uuid, text, text, integer, text, jsonb) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.create_class_sessions(uuid, uuid[], uuid, uuid, text, text, integer, text, jsonb) TO service_role;
  END IF;
END $$;

-- ─── ROLLBACK BLOCK ────────────────────────────────────────────────────────
-- DROP FUNCTION IF EXISTS public.create_class_sessions(uuid, uuid[], uuid, uuid, text, text, integer, text, jsonb);
-- DROP TABLE IF EXISTS public.appointment_participants;
-- DROP INDEX IF EXISTS public.appointments_recurrence_idx;
-- ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_capacity_check;
-- ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_meeting_url_check;
-- ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_class_kind_check;
-- ALTER TABLE public.appointments DROP COLUMN IF EXISTS capacity;
-- ALTER TABLE public.appointments DROP COLUMN IF EXISTS recurrence_group_id;
-- ALTER TABLE public.appointments DROP COLUMN IF EXISTS meeting_url;
-- ALTER TABLE public.appointments DROP COLUMN IF EXISTS class_kind;
