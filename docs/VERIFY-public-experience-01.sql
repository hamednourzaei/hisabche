-- ============================================================================
-- docs/VERIFY-public-experience-01.sql
-- Post-migration verification queries for docs/public-experience-01-migration.sql
-- ============================================================================

-- 1. Verify all 7 new tables exist with RLS enabled
SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relname IN (
     'showcases',
     'showcase_items',
     'booking_pages',
     'booking_page_services',
     'availability_rules',
     'availability_exceptions',
     'public_links'
   )
 ORDER BY c.relname;

-- 2. Verify appointments extension columns and constraints
SELECT conname, pg_get_constraintdef(oid) AS definition
  FROM pg_constraint
 WHERE conrelid = 'public.appointments'::regclass
   AND conname IN (
     'appointments_status_check',
     'appointments_source_check',
     'appointments_no_staff_overlap',
     'appointments_no_resource_overlap'
   )
 ORDER BY conname;

-- 3. Verify atomic RPCs exist
SELECT proname
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND proname IN (
     'expire_stale_public_bookings',
     'create_public_booking',
     'decide_public_booking'
   )
 ORDER BY proname;
