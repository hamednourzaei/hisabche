-- ============================================
-- docs/core-ops-extensions-01-migration.sql
--
-- Additive idempotent migration for:
--   1. cold_storage_logs (Cold chain temperature & hygiene logs)
--   2. operational_checklists (Daily opening/closing/hygiene/safety checklists)
--   3. joint_cost_allocations (Carcass & by-product joint-cost allocation ledger)
--
-- Status: PENDING HUMAN CONFIRMATION (do not execute against live DB from agent)
-- ============================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.cold_storage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  warehouse_id UUID REFERENCES public.warehouses(id) ON DELETE SET NULL,
  zone_name TEXT NOT NULL CHECK (char_length(zone_name) BETWEEN 1 AND 120),
  temperature_celsius NUMERIC(6, 2) NOT NULL CHECK (temperature_celsius BETWEEN -80 AND 100),
  min_temp_celsius NUMERIC(6, 2) NOT NULL CHECK (min_temp_celsius BETWEEN -80 AND 100),
  max_temp_celsius NUMERIC(6, 2) NOT NULL CHECK (max_temp_celsius BETWEEN -80 AND 100),
  humidity_percent NUMERIC(5, 2) CHECK (humidity_percent IS NULL OR (humidity_percent >= 0 AND humidity_percent <= 100)),
  hygiene_passed BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL CHECK (status IN ('normal', 'warning', 'breach')),
  notes TEXT,
  recorded_by UUID,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cold_storage_logs_ws_recorded
  ON public.cold_storage_logs (workspace_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS public.operational_checklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  checklist_type TEXT NOT NULL CHECK (checklist_type IN ('opening', 'closing', 'hygiene', 'safety')),
  checklist_date DATE NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_count INTEGER NOT NULL DEFAULT 0 CHECK (completed_count >= 0),
  total_count INTEGER NOT NULL DEFAULT 0 CHECK (total_count >= 0),
  status TEXT NOT NULL CHECK (status IN ('pending', 'partial', 'completed')),
  notes TEXT,
  completed_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_operational_checklists_ws_date
  ON public.operational_checklists (workspace_id, checklist_date DESC, checklist_type);

CREATE TABLE IF NOT EXISTS public.joint_cost_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  source_label TEXT NOT NULL CHECK (char_length(source_label) BETWEEN 1 AND 160),
  method TEXT NOT NULL CHECK (method IN ('weight', 'sales_value')),
  total_input_weight_grams INTEGER NOT NULL CHECK (total_input_weight_grams > 0),
  total_cost_minor BIGINT NOT NULL CHECK (total_cost_minor >= 0),
  usable_output_weight_grams INTEGER NOT NULL CHECK (usable_output_weight_grams >= 0),
  waste_weight_grams INTEGER NOT NULL CHECK (waste_weight_grams >= 0),
  outputs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_joint_cost_allocations_ws_created
  ON public.joint_cost_allocations (workspace_id, created_at DESC);

-- Least-privilege grants
REVOKE ALL ON TABLE public.cold_storage_logs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.operational_checklists FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.joint_cost_allocations FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cold_storage_logs TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.operational_checklists TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.joint_cost_allocations TO authenticated, service_role;

ALTER TABLE public.cold_storage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operational_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.joint_cost_allocations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'cold_storage_logs' AND policyname = 'cold_storage_logs_ws_isolation'
  ) THEN
    CREATE POLICY cold_storage_logs_ws_isolation ON public.cold_storage_logs
      USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()))
      WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'operational_checklists' AND policyname = 'operational_checklists_ws_isolation'
  ) THEN
    CREATE POLICY operational_checklists_ws_isolation ON public.operational_checklists
      USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()))
      WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'joint_cost_allocations' AND policyname = 'joint_cost_allocations_ws_isolation'
  ) THEN
    CREATE POLICY joint_cost_allocations_ws_isolation ON public.joint_cost_allocations
      USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()))
      WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));
  END IF;
END $$;

COMMIT;

-- ============================================
-- ROLLBACK (run manually only if reverting)
-- ============================================
-- DROP TABLE IF EXISTS public.joint_cost_allocations;
-- DROP TABLE IF EXISTS public.operational_checklists;
-- DROP TABLE IF EXISTS public.cold_storage_logs;
