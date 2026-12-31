import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://priyanshnk0001.github.io',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
];

const MAX_BODY_BYTES = 4096;
const MAX_NAME_LENGTH = 40;
const GEO_TIMEOUT_MS = 2500;

const ALLOWED_DEVICE_TYPES = new Set(['Mobile', 'Desktop', 'Tablet', 'Unknown']);
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// -----------------------------------------------------------------------------
// BEST-EFFORT PER-ISOLATE RATE LIMITING ONLY.
// Limitations: Resets on cold starts and does not synchronize across regions
// or concurrent Edge isolates. It does NOT provide complete global spam
// protection. For strict global protection, replace with an atomic Postgres
// RPC or Upstash Redis rate limiter.
// -----------------------------------------------------------------------------
const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_IP_WINDOW = 10;
const MAX_REQUESTS_PER_DEVICE_WINDOW = 6;
const MAX_TRACKED_KEYS = 5_000;
const EPHEMERAL_SALT = crypto.randomUUID();
const ipBuckets = new Map<string, number[]>();
const deviceBuckets = new Map<string, number[]>();

function resolveEnvironmentFromOrigin(origin: string | null): 'production' | 'testing' {
  if (!origin) return 'testing';
  try {
    const url = new URL(origin);
    const normalized = `${url.protocol}//${url.host}`.toLowerCase();
    const envProd = Deno.env.get('PRODUCTION_ORIGINS');
    const prodOrigins = envProd
      ? new Set(envProd.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))
      : new Set(['https://priyanshnk0001.github.io']);

    if (prodOrigins.has(normalized)) {
      return 'production';
    }
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      return 'testing';
    }
  } catch {
    // Malformed origin -> conservative testing isolation
  }
  return 'testing';
}

function getAllowedOrigins(): Set<string> {
  const envOrigins = Deno.env.get('ALLOWED_ORIGINS');
  if (!envOrigins) return new Set(DEFAULT_ALLOWED_ORIGINS);
  const parsed = envOrigins
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set(parsed.length > 0 ? parsed : DEFAULT_ALLOWED_ORIGINS);
}

function buildCorsHeaders(origin: string | null, allowed: Set<string>): HeadersInit | null {
  if (!origin || !allowed.has(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin,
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
    headers: {
      'Content-Type': 'application/json',
      ...(corsHeaders ?? {}),
    },
  });
}

function cleanText(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  return cleaned.slice(0, maxLen);
}

// Strict name validation matching RLS policy (1..40 code points).
// NEVER silently truncates names into a different value.
function validateVisitorName(value: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof value !== 'string') {
    return { ok: false, error: 'Name is required.' };
  }
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  const len = Array.from(cleaned).length;
  if (len === 0) {
    return { ok: false, error: 'Name is required.' };
  }
  if (len > MAX_NAME_LENGTH) {
    return { ok: false, error: `Name must be ${MAX_NAME_LENGTH} characters or fewer.` };
  }
  return { ok: true, value: cleaned };
}

// Bounded streaming body reader — stops immediately once cumulative UTF-8 byte
// count exceeds maxBytes, even if Content-Length is missing or misleading.
async function readBodyWithLimit(
  req: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; status: 400 | 413; error: string }> {
  if (!req.body) {
    return { ok: false, status: 400, error: 'Request body is required.' };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413, error: 'Payload too large.' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: 'Invalid request body.' };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return { ok: true, text: new TextDecoder('utf-8', { fatal: true }).decode(merged) };
  } catch {
    return { ok: false, status: 400, error: 'Invalid UTF-8 body.' };
  }
}

// -----------------------------------------------------------------------------
// TRUSTED IP EXTRACTION
// Only trust `cf-connecting-ip`, which is set/overwritten by Cloudflare at the
// Supabase Edge (*.supabase.co). Client-spoofable headers are intentionally
// ignored. If unavailable or non-public, location is stored as "Unknown".
// -----------------------------------------------------------------------------
function getTrustedClientIp(req: Request): string | null {
  const raw = req.headers.get('cf-connecting-ip')?.trim() ?? '';
  if (!raw) return null;
  return isPublicRoutableIp(raw) ? raw : null;
}

