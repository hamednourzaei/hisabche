-- ============================================
-- docs/plan-limits-atomicity-01-migration.sql
--
-- Atomic enforcement of the per-workspace public-link ceiling.
--
-- DEFECT THIS CLOSES
--   `createPublicLink` counted the links, compared the count to the plan ceiling
--   and then INSERTed — three separate statements. Two requests arriving together
--   both read "4 of 5 used" and both inserted, so a plan of 5 ended with 6 links.
--   supabase-js cannot open a transaction, so the only place the count and the
--   INSERT can share one lock is a Postgres function.
--
-- WHAT THIS ADDS
--   public.create_public_link_within_limit(...)
--     * takes pg_advisory_xact_lock(hashtext(workspace_id || ':public_links')),
--       so the count + INSERT for one workspace are serialised;
--     * counts only LIVE links (revoked_at IS NULL and not expired) — revoking or
--       deleting a link frees a slot, an expired link stops consuming one;
--     * raises SQLSTATE P0001 with 'PLAN_LIMIT_REACHED:public_links:<max>:<used>'
--       when the ceiling is reached, which the service maps to PlanLimitError (402);
--     * inserts and returns the row in the same statement.
--
--   The ceiling itself (`p_max_links`, NULL = unlimited) is still resolved in
--   backend/src/services/plan-limits.service.ts from the plan/workspace settings.
--   This function enforces the number it is given; it does not re-implement the
--   policy layers.
--
-- Status: PENDING HUMAN CONFIRMATION (do not execute against live DB from agent)
-- ============================================

BEGIN;

CREATE OR REPLACE FUNCTION public.create_public_link_within_limit(
  p_workspace_id uuid,
  p_actor_id uuid,
  p_target_type text,
  p_target_id uuid,
  p_token_hash text,
  p_expires_at timestamptz,
  p_channel text,
  p_branch_id uuid,
  p_max_links integer
)
RETURNS public.public_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_used integer;
  v_row public.public_links;
BEGIN
  -- Serialise every create for this workspace (and only this workspace).
  PERFORM pg_advisory_xact_lock(hashtext(p_workspace_id::text || ':public_links')::bigint);

  IF p_max_links IS NOT NULL THEN
    SELECT count(*)::int
      INTO v_used
      FROM public.public_links
     WHERE workspace_id = p_workspace_id
       AND revoked_at IS NULL
       AND (expires_at IS NULL OR expires_at > now());

    IF v_used >= p_max_links THEN
      RAISE EXCEPTION 'PLAN_LIMIT_REACHED:public_links:%:%', p_max_links, v_used
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  INSERT INTO public.public_links (
    workspace_id, target_type, target_id, token_hash, expires_at, created_by, channel, branch_id
  ) VALUES (
    p_workspace_id, p_target_type, p_target_id, p_token_hash, p_expires_at,
    p_actor_id, p_channel, p_branch_id
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END $$;

REVOKE ALL ON FUNCTION public.create_public_link_within_limit(
  uuid, uuid, text, uuid, text, timestamptz, text, uuid, integer
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_public_link_within_limit(
  uuid, uuid, text, uuid, text, timestamptz, text, uuid, integer
) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- Rollback:
-- DROP FUNCTION IF EXISTS public.create_public_link_within_limit(
--   uuid, uuid, text, uuid, text, timestamptz, text, uuid, integer
-- );
