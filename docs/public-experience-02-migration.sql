-- ============================================================================
-- docs/public-experience-02-migration.sql
--
-- Public Experience Integrity Upgrade:
--   1. Real 'held' appointment status + cancel_reason/cancelled_at (preserves notes)
--   2. booking_page_services.resource_id for resource-only capacity booking
--   3. showcases/booking_pages.visibility_mode ('public' | 'link_only')
--   4. Atomic hold_public_slot / convert_hold_to_public_booking / cancel_public_booking_by_token
--   5. Atomic upsert_showcase_items / upsert_booking_page_services / replace_availability_rules
--
-- SAFE TO RE-RUN. Additive, idempotent.
-- ⚠️ Run docs/VERIFY-public-experience-02.sql afterwards. NOT run by the assistant.
-- ============================================================================

SET search_path = public, extensions;

-- ── 1. Extend public.appointments for held status & safe cancellation ───────
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS cancel_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;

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
  CHECK (status IN ('scheduled', 'held', 'pending', 'confirmed', 'completed', 'cancelled', 'declined', 'expired', 'no_show'));

-- Update exclusion constraints so 'held' slots also block concurrent bookings/holds.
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
     AND a.status IN ('scheduled', 'held', 'confirmed', 'pending')
     AND b.status IN ('scheduled', 'held', 'confirmed', 'pending')
     AND tstzrange(a.start_time, a.end_time) && tstzrange(b.start_time, b.end_time);

  IF staff_clashes = 0 THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_no_staff_overlap
      EXCLUDE USING gist (
        workspace_id WITH =,
        staff_employee_id WITH =,
        tstzrange(start_time, end_time) WITH &&
      )
      WHERE (status IN ('scheduled', 'held', 'confirmed', 'pending') AND staff_employee_id IS NOT NULL);
  ELSE
    RAISE NOTICE 'appointments_no_staff_overlap skipped: % overlapping active pairs found', staff_clashes;
  END IF;

  ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_no_resource_overlap;

  SELECT count(*) INTO res_clashes
    FROM public.appointments a
    JOIN public.appointments b
      ON a.workspace_id = b.workspace_id
     AND a.resource_id = b.resource_id
     AND a.id < b.id
     AND a.status IN ('scheduled', 'held', 'confirmed', 'pending')
     AND b.status IN ('scheduled', 'held', 'confirmed', 'pending')
     AND tstzrange(a.start_time, a.end_time) && tstzrange(b.start_time, b.end_time);

  IF res_clashes = 0 THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_no_resource_overlap
      EXCLUDE USING gist (
        workspace_id WITH =,
        resource_id WITH =,
        tstzrange(start_time, end_time) WITH &&
      )
      WHERE (status IN ('scheduled', 'held', 'confirmed', 'pending') AND resource_id IS NOT NULL);
  ELSE
    RAISE NOTICE 'appointments_no_resource_overlap skipped: % overlapping active pairs found', res_clashes;
  END IF;
END $$;

-- ── 2. Resource binding & visibility policy columns ─────────────────────────
ALTER TABLE public.booking_page_services
  ADD COLUMN IF NOT EXISTS resource_id uuid;

ALTER TABLE public.showcases
  ADD COLUMN IF NOT EXISTS visibility_mode text NOT NULL DEFAULT 'public'
  CHECK (visibility_mode IN ('public', 'link_only'));

ALTER TABLE public.booking_pages
  ADD COLUMN IF NOT EXISTS visibility_mode text NOT NULL DEFAULT 'public'
  CHECK (visibility_mode IN ('public', 'link_only'));

