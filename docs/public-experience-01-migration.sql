-- ============================================================================
-- docs/public-experience-01-migration.sql
--
-- Public Experience Core (Showcases, Public Booking Pages, Availability,
-- Shareable Links + QR, and Appointment Double-Booking Guards).
--
-- SAFE TO RE-RUN. Additive, idempotent. Requires btree_gist (extensions).
-- ⚠️ Run docs/VERIFY-public-experience-01.sql afterwards. NOT run by the assistant.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE SCHEMA IF NOT EXISTS extensions;
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('GRANT USAGE ON SCHEMA extensions TO %I', r);
    END IF;
  END LOOP;
END $$;
ALTER EXTENSION btree_gist SET SCHEMA extensions;
SET search_path = public, extensions;

-- ── 1. Showcases ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.showcases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  layout text NOT NULL DEFAULT 'grid' CHECK (layout IN ('grid', 'list', 'menu')),
  show_price boolean NOT NULL DEFAULT true,
  stock_display text NOT NULL DEFAULT 'status' CHECK (stock_display IN ('none', 'status', 'count')),
  contact_cta jsonb NOT NULL DEFAULT '{}'::jsonb,
  branch_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS showcases_slug_uq ON public.showcases (slug);
CREATE INDEX IF NOT EXISTS showcases_workspace_idx ON public.showcases (workspace_id, status);

CREATE TABLE IF NOT EXISTS public.showcase_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  showcase_id uuid NOT NULL REFERENCES public.showcases(id) ON DELETE CASCADE,
  product_id uuid NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  category_override text,
  custom_title text,
  custom_images text[] NOT NULL DEFAULT '{}'::text[],
  price_override bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS showcase_items_showcase_product_uq
  ON public.showcase_items (showcase_id, product_id);
CREATE INDEX IF NOT EXISTS showcase_items_workspace_sort_idx
  ON public.showcase_items (workspace_id, showcase_id, sort_order);

-- ── 2. Booking Pages & Services ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.booking_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  confirmation_mode text NOT NULL DEFAULT 'manual' CHECK (confirmation_mode IN ('manual', 'automatic')),
  lead_time_min int NOT NULL DEFAULT 60 CHECK (lead_time_min >= 0),
  horizon_days int NOT NULL DEFAULT 30 CHECK (horizon_days >= 1 AND horizon_days <= 365),
  hold_ttl_sec int NOT NULL DEFAULT 300 CHECK (hold_ttl_sec >= 60 AND hold_ttl_sec <= 3600),
  pending_expire_min int NOT NULL DEFAULT 1440 CHECK (pending_expire_min >= 5),
  require_phone_otp boolean NOT NULL DEFAULT false,
  collect_fields jsonb NOT NULL DEFAULT '{"name":true,"phone":true,"notes":true}'::jsonb,
  cancel_policy text,
  timezone text NOT NULL DEFAULT 'Asia/Tehran',
  branch_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS booking_pages_slug_uq ON public.booking_pages (slug);
CREATE INDEX IF NOT EXISTS booking_pages_workspace_idx ON public.booking_pages (workspace_id, status);

CREATE TABLE IF NOT EXISTS public.booking_page_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  booking_page_id uuid NOT NULL REFERENCES public.booking_pages(id) ON DELETE CASCADE,
  service_product_id uuid NOT NULL,
  duration_min int NOT NULL DEFAULT 30 CHECK (duration_min >= 5 AND duration_min <= 1440),
  buffer_before_min int NOT NULL DEFAULT 0 CHECK (buffer_before_min >= 0),
  buffer_after_min int NOT NULL DEFAULT 0 CHECK (buffer_after_min >= 0),
  price_display text NOT NULL DEFAULT 'live' CHECK (price_display IN ('live', 'hidden', 'from')),
  allowed_staff_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS booking_page_services_page_product_uq
  ON public.booking_page_services (booking_page_id, service_product_id);
CREATE INDEX IF NOT EXISTS booking_page_services_workspace_idx
  ON public.booking_page_services (workspace_id, booking_page_id, sort_order);

