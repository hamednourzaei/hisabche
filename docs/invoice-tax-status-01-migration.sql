-- ============================================================================
-- docs/invoice-tax-status-01-migration.sql
--
-- A failed tax computation, recorded so it can be retried (owner, 5 Dec 2026 —
-- Part C: «tax failure auto-retry»).
--
-- InvoiceService.create() writes `tax_status = 'failed'` when the tax core
-- could not freeze an invoice's tax — but no migration ever created the
-- column, and the write was not awaited, so the failure was recorded nowhere.
-- The comment beside it said «recorded durably so it can be retried»; it was not.
--
--   NULL       tax never failed for this invoice (every existing row)
--   'failed'   the tax snapshot is missing; workers/invoice-tax-retry retries it
--   'computed' a retry froze it
--
-- The ledger is NOT affected by a retry: it books the tax derived from the
-- lines at creation (money.taxTotal). The retry only writes the frozen tax
-- snapshot and invoice_tax_lines the tax return reads (both idempotent).
--
-- SAFE TO RE-RUN. Additive. Run docs/VERIFY-invoice-tax-status-01.sql after.
-- NOT run by the assistant against any live database.
-- ============================================================================

ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS tax_status text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoices_tax_status_check') THEN
    ALTER TABLE public.invoices
      ADD CONSTRAINT invoices_tax_status_check
      CHECK (tax_status IS NULL OR tax_status IN ('failed', 'computed'));
  END IF;
END $$;

-- The retry reads only the failed ones: a partial index stays tiny.
CREATE INDEX IF NOT EXISTS invoices_tax_failed_idx
  ON public.invoices (created_at)
  WHERE tax_status = 'failed';

-- ─── ROLLBACK BLOCK ────────────────────────────────────────────────────────
-- DROP INDEX IF EXISTS public.invoices_tax_failed_idx;
-- ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_tax_status_check;
-- ALTER TABLE public.invoices DROP COLUMN IF EXISTS tax_status;
