-- ============================================================================
-- docs/VERIFY-specialized-vertical-ops-01.sql
-- Read-only post-migration verification queries (PENDING HUMAN CONFIRMATION).
-- ============================================================================

-- 1. Confirm table and RLS status
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname = 'vertical_operation_records';

-- 2. Confirm capability_key check constraint covers all 13 capabilities
SELECT
  conname,
  pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'public.vertical_operation_records'::regclass
  AND contype = 'c';

-- 3. Confirm indexes (including idempotency unique index)
SELECT
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename = 'vertical_operation_records'
ORDER BY indexname;

-- 4. Confirm atomic RPC exists with locked search_path
SELECT
  p.proname,
  p.prosecdef,
  p.proconfig
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'record_vertical_operation';
