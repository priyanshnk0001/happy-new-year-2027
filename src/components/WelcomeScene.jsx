import { Sparkles } from 'lucide-react';

export default function WelcomeScene({ visitorName }) {
  return (
    <div className="fn-welcome-layout">
      {/* Subtle top personalized greeting */}
      <div className="fn-welcome-top-group">
        <span className="fn-welcome-kicker">
          <Sparkles size={12} aria-hidden="true" />
          <span>Made for {visitorName}</span>
          <Sparkles size={12} aria-hidden="true" />
        </span>

        <div className="fn-heading-wrap">
          <span className="fn-heading-aura" aria-hidden="true" />
          <h1 className="fn-welcome-title fn-title-sweep">
            Light Up <span className="gold-text">the Sky</span>
          </h1>
        </div>

        <p className="fn-welcome-sub">Every little spark makes a celebration.</p>
        <p className="fn-welcome-name">
          Happy New Year, <em>{visitorName}</em>!
        </p>
      </div>

      {/* Dedicated central luminous glass orb with orbiting trails & internal sparkles */}
      <div className="fn-orb-showcase" aria-hidden="true">
        <span className="fn-orbit fn-orbit-1" />
        <span className="fn-orbit fn-orbit-2" />
        <span className="fn-orbit-dot fn-orbit-dot-a" />
        <span className="fn-orbit-dot fn-orbit-dot-b" />

        <div className="fn-glass-orb">
          <span className="fn-orb-sheen" />
          <span className="fn-orb-spark s1" />
          <span className="fn-orb-spark s2" />
          <span className="fn-orb-spark s3" />
          <span className="fn-orb-spark s4" />
          <span className="fn-orb-core-glow" />
        </div>
      </div>

      {/* Dynamic personalized tap instruction + animated touch indicator (NOT a button) */}
      <div className="fn-welcome-cue">
        <p className="fn-personal-tap-cta">
          <Sparkles className="fn-cta-spark" size={14} aria-hidden="true" />
          <span>{visitorName} 😊, TAP THE SCREEN!</span>
          <Sparkles className="fn-cta-spark" size={14} aria-hidden="true" />
        </p>

        <div className="fn-tap-indicator" aria-hidden="true">
          <span className="fn-tap-ring r1" />
          <span className="fn-tap-ring r2" />
          <span className="fn-tap-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 11V4.5a1.5 1.5 0 0 1 3 0V11" />
              <path d="M15 9.5a1.5 1.5 0 0 1 3 0V13" />
              <path d="M18 11.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-2.5a6 6 0 0 1-4.8-2.4l-2.9-3.9a1.5 1.5 0 0 1 2.2-2l2 1.8V11" />
            </svg>
          </span>
        </div>
      </div>
    </div>
  );
}
