// Safe URL & Unicode name utilities

const MAX_NAME_LENGTH = 60;

/**
 * Normalizes a visitor name while preserving Unicode scripts (Hindi, Arabic, CJK, accented Latin, etc.).
 * React automatically escapes rendered text, so we never inject raw HTML.
 */
export function sanitizeName(raw) {
  if (typeof raw !== 'string') return '';
  // Strip control characters and collapse excessive whitespace
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  // Limit length safely by code points so multi-byte emoji/scripts aren't split mid-surrogate
  return Array.from(cleaned).slice(0, MAX_NAME_LENGTH).join('').trim();
}

export function getNameFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('name');
    if (!raw) return '';
    return sanitizeName(raw);
  } catch {
    return '';
  }
}

export function buildShareUrl(name) {
  const clean = sanitizeName(name);
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  if (clean) {
    url.searchParams.set('name', clean);
  }
  return url.toString();
}

export function buildShareMessage(name) {
  const url = buildShareUrl(name);
  return {
    title: 'Happy New Year 2027!',
    text: `Someone has created a little New Year surprise for you! ✨\nOpen your personalized 2027 celebration:\n${url}`,
    url,
  };
}

export function updateBrowserUrlName(name) {
  try {
    const url = buildShareUrl(name);
    window.history.replaceState({}, '', url);
  } catch {
    // Ignore history API restrictions
  }
}
