-- ============================================================
-- Owner-only verification for the `baharslug` public showcase.
--
-- READ-ONLY. This agent did not execute anything against the live database.
-- Run each block in the Supabase SQL Editor for the owner workspace.
-- Post-migration verification query generated — PENDING HUMAN CONFIRMATION.
-- ============================================================

-- 1) Does the showcase exist, in which workspace, and is it active?
--    A `draft` or `archived` row is why a public link opens «not found».
select id, workspace_id, name, slug, status, visibility_mode, created_at, updated_at
from public.showcases
where slug = 'baharslug';

-- 2) Are the columns the public-link guard reads actually migrated?
--    Both must return exactly one row.
--    OWNER CONFIRMED 2026-12-04: returned booking_pages.status (text) and
--    showcases.status (text). The status-column migration is applied.
select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name in ('showcases', 'booking_pages')
  and column_name = 'status'
order by table_name;

-- 3) Is the atomic link-creation function the service calls installed?
--    Must return one row with the expected argument count.
select p.proname, pg_get_function_identity_arguments(p.oid) as arguments
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'create_public_link_within_limit';

-- 4) Only if block 1 shows the intended row and its status is not `active`:
--    activate it explicitly. Uncomment and run, then re-run block 1.
-- update public.showcases
-- set status = 'active', updated_at = now()
-- where slug = 'baharslug' and status <> 'active';

-- 5) Confirm no other showcase shares the slug (a duplicate makes the public
--    URL ambiguous). Must return 1.
-- select count(*) as rows_with_slug
-- from public.showcases
-- where slug = 'baharslug';
