import { useMemo, useSyncExternalStore } from 'react';
import type { Timer } from './SortableTimer';

const listeners = new Set<() => void>();
let interval: number | undefined;

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    interval = window.setInterval(() => listeners.forEach(listener => listener()), 1000);
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) window.clearInterval(interval);
  };
}

const noSubscription = () => () => {};

export default function TimerTotal({ timers }: { timers: Timer[] }) {
  const { offset, running } = useMemo(() => {
    let offset = 0;
    let running = 0;
    for (const timer of timers) {
      offset += timer.time;
      if (timer.isRunning && timer.startTime != null) {
        offset -= timer.startTime;
        running++;
      }
    }
    return { offset, running };
  }, [timers]);

  // Only live totals subscribe. Each tick is independent of the number of cards.
  const seconds = useSyncExternalStore(running ? subscribe : noSubscription,
    () => Math.floor((offset + running * Date.now()) / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}
