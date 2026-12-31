import { useEffect, useRef, useState } from 'react';
import { Share2, Sparkles } from 'lucide-react';

export default function FinalSurprise({ visitorName, onTriggerFireworks, onJumpShare }) {
  const sectionRef = useRef(null);
  const [isLit, setIsLit] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !isLit) {
            setIsLit(true);
            onTriggerFireworks();
          }
        });
      },
      { threshold: 0.45 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isLit, onTriggerFireworks]);

  return (
    <>
      <section ref={sectionRef} id="finale" className={`final-section ${isLit ? 'is-lit' : ''}`} aria-label="Final New Year 2027 message">
        <div className="final-aura" aria-hidden="true" />
        <div className="final-inner">
          <span className="eyebrow">Until Every Dream Shines</span>
          <div className="final-year-mark gold-text" aria-hidden="true">
            2027
          </div>
          <h2 className="final-headline">
            <em>{visitorName}</em>, here&apos;s to everything beautiful that lies ahead.
          </h2>
          <p className="final-subline">
            May your 2027 be filled with moments worth remembering.
          </p>

          <div className="hero-cta-row">
            <button type="button" className="btn-primary" onClick={onJumpShare}>
              <Share2 size={16} aria-hidden="true" />
              <span>Share the Happiness</span>
            </button>
            <button type="button" className="btn-secondary" onClick={onTriggerFireworks}>
              <Sparkles size={16} aria-hidden="true" />
              <span>Light Up the Sky</span>
            </button>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <p className="footer-text">Created with good wishes for everyone. ✨</p>
        <p className="footer-tagline">Every new beginning deserves a beautiful wish.</p>
      </footer>
    </>
  );
}
