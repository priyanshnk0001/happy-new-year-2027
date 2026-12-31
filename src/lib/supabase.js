import { createClient } from '@supabase/supabase-js';
import { collectDeviceMetadata } from '../utils/deviceInfo';
import { validateName } from '../utils/urlUtils';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

if (!isSupabaseConfigured) {
  console.warn(
    '[Supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Visitor names will not be saved.'
  );
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

const SUBMISSION_ID_UNIQUE_INDEX = 'idx_hny2027_visitors_submission_id_unique';

function createSubmissionUuid() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().toLowerCase()
    : null;
}

/**
 * Checks whether a Postgres error is specifically a unique violation on the
 * `submission_id` partial unique index (never treats unrelated 23505 errors
 * as deduplicated success).
 */
export function isSubmissionIdConflict(error, submissionId) {
  if (!error || error.code !== '23505' || !submissionId) return false;
  const text = `${error.message ?? ''} ${error.details ?? ''} ${error.constraint ?? ''}`;
  return text.includes(SUBMISSION_ID_UNIQUE_INDEX) || /\bsubmission_id\b/.test(text);
}

// Tracks the latest unconfirmed logical submission so retries after a network
// timeout or lost response reuse the exact same submission_id. Cleared once
// the database outcome is confirmed (or replaced when a new name is submitted).
let pendingSubmission = null;

function resolveSubmissionId(nameKey, deviceId) {
  if (
    pendingSubmission &&
    pendingSubmission.nameKey === nameKey &&
    pendingSubmission.deviceId === deviceId &&
    pendingSubmission.submissionId
  ) {
    return pendingSubmission.submissionId;
  }
  const submissionId = createSubmissionUuid();
  pendingSubmission = { nameKey, deviceId, submissionId };
  return submissionId;
}

function clearPendingSubmission(submissionId) {
  if (pendingSubmission && pendingSubmission.submissionId === submissionId) {
    pendingSubmission = null;
  }
}

/**
 * Records the visitor name + non-invasive browser metadata via the
 * `record-visitor` Edge Function (which resolves approximate IP location
 * server-side without storing raw IPs). Falls back cleanly to a direct
 * anonymous INSERT if the Edge Function is unreachable or not deployed yet;
 * the database trigger forces location fields to "Unknown" on fallback writes.
 * Never blocks or throws into the New Year experience.
 */
export async function saveVisitorName(name) {
  const validated = validateName(name);
  if (!validated.ok || !supabase) {
    return { ok: false, skipped: true, error: validated.ok ? undefined : validated.error };
  }
  const trimmed = validated.name;
  const nameKey = trimmed.toLowerCase();

  const metadata = collectDeviceMetadata();
  const submissionId = resolveSubmissionId(nameKey, metadata.device_id);

  const payload = {
    name: trimmed,
    submission_id: submissionId,
    device_id: metadata.device_id,
    device_type: metadata.device_type,
    operating_system: metadata.operating_system,
    browser: metadata.browser,
    screen_resolution: metadata.screen_resolution,
    timezone: metadata.timezone,
  };

  try {
    const { data, error: fnError } = await supabase.functions.invoke('record-visitor', {
      body: payload,
    });

    if (!fnError && data?.ok) {
      clearPendingSubmission(submissionId);
      return { ok: true, via: 'edge', deduplicated: Boolean(data.deduplicated) };
    }
    if (fnError) {
      console.warn('[Supabase] Edge Function unavailable, using fallback insert.');
    }
  } catch {
    console.warn('[Supabase] Edge Function error, using fallback insert.');
  }

  // Fallback direct insert: intentionally omits location fields.
  // Postgres BEFORE INSERT trigger forces country/region/city to "Unknown".
  try {
    const { error } = await supabase
      .from('new_year_visitors')
      .insert([payload]);

    if (error) {
      if (isSubmissionIdConflict(error, submissionId)) {
        clearPendingSubmission(submissionId);
        return { ok: true, via: 'fallback', deduplicated: true };
      }
      console.error('[Supabase] Fallback visitor insert failed:', error.message);
      return { ok: false, error };
    }
    clearPendingSubmission(submissionId);
    return { ok: true, via: 'fallback' };
  } catch (err) {
    console.error('[Supabase] Unexpected error while saving visitor name:', err);
    return { ok: false, error: err };
  }
}
