import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { WISHES, pickRandomWish } from '../data/wishes';
import { audioEngine } from '../utils/audioEngine';

export default function PersonalMessageScene({ visitorName, reducedMotion = false, onNext }) {
  const [wish, setWish] = useState(() => WISHES[0]);
  const fullMessage = useMemo(() => wish.text(visitorName), [wish, visitorName]);
  const [typedLength, setTypedLength] = useState(reducedMotion ? fullMessage.length : 0);

  useEffect(() => {
    if (reducedMotion) {
      setTypedLength(fullMessage.length);
      return undefined;
    }
    setTypedLength(0);
    const chars = Array.from(fullMessage);
    let idx = 0;
    const interval = window.setInterval(() => {
      idx += 1;
      setTypedLength(idx);
      if (idx >= chars.length) {
        clearInterval(interval);
      }
    }, 34);
    return () => clearInterval(interval);
  }, [fullMessage, reducedMotion]);

  const displayed = useMemo(
    () => Array.from(fullMessage).slice(0, typedLength).join(''),
    [fullMessage, typedLength]
  );

  const isComplete = typedLength >= Array.from(fullMessage).length;

  const handleSwapWish = () => {
    audioEngine.playChime(783.99, 0.12);
    setWish((prev) => pickRandomWish(prev.id));
  };

  return (
    <div className="fn-scene-center scene-narrow">
      <span className="scene-eyebrow">03 · For You, {visitorName}</span>

      <div className="fn-typewriter-box" aria-live="polite">
        <p className="fn-typewriter-text">
          {displayed}
          <span className={`fn-caret ${isComplete ? 'is-idle' : ''}`} aria-hidden="true" />
        </p>
      </div>

      <div className="fn-inline-actions">
        <button type="button" className="btn-ghost-pill" onClick={handleSwapWish}>
          <RefreshCw size={14} aria-hidden="true" />
          <span>Another Wish</span>
        </button>
        {onNext && (
          <button type="button" className="btn-secondary fn-compact-btn" onClick={onNext}>
            <span>Continue</span>
          </button>
        )}
      </div>
    </div>
  );
}
