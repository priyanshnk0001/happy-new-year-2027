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

function isMacDesktopHost(rawPlatform = '', uaDataPlatform = '') {
  const plat = String(rawPlatform || '').trim().toLowerCase();
  const hint = String(uaDataPlatform || '').trim().toLowerCase();
  return /^mac(intel|arm64|ppc)?$/.test(plat) || hint === 'macos';
}

function isWinDesktopHost(rawPlatform = '', uaDataPlatform = '') {
  const plat = String(rawPlatform || '').trim().toLowerCase();
  const hint = String(uaDataPlatform || '').trim().toLowerCase();
  return /^win(32|64|x86)$/.test(plat) || hint === 'windows';
}

/**
 * Multi-signal contradiction check for desktop browsers running a mobile
 * simulator extension or DevTools UA override.
 * Real Android devices never report MacIntel/Win32 platform with non-touch input.
 * Real iPadOS 13+ reports MacIntel WITH maxTouchPoints > 1 and no Android UA.
 */
function detectSimulatedMobileOnDesktop(ua = '', rawPlatform = '', maxTouchPoints = 0, uaData = null) {
  const lower = String(ua || '').toLowerCase();
  const uaDataPlatform = uaData?.platform || '';
  const uaClaimsAndroid = /android/.test(lower);
  const uaClaimsIos = /iphone|ipad|ipod/.test(lower);
  const hasDesktopTouchProfile = maxTouchPoints <= 1;

  if (isMacDesktopHost(rawPlatform, uaDataPlatform)) {
    // Contradiction: Android UA on a macOS desktop host (e.g. simulator extension)
    if (uaClaimsAndroid && hasDesktopTouchProfile) return 'macOS';
    // Contradiction: iPhone/iPad UA on a non-touch macOS desktop host
    if (uaClaimsIos && hasDesktopTouchProfile) return 'macOS';
  }

  if (isWinDesktopHost(rawPlatform, uaDataPlatform)) {
    // Contradiction: Android or iOS UA on a non-touch Windows desktop host
    if ((uaClaimsAndroid || uaClaimsIos) && hasDesktopTouchProfile) return 'Windows';
  }

  return null;
}

export function detectDeviceType(ua = '', maxTouchPoints = 0, uaData = null, rawPlatform = '') {
  const lower = String(ua || '').toLowerCase();

  // Multi-signal check: desktop host running mobile UA simulator/emulation
  const simulatedHost = detectSimulatedMobileOnDesktop(ua, rawPlatform, maxTouchPoints, uaData);
  if (simulatedHost) {
    return 'Desktop';
  }

  // Real iPadOS 13+ reports Macintosh + multi-touch (without Android UA)
  if (
    /ipad|tablet|playbook|silk/.test(lower) ||
    (/macintosh/.test(lower) && maxTouchPoints > 1 && !/android/.test(lower))
  ) {
    return 'Tablet';
  }

  if (/android/.test(lower) && !/mobile/.test(lower)) {
    return 'Tablet';
  }

  if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/.test(lower)) {
    return 'Mobile';
  }

  // Chromium Client Hints mobile boolean (when no desktop contradiction)
  if (typeof uaData?.mobile === 'boolean') {
    return uaData.mobile ? 'Mobile' : 'Desktop';
  }

  if (isMacDesktopHost(rawPlatform, uaData?.platform) || isWinDesktopHost(rawPlatform, uaData?.platform)) {
    return 'Desktop';
  }

  if (lower) {
    return 'Desktop';
  }

  return 'Unknown';
}

export function detectOS(ua = '', platform = '', uaData = null, maxTouchPoints = 0) {
  const lower = String(ua || '').toLowerCase();
  const rawPlat = String(platform || '');
  const hintPlat = String(uaData?.platform || '');

  // Multi-signal check: prefer real desktop host OS over spoofed simulator UA
  const simulatedHost = detectSimulatedMobileOnDesktop(ua, rawPlat, maxTouchPoints, uaData);
  if (simulatedHost) {
    return simulatedHost;
  }

  // Prefer Chromium Client Hints platform when explicitly provided and consistent
  const hintLower = hintPlat.toLowerCase();
  if (hintLower === 'macos' && !/iphone|ipad|ipod/.test(lower)) return 'macOS';
  if (hintLower === 'windows') return 'Windows';
  if (hintLower === 'chrome os' || hintLower === 'chromeos') return 'ChromeOS';
  if (hintLower === 'android') return 'Android';
  if (hintLower === 'ios') return 'iOS';

  if (/iphone|ipad|ipod/.test(lower)) return 'iOS';
  if (/macintosh/.test(lower) && maxTouchPoints > 1 && !/android/.test(lower)) return 'iOS';
  if (/android/.test(lower)) return 'Android';
  if (/cros/.test(lower)) return 'ChromeOS';
  if (/windows/.test(lower) || isWinDesktopHost(rawPlat)) return 'Windows';
  if (/mac os x|macintosh/.test(lower) || isMacDesktopHost(rawPlat)) return 'macOS';
  if (/linux/.test(lower) || /linux/.test(rawPlat.toLowerCase())) return 'Linux';
  return 'Unknown';
}

export function detectBrowser(ua = '') {
  const lower = String(ua || '').toLowerCase();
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
  const uaData = navigator.userAgentData || null;
  // Keep raw navigator.platform separate from uaData.platform for contradiction checks
  const rawPlatform = navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;

  return {
    device_id: getOrCreateDeviceId(),
    device_type: detectDeviceType(ua, maxTouchPoints, uaData, rawPlatform),
    operating_system: detectOS(ua, rawPlatform, uaData, maxTouchPoints),
    browser: detectBrowser(ua),
    screen_resolution: getScreenResolution(),
    timezone: getBrowserTimezone(),
  };
}