-- ── 3. Availability Rules & Exceptions ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.availability_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  staff_employee_id uuid,
  resource_id uuid,
  weekday smallint NOT NULL CHECK (weekday >= 0 AND weekday <= 6),
  start_minute int NOT NULL CHECK (start_minute >= 0 AND start_minute < 1440),
  end_minute int NOT NULL CHECK (end_minute > start_minute AND end_minute <= 1440),
  branch_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT availability_rules_owner_chk CHECK (
    staff_employee_id IS NOT NULL OR resource_id IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS availability_rules_workspace_idx
  ON public.availability_rules (workspace_id, weekday, staff_employee_id, resource_id);

CREATE TABLE IF NOT EXISTS public.availability_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  staff_employee_id uuid,
  resource_id uuid,
  branch_id uuid,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  type text NOT NULL CHECK (type IN ('holiday', 'block', 'extra')),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT availability_exceptions_range_chk CHECK (end_at > start_at)
);

CREATE INDEX IF NOT EXISTS availability_exceptions_workspace_idx
  ON public.availability_exceptions (workspace_id, start_at, end_at);

-- ── 4. Public Links ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.public_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  target_type text NOT NULL CHECK (target_type IN ('showcase', 'booking_page')),
  target_id uuid NOT NULL,
  token_hash text NOT NULL,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid NOT NULL,
  channel text NOT NULL DEFAULT 'link',
  branch_id uuid,
  view_count int NOT NULL DEFAULT 0,
  last_viewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS public_links_token_hash_uq ON public.public_links (token_hash);
CREATE INDEX IF NOT EXISTS public_links_workspace_target_idx
  ON public.public_links (workspace_id, target_type, target_id);

-- ── 5. Extend public.appointments ───────────────────────────────────────────
ALTER TABLE public.appointments ALTER COLUMN customer_id DROP NOT NULL;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'internal',
  ADD COLUMN IF NOT EXISTS booking_page_id uuid,
  ADD COLUMN IF NOT EXISTS resource_id uuid,
  ADD COLUMN IF NOT EXISTS customer_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS hold_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS confirmed_by uuid,
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS declined_by uuid,
  ADD COLUMN IF NOT EXISTS declined_at timestamptz,
  ADD COLUMN IF NOT EXISTS decline_reason text,
  ADD COLUMN IF NOT EXISTS cancellation_token_hash text;

DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conname
      FROM pg_constraint
     WHERE conrelid = 'public.appointments'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.appointments DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_status_check
  CHECK (status IN ('scheduled', 'pending', 'confirmed', 'completed', 'cancelled', 'declined', 'expired', 'no_show'));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.appointments'::regclass
       AND conname = 'appointments_source_check'
  ) THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_source_check CHECK (source IN ('internal', 'public'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS appointments_workspace_idempotency_uq
  ON public.appointments (workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS appointments_cancellation_token_hash_uq
  ON public.appointments (cancellation_token_hash)
  WHERE cancellation_token_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS appointments_booking_page_status_idx
  ON public.appointments (workspace_id, booking_page_id, status, start_time);

-- Upgrade double-booking exclusion constraints so declined/expired/cancelled/no_show
-- never block future bookings, and cover both staff_employee_id and resource_id.
DO $$
DECLARE
  staff_clashes bigint;
  res_clashes bigint;
BEGIN
  ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_no_staff_overlap;

  SELECT count(*) INTO staff_clashes
    FROM public.appointments a
    JOIN public.appointments b
      ON a.workspace_id = b.workspace_id
     AND a.staff_employee_id = b.staff_employee_id
     AND a.id < b.id
     AND a.status IN ('scheduled', 'confirmed', 'pending')
     AND b.status IN ('scheduled', 'confirmed', 'pending')
     AND tstzrange(a.start_time, a.end_time) && tstzrange(b.start_time, b.end_time);

  IF staff_clashes = 0 THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_no_staff_overlap
      EXCLUDE USING gist (
        workspace_id WITH =,
        staff_employee_id WITH =,
        tstzrange(start_time, end_time) WITH &&
      )
      WHERE (status IN ('scheduled', 'confirmed', 'pending') AND staff_employee_id IS NOT NULL);
  ELSE
    RAISE NOTICE 'appointments_no_staff_overlap skipped: % overlapping active pairs found', staff_clashes;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointments_no_resource_overlap') THEN
    SELECT count(*) INTO res_clashes
      FROM public.appointments a
      JOIN public.appointments b
        ON a.workspace_id = b.workspace_id
       AND a.resource_id = b.resource_id
       AND a.id < b.id
       AND a.status IN ('scheduled', 'confirmed', 'pending')
       AND b.status IN ('scheduled', 'confirmed', 'pending')
       AND tstzrange(a.start_time, a.end_time) && tstzrange(b.start_time, b.end_time);

    IF res_clashes = 0 THEN
      ALTER TABLE public.appointments
        ADD CONSTRAINT appointments_no_resource_overlap
        EXCLUDE USING gist (
          workspace_id WITH =,
          resource_id WITH =,
          tstzrange(start_time, end_time) WITH &&
        )
        WHERE (status IN ('scheduled', 'confirmed', 'pending') AND resource_id IS NOT NULL);
    ELSE
      RAISE NOTICE 'appointments_no_resource_overlap skipped: % overlapping active pairs found', res_clashes;
    END IF;
  END IF;
END $$;

-- ── 6. Atomic Booking RPCs ──────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.expire_stale_public_bookings(
  p_now timestamptz DEFAULT now()
)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  expired_count int;
BEGIN
  UPDATE public.appointments
     SET status = 'expired'
   WHERE status = 'pending'
     AND hold_expires_at IS NOT NULL
     AND hold_expires_at <= p_now;
  GET DIAGNOSTICS expired_count = ROW_COUNT;
  RETURN expired_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_public_booking(
  p_workspace_id uuid,
  p_booking_page_id uuid,
  p_service_product_id uuid,
  p_staff_employee_id uuid,
  p_resource_id uuid,
  p_customer_id uuid,
  p_customer_snapshot jsonb,
  p_start_time timestamptz,
  p_end_time timestamptz,
  p_status text,
  p_hold_expires_at timestamptz,
  p_idempotency_key text,
  p_cancellation_token_hash text,
  p_notes text DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  existing_row public.appointments;
  inserted_row public.appointments;
BEGIN
  IF p_status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'INVALID_PUBLIC_BOOKING_STATUS';
  END IF;

  -- Expire stale holds on this workspace before checking/inserting.
  UPDATE public.appointments
     SET status = 'expired'
   WHERE workspace_id = p_workspace_id
     AND status = 'pending'
     AND hold_expires_at IS NOT NULL
     AND hold_expires_at <= now();

  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO existing_row
      FROM public.appointments
     WHERE workspace_id = p_workspace_id
       AND idempotency_key = p_idempotency_key
     LIMIT 1;
    IF FOUND THEN
      RETURN existing_row;
    END IF;
  END IF;

  INSERT INTO public.appointments (
    workspace_id,
    customer_id,
    staff_employee_id,
    resource_id,
    service_product_id,
    start_time,
    end_time,
    status,
    source,
    booking_page_id,
    customer_snapshot,
    hold_expires_at,
    idempotency_key,
    cancellation_token_hash,
    notes,
    confirmed_at
  )
  VALUES (
    p_workspace_id,
    p_customer_id,
    p_staff_employee_id,
    p_resource_id,
    p_service_product_id,
    p_start_time,
    p_end_time,
    p_status,
    'public',
    p_booking_page_id,
    p_customer_snapshot,
    p_hold_expires_at,
    p_idempotency_key,
    p_cancellation_token_hash,
    p_notes,
    CASE WHEN p_status = 'confirmed' THEN now() ELSE NULL END
  )
  RETURNING * INTO inserted_row;

  RETURN inserted_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.decide_public_booking(
  p_workspace_id uuid,
  p_appointment_id uuid,
  p_actor_id uuid,
  p_decision text,
  p_reason text DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  row_rec public.appointments;
BEGIN
  IF p_decision NOT IN ('approve', 'decline') THEN
    RAISE EXCEPTION 'INVALID_BOOKING_DECISION';
  END IF;

  SELECT * INTO row_rec
    FROM public.appointments
   WHERE id = p_appointment_id
     AND workspace_id = p_workspace_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_FOUND';
  END IF;

  IF row_rec.status = 'pending' AND row_rec.hold_expires_at IS NOT NULL AND row_rec.hold_expires_at <= now() THEN
    UPDATE public.appointments
       SET status = 'expired'
     WHERE id = row_rec.id;
    RAISE EXCEPTION 'BOOKING_EXPIRED';
  END IF;

  IF row_rec.status <> 'pending' THEN
    RAISE EXCEPTION 'BOOKING_NOT_PENDING';
  END IF;

  IF p_decision = 'approve' THEN
    UPDATE public.appointments
       SET status = 'confirmed',
           hold_expires_at = NULL,
           confirmed_by = p_actor_id,
           confirmed_at = now()
     WHERE id = row_rec.id
     RETURNING * INTO row_rec;
  ELSE
    UPDATE public.appointments
       SET status = 'declined',
           hold_expires_at = NULL,
           declined_by = p_actor_id,
           declined_at = now(),
           decline_reason = p_reason
     WHERE id = row_rec.id
     RETURNING * INTO row_rec;
  END IF;

  RETURN row_rec;
END;
$$;

-- ── 7. Least-Privilege RLS & Grants ─────────────────────────────────────────
DO $$
DECLARE
  tbl text;
  r text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'showcases',
    'showcase_items',
    'booking_pages',
    'booking_page_services',
    'availability_rules',
    'availability_exceptions',
    'public_links'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', tbl);
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
        EXECUTE format('REVOKE ALL ON public.%I FROM %I', tbl, r);
      END IF;
    END LOOP;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
      EXECUTE format('GRANT ALL ON public.%I TO service_role', tbl);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
       AND EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'user_workspace_ids') THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', tbl);
      IF NOT EXISTS (
        SELECT 1 FROM pg_policies
         WHERE schemaname = 'public' AND tablename = tbl AND policyname = tbl || '_ws_policy'
      ) THEN
        EXECUTE format(
          'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (workspace_id IN (SELECT public.user_workspace_ids())) WITH CHECK (workspace_id IN (SELECT public.user_workspace_ids()))',
          tbl || '_ws_policy',
          tbl
        );
      END IF;
    END IF;
  END LOOP;
END $$;

DO $$
DECLARE r text;
BEGIN
  REVOKE ALL ON FUNCTION public.expire_stale_public_bookings(timestamptz) FROM PUBLIC;
  REVOKE ALL ON FUNCTION public.create_public_booking(uuid, uuid, uuid, uuid, uuid, uuid, jsonb, timestamptz, timestamptz, text, timestamptz, text, text, text) FROM PUBLIC;
  REVOKE ALL ON FUNCTION public.decide_public_booking(uuid, uuid, uuid, text, text) FROM PUBLIC;
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.expire_stale_public_bookings(timestamptz) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION public.create_public_booking(uuid, uuid, uuid, uuid, uuid, uuid, jsonb, timestamptz, timestamptz, text, timestamptz, text, text, text) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION public.decide_public_booking(uuid, uuid, uuid, text, text) FROM %I', r);
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.expire_stale_public_bookings(timestamptz) TO service_role;
    GRANT EXECUTE ON FUNCTION public.create_public_booking(uuid, uuid, uuid, uuid, uuid, uuid, jsonb, timestamptz, timestamptz, text, timestamptz, text, text, text) TO service_role;
    GRANT EXECUTE ON FUNCTION public.decide_public_booking(uuid, uuid, uuid, text, text) TO service_role;
  END IF;
END $$;

-- ─── ROLLBACK BLOCK ────────────────────────────────────────────────────────
-- DROP FUNCTION IF EXISTS public.decide_public_booking(uuid, uuid, uuid, text, text);
-- DROP FUNCTION IF EXISTS public.create_public_booking(uuid, uuid, uuid, uuid, uuid, uuid, jsonb, timestamptz, timestamptz, text, timestamptz, text, text, text);
-- DROP FUNCTION IF EXISTS public.expire_stale_public_bookings(timestamptz);
-- DROP TABLE IF EXISTS public.public_links;
-- DROP TABLE IF EXISTS public.availability_exceptions;
-- DROP TABLE IF EXISTS public.availability_rules;
-- DROP TABLE IF EXISTS public.booking_page_services;
-- DROP TABLE IF EXISTS public.booking_pages;
-- DROP TABLE IF EXISTS public.showcase_items;
-- DROP TABLE IF EXISTS public.showcases;
