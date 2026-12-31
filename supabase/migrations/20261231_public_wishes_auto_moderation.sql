-- =============================================================================
-- Happy New Year 2027 — Floating Wishes Automatic Moderation (Idempotent)
-- Allows the trusted `submit-wish` Edge Function (service_role) to insert
-- either 'approved' (clean wish) or 'pending' (flagged for admin review).
-- Direct anon/authenticated INSERT remains strictly blocked.
-- Does NOT modify existing wishes, RLS policies, or previous migrations.
-- =============================================================================

-- 1. Add nullable moderation metadata columns (existing wishes untouched)
ALTER TABLE public.public_wishes
  ADD COLUMN IF NOT EXISTS moderation_reason TEXT,
  ADD COLUMN IF NOT EXISTS auto_moderated    BOOLEAN NOT NULL DEFAULT false;

-- 2. Safely cap moderation_reason length
DO $$
DECLARE
  v_regclass regclass := 'public.public_wishes'::regclass;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_hny2027_wishes_moderation_reason_len'
      AND conrelid = v_regclass
  ) THEN
    ALTER TABLE public.public_wishes
      ADD CONSTRAINT chk_hny2027_wishes_moderation_reason_len
      CHECK (moderation_reason IS NULL OR char_length(moderation_reason) <= 200);
  END IF;
END $$;

-- 3. Collision-safe update of our BEFORE INSERT trigger function:
--    - Non-service_role callers remain strictly blocked.
--    - service_role (submit-wish Edge Function) may insert 'approved' or 'pending'.
--    - Invalid status (e.g. 'rejected' on insert) or invalid environment is rejected.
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

    IF NEW.status IS NULL OR NEW.status NOT IN ('approved', 'pending') THEN
      RAISE EXCEPTION 'Invalid initial wish status. Must be approved or pending.';
    END IF;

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

-- 4. Confirm RLS remains enabled (existing Option B public SELECT & admin policies intact)
ALTER TABLE public.public_wishes ENABLE ROW LEVEL SECURITY;
