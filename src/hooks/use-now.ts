import { useCallback, useSyncExternalStore } from "react";

interface Ticker {
  listeners: Set<() => void>;
  timer: ReturnType<typeof setInterval>;
}

// One timer per period, shared by every subscriber.
const tickers = new Map<number, Ticker>();

function subscribeTo(intervalMs: number, listener: () => void) {
  let ticker = tickers.get(intervalMs);
  if (!ticker) {
    const listeners = new Set<() => void>();
    ticker = {
      listeners,
      timer: setInterval(() => listeners.forEach((notify) => notify()), intervalMs),
    };
    tickers.set(intervalMs, ticker);
  }
  const current = ticker;
  current.listeners.add(listener);

  return () => {
    current.listeners.delete(listener);
    if (current.listeners.size === 0) {
      clearInterval(current.timer);
      tickers.delete(intervalMs);
    }
  };
}

// The snapshot must be stable within a render pass, but never as old as the last
// tick: a row mounted between two 15 s ticks still needs the real time.
const RESOLUTION_MS = 500;
const getSnapshot = () => Math.floor(Date.now() / RESOLUTION_MS) * RESOLUTION_MS;

/** Current epoch ms, re-read every `intervalMs`. */
export function useNow(intervalMs: number): number {
  const subscribe = useCallback(
    (listener: () => void) => subscribeTo(intervalMs, listener),
    [intervalMs],
  );
  return useSyncExternalStore(subscribe, getSnapshot);
}
