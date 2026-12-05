-- ============================================================================
-- docs/VERIFY-public-booking-customer-01.sql — read-only. Run each block separately.
-- ============================================================================

-- 1. The function exists, is SECURITY DEFINER and not executable by PUBLIC
SELECT
  EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'link_public_booking_customer'
  ) AS function_exists,
  (SELECT prosecdef FROM pg_proc WHERE proname = 'link_public_booking_customer' LIMIT 1) AS security_definer,
  has_function_privilege('public', 'public.link_public_booking_customer(uuid, uuid, uuid)', 'EXECUTE') AS public_can_execute;

-- 2. Public bookings still waiting for a customer link (informational; not an error)
SELECT count(*) AS unlinked_public_bookings
  FROM public.appointments
 WHERE customer_id IS NULL
   AND customer_snapshot IS NOT NULL;
