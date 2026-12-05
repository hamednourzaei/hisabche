-- ============================================================================
-- docs/translation-projects-01-migration.sql
--
-- A translator's job, complete (owner, 5 Dec 2026):
--   · from which language into which         → projects.source_language / target_language
--   · when it is due                         → projects.end_date (already there)
--   · the translated file, handed over       → project_deliveries + private bucket
--     with a private link the customer opens   «project-deliveries»
--
-- ONE project core: a translation is a project with two languages, not a new
-- module. A delivery's file lives in a PRIVATE bucket; the customer's link is a
-- random token whose SHA-256 alone is stored here; the server answers it with a
-- signed URL that lives 60 seconds.
--
-- SAFE TO RE-RUN. Additive. Run docs/VERIFY-translation-projects-01.sql after.
-- NOT run by the assistant against any live database.
-- ============================================================================

ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS source_language text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS target_language text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'projects_languages_check') THEN
    ALTER TABLE public.projects
      ADD CONSTRAINT projects_languages_check CHECK (
        (source_language IS NULL OR source_language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$')
        AND (target_language IS NULL OR target_language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$')
      );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.project_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  project_id uuid NOT NULL REFERENCES public.projects (id) ON DELETE CASCADE,
  file_path text NOT NULL,
  file_name text NOT NULL CHECK (length(file_name) BETWEEN 1 AND 200),
  mime_type text NOT NULL,
  size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
  note text CHECK (note IS NULL OR length(note) <= 1000),
  download_token_hash text NOT NULL,
  link_expires_at timestamptz NOT NULL,
  last_downloaded_at timestamptz,
  download_count integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_deliveries_token_unique UNIQUE (download_token_hash)
);

CREATE INDEX IF NOT EXISTS project_deliveries_project_idx
  ON public.project_deliveries (workspace_id, project_id, created_at DESC);

ALTER TABLE public.project_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.project_deliveries FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON public.project_deliveries FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_deliveries TO service_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT SELECT ON public.project_deliveries TO authenticated;
    DROP POLICY IF EXISTS project_deliveries_workspace_members ON public.project_deliveries;
    EXECUTE $p$
      CREATE POLICY project_deliveries_workspace_members ON public.project_deliveries
        FOR SELECT
        USING (
          workspace_id IN (
            SELECT wm.workspace_id FROM public.workspace_members wm
             WHERE wm.user_id = (SELECT auth.uid())
               AND wm.has_access = true
               AND wm.suspended_at IS NULL
          )
        )
    $p$;
  END IF;
END $$;

-- The private bucket (Supabase only; skipped on a plain Postgres).
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('project-deliveries', 'project-deliveries', false)
    ON CONFLICT (id) DO UPDATE SET public = false;
  END IF;
END $$;

-- Count one download of a live link, atomically; NULL when the link is unknown
-- or expired. The caller signs a URL for the returned path.
CREATE OR REPLACE FUNCTION public.claim_project_delivery_download(p_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.project_deliveries%ROWTYPE;
BEGIN
  UPDATE public.project_deliveries
     SET download_count = download_count + 1,
         last_downloaded_at = now()
   WHERE download_token_hash = p_token_hash
     AND link_expires_at > now()
  RETURNING * INTO v_row;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'file_path', v_row.file_path,
    'file_name', v_row.file_name,
    'mime_type', v_row.mime_type
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_project_delivery_download(text) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.claim_project_delivery_download(text) TO service_role;
  END IF;
END $$;

-- ─── ROLLBACK BLOCK ────────────────────────────────────────────────────────
-- DROP FUNCTION IF EXISTS public.claim_project_delivery_download(text);
-- DROP TABLE IF EXISTS public.project_deliveries;
-- ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_languages_check;
-- ALTER TABLE public.projects DROP COLUMN IF EXISTS target_language;
-- ALTER TABLE public.projects DROP COLUMN IF EXISTS source_language;
-- (The bucket is left; empty it and delete it from the Supabase dashboard if wanted.)
