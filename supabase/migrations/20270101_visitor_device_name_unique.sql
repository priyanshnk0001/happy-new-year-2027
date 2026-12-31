-- =============================================================================
-- Happy New Year 2027 — Atomic Duplicate Visitor Prevention (Idempotent)
-- Enforces uniqueness strictly on:
--   (device_id, lower(btrim(regexp_replace(name, '\s+', ' ', 'g'))))
-- where device_id IS NOT NULL.
--
-- Does NOT delete or modify any existing visitor records.
-- Halts safely if historical duplicate pairs exist so you can inspect and
-- clean them manually first.
--
-- Read-only pre-flight query to list any existing duplicate pairs:
--   SELECT
--     device_id,
--     lower(btrim(regexp_replace(name, '\s+', ' ', 'g'))) AS normalized_name,
--     COUNT(*) AS duplicate_count,
--     array_agg(id ORDER BY created_at ASC) AS ids,
--     array_agg(created_at ORDER BY created_at ASC) AS timestamps
--   FROM public.new_year_visitors
--   WHERE device_id IS NOT NULL
--   GROUP BY device_id, lower(btrim(regexp_replace(name, '\s+', ' ', 'g')))
--   HAVING COUNT(*) > 1;
-- =============================================================================

DO $$
DECLARE
  v_dup_pairs INT;
BEGIN
  SELECT COUNT(*) INTO v_dup_pairs
  FROM (
    SELECT 1
    FROM public.new_year_visitors
    WHERE device_id IS NOT NULL
    GROUP BY device_id, lower(btrim(regexp_replace(name, '\s+', ' ', 'g')))
    HAVING COUNT(*) > 1
  ) dupes;

  IF v_dup_pairs > 0 THEN
    RAISE EXCEPTION
      'Migration halted safely: found % existing (device_id, normalized_name) duplicate pair(s). Review and clean them manually before creating idx_hny2027_visitors_device_name_unique. Zero rows were modified.',
      v_dup_pairs;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_hny2027_visitors_device_name_unique
  ON public.new_year_visitors (
    device_id,
    lower(btrim(regexp_replace(name, '\s+', ' ', 'g')))
  )
  WHERE device_id IS NOT NULL;
