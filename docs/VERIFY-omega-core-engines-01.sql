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
