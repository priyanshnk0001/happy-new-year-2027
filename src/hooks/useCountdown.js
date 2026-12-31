import { useEffect, useState } from 'react';
import { calculateCountdown, getLocalTimezoneLabel } from '../utils/dateUtils';

export function useCountdown() {
  const [state, setState] = useState(() => calculateCountdown(new Date()));
  const [timezone] = useState(() => getLocalTimezoneLabel());

  useEffect(() => {
    const tick = () => {
      setState(calculateCountdown(new Date()));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  return { ...state, timezone };
}
