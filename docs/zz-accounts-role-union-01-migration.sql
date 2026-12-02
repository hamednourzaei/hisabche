-- ============================================================================
-- zz-accounts-role-union-01-migration.sql
--
-- WHAT THIS ADDS (plain words):
--   accounts_role_check is rewritten by SEVEN migrations, each re-listing the
--   roles known at its time. On a fresh rebuild the runner applies non-ORDER
--   files by NAME, so `till-payments-01` lands LAST and its reduced list drops
--   fx_vault, owner_capital, bank_fees, deferred_revenue, inventory_loss,
--   customer_advances, supplier_advances, inventory_shrinkage, inventory_gain
--   and manufacturing_overhead. FX trades then fail with 23514
--   (accounts_role_check) the first time ensureExchangeAccounts provisions
--   fx_vault; opening capital, advances and manufacturing overhead break the
--   same way. This file re-adds the constraint as the UNION of every role any
--   of those migrations ever declared, so the final state no longer depends
--   on file-name luck.
--
--   The `zz-` prefix marks a FINAL reconciliation. Name order alone is NOT
--   enough: pg-mirror.ts retries a failed role-list migration (advances-02,
--   cycle-count-03, …) on a later pass, which can land AFTER this file and
--   rewrite the constraint back to a reduced list. applyFullSchema therefore
--   re-applies every `zz-*-migration.sql` once more after the retry loop, so
--   this union is guaranteed to be the final state regardless of retry order.
--   scripts/run-migrations.mjs applies non-ORDER files in name order (zz last).
--
-- RULES THE DATABASE HOLDS:
--   accounts.role is NULL or one of the 22 declared roles (union of
--   accounting-core, accounts-role-deferred-and-loss-01, advances-02,
--   customer-advances-01, cycle-count-03, exchange-03,
--   opening-capital-and-fees-01, phase-j-04-payroll-ledger, till-payments-01).
--   Widening only: no existing row can violate it, no role is removed.
--
-- ⚠️ PENDING HUMAN CONFIRMATION — NOT RUN ON THE LIVE DATABASE
--   After running: docs/VERIFY-accounts-role-union-01.sql (every row ok=true).
--   Must run AFTER: accounting-core-migration.sql (creates public.accounts).
--
-- SAFE TO RE-RUN: DROP CONSTRAINT IF EXISTS + ADD is idempotent.
-- ============================================================================

DO $$
BEGIN
  IF to_regclass('public.accounts') IS NULL THEN
    RAISE EXCEPTION 'Run accounting-core-migration.sql first (public.accounts missing)';
  END IF;
END $$;

ALTER TABLE public.accounts DROP CONSTRAINT IF EXISTS accounts_role_check;
ALTER TABLE public.accounts ADD CONSTRAINT accounts_role_check CHECK (
  role IS NULL OR role IN (
    'bank', 'cash', 'receivable', 'payable', 'tax',
    'inventory', 'cogs', 'sales', 'purchase',
    'retained_earnings', 'current_year_earnings',
    'salary_expense', 'fx_gain_loss', 'owner_capital', 'bank_fees',
    'deferred_revenue', 'inventory_loss', 'customer_advances',
    'inventory_shrinkage', 'inventory_gain', 'supplier_advances',
    'manufacturing_overhead', 'fx_vault'
  )
);

COMMENT ON CONSTRAINT accounts_role_check ON public.accounts IS
  'Union of every declared account role (zz-accounts-role-union-01). A rebuild must not end on a reduced list: name order once put till-payments-01 last and dropped fx_vault/owner_capital, breaking FX and opening capital.';

-- ============================================================================
-- ROLLBACK (what is lost / what is not):
--   Restores the till-payments-01 list. No data is lost, but FX trade
--   provisioning (fx_vault), opening capital (owner_capital), advances and
--   manufacturing overhead accounts become impossible again on this database.
--
-- ALTER TABLE public.accounts DROP CONSTRAINT IF EXISTS accounts_role_check;
-- ALTER TABLE public.accounts ADD CONSTRAINT accounts_role_check CHECK (
--   role IS NULL OR role IN (
--     'bank', 'cash', 'receivable', 'payable', 'tax',
--     'inventory', 'cogs', 'sales', 'purchase',
--     'retained_earnings', 'current_year_earnings',
--     'salary_expense', 'fx_gain_loss'
--   )
-- );
-- ============================================================================