-- VERIFY docs/class-sessions-01-migration.sql — read-only. Every row should say PASS.
SELECT 'appointments.class_kind' AS item,
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = 'appointments' AND column_name = 'class_kind')
            THEN 'PASS' ELSE 'FAIL' END AS status
UNION ALL
SELECT 'appointments.meeting_url',
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = 'appointments' AND column_name = 'meeting_url')
            THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'appointments.recurrence_group_id',
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = 'appointments' AND column_name = 'recurrence_group_id')
            THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'appointments.capacity',
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = 'appointments' AND column_name = 'capacity')
            THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'appointment_participants table',
       CASE WHEN to_regclass('public.appointment_participants') IS NOT NULL THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'appointment_participants RLS on',
       CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.appointment_participants'))
            THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'create_class_sessions()',
       CASE WHEN to_regprocedure('public.create_class_sessions(uuid, uuid[], uuid, uuid, text, text, integer, text, jsonb)') IS NOT NULL
            THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'existing bookings untouched (class_kind NULL)',
       CASE WHEN NOT EXISTS (SELECT 1 FROM public.appointments
                              WHERE class_kind IS NOT NULL AND recurrence_group_id IS NULL AND created_at < now() - interval '1 day'
                                AND NOT EXISTS (SELECT 1 FROM public.appointment_participants p WHERE p.appointment_id = appointments.id))
            THEN 'PASS' ELSE 'CHECK' END;
