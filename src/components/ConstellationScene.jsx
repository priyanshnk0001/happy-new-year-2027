import { useEffect, useState } from 'react';
import { CONSTELLATION_WISHES } from '../data/wishes';
import { audioEngine } from '../utils/audioEngine';

export default function ConstellationScene() {
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    const timers = CONSTELLATION_WISHES.map((_, idx) =>
      window.setTimeout(() => {
        setVisibleCount(idx + 1);
        audioEngine.playChime(440 + idx * 75, 0.08);
      }, 280 + idx * 620)
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  const activeWord =
    visibleCount > 0 ? CONSTELLATION_WISHES[Math.min(visibleCount - 1, CONSTELLATION_WISHES.length - 1)].label : '';

  return (
    <div className="constellation-stage">
      <p className="scene-eyebrow">Constellation of Possibilities</p>

      <div className="constellation-canvas-wrap" aria-label="Constellation of seven wishes for 2027">
        <svg className="constellation-svg" viewBox="0 0 100 72" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="constLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#E8C77B" stopOpacity="0.3" />
              <stop offset="50%" stopColor="#FFF2CE" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#91D8FF" stopOpacity="0.65" />
            </linearGradient>
            <filter id="starGlow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="1.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Connecting golden light trails */}
          {CONSTELLATION_WISHES.slice(0, -1).map((pt, i) => {
            const next = CONSTELLATION_WISHES[i + 1];
            const lit = visibleCount > i + 1;
            return (
              <line
                key={`${pt.id}-${next.id}`}
                x1={pt.x}
                y1={pt.y}
                x2={next.x}
                y2={next.y}
                stroke="url(#constLineGrad)"
                strokeWidth="0.48"
                strokeLinecap="round"
                className={`const-line ${lit ? 'is-lit' : ''}`}
              />
            );
          })}

          {/* Glowing stars */}
          {CONSTELLATION_WISHES.map((pt, i) => {
            const lit = visibleCount > i;
            return (
              <g key={pt.id} className={`const-node ${lit ? 'is-lit' : ''}`} filter="url(#starGlow)">
                <circle cx={pt.x} cy={pt.y} r={lit ? 2.8 : 0.4} fill="rgba(232,199,123,0.18)" />
                <circle cx={pt.x} cy={pt.y} r={lit ? 1.15 : 0.2} fill="#FFF5DA" />
              </g>
            );
          })}
        </svg>

        {/* Accessible HTML labels synced with stars */}
        <div className="constellation-labels" aria-hidden="true">
          {CONSTELLATION_WISHES.map((pt, i) => (
            <span
              key={pt.id}
              className={`const-label ${visibleCount > i ? 'is-lit' : ''}`}
              style={{ left: `${pt.x}%`, top: `${(pt.y / 72) * 100}%` }}
            >
              {pt.label}
            </span>
          ))}
        </div>
      </div>

      <div className="const-active-word" aria-live="polite">
        {activeWord || 'Seven wishes aligned for you'}
      </div>
    </div>
  );
}
