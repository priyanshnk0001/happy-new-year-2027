// Non-invasive browser & device metadata collector.
// Uses a random persistent UUID in localStorage (browser profile ID).
// Does NOT perform browser fingerprinting or request GPS/location permissions.

const DEVICE_ID_STORAGE_KEY = 'hny2027_device_id';
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function generateUuidV4() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().toLowerCase();
  }
  // Fallback using crypto.getRandomValues when randomUUID is unavailable
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return null;
}

export function getOrCreateDeviceId() {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && UUID_REGEX.test(existing)) {
      return existing.toLowerCase();
    }
    const created = generateUuidV4();
    if (created) {
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
      return created;
    }
  } catch {
    // localStorage may be blocked (private mode / strict settings)
  }
  return generateUuidV4();
}

export function detectDeviceType(ua = '', maxTouchPoints = 0) {
  const lower = ua.toLowerCase();
  // iPadOS 13+ reports Macintosh with touch points
  if (/ipad|tablet|playbook|silk/.test(lower) || (/macintosh/.test(lower) && maxTouchPoints > 1)) {
    return 'Tablet';
  }
  if (/android/.test(lower) && !/mobile/.test(lower)) {
    return 'Tablet';
  }
  if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/.test(lower)) {
    return 'Mobile';
  }
  if (lower) {
    return 'Desktop';
  }
  return 'Unknown';
}

export function detectOS(ua = '', platform = '') {
  const lower = ua.toLowerCase();
  const plat = platform.toLowerCase();

  if (/iphone|ipad|ipod/.test(lower)) return 'iOS';
  if (/android/.test(lower)) return 'Android';
  if (/cros/.test(lower)) return 'ChromeOS';
  if (/windows/.test(lower) || /win/.test(plat)) return 'Windows';
  if (/mac os x|macintosh/.test(lower) || /mac/.test(plat)) return 'macOS';
  if (/linux/.test(lower) || /linux/.test(plat)) return 'Linux';
  return 'Unknown';
}

export function detectBrowser(ua = '') {
  const lower = ua.toLowerCase();
  if (/edg\//.test(lower) || /edgios\//.test(lower) || /edga\//.test(lower)) return 'Edge';
  if (/opr\//.test(lower) || /opera/.test(lower)) return 'Opera';
  if (/samsungbrowser\//.test(lower)) return 'Samsung Internet';
  if (/ucbrowser\//.test(lower)) return 'UC Browser';
  if (/firefox\/|fxios\//.test(lower)) return 'Firefox';
  if (/brave/.test(lower)) return 'Brave';
  if (/chrome\/|crios\//.test(lower)) return 'Chrome';
  if (/safari\//.test(lower)) return 'Safari';
  return 'Unknown';
}

export function getScreenResolution() {
  try {
    const w = Math.round(window.screen?.width || 0);
    const h = Math.round(window.screen?.height || 0);
    if (w >= 10 && h >= 10 && w <= 99999 && h <= 99999) {
      return `${w}x${h}`;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function getBrowserTimezone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof tz === 'string' && tz.trim() ? tz.trim().slice(0, 64) : null;
  } catch {
    return null;
  }
}

export function collectDeviceMetadata() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      device_id: null,
      device_type: 'Unknown',
      operating_system: 'Unknown',
      browser: 'Unknown',
      screen_resolution: null,
      timezone: null,
    };
  }

  const ua = navigator.userAgent || '';
  const platform = navigator.userAgentData?.platform || navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;

  return {
    device_id: getOrCreateDeviceId(),
    device_type: detectDeviceType(ua, maxTouchPoints),
    operating_system: detectOS(ua, platform),
    browser: detectBrowser(ua),
    screen_resolution: getScreenResolution(),
    timezone: getBrowserTimezone(),
  };
}
