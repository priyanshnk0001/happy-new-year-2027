import { useCallback, useMemo, useState } from 'react';
import { getNameFromUrl, sanitizeName, updateBrowserUrlName } from '../utils/urlUtils';
import { HERO_SUBLINES } from '../data/messages';

export function usePersonalization() {
  const initialUrlName = useMemo(() => getNameFromUrl(), []);
  const [visitorName, setVisitorName] = useState(initialUrlName);
  const [hasEntered, setHasEntered] = useState(Boolean(initialUrlName));
  const [cameFromLink] = useState(Boolean(initialUrlName));

  const submitName = useCallback((rawName) => {
    const clean = sanitizeName(rawName);
    if (!clean) return { ok: false, error: 'Please enter a name to continue.' };
    setVisitorName(clean);
    updateBrowserUrlName(clean);
    return { ok: true, name: clean };
  }, []);

  const heroSubline = useMemo(() => {
    if (!visitorName) return '';
    // Pick a deterministic but varied line based on character sum
    const sum = Array.from(visitorName).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const fn = HERO_SUBLINES[sum % HERO_SUBLINES.length];
    return fn(visitorName);
  }, [visitorName]);

  const resetName = useCallback(() => {
    setHasEntered(false);
  }, []);

  return {
    visitorName,
    hasEntered,
    setHasEntered,
    cameFromLink,
    heroSubline,
    submitName,
    resetName,
  };
}