function parseIpv4(ip: string): number[] | null {
  if (!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(ip)) return null;
  const octets = ip.split('.').map(Number);
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return octets;
}

function isPublicIpv4(octets: number[]): boolean {
  const [a, b, c] = octets;
  if (a === 0) return false;                                 // 0.0.0.0/8 (this network)
  if (a === 10) return false;                                // 10.0.0.0/8 (RFC1918 private)
  if (a === 100 && b >= 64 && b <= 127) return false;        // 100.64.0.0/10 (CGNAT)
  if (a === 127) return false;                               // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return false;                  // 169.254.0.0/16 (link-local)
  if (a === 172 && b >= 16 && b <= 31) return false;         // 172.16.0.0/12 (RFC1918 private)
  if (a === 192 && b === 0 && c === 0) return false;         // 192.0.0.0/24 (IETF protocol)
  if (a === 192 && b === 0 && c === 2) return false;         // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 168) return false;                  // 192.168.0.0/16 (RFC1918 private)
  if (a === 198 && (b === 18 || b === 19)) return false;     // 198.18.0.0/15 (benchmarking)
  if (a === 198 && b === 51 && c === 100) return false;      // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return false;       // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return false;                                // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved
  return true;
}

function parseIpv6Hextets(raw: string): number[] | null {
  if (!raw || raw.includes('%') || raw.length > 45) return null;
  const ip = raw.toLowerCase();

  let work = ip;
  const lastColon = work.lastIndexOf(':');
  if (lastColon !== -1 && work.includes('.')) {
    const v4Part = work.slice(lastColon + 1);
    const v4 = parseIpv4(v4Part);
    if (!v4) return null;
    const h1 = ((v4[0] << 8) | v4[1]).toString(16);
    const h2 = ((v4[2] << 8) | v4[3]).toString(16);
    work = `${work.slice(0, lastColon + 1)}${h1}:${h2}`;
  }

  const dblSplit = work.split('::');
  if (dblSplit.length > 2) return null;

  const parseGroups = (part: string): number[] | null => {
    if (!part) return [];
    const groups = part.split(':');
    const out: number[] = [];
    for (const g of groups) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
      out.push(parseInt(g, 16));
    }
    return out;
  };

  const left = parseGroups(dblSplit[0]);
  if (!left) return null;

  if (dblSplit.length === 1) {
    return left.length === 8 ? left : null;
  }

  const right = parseGroups(dblSplit[1]);
  if (!right) return null;

  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;

  return [...left, ...Array(missing).fill(0), ...right];
}

function isPublicIpv6(h: number[]): boolean {
  const allZeroPrefix5 = h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0;
  const allZeroPrefix4 = h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0;

  // ::/128 (unspecified), ::1/128 (loopback), ::/96 (deprecated IPv4-compatible)
  if (allZeroPrefix5 && h[5] === 0) return false;
  // ::ffff:0:0/96 (IPv4-mapped) — unwrap and validate embedded IPv4
  if (allZeroPrefix5 && h[5] === 0xffff) {
    const v4 = [(h[6] >> 8) & 0xff, h[6] & 0xff, (h[7] >> 8) & 0xff, h[7] & 0xff];
    return isPublicIpv4(v4);
  }
  // ::ffff:0:0:0/96 (IPv4-translated, RFC 2765)
  if (allZeroPrefix4 && h[4] === 0xffff && h[5] === 0) return false;
  // 64:ff9b::/96 (IPv4/IPv6 translation, RFC 6052) and 64:ff9b:1::/48 (local-use, RFC 8215)
  if (h[0] === 0x0064 && h[1] === 0xff9b) return false;
  // 100::/64 (Discard-Only, RFC 6666)
  if (h[0] === 0x0100 && h[1] === 0 && h[2] === 0 && h[3] === 0) return false;
  // 2001::/23 (IETF protocol assignments: Teredo, benchmarking, ORCHIDv2, etc.)
  if (h[0] === 0x2001 && (h[1] & 0xfe00) === 0x0000) return false;
  // 2001:db8::/32 (Documentation, RFC 3849)
  if (h[0] === 0x2001 && h[1] === 0x0db8) return false;
  // 2002::/16 (6to4 deprecated, RFC 7526)
  if (h[0] === 0x2002) return false;
  // 3fff::/20 (Documentation, RFC 9637)
  if (h[0] === 0x3fff && (h[1] & 0xf000) === 0x0000) return false;
  // 5f00::/16 (Segment Routing SIDs, RFC 9602)
  if (h[0] === 0x5f00) return false;
  // fc00::/7 (Unique Local Address, RFC 4193)
  if ((h[0] & 0xfe00) === 0xfc00) return false;
  // fe80::/10 (Link-Local, RFC 4291)
  if ((h[0] & 0xffc0) === 0xfe80) return false;
  // fec0::/10 (Site-Local deprecated)
  if ((h[0] & 0xffc0) === 0xfec0) return false;
  // ff00::/8 (Multicast, RFC 4291)
  if ((h[0] & 0xff00) === 0xff00) return false;

  // Conservative IANA check: only 2000::/3 is currently allocated for Global Unicast
  if ((h[0] & 0xe000) !== 0x2000) return false;

  return true;
}

