-- ============================================
-- docs/payment-gateway-events-01-migration.sql
--
-- P0 / P1 (X10): Append-only immutable event trail for gateway & offline card
-- state transitions + HMAC webhook verification log.
-- Additive, idempotent. Human-applied only.
-- ============================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.payment_gateway_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  from_state text,
  to_state text NOT NULL CHECK (
    to_state IN ('queued_offline', 'pending_capture', 'captured', 'declined', 'voided')
  ),
  gateway_name text,
  external_ref text,
  fee_minor integer NOT NULL DEFAULT 0 CHECK (fee_minor >= 0),
  signature_verified boolean NOT NULL DEFAULT false,
  reason text,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_gateway_events_ws_pay
  ON public.payment_gateway_events (workspace_id, payment_id, created_at ASC);

ALTER TABLE public.payment_gateway_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.payment_gateway_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.payment_gateway_events TO service_role;

DO $lockdown$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'payment_gateway_events'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.payment_gateway_events', r.policyname);
  END LOOP;
END $lockdown$;
ALTER TABLE public.payment_gateway_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payment_gateway_events FROM PUBLIC, anon, authenticated;

COMMIT;

-- Rollback:
-- DROP TABLE IF EXISTS public.payment_gateway_events;
