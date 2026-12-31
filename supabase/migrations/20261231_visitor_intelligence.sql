-- =============================================================================
-- Happy New Year 2027 — Visitor Intelligence Schema Upgrade (Idempotent)
-- Safe to run multiple times. Preserves all existing rows, tables, and RLS.
--
-- Pre-flight check (run separately as read-only before executing if desired):
--   SELECT tgname, pg_get_triggerdef(oid)
--   FROM pg_trigger
--   WHERE tgrelid = 'public.new_year_visitors'::regclass AND NOT tgisinternal;
--
--   SELECT proname FROM pg_proc
--   WHERE pronamespace = 'public'::regnamespace
--     AND proname = 'enforce_visitor_location_integrity';
-- =============================================================================

-- 1. Add nullable metadata columns (existing rows preserved intact)
ALTER TABLE public.new_year_visitors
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
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_visitors_device_type' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_visitors_device_type
      CHECK (device_type IS NULL OR device_type IN ('Mobile', 'Desktop', 'Tablet', 'Unknown'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_visitors_device_id_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_visitors_device_id_len
      CHECK (device_id IS NULL OR char_length(device_id) <= 64);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_visitors_os_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_visitors_os_len
      CHECK (operating_system IS NULL OR char_length(operating_system) <= 64);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_visitors_browser_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_visitors_browser_len
      CHECK (browser IS NULL OR char_length(browser) <= 64);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_visitors_resolution_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_visitors_resolution_len
      CHECK (screen_resolution IS NULL OR char_length(screen_resolution) <= 32);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_visitors_timezone_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_visitors_timezone_len
      CHECK (timezone IS NULL OR char_length(timezone) <= 64);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_visitors_country_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_visitors_country_len
      CHECK (country IS NULL OR char_length(country) <= 100);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_visitors_region_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_visitors_region_len
      CHECK (region IS NULL OR char_length(region) <= 100);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_visitors_city_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_visitors_city_len
      CHECK (city IS NULL OR char_length(city) <= 100);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_visitors_country_code_len' AND conrelid = v_regclass) THEN
    ALTER TABLE public.new_year_visitors
      ADD CONSTRAINT chk_visitors_country_code_len
      CHECK (country_code IS NULL OR char_length(country_code) <= 8);
  END IF;
END $$;

-- 3. Anti-spoofing BEFORE INSERT trigger (NO SECURITY DEFINER so current_user is the caller)
--    - Non-service_role callers (anon/authenticated direct INSERT fallback) can NEVER spoof
--      country, region, city, or country_code; Postgres forces them to Unknown / NULL.
--    - Only service_role (the record-visitor Edge Function) may save server-derived location.
CREATE OR REPLACE FUNCTION public.enforce_visitor_location_integrity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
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
$$;

DROP TRIGGER IF EXISTS trg_enforce_visitor_location_integrity ON public.new_year_visitors;

CREATE TRIGGER trg_enforce_visitor_location_integrity
  BEFORE INSERT ON public.new_year_visitors
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_visitor_location_integrity();

-- 4. Indexes for admin analytics, browser-profile history, and matching-name queries
CREATE INDEX IF NOT EXISTS idx_visitors_device_id
  ON public.new_year_visitors (device_id)
  WHERE device_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_visitors_name_normalized
  ON public.new_year_visitors (lower(btrim(regexp_replace(name, '\s+', ' ', 'g'))));

CREATE INDEX IF NOT EXISTS idx_visitors_device_type
  ON public.new_year_visitors (device_type);

CREATE INDEX IF NOT EXISTS idx_visitors_country_city
  ON public.new_year_visitors (country, city);

CREATE INDEX IF NOT EXISTS idx_visitors_created_at_desc
  ON public.new_year_visitors (created_at DESC);

-- 5. Confirm RLS remains enabled (existing policies are NOT modified or dropped)
ALTER TABLE public.new_year_visitors ENABLE ROW LEVEL SECURITY;
