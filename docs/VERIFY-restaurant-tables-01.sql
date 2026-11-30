-- ============================================================================
-- docs/VERIFY-restaurant-tables-01.sql
--
-- READ ONLY. Nothing here writes. Run after docs/restaurant-tables-01-migration.sql.
--
-- Post-migration verification query generated — PENDING HUMAN CONFIRMATION.
-- ============================================================================

-- 1. Both tables exist, with the two indexes that make the seat atomic.
SELECT
  c.relname AS table_name,
  count(i.indexrelid) FILTER (WHERE i.indexrelid IS NOT NULL) AS indexes
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
LEFT JOIN pg_index i ON i.indrelid = c.oid
WHERE c.relname IN ('restaurant_tables', 'table_sessions')
GROUP BY c.relname
ORDER BY c.relname;
-- Expected: two rows.

SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname IN ('idx_restaurant_tables_name', 'idx_table_sessions_open', 'idx_table_sessions_request')
ORDER BY indexname;
-- Expected: three rows; `idx_table_sessions_open` must contain `WHERE (closed_at IS NULL)`.

-- 2. The four RPCs exist and are not executable by a browser role.
SELECT
  p.proname,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_can_execute
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname = 'public'
WHERE p.proname IN (
  'restaurant_table_create', 'table_session_open',
  'table_session_advance', 'table_session_close'
)
ORDER BY p.proname;
-- Expected: four rows, both privilege columns false.

-- 3. One open session per table — the invariant, as the database currently sees it.
SELECT workspace_id, table_id, count(*) AS open_sessions
FROM public.table_sessions
WHERE closed_at IS NULL
GROUP BY workspace_id, table_id
HAVING count(*) > 1;
-- Expected: no rows. Any row is a real double-seat, not a report.

-- 4. How much of the floor is in use right now.
SELECT
  count(*) FILTER (WHERE s.closed_at IS NULL) AS open_sessions,
  count(*) FILTER (WHERE s.closed_at IS NOT NULL) AS closed_sessions,
  count(DISTINCT t.id) AS tables_defined
FROM public.restaurant_tables t
LEFT JOIN public.table_sessions s ON s.table_id = t.id AND s.workspace_id = t.workspace_id
WHERE t.deleted_at IS NULL;
