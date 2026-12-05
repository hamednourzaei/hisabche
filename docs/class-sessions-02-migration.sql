-- ============================================================================
-- docs/class-sessions-02-migration.sql
--
-- Move a whole weekly series at once (owner, 5 Dec 2026): «the class moves
-- from 10:00 to 11:00 from next week on».
--
-- shift_class_series() moves every LIVE session (scheduled/confirmed) of one
-- series that starts at or after p_from by p_minutes, in ONE statement inside
-- one transaction: either all of them move or none does.
--   · a staffed clash is refused by the exclusion constraint (23P01);
--   · a solo clash (no staff) is refused with SCHEDULE_OVERLAP unless the person
--     chose to keep both (p_allow_overlap) — the same rule as one booking.
-- Answers the number of sessions moved.
--
-- Requires docs/class-sessions-01-migration.sql. SAFE TO RE-RUN. Additive.
-- Run docs/VERIFY-class-sessions-02.sql after. NOT run by the assistant live.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.shift_class_series(
  p_workspace_id uuid,
  p_recurrence_group_id uuid,
  p_from timestamptz,
  p_minutes integer,
  p_allow_overlap boolean
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_delta interval;
  v_moved integer;
BEGIN
  IF p_minutes IS NULL OR p_minutes = 0 OR abs(p_minutes) > 10080 THEN
    RAISE EXCEPTION 'CLASS_SHIFT_INVALID';
  END IF;
  v_delta := make_interval(mins => p_minutes);

  IF NOT coalesce(p_allow_overlap, false) AND EXISTS (
    SELECT 1
      FROM public.appointments moved
      JOIN public.appointments other
        ON other.workspace_id = moved.workspace_id
       AND other.staff_employee_id IS NULL
       AND other.status <> 'cancelled'
       AND other.recurrence_group_id IS DISTINCT FROM moved.recurrence_group_id
       AND other.start_time < moved.end_time + v_delta
       AND other.end_time > moved.start_time + v_delta
     WHERE moved.workspace_id = p_workspace_id
       AND moved.recurrence_group_id = p_recurrence_group_id
       AND moved.staff_employee_id IS NULL
       AND moved.status IN ('scheduled', 'confirmed')
       AND moved.start_time >= p_from
  ) THEN
    RAISE EXCEPTION 'SCHEDULE_OVERLAP';
  END IF;

  UPDATE public.appointments
     SET start_time = start_time + v_delta,
         end_time = end_time + v_delta
   WHERE workspace_id = p_workspace_id
     AND recurrence_group_id = p_recurrence_group_id
     AND status IN ('scheduled', 'confirmed')
     AND start_time >= p_from;
  GET DIAGNOSTICS v_moved = ROW_COUNT;
  RETURN v_moved;
END;
$$;

REVOKE ALL ON FUNCTION public.shift_class_series(uuid, uuid, timestamptz, integer, boolean) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.shift_class_series(uuid, uuid, timestamptz, integer, boolean) TO service_role;
  END IF;
END $$;

-- ─── ROLLBACK BLOCK ────────────────────────────────────────────────────────
-- DROP FUNCTION IF EXISTS public.shift_class_series(uuid, uuid, timestamptz, integer, boolean);
