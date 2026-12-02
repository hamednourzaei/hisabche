-- ============================================================================
-- docs/engagement-micro-engines-01-migration.sql
--
-- V10.10 — 10 Customer Engagement Micro-Engines & Public Portal (/p/:slug/*)
--
-- Tables:
--   1. workspace_engagement_settings  (owner toggles, OFF by default + live pulse)
--   2. engagement_public_links        (public tokens with 24h expiry & revoke)
--   3. engagement_inquiries           (instant inquiry + 3-question guide)
--   4. engagement_visual_approvals    (1-click visual approval room, stripped internal cost)
--   5. engagement_demand_queue        (notify-me / find-for-me VIP queue)
--   6. engagement_group_sessions      (group consultation voting & group-buy capacity)
--   7. engagement_chat_confirm_cards  (voice/chat -> confirmation card, lock on confirm)
--   8. engagement_peer_links          (two-way partner network, 1-click revoke)
--
-- Atomic RPC:
--   - engagement_join_group_buy(p_session_id uuid, p_participant_token text)
--     Uses FOR UPDATE row lock + idempotent participant dedupe + auto-close at capacity.
--
-- Additive and idempotent. Safe to re-run.
-- Post-migration verification query generated — PENDING HUMAN CONFIRMATION.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.workspace_engagement_settings (
  workspace_id     uuid PRIMARY KEY,
  slug             text NOT NULL CHECK (length(btrim(slug)) >= 2),
  settings         jsonb NOT NULL DEFAULT '{}'::jsonb,
  live_pulse_state jsonb NOT NULL DEFAULT '{"color":"OFFLINE","waitMinutes":null,"remainingCount":null}'::jsonb,
  updated_by       uuid,
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_workspace_engagement_slug
  ON public.workspace_engagement_settings (lower(btrim(slug)));

CREATE TABLE IF NOT EXISTS public.engagement_public_links (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  engine_key   text NOT NULL,
  target_id    uuid,
  token        text NOT NULL,
  expires_at   timestamptz NOT NULL,
  revoked_at   timestamptz,
  created_by   uuid,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_engagement_public_links_token
  ON public.engagement_public_links (token);

CREATE INDEX IF NOT EXISTS idx_engagement_public_links_ws
  ON public.engagement_public_links (workspace_id, engine_key);

CREATE TABLE IF NOT EXISTS public.engagement_inquiries (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id   uuid NOT NULL,
  item_id        uuid,
  customer_name  text,
  customer_phone text,
  budget_minor   bigint,
  answers        jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes          text,
  status         text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'QUOTED', 'CONVERTED', 'CLOSED')),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_engagement_inquiries_ws
  ON public.engagement_inquiries (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.engagement_visual_approvals (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id         uuid NOT NULL,
  token                text NOT NULL,
  title                text NOT NULL CHECK (length(btrim(title)) > 0),
  media_urls           jsonb NOT NULL DEFAULT '[]'::jsonb,
  customer_price_minor bigint,
  purchase_price_minor bigint,
  status               text NOT NULL DEFAULT 'PENDING'
                       CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'REVISION_REQUESTED')),
  revision_note        text,
  expires_at           timestamptz NOT NULL,
  revoked_at           timestamptz,
  decided_at           timestamptz,
  created_by           uuid,
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_engagement_visual_approvals_token
  ON public.engagement_visual_approvals (token);

CREATE INDEX IF NOT EXISTS idx_engagement_visual_approvals_ws
  ON public.engagement_visual_approvals (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.engagement_demand_queue (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id   uuid NOT NULL,
  product_id     uuid,
  item_label     text NOT NULL CHECK (length(btrim(item_label)) > 0),
  customer_name  text,
  customer_phone text NOT NULL,
  is_vip         boolean NOT NULL DEFAULT false,
  status         text NOT NULL DEFAULT 'WAITING' CHECK (status IN ('WAITING', 'NOTIFIED', 'EXPIRED', 'FULFILLED')),
  expires_at     timestamptz NOT NULL,
  notified_at    timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_engagement_demand_queue_ws
  ON public.engagement_demand_queue (workspace_id, status, is_vip DESC, created_at ASC);

CREATE TABLE IF NOT EXISTS public.engagement_group_sessions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id        uuid NOT NULL,
  token               text NOT NULL,
  mode                text NOT NULL CHECK (mode IN ('CONSULTATION', 'GROUP_BUY')),
  title               text NOT NULL CHECK (length(btrim(title)) > 0),
  capacity            integer NOT NULL DEFAULT 10 CHECK (capacity >= 2),
  current_count       integer NOT NULL DEFAULT 0 CHECK (current_count >= 0),
  host_approved       boolean NOT NULL DEFAULT false,
  is_closed           boolean NOT NULL DEFAULT false,
  items               jsonb NOT NULL DEFAULT '[]'::jsonb,
  participant_tokens  jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by          uuid,
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_engagement_group_sessions_token
  ON public.engagement_group_sessions (token);

CREATE INDEX IF NOT EXISTS idx_engagement_group_sessions_ws
  ON public.engagement_group_sessions (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.engagement_chat_confirm_cards (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id         uuid NOT NULL,
  token                text NOT NULL,
  source_type          text NOT NULL DEFAULT 'TEXT' CHECK (source_type IN ('VOICE', 'CHAT', 'TEXT')),
  raw_message          text NOT NULL,
  customer_phone       text,
  items                jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_minor          bigint NOT NULL CHECK (total_minor >= 0),
  status               text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'CONFIRMED', 'LOCKED')),
  locked_after_confirm boolean NOT NULL DEFAULT true,
  confirmed_at         timestamptz,
  created_by           uuid,
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_engagement_chat_confirm_cards_token
  ON public.engagement_chat_confirm_cards (token);

CREATE INDEX IF NOT EXISTS idx_engagement_chat_confirm_cards_ws
  ON public.engagement_chat_confirm_cards (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.engagement_peer_links (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id      uuid NOT NULL,
  peer_workspace_id uuid NOT NULL,
  peer_name         text NOT NULL CHECK (length(btrim(peer_name)) > 0),
  status            text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVOKED')),
  revoked_at        timestamptz,
  created_by        uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (workspace_id <> peer_workspace_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_engagement_peer_links_pair
  ON public.engagement_peer_links (workspace_id, peer_workspace_id);

-- Atomic group-buy join with FOR UPDATE + capacity auto-close + idempotency
CREATE OR REPLACE FUNCTION public.engagement_join_group_buy(
  p_session_id uuid,
  p_participant_token text
)
RETURNS TABLE (
  session_id uuid,
  current_count integer,
  capacity integer,
  is_closed boolean,
  already_joined boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.engagement_group_sessions%ROWTYPE;
  v_exists boolean;
BEGIN
  SELECT * INTO v_row
  FROM public.engagement_group_sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'GROUP_SESSION_NOT_FOUND';
  END IF;

  IF v_row.mode <> 'GROUP_BUY' THEN
    RAISE EXCEPTION 'INVALID_GROUP_MODE';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM jsonb_array_elements_text(v_row.participant_tokens) AS elem
    WHERE elem = p_participant_token
  ) INTO v_exists;

  IF v_exists THEN
    RETURN QUERY SELECT v_row.id, v_row.current_count, v_row.capacity, v_row.is_closed, true;
    RETURN;
  END IF;

  IF v_row.is_closed OR v_row.current_count >= v_row.capacity THEN
    RAISE EXCEPTION 'GROUP_BUY_FULL';
  END IF;

  UPDATE public.engagement_group_sessions
  SET
    current_count = current_count + 1,
    participant_tokens = participant_tokens || to_jsonb(p_participant_token),
    is_closed = (current_count + 1 >= capacity)
  WHERE id = v_row.id
  RETURNING id, engagement_group_sessions.current_count, engagement_group_sessions.capacity, engagement_group_sessions.is_closed
  INTO session_id, current_count, capacity, is_closed;

  already_joined := false;
  RETURN NEXT;
END;
$$;

-- Least-privilege grants & RLS
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'workspace_engagement_settings',
    'engagement_public_links',
    'engagement_inquiries',
    'engagement_visual_approvals',
    'engagement_demand_queue',
    'engagement_group_sessions',
    'engagement_chat_confirm_cards',
    'engagement_peer_links'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', t);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
      EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', t);
    END IF;
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_workspace_isolation', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL USING (workspace_id = COALESCE(NULLIF(current_setting(''app.workspace_id'', true), '''')::uuid, workspace_id)) WITH CHECK (workspace_id = COALESCE(NULLIF(current_setting(''app.workspace_id'', true), '''')::uuid, workspace_id))',
      t || '_workspace_isolation',
      t
    );
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.engagement_join_group_buy(uuid, text) FROM PUBLIC, anon, authenticated;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION public.engagement_join_group_buy(uuid, text) TO authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.engagement_join_group_buy(uuid, text) TO service_role;
  END IF;
END;
$$;

-- ============================================================================
-- Rollback (manual, only if ever needed):
-- DROP FUNCTION IF EXISTS public.engagement_join_group_buy(uuid, text);
-- DROP TABLE IF EXISTS public.engagement_peer_links;
-- DROP TABLE IF EXISTS public.engagement_chat_confirm_cards;
-- DROP TABLE IF EXISTS public.engagement_group_sessions;
-- DROP TABLE IF EXISTS public.engagement_demand_queue;
-- DROP TABLE IF EXISTS public.engagement_visual_approvals;
-- DROP TABLE IF EXISTS public.engagement_inquiries;
-- DROP TABLE IF EXISTS public.engagement_public_links;
-- DROP TABLE IF EXISTS public.workspace_engagement_settings;
-- ============================================================================
