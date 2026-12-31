import { Sparkles } from 'lucide-react';
import { useCountdown } from '../hooks/useCountdown';
import { padTwo } from '../utils/dateUtils';

export default function Countdown({ visitorName, onCelebrate }) {
  const { isArrived, days, hours, minutes, seconds, timezone } = useCountdown();

  return (
    <section id="countdown" className="section" aria-label="Countdown to January 1, 2027">
      <div className="container">
        <div className="cosmic-card countdown-panel">
          <span className="eyebrow">{isArrived ? '2027 Has Arrived' : 'Counting Every Moment'}</span>

          {isArrived ? (
            <div className="celebration-banner">
              <div className="celebration-badge">
                <Sparkles size={15} aria-hidden="true" />
                <span>Midnight Celebration</span>
              </div>
              <h2 className="celebration-headline gold-text">
                The new year is here. Let&apos;s make it unforgettable!
              </h2>
              <p className="section-subtitle">
                Happy New Year 2027, {visitorName}. Every fresh beginning starts right now.
              </p>
              <button type="button" className="btn-primary" onClick={onCelebrate}>
                <Sparkles size={16} aria-hidden="true" />
                <span>Launch Fireworks</span>
              </button>
            </div>
          ) : (
            <>
              <h2 className="section-heading" style={{ marginTop: '0.8rem' }}>
                Until January 1, <span className="gold-text">2027</span>
              </h2>
              <p className="section-subtitle countdown-status-copy">
                Something beautiful is just around the corner.
              </p>

              <div className="countdown-grid" role="timer" aria-live="off">
                <div className="countdown-unit">
                  <span className="countdown-value gold-text">{padTwo(days)}</span>
                  <span className="countdown-label">Days</span>
                </div>
                <div className="countdown-unit">
                  <span className="countdown-value gold-text">{padTwo(hours)}</span>
                  <span className="countdown-label">Hours</span>
                </div>
                <div className="countdown-unit">
                  <span className="countdown-value gold-text">{padTwo(minutes)}</span>
                  <span className="countdown-label">Minutes</span>
                </div>
                <div className="countdown-unit">
                  <span className="countdown-value gold-text">{padTwo(seconds)}</span>
                  <span className="countdown-label">Seconds</span>
                </div>
              </div>
            </>
          )}

          <p className="celebration-tz">Synced to your local timezone · {timezone}</p>
        </div>
      </div>
    </section>
  );
}
