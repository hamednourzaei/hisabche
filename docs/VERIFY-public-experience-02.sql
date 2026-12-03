-- ============================================================================
-- docs/VERIFY-public-experience-02.sql
-- Post-migration verification query — PENDING HUMAN CONFIRMATION
-- ============================================================================

SELECT
  EXISTS (
    SELECT 1 FROM pg_attribute
     WHERE attrelid = 'public.appointments'::regclass AND attname = 'cancel_reason' AND NOT attisdropped
  ) AS has_cancel_reason,
  EXISTS (
    SELECT 1 FROM pg_attribute
     WHERE attrelid = 'public.booking_page_services'::regclass AND attname = 'resource_id' AND NOT attisdropped
  ) AS has_service_resource_id,
  EXISTS (
    SELECT 1 FROM pg_attribute
     WHERE attrelid = 'public.showcases'::regclass AND attname = 'visibility_mode' AND NOT attisdropped
  ) AS has_showcase_visibility_mode,
  EXISTS (
    SELECT 1 FROM pg_attribute
     WHERE attrelid = 'public.booking_pages'::regclass AND attname = 'visibility_mode' AND NOT attisdropped
  ) AS has_booking_page_visibility_mode,
  (SELECT count(*) FROM pg_proc WHERE proname IN (
    'hold_public_slot',
    'convert_hold_to_public_booking',
    'cancel_public_booking_by_token',
    'upsert_showcase_items',
    'upsert_booking_page_services',
    'replace_availability_rules'
  )) AS rpc_count;
