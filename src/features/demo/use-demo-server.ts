import { useEffect, useState } from "react";
import { request } from "@/api/client";

export const DEMO_RETRY_MS = 5000;
export const DEMO_EXPLAIN_AFTER_MS = 3000;
export const DEMO_GIVE_UP_MS = 3 * 60_000;

export type DemoServerState = "checking" | "waiting" | "ready" | "unavailable";

/**
 * Polls the demo's `/health` until it answers 200, which also wakes a sleeping server. One request
 * at a time: the next one is scheduled only after a failure. Changing `attempt` starts over.
 */
export function useDemoServer(baseUrl: string, attempt: number): DemoServerState {
  const [result, setResult] = useState<{ attempt: number; state: DemoServerState }>({
    attempt,
    state: "checking",
  });

  useEffect(() => {
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;
    const settle = (state: DemoServerState) => setResult({ attempt, state });
    const explain = setTimeout(() => settle("waiting"), DEMO_EXPLAIN_AFTER_MS);
    const giveUp = setTimeout(() => {
      stop();
      settle("unavailable");
    }, DEMO_GIVE_UP_MS);

    function stop() {
      controller.abort();
      clearTimeout(retry);
      clearTimeout(explain);
      clearTimeout(giveUp);
    }

    async function poll() {
      try {
        await request("GET", "/health", { credentials: { baseUrl }, signal: controller.signal });
        if (controller.signal.aborted) return;
        stop();
        settle("ready");
      } catch {
        // A 503 counts too: the database may still be waking up.
        if (!controller.signal.aborted) retry = setTimeout(() => void poll(), DEMO_RETRY_MS);
      }
    }

    settle("checking");
    void poll();
    return stop;
  }, [baseUrl, attempt]);

  // The result of an earlier attempt isn't shown after "Try again".
  return result.attempt === attempt ? result.state : "checking";
}
