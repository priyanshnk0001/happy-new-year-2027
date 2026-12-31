import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { audioEngine } from '../utils/audioEngine';
import cosmicAtmo from '../assets/images/cosmic-atmosphere.jpg';
import goldenSpark from '../assets/images/memory-golden-spark.jpg';
import violetAurora from '../assets/images/memory-violet-aurora.jpg';

// Optional user photographs can be passed via `memories` prop.
// Defaults use original cosmic celebration artwork — zero broken placeholders.
const DEFAULT_MEMORIES = [
  { id: 'm1', src: goldenSpark, caption: 'Golden Sparks Ahead', angle: -7, x: -20, y: -4 },
  { id: 'm2', src: violetAurora, caption: 'Moments of Wonder', angle: 6, x: 20, y: -2 },
  { id: 'm3', src: cosmicAtmo, caption: 'Quiet New Horizons', angle: -2, x: 0, y: 10 },
];

export default function PhotoMemoryScene({ memories = DEFAULT_MEMORIES }) {
  const [revealedCount, setRevealedCount] = useState(0);
  const [collageMode, setCollageMode] = useState(false);

  useEffect(() => {
    const timers = memories.map((_, idx) =>
      window.setTimeout(() => {
        setRevealedCount(idx + 1);
        audioEngine.playChime(523.25 + idx * 90, 0.08);
      }, 320 + idx * 1450)
    );

    const collageTimer = window.setTimeout(() => {
      setCollageMode(true);
    }, 320 + memories.length * 1450 + 250);

    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(collageTimer);
    };
  }, [memories.length]);

  return (
    <div className="fn-scene-center">
      <span className="scene-eyebrow">04 · Memories &amp; Dreams</span>
      <h2 className="fn-memories-title">
        Moments Worth <span className="serif-accent gold-text">Keeping</span>
      </h2>

      <div className={`fn-photo-stage ${collageMode ? 'is-collage' : ''}`}>
        {memories.map((item, idx) => {
          const isVisible = revealedCount > idx;
          const isFocused = !collageMode && revealedCount === idx + 1;
          return (
            <figure
              key={item.id}
              className={`fn-photo-frame ${isVisible ? 'is-visible' : ''} ${isFocused ? 'is-focused' : ''}`}
              style={{
                '--frame-angle': `${item.angle}deg`,
                '--frame-x': `${item.x}%`,
                '--frame-y': `${item.y}%`,
                zIndex: idx + 1,
              }}
            >
              <div className="fn-photo-img-wrap">
                <img src={item.src} alt={item.caption} decoding="async" />
              </div>
              <figcaption className="fn-photo-caption">
                <Sparkles size={11} aria-hidden="true" />
                <span>{item.caption}</span>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
