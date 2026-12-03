-- ============================================
-- docs/VERIFY-plan-limits-atomicity-01.sql
--
-- Post-migration verification query — PENDING HUMAN CONFIRMATION
-- Every row must be `ok = true`.
-- ============================================

SELECT
  'function exists' AS check_name,
  to_regprocedure(
    'public.create_public_link_within_limit(uuid,uuid,text,uuid,text,timestamp with time zone,text,uuid,integer)'
  ) IS NOT NULL AS ok
UNION ALL
SELECT
  'function is SECURITY DEFINER',
  EXISTS (
    SELECT 1
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'create_public_link_within_limit'
       AND p.prosecdef = true
  )
UNION ALL
SELECT
  'clients cannot execute',
  NOT has_function_privilege('anon', 'public.create_public_link_within_limit(uuid,uuid,text,uuid,text,timestamp with time zone,text,uuid,integer)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.create_public_link_within_limit(uuid,uuid,text,uuid,text,timestamp with time zone,text,uuid,integer)', 'EXECUTE')
UNION ALL
SELECT
  'service role can execute',
  has_function_privilege('service_role', 'public.create_public_link_within_limit(uuid,uuid,text,uuid,text,timestamp with time zone,text,uuid,integer)', 'EXECUTE');
