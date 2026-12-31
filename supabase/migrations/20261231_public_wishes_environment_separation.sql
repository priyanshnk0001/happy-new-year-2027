-- =============================================================================
-- Happy New Year 2027 — Floating Wishes Environment Separation (Idempotent)
-- Adds environment ('production' | 'testing') to public.public_wishes.
-- Existing wishes are preserved and classified as 'production'.
-- Enforces Edge-Function-only (service_role) writes so anonymous callers
-- cannot bypass origin validation or spoof environment via direct INSERT.
-- Do NOT modify or re-run 20261231_public_wishes.sql.
-- =============================================================================

-- 1. Add environment column (nullable first for safe migration, default 'production')
ALTER TABLE public.public_wishes
  ADD COLUMN IF NOT EXISTS environment TEXT DEFAULT 'production';

-- 2. Backfill all existing wishes to 'production'
UPDATE public.public_wishes
SET environment = 'production'
WHERE environment IS NULL;

-- 3. Safely enforce allowed values
DO $$
DECLARE
  v_regclass regclass := 'public.public_wishes'::regclass;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_hny2027_wishes_environment'
      AND conrelid = v_regclass
  ) THEN
    ALTER TABLE public.public_wishes
      ADD CONSTRAINT chk_hny2027_wishes_environment
      CHECK (environment IS NOT NULL AND environment IN ('production', 'testing'));
  END IF;
END $$;

-- 4. Index for fast environment-scoped public reads & admin moderation
CREATE INDEX IF NOT EXISTS idx_hny2027_wishes_env_status_created_at
  ON public.public_wishes (environment, status, created_at DESC);

-- 5. Remove direct public INSERT access so all new wishes must go through
--    the validated `submit-wish` Edge Function (service_role).
DROP POLICY IF EXISTS hny2027_wishes_public_insert_pending ON public.public_wishes;
REVOKE INSERT ON TABLE public.public_wishes FROM anon, authenticated;

-- 6. Collision-safe BEFORE INSERT trigger: enforce service_role-only writes,
--    valid environment ('production' | 'testing'), and pending status for new wishes.
DO $$
DECLARE
  v_fn_oid OID;
  v_other_table_count INT;
  v_target_table regclass := 'public.public_wishes'::regclass;
  v_target_fn_oid OID;
  v_trigger_fn_oid OID;
BEGIN
  SELECT p.oid INTO v_fn_oid
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'hny2027_enforce_wish_environment'
    AND p.pronargs = 0;

  IF v_fn_oid IS NOT NULL THEN
    SELECT COUNT(*) INTO v_other_table_count
    FROM pg_trigger t
    WHERE t.tgfoid = v_fn_oid
      AND NOT t.tgisinternal
      AND t.tgrelid <> v_target_table;

    IF v_other_table_count > 0 THEN
      RAISE EXCEPTION
        'Migration halted: function public.hny2027_enforce_wish_environment() is attached to % unrelated table(s).',
        v_other_table_count;
    END IF;
  END IF;

  CREATE OR REPLACE FUNCTION public.hny2027_enforce_wish_environment()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
  AS $fn$
  DECLARE
    v_effective_role TEXT := COALESCE(
      NULLIF(current_setting('request.jwt.claim.role', true), ''),
      current_user
    );
  BEGIN
    IF v_effective_role <> 'service_role' THEN
      RAISE EXCEPTION 'Direct public wish inserts are disabled. Use the submit-wish Edge Function.';
    END IF;

    IF NEW.environment IS NULL OR NEW.environment NOT IN ('production', 'testing') THEN
      RAISE EXCEPTION 'Invalid wish environment. Must be production or testing.';
    END IF;

    NEW.status := 'pending';
    RETURN NEW;
  END;
  $fn$;

  SELECT p.oid INTO v_target_fn_oid
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'hny2027_enforce_wish_environment'
    AND p.pronargs = 0;

  IF v_target_fn_oid IS NULL THEN
    RAISE EXCEPTION
      'Migration halted: function public.hny2027_enforce_wish_environment() could not be resolved in pg_proc.';
  END IF;

  SELECT t.tgfoid INTO v_trigger_fn_oid
  FROM pg_trigger t
  WHERE t.tgrelid = v_target_table
    AND t.tgname = 'trg_hny2027_enforce_wish_environment'
    AND NOT t.tgisinternal;

  IF v_trigger_fn_oid IS NULL THEN
    CREATE TRIGGER trg_hny2027_enforce_wish_environment
      BEFORE INSERT ON public.public_wishes
      FOR EACH ROW
      EXECUTE FUNCTION public.hny2027_enforce_wish_environment();
  ELSIF v_trigger_fn_oid IS DISTINCT FROM v_target_fn_oid THEN
    RAISE EXCEPTION
      'Migration halted: trigger trg_hny2027_enforce_wish_environment references an unexpected function (OID % instead of %).',
      v_trigger_fn_oid,
      v_target_fn_oid;
  END IF;
END $$;

-- 7. Confirm RLS remains enabled (public approved SELECT & admin policies preserved)
ALTER TABLE public.public_wishes ENABLE ROW LEVEL SECURITY;
