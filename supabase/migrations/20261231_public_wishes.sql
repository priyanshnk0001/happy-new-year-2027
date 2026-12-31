-- =============================================================================
-- Happy New Year 2027 — Public Floating Wishes Table & RLS (Idempotent)
-- Separate from public.new_year_visitors. Does NOT modify existing tables.
-- =============================================================================

-- 1. Create public_wishes table
CREATE TABLE IF NOT EXISTS public.public_wishes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT,
  is_anonymous BOOLEAN NOT NULL DEFAULT false,
  message     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

-- 2. Safely add constraints
DO $$
DECLARE
  v_regclass regclass := 'public.public_wishes'::regclass;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_wishes_message_len' AND conrelid = v_regclass
  ) THEN
    ALTER TABLE public.public_wishes
      ADD CONSTRAINT chk_hny2027_wishes_message_len
      CHECK (char_length(btrim(message)) BETWEEN 1 AND 300);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_wishes_name_len' AND conrelid = v_regclass
  ) THEN
    ALTER TABLE public.public_wishes
      ADD CONSTRAINT chk_hny2027_wishes_name_len
      CHECK (name IS NULL OR char_length(btrim(name)) <= 40);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_wishes_status' AND conrelid = v_regclass
  ) THEN
    ALTER TABLE public.public_wishes
      ADD CONSTRAINT chk_hny2027_wishes_status
      CHECK (status IN ('pending', 'approved', 'rejected'));
  END IF;
END $$;

-- 3. Indexes for fast public approved queries & admin moderation
CREATE INDEX IF NOT EXISTS idx_hny2027_wishes_status_created_at
  ON public.public_wishes (status, created_at DESC);

-- 4. Enable Row Level Security
ALTER TABLE public.public_wishes ENABLE ROW LEVEL SECURITY;

-- 5. Least-privilege table grants
GRANT SELECT, INSERT ON TABLE public.public_wishes TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.public_wishes TO authenticated;
GRANT ALL ON TABLE public.public_wishes TO service_role;

-- 6. RLS Policies (idempotent drop/recreate strictly for public_wishes policy names)
DROP POLICY IF EXISTS hny2027_wishes_public_read_approved ON public.public_wishes;
CREATE POLICY hny2027_wishes_public_read_approved
  ON public.public_wishes
  FOR SELECT
  TO anon, authenticated
  USING (status = 'approved');

DROP POLICY IF EXISTS hny2027_wishes_public_insert_pending ON public.public_wishes;
CREATE POLICY hny2027_wishes_public_insert_pending
  ON public.public_wishes
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'pending');

DROP POLICY IF EXISTS hny2027_wishes_admin_select_all ON public.public_wishes;
CREATE POLICY hny2027_wishes_admin_select_all
  ON public.public_wishes
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE au.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS hny2027_wishes_admin_update ON public.public_wishes;
CREATE POLICY hny2027_wishes_admin_update
  ON public.public_wishes
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE au.user_id = auth.uid()
    )
  )
  WITH CHECK (
    status IN ('pending', 'approved', 'rejected')
    AND EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE au.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS hny2027_wishes_admin_delete ON public.public_wishes;
CREATE POLICY hny2027_wishes_admin_delete
  ON public.public_wishes
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE au.user_id = auth.uid()
    )
  );

-- 7. Enable Realtime broadcast so newly approved wishes appear without refresh
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'public_wishes'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.public_wishes;
  END IF;
END $$;
