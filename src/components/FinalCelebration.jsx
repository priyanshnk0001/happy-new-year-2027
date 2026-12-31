import { RotateCcw } from 'lucide-react';

export default function FinalCelebration({ visitorName, onReplay }) {
  return (
    <div className="fn-scene-center scene-narrow">
      <h1 className="fn-finale-year gold-text">2027</h1>
      <p className="fn-finale-headline">Happy New Year</p>
      <p className="fn-finale-sub">
        <em>{visitorName}</em>, let&apos;s make it unforgettable!
      </p>

      <div className="finale-actions" style={{ marginTop: '0.85rem' }}>
        <button type="button" className="btn-primary" onClick={onReplay}>
          <RotateCcw size={16} aria-hidden="true" />
          <span>Replay Experience</span>
        </button>
      </div>
    </div>
  );
}
