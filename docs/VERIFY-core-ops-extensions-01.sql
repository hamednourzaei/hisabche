-- ============================================
-- docs/VERIFY-core-ops-extensions-01.sql
-- Post-migration verification query generated — PENDING HUMAN CONFIRMATION
-- ============================================

SELECT table_name,
       (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = t.table_name) AS rls_policy_count
FROM information_schema.tables t
WHERE t.table_schema = 'public'
  AND t.table_name IN ('cold_storage_logs', 'operational_checklists', 'joint_cost_allocations')
ORDER BY table_name;
