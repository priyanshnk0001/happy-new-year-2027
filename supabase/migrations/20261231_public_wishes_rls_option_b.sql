-- =============================================================================
-- Happy New Year 2027 — Floating Wishes Read-Side RLS Hardening (Option B)
-- Restricts public anonymous/non-admin SELECT & Realtime reads strictly to:
--   status = 'approved' AND environment = 'production'
--
-- Testing wishes are NEVER readable via anonymous REST API, anonymous Realtime,
-- or direct public database queries. Authorized admins (in public.admin_users)
-- retain full SELECT, UPDATE, and DELETE access to both environments.
--
-- Do NOT modify 20261231_public_wishes.sql.
-- Safe and idempotent. Zero rows are deleted or modified.
-- =============================================================================

-- 1. Ensure RLS is enabled
ALTER TABLE public.public_wishes ENABLE ROW LEVEL SECURITY;

-- 2. Replace ONLY the public SELECT policy to enforce environment = 'production'
DROP POLICY IF EXISTS hny2027_wishes_public_read_approved ON public.public_wishes;
CREATE POLICY hny2027_wishes_public_read_approved
  ON public.public_wishes
  FOR SELECT
  TO anon, authenticated
  USING (status = 'approved' AND environment = 'production');

-- 3. Existing admin policies (hny2027_wishes_admin_select_all,
--    hny2027_wishes_admin_update, hny2027_wishes_admin_delete) are untouched,
--    so authorized admins continue viewing and moderating BOTH environments.

-- 4. Note: Direct public INSERT remains revoked/blocked (handled by the
--    `submit-wish` Edge Function via service_role).
