import { useCallback, useMemo, useRef, useState } from 'react';
import { getNameFromUrl, updateBrowserUrlName, validateName } from '../utils/urlUtils';
import { HERO_SUBLINES } from '../data/messages';
import { saveVisitorName } from '../lib/supabase';

export function usePersonalization() {
  const initialUrlName = useMemo(() => getNameFromUrl(), []);
  const [visitorName, setVisitorName] = useState(initialUrlName);
  const [hasEntered, setHasEntered] = useState(Boolean(initialUrlName));
  const [cameFromLink] = useState(Boolean(initialUrlName));
  const isSubmittingRef = useRef(false);

  const submitName = useCallback((rawName) => {
    if (isSubmittingRef.current) return { ok: true, name: visitorName };
    const validated = validateName(rawName);
    if (!validated.ok) return { ok: false, error: validated.error };
    const clean = validated.name;

    isSubmittingRef.current = true;
    setVisitorName(clean);
    updateBrowserUrlName(clean);

    // Non-blocking insert into public.new_year_visitors (never delays or breaks the experience)
    saveVisitorName(clean).finally(() => {
      isSubmittingRef.current = false;
    });

    return { ok: true, name: clean };
  }, [visitorName]);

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
