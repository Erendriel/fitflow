import { useMemo, useSyncExternalStore } from 'react';

/** An external store over the wall clock, ticking only while subscribed and enabled. */
function createClock(intervalMs: number, enabled: boolean) {
  let now = Date.now();
  return {
    subscribe(notify: () => void) {
      if (!enabled) return () => {};
      const tick = () => {
        now = Date.now();
        notify();
      };
      tick(); // fresh value right away, e.g. after resuming
      const id = setInterval(tick, intervalMs);
      return () => clearInterval(id);
    },
    get: () => now,
  };
}

/**
 * Current epoch ms, refreshed every `intervalMs` while `enabled`. It only drives re-renders:
 * displayed times come from the session selectors, so a late tick never skews them.
 */
export function useNow(intervalMs: number, enabled: boolean) {
  const clock = useMemo(() => createClock(intervalMs, enabled), [intervalMs, enabled]);
  return useSyncExternalStore(clock.subscribe, clock.get);
}
