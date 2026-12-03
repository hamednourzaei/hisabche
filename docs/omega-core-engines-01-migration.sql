-- ============================================
-- docs/omega-core-engines-01-migration.sql
--
-- Additive, idempotent migration persisting OMEGA 500 Core Engine records:
--   1. omega_fraud_scans (Domain 18: fraud & SoD scan history + alerts)
--   2. omega_ifrs16_leases (Domain 40: IFRS 16 ROU & lease liability schedules)
--   3. omega_customs_declarations (Domain 49: HS duty, VAT & landed cost records)
--   4. omega_ssp_allocations (Domain 28: ASC 606 SSP revenue allocations)
--   5. omega_dropship_orders (Domain 21/22: dropship routing & net margin records)
--   6. omega_transfer_pricing_records (Domain 14/15: arm's-length & minority interest)
--   7. omega_utility_bills (Domain 13: meter reading & tariff validation records)
--   8. omega_carbon_records (Domain 50: Scope 1/2/3 CO2e & shadow cost records)
--
-- Status: PENDING HUMAN CONFIRMATION (do not execute against live DB from agent)
-- ============================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.omega_fraud_scans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  scanned_count INTEGER NOT NULL CHECK (scanned_count >= 0),
  alerts_count INTEGER NOT NULL CHECK (alerts_count >= 0),
  alerts JSONB NOT NULL DEFAULT '[]'::jsonb,
  benford JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_omega_fraud_scans_ws_idem
  ON public.omega_fraud_scans (workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.omega_ifrs16_leases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contract_id UUID,
  lease_label TEXT NOT NULL DEFAULT 'Lease',
  classification TEXT NOT NULL CHECK (classification IN ('SHORT_TERM_EXEMPT', 'ON_BALANCE_SHEET_ROU')),
  initial_liability_minor BIGINT NOT NULL CHECK (initial_liability_minor >= 0),
  initial_rou_minor BIGINT NOT NULL CHECK (initial_rou_minor >= 0),
  term_months INTEGER NOT NULL CHECK (term_months > 0),
  annual_discount_rate_bps INTEGER NOT NULL CHECK (annual_discount_rate_bps >= 0),
  schedule JSONB NOT NULL DEFAULT '[]'::jsonb,
  idempotency_key TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_omega_ifrs16_leases_ws_idem
  ON public.omega_ifrs16_leases (workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.omega_customs_declarations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  purchase_order_id UUID,
  total_duty_minor BIGINT NOT NULL CHECK (total_duty_minor >= 0),
  total_excise_minor BIGINT NOT NULL CHECK (total_excise_minor >= 0),
  total_import_vat_minor BIGINT NOT NULL CHECK (total_import_vat_minor >= 0),
  grand_total_landed_minor BIGINT NOT NULL CHECK (grand_total_landed_minor >= 0),
  lines JSONB NOT NULL DEFAULT '[]'::jsonb,
  idempotency_key TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_omega_customs_decl_ws_idem
  ON public.omega_customs_declarations (workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.omega_ssp_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  invoice_id UUID,
  transaction_price_minor BIGINT NOT NULL CHECK (transaction_price_minor >= 0),
  allocations JSONB NOT NULL DEFAULT '[]'::jsonb,
  idempotency_key TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_omega_ssp_alloc_ws_idem
  ON public.omega_ssp_allocations (workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.omega_dropship_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  sales_order_id UUID,
  sku TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  selected_supplier_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('ROUTED', 'UNFULFILLABLE')),
  marketplace_fee_minor BIGINT NOT NULL DEFAULT 0,
  net_margin_minor BIGINT NOT NULL DEFAULT 0,
  result JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_omega_dropship_ws_idem
  ON public.omega_dropship_orders (workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.omega_transfer_pricing_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  record_kind TEXT NOT NULL CHECK (record_kind IN ('TRANSFER_PRICE', 'MINORITY_INTEREST')),
  method TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  result JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_omega_tp_ws_idem
  ON public.omega_transfer_pricing_records (workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.omega_utility_bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  meter_label TEXT NOT NULL DEFAULT 'Primary Meter',
  valid_reading BOOLEAN NOT NULL,
  consumption_units NUMERIC(14, 4),
  expected_amount_minor BIGINT,
  billed_amount_minor BIGINT NOT NULL CHECK (billed_amount_minor >= 0),
  variance_minor BIGINT,
  within_tolerance BOOLEAN NOT NULL,
  idempotency_key TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_omega_utility_ws_idem
  ON public.omega_utility_bills (workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.omega_carbon_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  period_label TEXT NOT NULL DEFAULT 'Current Period',
  gross_kg_co2e NUMERIC(14, 4) NOT NULL CHECK (gross_kg_co2e >= 0),
  net_kg_co2e NUMERIC(14, 4) NOT NULL CHECK (net_kg_co2e >= 0),
  shadow_carbon_cost_minor BIGINT NOT NULL CHECK (shadow_carbon_cost_minor >= 0),
  idempotency_key TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_omega_carbon_ws_idem
  ON public.omega_carbon_records (workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- The membership oracle used by the RLS policies below. `tenancy-rls.sql` owns the
-- canonical definition; it is recreated here (idempotently) so this migration also
-- leaves a database that never ran that file with working policies instead of
-- tables that are row-secured but have no policy at all.
CREATE OR REPLACE FUNCTION public.auth_workspace_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT m.workspace_id
    FROM public.workspace_members m
   WHERE m.user_id = (SELECT auth.uid())
     AND m.has_access = true
     AND m.suspended_at IS NULL
$$;

REVOKE ALL ON FUNCTION public.auth_workspace_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auth_workspace_ids() TO authenticated;

-- Least-privilege grants + RLS
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'omega_fraud_scans',
    'omega_ifrs16_leases',
    'omega_customs_declarations',
    'omega_ssp_allocations',
    'omega_dropship_orders',
    'omega_transfer_pricing_records',
    'omega_utility_bills',
    'omega_carbon_records'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated;', t);
    -- Authenticated users keep CRUD, constrained by the workspace policy below.
    -- Without this grant the tables are row-secured but unusable for a logged-in
    -- user, which is not what a `TO authenticated` policy promises.
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated;', t);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role;', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', t || '_ws_isolation', t);
    EXECUTE format(
      $f$CREATE POLICY %I ON public.%I
           FOR ALL TO authenticated
           USING (workspace_id IN (SELECT public.auth_workspace_ids()))
           WITH CHECK (workspace_id IN (SELECT public.auth_workspace_ids()))$f$,
      t || '_ws_isolation', t);
  END LOOP;
END $$;

COMMIT;

-- Rollback:
-- DROP TABLE IF EXISTS public.omega_carbon_records;
-- DROP TABLE IF EXISTS public.omega_utility_bills;
-- DROP TABLE IF EXISTS public.omega_transfer_pricing_records;
-- DROP TABLE IF EXISTS public.omega_dropship_orders;
-- DROP TABLE IF EXISTS public.omega_ssp_allocations;
-- DROP TABLE IF EXISTS public.omega_customs_declarations;
-- DROP TABLE IF EXISTS public.omega_ifrs16_leases;
-- DROP TABLE IF EXISTS public.omega_fraud_scans;