function isPublicRoutableIp(ip: string): boolean {
  const v4 = parseIpv4(ip);
  if (v4) return isPublicIpv4(v4);
  const v6 = parseIpv6Hextets(ip);
  if (v6) return isPublicIpv6(v6);
  return false;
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
    for (const [k, timestamps] of map.entries()) {
      if (timestamps.length === 0 || timestamps[timestamps.length - 1] < cutoff) {
        map.delete(k);
      }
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

interface GeoResult {
  country: string;
  region: string;
  city: string;
  country_code: string | null;
}

const UNKNOWN_GEO: GeoResult = {
  country: 'Unknown',
  region: 'Unknown',
  city: 'Unknown',
  country_code: null,
};

// Note: ipwho.is receives the visitor's IP address solely to return approximate
// city/region/country. Neither the IP address nor the lookup URL is stored or logged.
async function lookupApproximateGeo(trustedIp: string | null): Promise<GeoResult> {
  if (!trustedIp) return UNKNOWN_GEO;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEO_TIMEOUT_MS);

  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(trustedIp)}`, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) return UNKNOWN_GEO;
    const data = await res.json();
    if (!data || data.success === false) return UNKNOWN_GEO;

    const country = cleanText(data.country, 100) ?? 'Unknown';
    const region = cleanText(data.region, 100) ?? 'Unknown';
    const city = cleanText(data.city, 100) ?? 'Unknown';
    const rawCode = cleanText(data.country_code, 8);
    return { country, region, city, country_code: rawCode ? rawCode.toUpperCase() : null };
  } catch {
    return UNKNOWN_GEO;
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req: Request) => {
  const allowedOrigins = getAllowedOrigins();
  const origin = req.headers.get('origin');
  const corsHeaders = buildCorsHeaders(origin, allowedOrigins);

  if (origin && !corsHeaders) {
    return jsonResponse({ ok: false, error: 'Origin not allowed.' }, 403);
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders ?? {} });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, corsHeaders);
  }

  // Fast pre-check when Content-Length is provided and valid; actual byte limit
  // is ALWAYS enforced by the streaming reader below.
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

  // Strictly allowlist client-provided fields. All location/IP fields are ignored.
  // Note: public apikey header is NOT treated as authentication.
  const nameResult = validateVisitorName(payload.name);
  if (!nameResult.ok) {
    return jsonResponse({ ok: false, error: nameResult.error }, 400, corsHeaders);
  }
  const name = nameResult.value;

  const rawSubmissionId = cleanText(payload.submission_id, 64);
  const submission_id =
    rawSubmissionId && UUID_REGEX.test(rawSubmissionId) ? rawSubmissionId.toLowerCase() : null;

  const rawDeviceId = cleanText(payload.device_id, 64);
  const device_id = rawDeviceId && UUID_REGEX.test(rawDeviceId) ? rawDeviceId.toLowerCase() : null;

  const rawDeviceType = cleanText(payload.device_type, 16) ?? 'Unknown';
  const device_type = ALLOWED_DEVICE_TYPES.has(rawDeviceType) ? rawDeviceType : 'Unknown';

  const operating_system = cleanText(payload.operating_system, 64);
  const browser = cleanText(payload.browser, 64);
  const rawResolution = cleanText(payload.screen_resolution, 32);
  const screen_resolution =
    rawResolution && /^\d{2,5}x\d{2,5}$/.test(rawResolution) ? rawResolution : null;
  const timezone = cleanText(payload.timezone, 64);

  // Verified Cloudflare proxy IP only — never stored, never returned, never logged.
  const trustedIp = getTrustedClientIp(req);

  if (trustedIp) {
    const ipHash = await hashKey(trustedIp);
    if (!checkRateLimit(ipBuckets, ipHash, MAX_REQUESTS_PER_IP_WINDOW)) {
      return jsonResponse({ ok: false, error: 'Too many requests.' }, 429, corsHeaders);
    }
  }

  if (device_id && !checkRateLimit(deviceBuckets, device_id, MAX_REQUESTS_PER_DEVICE_WINDOW)) {
    return jsonResponse({ ok: false, error: 'Too many requests from this device.' }, 429, corsHeaders);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('[record-visitor] Missing server environment configuration.');
    return jsonResponse({ ok: false, error: 'Server configuration error.' }, 500, corsHeaders);
  }

  // Derive environment strictly from the validated request Origin header.
  // Never trust any client-supplied environment field.
  const environment = resolveEnvironmentFromOrigin(origin);

  const geo = await lookupApproximateGeo(trustedIp);

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await supabaseAdmin.from('new_year_visitors').insert([
    {
      name,
      environment,
      submission_id,
      device_id,
      device_type,
      operating_system,
      browser,
      screen_resolution,
      timezone,
      country: geo.country,
      region: geo.region,
      city: geo.city,
      country_code: geo.country_code,
    },
  ]);

  if (error) {
    // Only treat PostgreSQL 23505 as duplicate/idempotent success when it
    // specifically matches our unique submission_id OR (device_id, normalized_name) index.
    const submissionIdx = 'idx_hny2027_visitors_submission_id_unique';
    const deviceNameIdx = 'idx_hny2027_visitors_device_name_unique';
    const constraint = (error as { constraint?: string }).constraint ?? null;
    const msg = `${error.message ?? ''} ${error.details ?? ''}`;

    const isSubmissionConflict =
      error.code === '23505' &&
      Boolean(submission_id) &&
      (constraint === submissionIdx || msg.includes(submissionIdx));

    const isDeviceNameConflict =
      error.code === '23505' &&
      Boolean(device_id) &&
      (constraint === deviceNameIdx || msg.includes(deviceNameIdx));

    if (isDeviceNameConflict) {
      return jsonResponse(
        { ok: true, duplicate: true, deduplicated: true, reason: 'already_recorded' },
        200,
        corsHeaders,
      );
    }

    if (isSubmissionConflict) {
      return jsonResponse(
        { ok: true, duplicate: true, deduplicated: true, reason: 'idempotent_retry' },
        200,
        corsHeaders,
      );
    }

    // Safe diagnostic logging ONLY: never log visitor names, raw IPs, keys, tokens,
    // or quoted row values from Postgres details.
    const safeMessage = String(error.message ?? '')
      .replace(/"[^"]*"/g, '"<redacted>"')
      .replace(/'[^']*'/g, "'<redacted>'")
      .slice(0, 200);
    console.error('[record-visitor] Database insert failed.', {
      code: error.code ?? 'UNKNOWN',
      constraint,
      message: safeMessage,
      hasServiceRoleKey: Boolean(serviceRoleKey),
      hasSupabaseUrl: Boolean(supabaseUrl),
    });
    return jsonResponse({ ok: false, error: 'Unable to save submission.' }, 500, corsHeaders);
  }

  return jsonResponse({ ok: true }, 200, corsHeaders);
});
