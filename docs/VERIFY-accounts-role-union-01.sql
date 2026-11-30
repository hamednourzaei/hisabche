-- VERIFY-accounts-role-union-01.sql — read-only. Every row must be ok=true.
SELECT 'constraint exists' AS check,
       (SELECT count(*) = 1 FROM pg_constraint
         WHERE conrelid = 'public.accounts'::regclass
           AND conname = 'accounts_role_check') AS ok
UNION ALL
SELECT 'fx_vault allowed',
       pg_get_constraintdef(oid) LIKE '%fx_vault%'
  FROM pg_constraint
 WHERE conrelid = 'public.accounts'::regclass AND conname = 'accounts_role_check'
UNION ALL
SELECT 'owner_capital allowed',
       pg_get_constraintdef(oid) LIKE '%owner_capital%'
  FROM pg_constraint
 WHERE conrelid = 'public.accounts'::regclass AND conname = 'accounts_role_check'
UNION ALL
SELECT 'manufacturing_overhead allowed',
       pg_get_constraintdef(oid) LIKE '%manufacturing_overhead%'
  FROM pg_constraint
 WHERE conrelid = 'public.accounts'::regclass AND conname = 'accounts_role_check'
UNION ALL
SELECT 'customer_advances allowed',
       pg_get_constraintdef(oid) LIKE '%customer_advances%'
  FROM pg_constraint
 WHERE conrelid = 'public.accounts'::regclass AND conname = 'accounts_role_check'
UNION ALL
SELECT 'supplier_advances allowed',
       pg_get_constraintdef(oid) LIKE '%supplier_advances%'
  FROM pg_constraint
 WHERE conrelid = 'public.accounts'::regclass AND conname = 'accounts_role_check'
UNION ALL
SELECT 'inventory_shrinkage allowed',
       pg_get_constraintdef(oid) LIKE '%inventory_shrinkage%'
  FROM pg_constraint
 WHERE conrelid = 'public.accounts'::regclass AND conname = 'accounts_role_check'
UNION ALL
SELECT 'bank_fees allowed',
       pg_get_constraintdef(oid) LIKE '%bank_fees%'
  FROM pg_constraint
 WHERE conrelid = 'public.accounts'::regclass AND conname = 'accounts_role_check'
UNION ALL
SELECT 'no existing row violates the union',
       NOT EXISTS (
         SELECT 1 FROM public.accounts
          WHERE role IS NOT NULL AND role NOT IN (
            'bank', 'cash', 'receivable', 'payable', 'tax',
            'inventory', 'cogs', 'sales', 'purchase',
            'retained_earnings', 'current_year_earnings',
            'salary_expense', 'fx_gain_loss', 'owner_capital', 'bank_fees',
            'deferred_revenue', 'inventory_loss', 'customer_advances',
            'inventory_shrinkage', 'inventory_gain', 'supplier_advances',
            'manufacturing_overhead', 'fx_vault'
          )
       ) AS ok;