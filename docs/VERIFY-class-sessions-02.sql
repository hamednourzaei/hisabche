-- VERIFY docs/class-sessions-02-migration.sql — read-only. Every row should say PASS.
SELECT 'shift_class_series()' AS item,
       CASE WHEN to_regprocedure('public.shift_class_series(uuid, uuid, timestamptz, integer, boolean)') IS NOT NULL
            THEN 'PASS' ELSE 'FAIL' END AS status;
