-- ============================================================================
-- docs/public-booking-customer-01-migration.sql
--
-- A visitor who booked from a public link becomes a customer the business can
-- find in /customers (owner, 5 Dec 2026: «the teacher must see who asked»).
--
-- Today a public booking stores the visitor only as appointments.customer_snapshot
-- ({name, phone}) with customer_id NULL. This function links that booking to a
-- customer, atomically (one function = one transaction; supabase-js has none):
--
--   · exactly ONE active, un-merged customer of this workspace has the same phone
--     (digits only, Persian/Arabic digits folded)        → link to that customer
--   · NONE                                                → create the customer
--   · MORE THAN ONE                                       → change nothing and say
--     'ambiguous' with the candidates. Choosing between two real people is a
--     person's decision, never a guess (§12).
--
-- Idempotent: a booking already linked answers 'already_linked'. The booking row
-- is locked FOR UPDATE, so two concurrent calls cannot both create a customer.
--
-- SAFE TO RE-RUN. Additive. Run docs/VERIFY-public-booking-customer-01.sql after.
-- NOT run by the assistant against any live database.
-- ============================================================================

-- The merge marker the match must respect (already added by docs/mdm-migration.sql
-- where that ran; repeated here so this file stands alone).
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS merged_into_id uuid;

CREATE OR REPLACE FUNCTION public.link_public_booking_customer(
  p_workspace_id uuid,
  p_appointment_id uuid,
  p_actor_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_id uuid;
  v_snapshot jsonb;
  v_name text;
  v_phone text;
  v_digits text;
  v_matches uuid[];
  v_count int;
BEGIN
  SELECT a.customer_id, a.customer_snapshot
    INTO v_customer_id, v_snapshot
    FROM public.appointments a
   WHERE a.id = p_appointment_id
     AND a.workspace_id = p_workspace_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'not_found');
  END IF;
  IF v_customer_id IS NOT NULL THEN
    RETURN jsonb_build_object('outcome', 'already_linked', 'customer_id', v_customer_id);
  END IF;

  v_name := nullif(btrim(coalesce(v_snapshot ->> 'name', '')), '');
  v_phone := nullif(btrim(coalesce(v_snapshot ->> 'phone', '')), '');
  IF v_name IS NULL THEN
    RETURN jsonb_build_object('outcome', 'no_visitor');
  END IF;

  v_digits := regexp_replace(
    translate(coalesce(v_phone, ''), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'),
    '[^0-9]', '', 'g'
  );

  IF v_digits <> '' THEN
    SELECT array_agg(c.id ORDER BY c.created_at, c.id)
      INTO v_matches
      FROM public.customers c
     WHERE c.workspace_id = p_workspace_id
       AND coalesce(c.is_active, true)
       AND c.merged_into_id IS NULL
       AND regexp_replace(
             translate(coalesce(c.phone, ''), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'),
             '[^0-9]', '', 'g'
           ) = v_digits;
  END IF;
  v_count := coalesce(array_length(v_matches, 1), 0);

  IF v_count > 1 THEN
    RETURN jsonb_build_object('outcome', 'ambiguous', 'candidates', to_jsonb(v_matches));
  END IF;

  IF v_count = 1 THEN
    v_customer_id := v_matches[1];
  ELSE
    INSERT INTO public.customers (workspace_id, full_name, phone, email, notes, is_active, type, user_id)
    VALUES (p_workspace_id, v_name, coalesce(v_phone, ''), '', '', true, 'cash', p_actor_id)
    RETURNING id INTO v_customer_id;
  END IF;

  UPDATE public.appointments
     SET customer_id = v_customer_id
   WHERE id = p_appointment_id
     AND workspace_id = p_workspace_id;

  RETURN jsonb_build_object(
    'outcome', CASE WHEN v_count = 1 THEN 'linked' ELSE 'created' END,
    'customer_id', v_customer_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.link_public_booking_customer(uuid, uuid, uuid) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.link_public_booking_customer(uuid, uuid, uuid) TO service_role;
  END IF;
END $$;

-- ─── ROLLBACK BLOCK ────────────────────────────────────────────────────────
-- DROP FUNCTION IF EXISTS public.link_public_booking_customer(uuid, uuid, uuid);
-- (merged_into_id is shared with docs/mdm-migration.sql and is NOT dropped.)
