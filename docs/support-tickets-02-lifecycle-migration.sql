-- ============================================
-- docs/support-tickets-02-lifecycle-migration.sql
--
-- V90 P0 / X08: Full Support Ticket Lifecycle Audit & Collaboration
--   - assignee tracking, closed/reopened timestamps on support_tickets
--   - append-only support_ticket_events (immutable status/assignee/SLA history)
--   - support_ticket_comments (external replies + internal manager notes)
-- Additive, idempotent. Human-applied only.
-- ============================================

BEGIN;

ALTER TABLE IF EXISTS public.support_tickets
  ADD COLUMN IF NOT EXISTS assigned_to uuid,
  ADD COLUMN IF NOT EXISTS closed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reopened_at timestamptz;

CREATE TABLE IF NOT EXISTS public.support_ticket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN (
    'created',
    'status_changed',
    'assigned',
    'reopened',
    'closed',
    'sla_breached',
    'comment_added'
  )),
  from_status text,
  to_status text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_ticket_events_ws_ticket
  ON public.support_ticket_events (workspace_id, ticket_id, created_at ASC);

ALTER TABLE public.support_ticket_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.support_ticket_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.support_ticket_events TO service_role;

DROP POLICY IF EXISTS support_ticket_events_workspace_isolation ON public.support_ticket_events;

CREATE TABLE IF NOT EXISTS public.support_ticket_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  author_id uuid NOT NULL,
  is_internal boolean NOT NULL DEFAULT false,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_ticket_comments_ws_ticket
  ON public.support_ticket_comments (workspace_id, ticket_id, created_at ASC);

ALTER TABLE public.support_ticket_comments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.support_ticket_comments FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.support_ticket_comments TO service_role;

DO $lockdown$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT policyname, tablename FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = ANY (ARRAY['support_ticket_events', 'support_ticket_comments'])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $lockdown$;
REVOKE ALL ON TABLE public.support_ticket_events, public.support_ticket_comments FROM PUBLIC, anon, authenticated;

COMMIT;

-- Rollback:
-- DROP TABLE IF EXISTS public.support_ticket_comments;
-- DROP TABLE IF EXISTS public.support_ticket_events;
-- ALTER TABLE IF EXISTS public.support_tickets DROP COLUMN IF EXISTS reopened_at, DROP COLUMN IF EXISTS closed_at, DROP COLUMN IF EXISTS assigned_to;
