import { useCountdown } from '../hooks/useCountdown';
import { padTwo } from '../utils/dateUtils';

export default function InlineCountdown() {
  const { isArrived, days, hours, minutes, seconds } = useCountdown();

  if (isArrived) {
    return (
      <div className="inline-countdown is-arrived" aria-live="polite">
        <span className="countdown-live-dot" aria-hidden="true" />
        <span>2027 Is Here</span>
      </div>
    );
  }

  return (
    <div className="inline-countdown" role="timer" aria-label="Countdown to January 1, 2027">
      <span className="countdown-caption">2027 in</span>
      <span className="countdown-digits">
        {days > 0 ? `${days}d ` : ''}
        {padTwo(hours)}h {padTwo(minutes)}m {padTwo(seconds)}s
      </span>
    </div>
  );
}
