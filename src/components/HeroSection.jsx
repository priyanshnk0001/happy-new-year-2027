import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Sparkles, Share2 } from 'lucide-react';

export default function HeroSection({ visitorName, heroSubline, onCelebrate, onJumpShare, toastMessage, reducedMotion }) {
  const heroRef = useRef(null);

  useEffect(() => {
    if (!heroRef.current || reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-anim', {
        y: 36,
        opacity: 0,
        duration: 1.05,
        stagger: 0.11,
        ease: 'power3.out',
        clearProps: 'transform',
      });
    }, heroRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section ref={heroRef} id="hero" className="hero-section" aria-label="Happy New Year 2027 greeting">
      <div className="hero-inner">
        <span className="eyebrow hero-anim">A New Beginning</span>

        <h1 className="hero-title hero-anim">
          <span className="hero-title-line">Happy</span>
          <span className="hero-title-line">New Year</span>
          <span className="hero-title-year gold-text">2027</span>
        </h1>

        <p className="hero-personalized hero-anim">
          Made a little more special for <strong>{visitorName}</strong>.
        </p>

        <p className="hero-greeting-line hero-anim">{heroSubline}</p>

        <div className="hero-cta-row hero-anim">
          <button type="button" className="btn-primary" onClick={onCelebrate}>
            <Sparkles size={17} aria-hidden="true" />
            <span>Let&apos;s Celebrate!</span>
          </button>

          <button type="button" className="btn-secondary" onClick={onJumpShare}>
            <Share2 size={16} aria-hidden="true" />
            <span>Share This Wish</span>
          </button>
        </div>

        {toastMessage && (
          <div className="fireworks-message-toast" role="status" aria-live="polite">
            {toastMessage}
          </div>
        )}
      </div>

      <div className="scroll-cue" aria-hidden="true">
        <span>Scroll</span>
        <span className="scroll-cue-line" />
      </div>
    </section>
  );
}
