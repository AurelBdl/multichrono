import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { Timer } from '../components/SortableTimer';

const SAVE_DELAY_MS = 400;
const MAX_WAIT_MS = 2000;

export default function useTimerPersistence(timers: Timer[]) {
  const latest = useRef(timers);
  const timeout = useRef<number | null>(null);
  const firstChange = useRef<number | null>(null);

  const flush = useCallback(() => {
    if (firstChange.current === null) return;
    if (timeout.current !== null) window.clearTimeout(timeout.current);
    // Running timers already store their start time. No periodic snapshot is needed.
    localStorage.setItem('timers', JSON.stringify(latest.current));
    timeout.current = null;
    firstChange.current = null;
  }, []);

  useLayoutEffect(() => {
    latest.current = timers;
    const now = performance.now();
    firstChange.current ??= now;
    const remaining = MAX_WAIT_MS - (now - firstChange.current);
    if (document.hidden || remaining <= 0) {
      flush();
      return;
    }
    if (timeout.current !== null) window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(flush, Math.min(SAVE_DELAY_MS, remaining));
  }, [timers, flush]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) flush();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      flush();
    };
  }, [flush]);
}
