import { useCallback, useState } from 'react';
import { buildShareMessage, buildShareUrl, sanitizeName } from '../utils/urlUtils';
import { copyToClipboard } from '../utils/clipboardUtils';

export function useShare() {
  const [feedback, setFeedback] = useState('');

  const showFeedback = useCallback((msg) => {
    setFeedback(msg);
    window.clearTimeout(window.__hnyShareToast);
    window.__hnyShareToast = window.setTimeout(() => setFeedback(''), 3200);
  }, []);

  const copyShareLink = useCallback(
    async (name) => {
      const url = buildShareUrl(sanitizeName(name));
      const ok = await copyToClipboard(url);
      showFeedback(ok ? 'Personalized link copied! Ready to send.' : 'Could not copy automatically — please copy the link above.');
      return ok;
    },
    [showFeedback]
  );

  const shareNative = useCallback(
    async (name) => {
      const payload = buildShareMessage(sanitizeName(name));
      if (navigator.share) {
        try {
          await navigator.share({
            title: payload.title,
            text: payload.text,
            url: payload.url,
          });
          showFeedback('Shared with warm wishes! ✨');
          return true;
        } catch (err) {
          if (err && err.name === 'AbortError') return false;
        }
      }
      return copyShareLink(name);
    },
    [copyShareLink, showFeedback]
  );

  const shareWhatsApp = useCallback((name) => {
    const payload = buildShareMessage(sanitizeName(name));
    const waUrl = `https://wa.me/?text=${encodeURIComponent(payload.text)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }, []);

  return {
    feedback,
    copyShareLink,
    shareNative,
    shareWhatsApp,
    buildShareUrl,
  };
}
