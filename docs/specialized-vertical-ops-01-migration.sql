-- ============================================================================
-- docs/specialized-vertical-ops-01-migration.sql
--
-- Single-Core Vertical Operations Engine supporting all 13 specialized
-- business capabilities without duplicating core tables:
--   room_nights, pharmacy_prescription, pharmacy_dispensing, insurance_claims,
--   optical_prescription, lens_order, laundry_item_tracking,
--   fuel_tank_reconciliation, print_job, travel_booking, supplier_settlement,
--   clinical_record, health_data_access
--
-- Tenant-isolated (`workspace_id`), additive, idempotent, safe to re-run.
-- RUN ORDER: this file, then docs/VERIFY-specialized-vertical-ops-01.sql.
-- NOTE: Post-migration verification queries live in docs/VERIFY-specialized-vertical-ops-01.sql
-- (status: PENDING HUMAN CONFIRMATION until applied to target Supabase).
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.vertical_operation_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  capability_key text NOT NULL CHECK (
    capability_key IN (
      'room_nights',
      'pharmacy_prescription',
      'pharmacy_dispensing',
      'insurance_claims',
      'optical_prescription',
      'lens_order',
      'laundry_item_tracking',
      'fuel_tank_reconciliation',
      'print_job',
      'travel_booking',
      'supplier_settlement',
      'clinical_record',
      'health_data_access'
    )
  ),
  reference_code text NOT NULL CHECK (char_length(btrim(reference_code)) >= 1),
  title text NOT NULL CHECK (char_length(btrim(title)) >= 1),
  party_id uuid,
  related_record_id uuid,
  amount_minor bigint CHECK (amount_minor IS NULL OR amount_minor >= 0),
  currency text CHECK (currency IS NULL OR (char_length(currency) BETWEEN 3 AND 6)),
  quantity_milli bigint CHECK (quantity_milli IS NULL OR quantity_milli >= 0),
  status text NOT NULL DEFAULT 'open' CHECK (
    status IN ('open', 'in_progress', 'completed', 'verified', 'settled', 'cancelled')
  ),
  event_date date NOT NULL DEFAULT CURRENT_DATE,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  client_request_id text
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_vertical_ops_idemp
  ON public.vertical_operation_records (workspace_id, client_request_id)
  WHERE client_request_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_vertical_ops_ws_cap
  ON public.vertical_operation_records (workspace_id, capability_key, event_date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_vertical_ops_related
  ON public.vertical_operation_records (workspace_id, related_record_id)
  WHERE related_record_id IS NOT NULL AND deleted_at IS NULL;

ALTER TABLE public.vertical_operation_records ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.vertical_operation_records FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.vertical_operation_records TO authenticated;
GRANT ALL ON TABLE public.vertical_operation_records TO service_role;

DROP POLICY IF EXISTS vertical_ops_select_member ON public.vertical_operation_records;
DROP POLICY IF EXISTS vertical_ops_insert_member ON public.vertical_operation_records;
DROP POLICY IF EXISTS vertical_ops_update_member ON public.vertical_operation_records;

CREATE POLICY vertical_ops_select_member
  ON public.vertical_operation_records
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspace_members m
      WHERE m.workspace_id = vertical_operation_records.workspace_id
        AND m.user_id = auth.uid()
    )
  );

CREATE OR REPLACE FUNCTION public.record_vertical_operation(
  p_workspace_id uuid,
  p_capability_key text,
  p_reference_code text,
  p_title text,
  p_party_id uuid DEFAULT NULL,
  p_related_record_id uuid DEFAULT NULL,
  p_amount_minor bigint DEFAULT NULL,
  p_currency text DEFAULT NULL,
  p_quantity_milli bigint DEFAULT NULL,
  p_status text DEFAULT 'open',
  p_event_date date DEFAULT CURRENT_DATE,
  p_metadata jsonb DEFAULT '{}'::jsonb,
  p_created_by uuid DEFAULT NULL,
  p_client_request_id text DEFAULT NULL
)
RETURNS public.vertical_operation_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing public.vertical_operation_records;
  v_inserted public.vertical_operation_records;
BEGIN
  IF p_workspace_id IS NULL THEN
    RAISE EXCEPTION 'VERTICAL_OP_WORKSPACE_REQUIRED';
  END IF;

  IF p_client_request_id IS NOT NULL AND char_length(btrim(p_client_request_id)) > 0 THEN
    SELECT *
    INTO v_existing
    FROM public.vertical_operation_records
    WHERE workspace_id = p_workspace_id
      AND client_request_id = p_client_request_id
    LIMIT 1;

    IF FOUND THEN
      RETURN v_existing;
    END IF;
  END IF;

  IF p_capability_key = 'health_data_access'
     AND (p_metadata IS NULL OR char_length(btrim(COALESCE(p_metadata->>'accessReason', ''))) = 0) THEN
    RAISE EXCEPTION 'HEALTH_DATA_ACCESS_REASON_REQUIRED';
  END IF;

  INSERT INTO public.vertical_operation_records (
    workspace_id,
    capability_key,
    reference_code,
    title,
    party_id,
    related_record_id,
    amount_minor,
    currency,
    quantity_milli,
    status,
    event_date,
    metadata,
    created_by,
    client_request_id
  ) VALUES (
    p_workspace_id,
    p_capability_key,
    btrim(p_reference_code),
    btrim(p_title),
    p_party_id,
    p_related_record_id,
    p_amount_minor,
    CASE WHEN p_currency IS NULL THEN NULL ELSE upper(btrim(p_currency)) END,
    p_quantity_milli,
    COALESCE(NULLIF(btrim(p_status), ''), 'open'),
    COALESCE(p_event_date, CURRENT_DATE),
    COALESCE(p_metadata, '{}'::jsonb),
    p_created_by,
    NULLIF(btrim(p_client_request_id), '')
  )
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.record_vertical_operation(
  uuid, text, text, text, uuid, uuid, bigint, text, bigint, text, date, jsonb, uuid, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.record_vertical_operation(
  uuid, text, text, text, uuid, uuid, bigint, text, bigint, text, date, jsonb, uuid, text
) TO service_role;

COMMIT;

-- ============================================================================
-- ROLLBACK (manual only — verify no production records depend on it first)
-- ============================================================================
-- BEGIN;
-- DROP FUNCTION IF EXISTS public.record_vertical_operation(
--   uuid, text, text, text, uuid, uuid, bigint, text, bigint, text, date, jsonb, uuid, text
-- );
-- DROP TABLE IF EXISTS public.vertical_operation_records;
-- COMMIT;
