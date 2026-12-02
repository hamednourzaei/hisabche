-- ============================================================================
-- docs/VERIFY-engagement-micro-engines-01.sql
-- Post-migration verification query generated — PENDING HUMAN CONFIRMATION.
-- ============================================================================

SELECT
  (SELECT count(*) FROM information_schema.tables
   WHERE table_schema = 'public'
     AND table_name IN (
       'workspace_engagement_settings',
       'engagement_public_links',
       'engagement_inquiries',
       'engagement_visual_approvals',
       'engagement_demand_queue',
       'engagement_group_sessions',
       'engagement_chat_confirm_cards',
       'engagement_peer_links'
     )) AS engagement_tables_count,
  (SELECT count(*) FROM pg_proc p
   JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'engagement_join_group_buy') AS rpc_count;
