-- =============================================================================
-- Happy New Year 2027 — Environment Separation Migration (Idempotent)
-- Adds environment ('production' | 'testing') to public.new_year_visitors.
-- Existing records are preserved and classified as 'production'.
-- Does NOT delete any rows or weaken any RLS policies.
-- =============================================================================

-- 1. Add nullable environment column with default 'production'
ALTER TABLE public.new_year_visitors
  ADD COLUMN IF NOT EXISTS environment TEXT DEFAULT 'production';

-- 2. Backfill existing records that have NULL environment to 'production'
UPDATE public.new_year_visitors
SET environment = 'production'
WHERE environment IS NULL;

-- 3. Safely enforce allowed values
DO $$
DECLARE
  v_regclass regclass := 'public.new_year_visitors'::regclass;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_hny2027_visitors_environment'
      AND conrelid = v_regclass
  ) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_environment
      CHECK (environment IS NOT NULL AND environment IN ('production', 'testing'));
  END IF;
END $$;

-- 4. Index for fast environment-scoped dashboard queries
CREATE INDEX IF NOT EXISTS idx_hny2027_visitors_environment_created_at
  ON public.new_year_visitors (environment, created_at DESC);

-- 5. Update ONLY our project-scoped trigger function (collision-safe check)
--    so direct anonymous fallback INSERTs also derive environment from the
--    HTTP Origin header and cannot spoof 'production' from localhost.
DO $$
DECLARE
  v_fn_oid OID;
  v_other_table_count INT;
  v_target_table regclass := 'public.new_year_visitors'::regclass;
BEGIN
  SELECT p.oid INTO v_fn_oid
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'hny2027_enforce_visitor_location_integrity'
    AND p.pronargs = 0;

  IF v_fn_oid IS NOT NULL THEN
    SELECT COUNT(*) INTO v_other_table_count
    FROM pg_trigger t
    WHERE t.tgfoid = v_fn_oid
      AND NOT t.tgisinternal
      AND t.tgrelid <> v_target_table;

    IF v_other_table_count > 0 THEN
      RAISE EXCEPTION
        'Migration halted: function public.hny2027_enforce_visitor_location_integrity() is attached to % unrelated table(s).',
        v_other_table_count;
    END IF;
  END IF;

  CREATE OR REPLACE FUNCTION public.hny2027_enforce_visitor_location_integrity()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
  AS $fn$
  DECLARE
    v_effective_role TEXT := COALESCE(
      NULLIF(current_setting('request.jwt.claim.role', true), ''),
      current_user
    );
    v_headers_raw TEXT := current_setting('request.headers', true);
    v_origin TEXT := '';
  BEGIN
    IF v_effective_role <> 'service_role' THEN
      -- Non-service_role (anon/authenticated fallback): never trust location or environment
      NEW.country      := 'Unknown';
      NEW.region       := 'Unknown';
      NEW.city         := 'Unknown';
      NEW.country_code := NULL;

      BEGIN
        IF v_headers_raw IS NOT NULL AND v_headers_raw <> '' THEN
          v_origin := lower(btrim(COALESCE(v_headers_raw::json ->> 'origin', '')));
        END IF;
      EXCEPTION WHEN others THEN
        v_origin := '';
      END;

      IF v_origin = 'https://priyanshnk0001.github.io' THEN
        NEW.environment := 'production';
      ELSE
        -- Localhost, 127.0.0.1, or unknown/missing origin is isolated to testing
        NEW.environment := 'testing';
      END IF;
    ELSE
      NEW.country      := COALESCE(NULLIF(btrim(NEW.country), ''), 'Unknown');
      NEW.region       := COALESCE(NULLIF(btrim(NEW.region), ''), 'Unknown');
      NEW.city         := COALESCE(NULLIF(btrim(NEW.city), ''), 'Unknown');
      NEW.country_code := NULLIF(upper(btrim(NEW.country_code)), '');

      IF NEW.environment IS NULL OR NEW.environment NOT IN ('production', 'testing') THEN
        NEW.environment := 'testing';
      END IF;
    END IF;

    IF NEW.name IS NOT NULL THEN
      NEW.name := btrim(regexp_replace(NEW.name, '\s+', ' ', 'g'));
    END IF;

    IF NEW.device_type IS NULL OR NEW.device_type NOT IN ('Mobile', 'Desktop', 'Tablet', 'Unknown') THEN
      NEW.device_type := 'Unknown';
    END IF;

    RETURN NEW;
  END;
  $fn$;
END $$;

-- 6. Confirm RLS remains enabled (existing policies preserved)
ALTER TABLE public.new_year_visitors ENABLE ROW LEVEL SECURITY;
