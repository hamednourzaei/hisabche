-- ============================================
-- docs/project-change-orders-01-migration.sql
--
-- P0 / X16: Persistent Project Change Orders with workspace_id isolation,
-- idempotency, budget impact tracking, and manager approval workflow.
-- Additive, idempotent. Human-applied only.
-- ============================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.project_change_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  original_budget_minor bigint NOT NULL CHECK (original_budget_minor >= 0),
  delta_minor bigint NOT NULL,
  revised_budget_minor bigint NOT NULL CHECK (revised_budget_minor >= 0),
  estimated_cost_delta_minor bigint NOT NULL DEFAULT 0,
  net_margin_delta_minor bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('pending_approval', 'approved', 'rejected')),
  idempotency_key text,
  created_by uuid NOT NULL,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_project_change_orders_ws_proj
  ON public.project_change_orders (workspace_id, project_id, created_at DESC);

ALTER TABLE public.project_change_orders ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.project_change_orders FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.project_change_orders TO service_role;

DO $lockdown$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'project_change_orders'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.project_change_orders', r.policyname);
  END LOOP;
END $lockdown$;
REVOKE ALL ON TABLE public.project_change_orders FROM PUBLIC, anon, authenticated;

COMMIT;

-- Rollback:
-- DROP TABLE IF EXISTS public.project_change_orders;
