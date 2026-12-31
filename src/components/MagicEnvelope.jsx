import { useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { pickRandomEnvelopeWish } from '../data/wishes';
import { audioEngine } from '../utils/audioEngine';

export default function MagicEnvelope({ onOpen }) {
  const [opened, setOpened] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const wishText = useMemo(() => pickRandomEnvelopeWish(), []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setOpened(true);
      audioEngine.playChime(880, 0.14);
      onOpen?.();
    }, 2900);
    return () => clearTimeout(timer);
  }, [onOpen]);

  const handleOpenNow = () => {
    if (!opened) {
      setOpened(true);
      audioEngine.playChime(987.77, 0.16);
      onOpen?.();
    }
  };

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * -12;
    setTilt({ x: nx, y: ny });
  };

  const handlePointerLeave = () => setTilt({ x: 0, y: 0 });

  return (
    <div className="envelope-stage">
      <p className="scene-prelude">A little extra happiness for you...</p>

      <button
        type="button"
        className={`envelope-interactive ${opened ? 'is-open' : ''}`}
        onClick={handleOpenNow}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        aria-label={opened ? 'Opened golden wish envelope' : 'Tap to open golden wish envelope'}
        style={{
          transform: `perspective(1000px) rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)`,
        }}
      >
        {/* Escaping glowing stars */}
        <span className="env-stars" aria-hidden="true">
          <Sparkles className="env-star s1" size={18} />
          <Sparkles className="env-star s2" size={14} />
          <Sparkles className="env-star s3" size={20} />
          <Sparkles className="env-star s4" size={13} />
        </span>

        {/* Back body */}
        <span className="env-body" aria-hidden="true" />

        {/* Rising Wish Card */}
        <span className="env-card">
          <span className="env-card-label">2027 Wish</span>
          <span className="env-card-text">&ldquo;{wishText}&rdquo;</span>
        </span>

        {/* Top Flap */}
        <span className="env-flap" aria-hidden="true" />

        {/* Front folds */}
        <span className="env-front" aria-hidden="true" />

        {/* Luminous Golden Seal */}
        <span className="env-seal" aria-hidden="true">
          <Sparkles size={18} />
        </span>
      </button>

      <p className="envelope-hint">
        {opened ? 'A quiet wish just for you.' : 'Tap the seal to open early'}
      </p>
    </div>
  );
}
