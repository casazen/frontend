import { useEffect, useState } from 'react';
import { secondsLeft } from './portal-model';

/** The seconds that are left, counted from the clock and not from the ticks: a phone that slept in between is still right. */
export function useTimeLeft(until: string | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);
  return secondsLeft(until, now);
}
