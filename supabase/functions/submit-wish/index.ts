import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { moderateWish } from './moderation.ts';

const DEFAULT_PRODUCTION_ORIGINS = ['https://priyanshnk0001.github.io'];
const DEFAULT_TESTING_ORIGINS = [
  'http://localhost:4173',
  'http://localhost:5173',
  'http://127.0.0.1:4173',
  'http://127.0.0.1:5173',
];

const MAX_BODY_BYTES = 4096;
const MAX_WISH_LEN = 300;
const MAX_NAME_LEN = 40;

// Best-effort per-isolate rate limiting (resets on cold starts; NOT global).
const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_IP_WINDOW = 6;
const MAX_TRACKED_KEYS = 5_000;
const EPHEMERAL_SALT = crypto.randomUUID();
const ipBuckets = new Map<string, number[]>();

function parseOriginSet(envValue: string | undefined, fallback: string[]): Set<string> {
  if (!envValue) return new Set(fallback.map((o) => o.toLowerCase()));
  const items = envValue
    .split(',')
    .map((s) => s.trim().toLowerCase().replace(/\/+$/, ''))
    .filter(Boolean);
  return new Set(items.length > 0 ? items : fallback.map((o) => o.toLowerCase()));
}

function classifyOrigin(originHeader: string | null): { allowed: boolean; environment: 'production' | 'testing' | null; normalized: string | null } {
  if (!originHeader) {
    return { allowed: false, environment: null, normalized: null };
  }
  let normalized = '';
  try {
    const url = new URL(originHeader.trim());
    normalized = `${url.protocol}//${url.host}`.toLowerCase();
  } catch {
    return { allowed: false, environment: null, normalized: null };
  }

  const prodOrigins = parseOriginSet(Deno.env.get('PRODUCTION_ORIGINS'), DEFAULT_PRODUCTION_ORIGINS);
  const testOrigins = parseOriginSet(Deno.env.get('TESTING_ORIGINS'), DEFAULT_TESTING_ORIGINS);

  if (prodOrigins.has(normalized)) {
    return { allowed: true, environment: 'production', normalized };
  }
  if (testOrigins.has(normalized)) {
    return { allowed: true, environment: 'testing', normalized };
  }
  return { allowed: false, environment: null, normalized: null };
}

function buildCorsHeaders(normalizedOrigin: string): HeadersInit {
  return {
    'Access-Control-Allow-Origin': normalizedOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-client-info',
    'Vary': 'Origin',
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders?: HeadersInit | null,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...(corsHeaders ?? {}) },
  });
}

async function readBodyWithLimit(
  req: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; status: 400 | 413; error: string }> {
  if (!req.body) return { ok: false, status: 400, error: 'Request body is required.' };
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413, error: 'Payload too large.' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: 'Invalid request body.' };
  }

  const merged = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    merged.set(c, off);
    off += c.byteLength;
  }

  try {
    return { ok: true, text: new TextDecoder('utf-8', { fatal: true }).decode(merged) };
  } catch {
    return { ok: false, status: 400, error: 'Invalid UTF-8 body.' };
  }
}

async function hashKey(raw: string): Promise<string> {
  const data = new TextEncoder().encode(`${EPHEMERAL_SALT}:${raw}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function checkRateLimit(map: Map<string, number[]>, key: string, maxRequests: number): boolean {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  if (map.size > MAX_TRACKED_KEYS) {
    for (const [k, ts] of map.entries()) {
      if (ts.length === 0 || ts[ts.length - 1] < cutoff) map.delete(k);
    }
  }
  const history = (map.get(key) ?? []).filter((t) => t > cutoff);
  if (history.length >= maxRequests) {
    map.set(key, history);
    return false;
  }
  history.push(now);
  map.set(key, history);
  return true;
}

function cleanText(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!cleaned) return null;
  return Array.from(cleaned).length > maxLen ? null : cleaned;
}

Deno.serve(async (req: Request) => {
  const originHeader = req.headers.get('origin');
  const originCheck = classifyOrigin(originHeader);

  // Reject missing or untrusted Origin headers explicitly.
  if (!originCheck.allowed || !originCheck.environment || !originCheck.normalized) {
    return jsonResponse(
      { ok: false, error: originHeader ? 'Origin not allowed.' : 'Origin header required.' },
      403,
    );
  }

  const corsHeaders = buildCorsHeaders(originCheck.normalized);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, corsHeaders);
  }

  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader !== null && /^\d+$/.test(contentLengthHeader.trim())) {
    if (Number(contentLengthHeader.trim()) > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: 'Payload too large.' }, 413, corsHeaders);
    }
  }

  const bodyResult = await readBodyWithLimit(req, MAX_BODY_BYTES);
  if (!bodyResult.ok) {
    return jsonResponse({ ok: false, error: bodyResult.error }, bodyResult.status, corsHeaders);
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = JSON.parse(bodyResult.text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse({ ok: false, error: 'Invalid JSON payload.' }, 400, corsHeaders);
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Malformed JSON.' }, 400, corsHeaders);
  }

  // Strictly ignore any client-supplied environment or status fields.
  const message = cleanText(payload.message, MAX_WISH_LEN);
  if (!message) {
    return jsonResponse(
      { ok: false, error: `Wish message must be between 1 and ${MAX_WISH_LEN} characters.` },
      400,
      corsHeaders,
    );
  }

  const isAnonymous = Boolean(payload.is_anonymous);
  let name: string | null = null;
  if (!isAnonymous && payload.name != null && String(payload.name).trim() !== '') {
    name = cleanText(payload.name, MAX_NAME_LEN);
    if (!name) {
      return jsonResponse(
        { ok: false, error: `Name must be ${MAX_NAME_LEN} characters or fewer.` },
        400,
        corsHeaders,
      );
    }
  }

  // Best-effort rate limit using ephemeral salted hash of Cloudflare proxy IP
  // (never stored or logged).
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) {
    const ipHash = await hashKey(cfIp);
    if (!checkRateLimit(ipBuckets, ipHash, MAX_REQUESTS_PER_IP_WINDOW)) {
      return jsonResponse({ ok: false, error: 'Too many wishes submitted. Please wait a moment.' }, 429, corsHeaders);
    }
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('[submit-wish] Missing server environment configuration.');
    return jsonResponse({ ok: false, error: 'Server configuration error.' }, 500, corsHeaders);
  }

  // Server-side automatic moderation (fail-closed -> pending on error).
  // Any client-supplied status or environment field is completely ignored.
  const moderation = moderateWish(message, name);

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await supabaseAdmin.from('public_wishes').insert([
    {
      name,
      is_anonymous: isAnonymous || !name,
      message,
      status: moderation.status,
      environment: originCheck.environment,
      moderation_reason: moderation.reason,
      auto_moderated: true,
    },
  ]);

  if (error) {
    console.error('[submit-wish] Database insert failed.', { code: error.code ?? 'UNKNOWN' });
    return jsonResponse({ ok: false, error: 'Unable to save wish.' }, 500, corsHeaders);
  }

  return jsonResponse({ ok: true, status: moderation.status }, 200, corsHeaders);
});
