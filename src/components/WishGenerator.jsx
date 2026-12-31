import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { RefreshCw, Copy, Check, Sparkles } from 'lucide-react';
import { WISHES, pickRandomWish } from '../data/wishes';
import { copyToClipboard } from '../utils/clipboardUtils';
import { audioEngine } from '../utils/audioEngine';

export default function WishGenerator({ visitorName, reducedMotion }) {
  const [currentWish, setCurrentWish] = useState(() => pickRandomWish());
  const [copied, setCopied] = useState(false);
  const [discoveredCount, setDiscoveredCount] = useState(1);
  const stageRef = useRef(null);
  const isAnimatingRef = useRef(false);

  const renderedText = currentWish.text(visitorName);

  useEffect(() => {
    setCopied(false);
  }, [currentWish]);

  const handleDiscover = () => {
    if (isAnimatingRef.current) return;
    audioEngine.playChime(783.99, 0.14);

    const swapWish = () => {
      setCurrentWish((prev) => pickRandomWish(prev.id));
      setDiscoveredCount((c) => Math.min(c + 1, WISHES.length));
    };

    if (!stageRef.current || reducedMotion) {
      swapWish();
      return;
    }

    isAnimatingRef.current = true;
    gsap.to(stageRef.current, {
      opacity: 0,
      y: -14,
      duration: 0.28,
      ease: 'power2.in',
      onComplete: () => {
        swapWish();
        gsap.fromTo(
          stageRef.current,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            ease: 'power3.out',
            onComplete: () => {
              isAnimatingRef.current = false;
            },
          }
        );
      },
    });
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(`${renderedText}\n\n— Happy New Year 2027 ✨`);
    if (ok) {
      setCopied(true);
      audioEngine.playChime(1046.5, 0.12);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <section id="wishes" className="section" aria-label="Interactive 2027 Wish Generator">
      <div className="container">
        <div className="cosmic-card wish-generator-card">
          <span className="eyebrow">Interactive Wish</span>
          <h2 className="section-heading" style={{ marginTop: '0.75rem', marginBottom: '1.6rem' }}>
            A Wish Chosen <span className="serif-accent gold-text">for You</span>
          </h2>

          <div ref={stageRef} className="wish-display-stage" aria-live="polite">
            <span className="wish-category-pill">
              <Sparkles size={12} aria-hidden="true" />
              {currentWish.category}
            </span>
            <p className="wish-quote-text">&ldquo;{renderedText}&rdquo;</p>
            <p className="wish-quote-sub">{currentWish.sub}</p>
          </div>

          <div className="wish-actions">
            <button type="button" className="btn-primary" onClick={handleDiscover}>
              <RefreshCw size={16} aria-hidden="true" />
              <span>Discover Your 2027 Wish</span>
            </button>

            <button type="button" className="btn-secondary" onClick={handleCopy}>
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              <span>{copied ? 'Wish Copied' : 'Copy Wish'}</span>
            </button>
          </div>

          <p className="wish-counter">
            {WISHES.length} unique universal wishes · Explored {discoveredCount} of {WISHES.length}
          </p>
        </div>
      </div>
    </section>
  );
}
