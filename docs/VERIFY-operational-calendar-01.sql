-- ============================================================================
-- VERIFY — docs/operational-calendar-01-migration.sql
-- Read-only. Every row should say ok = true.
-- Post-migration verification query generated — PENDING HUMAN CONFIRMATION.
-- ============================================================================

SELECT 'table operational_events exists' AS check,
       to_regclass('public.operational_events') IS NOT NULL AS ok

UNION ALL
SELECT 'RLS enabled on operational_events', (
  SELECT c.relrowsecurity
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relname = 'operational_events'
)

UNION ALL
SELECT 'clients (anon, authenticated) cannot read operational_events', NOT EXISTS (
  SELECT 1 FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'operational_events'
     AND grantee IN ('anon', 'authenticated')
)

UNION ALL
SELECT 'the backend role holds the four verbs', (
  SELECT count(*) = 4
    FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'operational_events'
     AND grantee = 'service_role'
     AND privilege_type IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
)

UNION ALL
SELECT 'one calendar row per source record', EXISTS (
  SELECT 1 FROM pg_indexes
   WHERE schemaname = 'public' AND indexname = 'operational_events_source_uniq'
)

UNION ALL
SELECT 'the window index exists', EXISTS (
  SELECT 1 FROM pg_indexes
   WHERE schemaname = 'public' AND indexname = 'operational_events_window_idx'
)

UNION ALL
SELECT 'updated_at trigger is in place', EXISTS (
  SELECT 1 FROM pg_trigger
   WHERE tgrelid = 'public.operational_events'::regclass
     AND tgname = 'operational_events_touch_trg'
)

UNION ALL
SELECT 'reschedule function is SECURITY DEFINER', EXISTS (
  SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'reschedule_operational_event'
     AND p.prosecdef
)

UNION ALL
SELECT 'clients cannot execute the reschedule function', NOT (
  has_function_privilege('anon', 'public.reschedule_operational_event(uuid, uuid, timestamptz, timestamptz)', 'EXECUTE')
  OR has_function_privilege('authenticated', 'public.reschedule_operational_event(uuid, uuid, timestamptz, timestamptz)', 'EXECUTE')
)

UNION ALL
SELECT 'the backend role can execute the reschedule function',
  has_function_privilege('service_role', 'public.reschedule_operational_event(uuid, uuid, timestamptz, timestamptz)', 'EXECUTE');
