-- ============================================================================
-- docs/product-session-length-01-migration.sql
--
-- The usual length of a class / session / appointment, on the SERVICE itself
-- (owner, 5 Dec 2026). A teacher's «private English class — 60 min» is one
-- product: the calendar booking form ends a booking at start + this length,
-- a public booking page offers it as the default slot length, and onboarding
-- writes it with the first service.
--
--   products.session_duration_min   minutes, 5–1440, NULL = not stated
--
-- NULL by default: no existing product gets a length it never had (§12 — no
-- guessed backfill). Goods never carry one; the server refuses that pairing.
--
-- SAFE TO RE-RUN. Additive. Run docs/VERIFY-product-session-length-01.sql after.
-- NOT run by the assistant against any live database.
-- ============================================================================

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS session_duration_min integer NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_session_duration_min_range'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_session_duration_min_range
      CHECK (session_duration_min IS NULL OR session_duration_min BETWEEN 5 AND 1440);
  END IF;
END $$;

-- ─── ROLLBACK BLOCK ────────────────────────────────────────────────────────
-- ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_session_duration_min_range;
-- ALTER TABLE public.products DROP COLUMN IF EXISTS session_duration_min;
