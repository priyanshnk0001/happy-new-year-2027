-- =============================================================================
-- Happy New Year 2027 — Visitor Intelligence Schema Upgrade (Idempotent)
-- Safe to run multiple times. Preserves all existing rows, tables, and RLS.
-- Uses uniquely project-scoped function & trigger names so unrelated existing
-- triggers or functions are never modified or overwritten.
--
-- Pre-flight check (run separately as read-only before executing if desired):
--   SELECT tgname, pg_get_triggerdef(oid)
--   FROM pg_trigger
--   WHERE tgrelid = 'public.new_year_visitors'::regclass AND NOT tgisinternal;
--
--   SELECT p.proname, t.tgname, t.tgrelid::regclass AS attached_table
--   FROM pg_proc p
--   LEFT JOIN pg_trigger t ON t.tgfoid = p.oid AND NOT t.tgisinternal
--   WHERE p.pronamespace = 'public'::regnamespace
--     AND p.proname = 'hny2027_enforce_visitor_location_integrity';
-- =============================================================================

-- 1. Add nullable metadata columns (existing rows preserved intact)
ALTER TABLE public.new_year_visitors
  ADD COLUMN IF NOT EXISTS submission_id     TEXT,
  ADD COLUMN IF NOT EXISTS device_id         TEXT,
  ADD COLUMN IF NOT EXISTS device_type       TEXT DEFAULT 'Unknown',
  ADD COLUMN IF NOT EXISTS operating_system  TEXT,
  ADD COLUMN IF NOT EXISTS browser           TEXT,
  ADD COLUMN IF NOT EXISTS screen_resolution TEXT,
  ADD COLUMN IF NOT EXISTS timezone          TEXT,
  ADD COLUMN IF NOT EXISTS country           TEXT DEFAULT 'Unknown',
  ADD COLUMN IF NOT EXISTS region            TEXT DEFAULT 'Unknown',
  ADD COLUMN IF NOT EXISTS city              TEXT DEFAULT 'Unknown',
  ADD COLUMN IF NOT EXISTS country_code      TEXT;

-- 2. Safely add CHECK constraints only if they do not already exist
DO $$
DECLARE
  v_regclass regclass := 'public.new_year_visitors'::regclass;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_visitors_submission_id_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_submission_id_len
      CHECK (submission_id IS NULL OR char_length(submission_id) <= 64);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_visitors_device_type' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_device_type
      CHECK (device_type IS NULL OR device_type IN ('Mobile', 'Desktop', 'Tablet', 'Unknown'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_visitors_device_id_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_device_id_len
      CHECK (device_id IS NULL OR char_length(device_id) <= 64);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_visitors_os_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_os_len
      CHECK (operating_system IS NULL OR char_length(operating_system) <= 64);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_visitors_browser_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_browser_len
      CHECK (browser IS NULL OR char_length(browser) <= 64);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_visitors_resolution_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_resolution_len
      CHECK (screen_resolution IS NULL OR char_length(screen_resolution) <= 32);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_visitors_timezone_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_timezone_len
      CHECK (timezone IS NULL OR char_length(timezone) <= 64);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_visitors_country_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_country_len
      CHECK (country IS NULL OR char_length(country) <= 100);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_visitors_region_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_region_len
      CHECK (region IS NULL OR char_length(region) <= 100);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_visitors_city_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_city_len
      CHECK (city IS NULL OR char_length(city) <= 100);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hny2027_visitors_country_code_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_hny2027_visitors_country_code_len
      CHECK (country_code IS NULL OR char_length(country_code) <= 8);
  END IF;
END $$;

-- 3. Collision-safe anti-spoofing BEFORE INSERT function & trigger
--    - Uniquely named for this project:
--        function: public.hny2027_enforce_visitor_location_integrity()
--        trigger : trg_hny2027_enforce_visitor_location_integrity
--    - Aborts safely if an unrelated table already uses this function name.
--    - Does NOT use SECURITY DEFINER so current_user is the actual calling role.
--    - Non-service_role callers (anon/authenticated direct INSERT fallback) can
--      NEVER spoof country, region, city, or country_code.
DO $$
DECLARE
  v_fn_oid OID;
  v_other_table_count INT;
  v_target_table regclass := 'public.new_year_visitors'::regclass;
  v_trigger_fn_oid OID;
  v_target_fn_oid OID;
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
        'Migration halted: function public.hny2027_enforce_visitor_location_integrity() is already attached to % unrelated table(s).',
        v_other_table_count;
    END IF;
  END IF;

  -- Create or update ONLY if absent or safely scoped to public.new_year_visitors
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
  BEGIN
    IF v_effective_role <> 'service_role' THEN
      NEW.country      := 'Unknown';
      NEW.region       := 'Unknown';
      NEW.city         := 'Unknown';
      NEW.country_code := NULL;
    ELSE
      NEW.country      := COALESCE(NULLIF(btrim(NEW.country), ''), 'Unknown');
      NEW.region       := COALESCE(NULLIF(btrim(NEW.region), ''), 'Unknown');
      NEW.city         := COALESCE(NULLIF(btrim(NEW.city), ''), 'Unknown');
      NEW.country_code := NULLIF(upper(btrim(NEW.country_code)), '');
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

  SELECT p.oid INTO v_target_fn_oid
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'hny2027_enforce_visitor_location_integrity'
    AND p.pronargs = 0;

  IF v_target_fn_oid IS NULL THEN
    RAISE EXCEPTION
      'Migration halted: expected function public.hny2027_enforce_visitor_location_integrity() could not be resolved in pg_proc.';
  END IF;

  SELECT t.tgfoid INTO v_trigger_fn_oid
  FROM pg_trigger t
  WHERE t.tgrelid = v_target_table
    AND t.tgname = 'trg_hny2027_enforce_visitor_location_integrity'
    AND NOT t.tgisinternal;

  IF v_trigger_fn_oid IS NULL THEN
    CREATE TRIGGER trg_hny2027_enforce_visitor_location_integrity
      BEFORE INSERT ON public.new_year_visitors
      FOR EACH ROW
      EXECUTE FUNCTION public.hny2027_enforce_visitor_location_integrity();
  ELSIF v_trigger_fn_oid IS DISTINCT FROM v_target_fn_oid THEN
    RAISE EXCEPTION
      'Migration halted: trigger trg_hny2027_enforce_visitor_location_integrity on public.new_year_visitors references an unexpected function (OID % instead of %).',
      v_trigger_fn_oid,
      v_target_fn_oid;
  END IF;
END $$;

-- 4. Indexes for idempotency, admin analytics, browser-profile history, and matching names
CREATE UNIQUE INDEX IF NOT EXISTS idx_hny2027_visitors_submission_id_unique
  ON public.new_year_visitors (submission_id)
  WHERE submission_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_hny2027_visitors_device_id
  ON public.new_year_visitors (device_id)
  WHERE device_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_hny2027_visitors_name_normalized
  ON public.new_year_visitors (lower(btrim(regexp_replace(name, '\s+', ' ', 'g'))));

CREATE INDEX IF NOT EXISTS idx_hny2027_visitors_device_type
  ON public.new_year_visitors (device_type);

CREATE INDEX IF NOT EXISTS idx_hny2027_visitors_country_city
  ON public.new_year_visitors (country, city);

CREATE INDEX IF NOT EXISTS idx_hny2027_visitors_created_at_desc
  ON public.new_year_visitors (created_at DESC);

-- 5. Confirm RLS remains enabled (existing policies are NOT modified or dropped)
ALTER TABLE public.new_year_visitors ENABLE ROW LEVEL SECURITY;
