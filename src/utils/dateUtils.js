// Local timezone date & countdown utilities for January 1, 2027

export function getTargetNewYear2027() {
  // Midnight at the start of Jan 1, 2027 in the visitor's local timezone
  return new Date(2027, 0, 1, 0, 0, 0, 0);
}

export function getLocalTimezoneLabel() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz ? tz.replace(/_/g, ' ') : 'your local time';
  } catch {
    return 'your local time';
  }
}

export function calculateCountdown(now = new Date()) {
  const target = getTargetNewYear2027();
  const diff = target.getTime() - now.getTime();

  if (diff <= 0) {
    return {
      isArrived: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalMs: 0,
    };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    isArrived: false,
    days,
    hours,
    minutes,
    seconds,
    totalMs: diff,
  };
}

export function padTwo(value) {
  return String(Math.max(0, value)).padStart(2, '0');
}
