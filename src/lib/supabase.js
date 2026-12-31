import { createClient } from '@supabase/supabase-js';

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
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  : null;

/**
 * Inserts only the sanitized visitor name into `public.new_year_visitors`.
 * Never blocks or throws into the New Year experience if the request fails.
 */
export async function saveVisitorName(name) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed || !supabase) {
    return { ok: false, skipped: true };
  }

  try {
    const { error } = await supabase
      .from('new_year_visitors')
      .insert([{ name: trimmed }]);

    if (error) {
      console.error('[Supabase] Failed to save visitor name:', error.message);
      return { ok: false, error };
    }
    return { ok: true };
  } catch (err) {
    console.error('[Supabase] Unexpected error while saving visitor name:', err);
    return { ok: false, error: err };
  }
}
