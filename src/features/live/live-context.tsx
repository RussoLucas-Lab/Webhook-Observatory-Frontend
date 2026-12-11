import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

/** Inside the 3–5 s polling rule for lists in Live mode. */
export const LIVE_REFETCH_MS = 4000;

interface LiveContextValue {
  live: boolean;
  setLive: (live: boolean) => void;
  /** Pass to `useQuery({ refetchInterval })`: 4 s while live, `false` while paused. */
  refetchInterval: number | false;
  /** Epoch ms of the latest list update reported by a view, or null. */
  lastUpdatedAt: number | null;
  /** Lists call this with `query.dataUpdatedAt` when their data changes. */
  reportUpdated: (timestamp: number) => void;
}

const LiveContext = createContext<LiveContextValue | null>(null);

export function LiveProvider({ children }: { children: ReactNode }) {
  const [live, setLive] = useState(true);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  const reportUpdated = useCallback((timestamp: number) => {
    if (timestamp <= 0) return;
    setLastUpdatedAt((prev) => (prev === null || timestamp > prev ? timestamp : prev));
  }, []);

  const value = useMemo<LiveContextValue>(
    () => ({
      live,
      setLive,
      refetchInterval: live ? LIVE_REFETCH_MS : false,
      lastUpdatedAt,
      reportUpdated,
    }),
    [live, lastUpdatedAt, reportUpdated],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLive(): LiveContextValue {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error("useLive must be used inside <LiveProvider>");
  return ctx;
}
