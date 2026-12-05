-- VERIFY docs/appointments-sync-01-migration.sql — read-only. Every row should say PASS.
SELECT 'appointments.version' AS item,
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = 'appointments' AND column_name = 'version')
            THEN 'PASS' ELSE 'FAIL' END AS status
UNION ALL
SELECT 'appointments_bump_version_trg',
       CASE WHEN EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'appointments_bump_version_trg' AND NOT tgisinternal)
            THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'appointments_change_log_trg',
       CASE WHEN EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'appointments_change_log_trg' AND NOT tgisinternal)
            THEN 'PASS' ELSE 'FAIL' END;
