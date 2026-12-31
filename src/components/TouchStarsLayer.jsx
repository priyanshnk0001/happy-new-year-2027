import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { STAR_TAP_WISHES } from '../data/wishes';
import { audioEngine } from '../utils/audioEngine';

const TAPPABLE_STARS = [
  { id: 's1', x: 10, y: 26, special: false },
  { id: 's2', x: 88, y: 24, special: false },
  { id: 's3', x: 13, y: 74, special: false },
  { id: 's4', x: 85, y: 72, special: true }, // Hidden Golden Star
];

export default function TouchStarsLayer({ onPulse, onFirework }) {
  const [poppedMessage, setPoppedMessage] = useState('');
  const [tappedIds, setTappedIds] = useState([]);

  const handleTap = (star, idx, e) => {
    e.stopPropagation();
    if (tappedIds.includes(star.id)) return;
    setTappedIds((prev) => [...prev, star.id]);
    audioEngine.playChime(star.special ? 1174.66 : 659.25 + idx * 80, 0.14);
    onPulse?.();

    const rect = e.currentTarget.getBoundingClientRect();
    window.dispatchEvent(
      new CustomEvent('hny-firework-at', {
        detail: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
      })
    );

    const msg = star.special
      ? 'A little extra happiness for you.'
      : STAR_TAP_WISHES[idx % STAR_TAP_WISHES.length];

    if (star.special) onFirework?.();

    setPoppedMessage(msg);
    window.clearTimeout(window.__starToastTimer);
    window.__starToastTimer = window.setTimeout(() => setPoppedMessage(''), 2600);
  };

  return (
    <div className="touch-stars-layer" aria-label="Interactive surprise stars">
      {TAPPABLE_STARS.map((star, idx) => {
        const used = tappedIds.includes(star.id);
        return (
          <button
            key={star.id}
            type="button"
            className={`floating-star-btn ${star.special ? 'is-golden' : ''} ${used ? 'is-vanishing' : ''}`}
            style={{ left: `${star.x}%`, top: `${star.y}%` }}
            onClick={(e) => handleTap(star, idx, e)}
            disabled={used}
            aria-label={star.special ? 'Hidden golden star surprise' : 'Touch this star for a wish'}
          >
            <Sparkles size={star.special ? 17 : 13} aria-hidden="true" />
          </button>
        );
      })}

      {poppedMessage && (
        <div className="star-pop-toast" role="status" aria-live="polite">
          {poppedMessage}
        </div>
      )}
    </div>
  );
}
