-- ============================================================================
-- docs/VERIFY-product-session-length-01.sql — read-only. Run each block separately.
-- ============================================================================

-- 1. The column and its range check exist
SELECT
  EXISTS (SELECT 1 FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = 'products'
             AND column_name = 'session_duration_min') AS column_exists,
  EXISTS (SELECT 1 FROM pg_constraint
           WHERE conname = 'products_session_duration_min_range') AS range_check_exists;

-- 2. No product was given a length by the migration (expected 0 right after it)
SELECT count(*) AS products_with_length
  FROM public.products
 WHERE session_duration_min IS NOT NULL;
