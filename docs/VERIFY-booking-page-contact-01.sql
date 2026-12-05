-- ============================================================================
-- docs/VERIFY-booking-page-contact-01.sql — read-only. Run each block separately.
-- ============================================================================

-- 1. Both columns and both format checks exist
SELECT
  EXISTS (SELECT 1 FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = 'booking_pages'
             AND column_name = 'contact_whatsapp') AS whatsapp_column,
  EXISTS (SELECT 1 FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = 'booking_pages'
             AND column_name = 'contact_telegram') AS telegram_column,
  EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_pages_contact_whatsapp_format') AS whatsapp_check,
  EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_pages_contact_telegram_format') AS telegram_check;

-- 2. Pages showing a contact (expected 0 right after the migration: opt-in)
SELECT count(*) AS pages_with_contact
  FROM public.booking_pages
 WHERE contact_whatsapp IS NOT NULL OR contact_telegram IS NOT NULL;
