-- ============================================
-- docs/VERIFY-omega-core-engines-01.sql
--
-- Post-migration verification query — PENDING HUMAN CONFIRMATION
-- ============================================

SELECT
  tablename,
  rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'omega_fraud_scans',
    'omega_ifrs16_leases',
    'omega_customs_declarations',
    'omega_ssp_allocations',
    'omega_dropship_orders',
    'omega_transfer_pricing_records',
    'omega_utility_bills',
    'omega_carbon_records'
  )
ORDER BY tablename;

-- The lockdown itself: the only role that may hold a privilege on these tables
-- is service_role. `anon` and `authenticated` must not appear at all.
SELECT
  table_name,
  grantee,
  string_agg(privilege_type, ', ' ORDER BY privilege_type) AS privileges
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN (
    'omega_fraud_scans',
    'omega_ifrs16_leases',
    'omega_customs_declarations',
    'omega_ssp_allocations',
    'omega_dropship_orders',
    'omega_transfer_pricing_records',
    'omega_utility_bills',
    'omega_carbon_records'
  )
GROUP BY table_name, grantee
ORDER BY table_name, grantee;
