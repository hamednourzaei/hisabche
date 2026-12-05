-- VERIFY docs/appointments-sync-02-migration.sql — read-only. Every row should say PASS.
SELECT 'appointment_participants.version' AS item,
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = 'appointment_participants' AND column_name = 'version')
            THEN 'PASS' ELSE 'FAIL' END AS status
UNION ALL
SELECT 'appointment_participants_bump_version_trg',
       CASE WHEN EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'appointment_participants_bump_version_trg' AND NOT tgisinternal)
            THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'appointment_participants_change_log_trg',
       CASE WHEN EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'appointment_participants_change_log_trg' AND NOT tgisinternal)
            THEN 'PASS' ELSE 'FAIL' END;
