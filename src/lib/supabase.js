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
const DEVICE_NAME_UNIQUE_INDEX = 'idx_hny2027_visitors_device_name_unique';
const PENDING_SUBMISSION_KEY = 'hny2027_pending_submission';
const PENDING_TTL_MS = 15 * 60 * 1000; // 15 minutes
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function createSubmissionUuid() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().toLowerCase()
    : null;
}

/**
 * Checks whether a Postgres error is specifically a unique violation on the
 * exact `idx_hny2027_visitors_submission_id_unique` index. Unrelated 23505
 * violations are never treated as deduplicated success.
 */
export function isSubmissionIdConflict(error, submissionId) {
  if (!error || error.code !== '23505' || !submissionId) return false;
  if (error.constraint === SUBMISSION_ID_UNIQUE_INDEX) return true;
  const msg = `${error.message ?? ''} ${error.details ?? ''}`;
  return msg.includes(SUBMISSION_ID_UNIQUE_INDEX);
}

/**
 * Checks whether a Postgres error is specifically a unique violation on the
 * exact `idx_hny2027_visitors_device_name_unique` index (same device_id +
 * same normalized visitor name).
 */
export function isDeviceNameConflict(error, deviceId) {
  if (!error || error.code !== '23505' || !deviceId) return false;
  if (error.constraint === DEVICE_NAME_UNIQUE_INDEX) return true;
  const msg = `${error.message ?? ''} ${error.details ?? ''}`;
  return msg.includes(DEVICE_NAME_UNIQUE_INDEX);
}

// Hashes (normalized name + browser profile ID) so we NEVER persist plaintext
// visitor names in sessionStorage.
async function computeSubmissionFingerprint(nameKey, deviceId) {
  const input = `${nameKey}\u0000${deviceId || ''}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below
  }
  // Simple non-cryptographic fallback hash when SubtleCrypto is unavailable
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function safeSessionGet(key) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key, value) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    window.sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeSessionRemove(key) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    window.sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function readPendingSubmission() {
  const raw = safeSessionGet(PENDING_SUBMISSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.submissionId !== 'string' ||
      !UUID_REGEX.test(parsed.submissionId) ||
      typeof parsed.fingerprint !== 'string' ||
      !parsed.fingerprint ||
      typeof parsed.expiresAt !== 'number' ||
      !Number.isFinite(parsed.expiresAt) ||
      Date.now() > parsed.expiresAt
    ) {
      safeSessionRemove(PENDING_SUBMISSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    safeSessionRemove(PENDING_SUBMISSION_KEY);
    return null;
  }
}

function writePendingSubmission(entry) {
  try {
    safeSessionSet(PENDING_SUBMISSION_KEY, JSON.stringify(entry));
  } catch {
    // Ignore serialization or storage errors
  }
}

// In-memory mirror for environments without sessionStorage (or concurrent calls)
let pendingSubmissionMem = null;

async function resolveSubmissionId(nameKey, deviceId) {
  const fingerprint = await computeSubmissionFingerprint(nameKey, deviceId);
  const stored = readPendingSubmission() || pendingSubmissionMem;

  if (
    stored &&
    stored.fingerprint === fingerprint &&
    UUID_REGEX.test(stored.submissionId) &&
    Number.isFinite(stored.expiresAt) &&
    Date.now() <= stored.expiresAt
  ) {
    pendingSubmissionMem = stored;
    return stored.submissionId;
  }

  const submissionId = createSubmissionUuid();
  const next = submissionId
    ? { submissionId, fingerprint, expiresAt: Date.now() + PENDING_TTL_MS }
    : null;
  pendingSubmissionMem = next;
  if (next) writePendingSubmission(next);
  return submissionId;
}

function clearPendingSubmission(submissionId) {
  if (pendingSubmissionMem && pendingSubmissionMem.submissionId === submissionId) {
    pendingSubmissionMem = null;
  }
  const stored = readPendingSubmission();
  if (stored && stored.submissionId === submissionId) {
    safeSessionRemove(PENDING_SUBMISSION_KEY);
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
  const submissionId = await resolveSubmissionId(nameKey, metadata.device_id);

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
      return {
        ok: true,
        via: 'edge',
        duplicate: Boolean(data.duplicate || data.deduplicated),
        deduplicated: Boolean(data.deduplicated),
        reason: data.reason || null,
      };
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
      if (isDeviceNameConflict(error, metadata.device_id)) {
        clearPendingSubmission(submissionId);
        return { ok: true, via: 'fallback', duplicate: true, deduplicated: true, reason: 'already_recorded' };
      }
      if (isSubmissionIdConflict(error, submissionId)) {
        clearPendingSubmission(submissionId);
        return { ok: true, via: 'fallback', duplicate: true, deduplicated: true, reason: 'idempotent_retry' };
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
