-- VERIFY docs/translation-projects-01-migration.sql — read-only. Every row should say PASS.
SELECT 'projects.source_language' AS item,
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = 'projects' AND column_name = 'source_language')
            THEN 'PASS' ELSE 'FAIL' END AS status
UNION ALL
SELECT 'projects.target_language',
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = 'projects' AND column_name = 'target_language')
            THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'project_deliveries table',
       CASE WHEN to_regclass('public.project_deliveries') IS NOT NULL THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'project_deliveries RLS on',
       CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.project_deliveries'))
            THEN 'PASS' ELSE 'FAIL' END
UNION ALL
SELECT 'claim_project_delivery_download()',
       CASE WHEN to_regprocedure('public.claim_project_delivery_download(text)') IS NOT NULL
            THEN 'PASS' ELSE 'FAIL' END;

-- Supabase only (storage schema): the bucket exists and is private.
SELECT 'bucket project-deliveries is private' AS item,
       CASE WHEN EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'project-deliveries' AND public = false)
            THEN 'PASS' ELSE 'FAIL' END AS status;
