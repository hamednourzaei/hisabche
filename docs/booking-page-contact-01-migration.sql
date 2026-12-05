-- ============================================================================
-- docs/booking-page-contact-01-migration.sql
--
-- Opt-in contact channels on a public booking page (owner, 5 Dec 2026): a visitor
-- who sees the free days may message the teacher/translator on WhatsApp or
-- Telegram instead of booking online. Shown ONLY when the owner fills them.
--
--   contact_whatsapp  digits only, 7–15 (international number without '+')
--   contact_telegram  a Telegram username without '@', 5–32 of [A-Za-z0-9_]
--
-- Both NULL by default: no existing page starts showing a number it never chose to.
-- SAFE TO RE-RUN. Additive. Run docs/VERIFY-booking-page-contact-01.sql after.
-- NOT run by the assistant against any live database.
-- ============================================================================

ALTER TABLE public.booking_pages ADD COLUMN IF NOT EXISTS contact_whatsapp text NULL;
ALTER TABLE public.booking_pages ADD COLUMN IF NOT EXISTS contact_telegram text NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_pages_contact_whatsapp_format') THEN
    ALTER TABLE public.booking_pages
      ADD CONSTRAINT booking_pages_contact_whatsapp_format
      CHECK (contact_whatsapp IS NULL OR contact_whatsapp ~ '^[0-9]{7,15}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_pages_contact_telegram_format') THEN
    ALTER TABLE public.booking_pages
      ADD CONSTRAINT booking_pages_contact_telegram_format
      CHECK (contact_telegram IS NULL OR contact_telegram ~ '^[A-Za-z0-9_]{5,32}$');
  END IF;
END $$;

-- ─── ROLLBACK BLOCK ────────────────────────────────────────────────────────
-- ALTER TABLE public.booking_pages DROP CONSTRAINT IF EXISTS booking_pages_contact_whatsapp_format;
-- ALTER TABLE public.booking_pages DROP CONSTRAINT IF EXISTS booking_pages_contact_telegram_format;
-- ALTER TABLE public.booking_pages DROP COLUMN IF EXISTS contact_whatsapp;
-- ALTER TABLE public.booking_pages DROP COLUMN IF EXISTS contact_telegram;
