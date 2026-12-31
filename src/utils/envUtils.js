// Read-only client environment helper used strictly for SELECT/Realtime query
// scoping. Write environment is NEVER trusted from the client — PostgreSQL
// triggers and Edge Functions always derive it from the validated HTTP Origin.

const PRODUCTION_ORIGIN = 'https://priyanshnk0001.github.io';

export function resolveEnvironmentForOrigin(origin) {
  if (!origin || typeof origin !== 'string') return 'testing';
  try {
    const url = new URL(origin);
    const normalized = `${url.protocol}//${url.host}`.toLowerCase();
    return normalized === PRODUCTION_ORIGIN ? 'production' : 'testing';
  } catch {
    return 'testing';
  }
}

export function getAppEnvironment() {
  if (typeof window === 'undefined' || !window.location?.origin) return 'testing';
  return resolveEnvironmentForOrigin(window.location.origin);
}