-- ── 3. Updated Expiry & Real Hold Lifecycle RPCs ────────────────────────────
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
   WHERE status IN ('held', 'pending')
     AND hold_expires_at IS NOT NULL
     AND hold_expires_at <= p_now;
  GET DIAGNOSTICS expired_count = ROW_COUNT;
  RETURN expired_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.hold_public_slot(
  p_workspace_id uuid,
  p_booking_page_id uuid,
  p_service_product_id uuid,
  p_staff_employee_id uuid,
  p_resource_id uuid,
  p_start_time timestamptz,
  p_end_time timestamptz,
  p_hold_expires_at timestamptz,
  p_idempotency_key text,
  p_hold_token_hash text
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
  -- Expire stale holds/pending bookings before checking/inserting.
  UPDATE public.appointments
     SET status = 'expired'
   WHERE workspace_id = p_workspace_id
     AND status IN ('held', 'pending')
     AND hold_expires_at IS NOT NULL
     AND hold_expires_at <= now();

  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO existing_row
      FROM public.appointments
     WHERE workspace_id = p_workspace_id
       AND idempotency_key = p_idempotency_key
     LIMIT 1;
    IF FOUND THEN
      IF existing_row.status = 'expired' THEN
        RAISE EXCEPTION 'HOLD_EXPIRED';
      END IF;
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
    cancellation_token_hash
  )
  VALUES (
    p_workspace_id,
    NULL,
    p_staff_employee_id,
    p_resource_id,
    p_service_product_id,
    p_start_time,
    p_end_time,
    'held',
    'public',
    p_booking_page_id,
    NULL,
    p_hold_expires_at,
    p_idempotency_key,
    p_hold_token_hash
  )
  RETURNING * INTO inserted_row;

  RETURN inserted_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.convert_hold_to_public_booking(
  p_workspace_id uuid,
  p_hold_token_hash text,
  p_customer_snapshot jsonb,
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
  row_rec public.appointments;
BEGIN
  IF p_status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'INVALID_PUBLIC_BOOKING_STATUS';
  END IF;

  SELECT * INTO row_rec
    FROM public.appointments
   WHERE workspace_id = p_workspace_id
     AND cancellation_token_hash = p_hold_token_hash
   FOR UPDATE;

  IF NOT FOUND AND p_idempotency_key IS NOT NULL THEN
    SELECT * INTO row_rec
      FROM public.appointments
     WHERE workspace_id = p_workspace_id
       AND idempotency_key = p_idempotency_key
     LIMIT 1;
    IF FOUND AND row_rec.status IN ('pending', 'confirmed') THEN
      RETURN row_rec;
    END IF;
    RAISE EXCEPTION 'HOLD_NOT_FOUND';
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'HOLD_NOT_FOUND';
  END IF;

  IF row_rec.status IN ('pending', 'confirmed') AND p_idempotency_key IS NOT NULL AND row_rec.idempotency_key = p_idempotency_key THEN
    RETURN row_rec;
  END IF;

  IF row_rec.status <> 'held' THEN
    RAISE EXCEPTION 'HOLD_NOT_ACTIVE';
  END IF;

  IF row_rec.hold_expires_at IS NOT NULL AND row_rec.hold_expires_at <= now() THEN
    UPDATE public.appointments
       SET status = 'expired'
     WHERE id = row_rec.id;
    RAISE EXCEPTION 'HOLD_EXPIRED';
  END IF;

  UPDATE public.appointments
     SET status = p_status,
         customer_snapshot = p_customer_snapshot,
         hold_expires_at = p_hold_expires_at,
         idempotency_key = COALESCE(p_idempotency_key, idempotency_key),
         cancellation_token_hash = p_cancellation_token_hash,
         notes = p_notes,
         confirmed_at = CASE WHEN p_status = 'confirmed' THEN now() ELSE NULL END
   WHERE id = row_rec.id
   RETURNING * INTO row_rec;

  RETURN row_rec;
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

  UPDATE public.appointments
     SET status = 'expired'
   WHERE workspace_id = p_workspace_id
     AND status IN ('held', 'pending')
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

CREATE OR REPLACE FUNCTION public.cancel_public_booking_by_token(
  p_token_hash text,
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
  SELECT * INTO row_rec
    FROM public.appointments
   WHERE cancellation_token_hash = p_token_hash
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF row_rec.status = 'cancelled' THEN
    RETURN row_rec;
  END IF;

  IF row_rec.status NOT IN ('scheduled', 'held', 'pending', 'confirmed') THEN
    RAISE EXCEPTION 'BOOKING_CANNOT_CANCEL';
  END IF;

  UPDATE public.appointments
     SET status = 'cancelled',
         hold_expires_at = NULL,
         cancel_reason = p_reason,
         cancelled_at = now()
   WHERE id = row_rec.id
   RETURNING * INTO row_rec;

  RETURN row_rec;
END;
$$;

-- ── 4. Atomic Configuration Replacement RPCs ────────────────────────────────
CREATE OR REPLACE FUNCTION public.upsert_showcase_items(
  p_workspace_id uuid,
  p_showcase_id uuid,
  p_items jsonb
)
RETURNS SETOF public.showcase_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  item_rec jsonb;
  idx int := 0;
  v_product_id uuid;
  v_has_products_table boolean;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.showcases
     WHERE id = p_showcase_id AND workspace_id = p_workspace_id
  ) THEN
    RAISE EXCEPTION 'SHOWCASE_NOT_FOUND';
  END IF;

  v_has_products_table := to_regclass('public.products') IS NOT NULL;

  DELETE FROM public.showcase_items
   WHERE showcase_id = p_showcase_id
     AND workspace_id = p_workspace_id;

  FOR item_rec IN
    SELECT * FROM jsonb_array_elements(
      CASE
        WHEN jsonb_typeof(p_items) = 'string' THEN (p_items #>> '{}')::jsonb
        ELSE COALESCE(p_items, '[]'::jsonb)
      END
    )
  LOOP
    v_product_id := (item_rec->>'productId')::uuid;
    IF v_has_products_table AND NOT EXISTS (
      SELECT 1 FROM public.products
       WHERE id = v_product_id AND workspace_id = p_workspace_id
    ) THEN
      RAISE EXCEPTION 'PRODUCT_NOT_IN_WORKSPACE';
    END IF;

    INSERT INTO public.showcase_items (
      workspace_id,
      showcase_id,
      product_id,
      sort_order,
      category_override,
      custom_title,
      custom_images,
      price_override
    )
    VALUES (
      p_workspace_id,
      p_showcase_id,
      v_product_id,
      COALESCE((item_rec->>'sortOrder')::int, idx),
      NULLIF(item_rec->>'categoryOverride', ''),
      NULLIF(item_rec->>'customTitle', ''),
      COALESCE(
        (SELECT array_agg(x) FROM jsonb_array_elements_text(COALESCE(item_rec->'customImages', '[]'::jsonb)) AS t(x)),
        '{}'::text[]
      ),
      CASE WHEN item_rec ? 'priceOverride' AND item_rec->>'priceOverride' IS NOT NULL
        THEN (item_rec->>'priceOverride')::bigint
        ELSE NULL
      END
    );
    idx := idx + 1;
  END LOOP;

  RETURN QUERY
    SELECT * FROM public.showcase_items
     WHERE showcase_id = p_showcase_id
       AND workspace_id = p_workspace_id
     ORDER BY sort_order ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_booking_page_services(
  p_workspace_id uuid,
  p_booking_page_id uuid,
  p_services jsonb
)
RETURNS SETOF public.booking_page_services
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  svc_rec jsonb;
  idx int := 0;
  v_product_id uuid;
  v_has_products_table boolean;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.booking_pages
     WHERE id = p_booking_page_id AND workspace_id = p_workspace_id
  ) THEN
    RAISE EXCEPTION 'BOOKING_PAGE_NOT_FOUND';
  END IF;

  v_has_products_table := to_regclass('public.products') IS NOT NULL;

  DELETE FROM public.booking_page_services
   WHERE booking_page_id = p_booking_page_id
     AND workspace_id = p_workspace_id;

  FOR svc_rec IN
    SELECT * FROM jsonb_array_elements(
      CASE
        WHEN jsonb_typeof(p_services) = 'string' THEN (p_services #>> '{}')::jsonb
        ELSE COALESCE(p_services, '[]'::jsonb)
      END
    )
  LOOP
    v_product_id := (svc_rec->>'serviceProductId')::uuid;
    IF v_has_products_table AND NOT EXISTS (
      SELECT 1 FROM public.products
       WHERE id = v_product_id AND workspace_id = p_workspace_id
    ) THEN
      RAISE EXCEPTION 'SERVICE_PRODUCT_NOT_IN_WORKSPACE';
    END IF;

    INSERT INTO public.booking_page_services (
      workspace_id,
      booking_page_id,
      service_product_id,
      resource_id,
      duration_min,
      buffer_before_min,
      buffer_after_min,
      price_display,
      allowed_staff_ids,
      sort_order
    )
    VALUES (
      p_workspace_id,
      p_booking_page_id,
      v_product_id,
      CASE WHEN svc_rec ? 'resourceId' AND NULLIF(svc_rec->>'resourceId', '') IS NOT NULL
        THEN (svc_rec->>'resourceId')::uuid
        ELSE NULL
      END,
      COALESCE((svc_rec->>'durationMin')::int, 30),
      COALESCE((svc_rec->>'bufferBeforeMin')::int, 0),
      COALESCE((svc_rec->>'bufferAfterMin')::int, 0),
      COALESCE(NULLIF(svc_rec->>'priceDisplay', ''), 'live'),
      COALESCE(
        (SELECT array_agg(x::uuid) FROM jsonb_array_elements_text(COALESCE(svc_rec->'allowedStaffIds', '[]'::jsonb)) AS t(x)),
        '{}'::uuid[]
      ),
      COALESCE((svc_rec->>'sortOrder')::int, idx)
    );
    idx := idx + 1;
  END LOOP;

  RETURN QUERY
    SELECT * FROM public.booking_page_services
     WHERE booking_page_id = p_booking_page_id
       AND workspace_id = p_workspace_id
     ORDER BY sort_order ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.replace_availability_rules(
  p_workspace_id uuid,
  p_rules jsonb
)
RETURNS SETOF public.availability_rules
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  rule_rec jsonb;
BEGIN
  DELETE FROM public.availability_rules
   WHERE workspace_id = p_workspace_id;

  FOR rule_rec IN
    SELECT * FROM jsonb_array_elements(
      CASE
        WHEN jsonb_typeof(p_rules) = 'string' THEN (p_rules #>> '{}')::jsonb
        ELSE COALESCE(p_rules, '[]'::jsonb)
      END
    )
  LOOP
    INSERT INTO public.availability_rules (
      workspace_id,
      staff_employee_id,
      resource_id,
      weekday,
      start_minute,
      end_minute,
      branch_id
    )
    VALUES (
      p_workspace_id,
      CASE WHEN rule_rec ? 'staffEmployeeId' AND NULLIF(rule_rec->>'staffEmployeeId', '') IS NOT NULL
        THEN (rule_rec->>'staffEmployeeId')::uuid
        ELSE NULL
      END,
      CASE WHEN rule_rec ? 'resourceId' AND NULLIF(rule_rec->>'resourceId', '') IS NOT NULL
        THEN (rule_rec->>'resourceId')::uuid
        ELSE NULL
      END,
      (rule_rec->>'weekday')::smallint,
      (rule_rec->>'startMinute')::int,
      (rule_rec->>'endMinute')::int,
      CASE WHEN rule_rec ? 'branchId' AND NULLIF(rule_rec->>'branchId', '') IS NOT NULL
        THEN (rule_rec->>'branchId')::uuid
        ELSE NULL
      END
    );
  END LOOP;

  RETURN QUERY
    SELECT * FROM public.availability_rules
     WHERE workspace_id = p_workspace_id
     ORDER BY weekday ASC, start_minute ASC;
END;
$$;

-- ── 5. Least-Privilege Function Grants ──────────────────────────────────────
REVOKE ALL ON FUNCTION public.hold_public_slot(uuid, uuid, uuid, uuid, uuid, timestamptz, timestamptz, timestamptz, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.convert_hold_to_public_booking(uuid, text, jsonb, text, timestamptz, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_public_booking_by_token(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_showcase_items(uuid, uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_booking_page_services(uuid, uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.replace_availability_rules(uuid, jsonb) FROM PUBLIC;

DO $$
DECLARE
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.hold_public_slot(uuid, uuid, uuid, uuid, uuid, timestamptz, timestamptz, timestamptz, text, text) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION public.convert_hold_to_public_booking(uuid, text, jsonb, text, timestamptz, text, text, text) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION public.cancel_public_booking_by_token(text, text) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION public.upsert_showcase_items(uuid, uuid, jsonb) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION public.upsert_booking_page_services(uuid, uuid, jsonb) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION public.replace_availability_rules(uuid, jsonb) FROM %I', r);
    END IF;
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.hold_public_slot(uuid, uuid, uuid, uuid, uuid, timestamptz, timestamptz, timestamptz, text, text) TO service_role;
    GRANT EXECUTE ON FUNCTION public.convert_hold_to_public_booking(uuid, text, jsonb, text, timestamptz, text, text, text) TO service_role;
    GRANT EXECUTE ON FUNCTION public.cancel_public_booking_by_token(text, text) TO service_role;
    GRANT EXECUTE ON FUNCTION public.upsert_showcase_items(uuid, uuid, jsonb) TO service_role;
    GRANT EXECUTE ON FUNCTION public.upsert_booking_page_services(uuid, uuid, jsonb) TO service_role;
    GRANT EXECUTE ON FUNCTION public.replace_availability_rules(uuid, jsonb) TO service_role;
  END IF;
END $$;
