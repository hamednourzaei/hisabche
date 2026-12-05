-- VERIFY docs/invoice-tax-status-01-migration.sql — read-only. Every row should say PASS.
SELECT 'invoices.tax_status' AS item,
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = 'invoices' AND column_name = 'tax_status')
            THEN 'PASS' ELSE 'FAIL' END AS status
UNION ALL
SELECT 'invoices_tax_status_check',
       CASE WHEN EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoices_tax_status_check')
            THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'invoices_tax_failed_idx',
       CASE WHEN to_regclass('public.invoices_tax_failed_idx') IS NOT NULL THEN 'PASS' ELSE 'FAIL' END;
