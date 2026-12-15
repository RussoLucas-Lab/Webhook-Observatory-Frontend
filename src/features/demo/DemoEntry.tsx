import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { request } from "@/api/client";
import type { components } from "@/api/schema";
import { Button } from "@/components/ui/button";
import { saveSession } from "@/features/session/session-store";
import type { ConnectLocationState } from "@/routes/RequireSession";
import type { DemoConfig } from "./config";
import { useDemoServer, type DemoServerState } from "./use-demo-server";

const REPOSITORY_URL = "https://github.com/RussoLucas-Lab/Webhook-Observatory-Backend";

const TEXT: Record<DemoServerState, string> = {
  ready: "No sign-up. Read-only, with generated data.",
  checking: "Checking the demo server…",
  waiting: "The demo server sleeps when nobody uses it. Waking it up takes about a minute.",
  unavailable: "The demo isn't available right now.",
};

/** "Try the live demo": wakes the server, then signs in with the public read-only key. */
export function DemoEntry({ demo }: { demo: DemoConfig }) {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as ConnectLocationState | null)?.from;

  const [attempt, setAttempt] = useState(0);
  const [requested, setRequested] = useState(false);
  const [refused, setRefused] = useState(false);
  const server = useDemoServer(demo.baseUrl, attempt);
  const state = refused ? "unavailable" : server;
  const unavailable = state === "unavailable";

  useEffect(() => {
    if (!requested || refused || server !== "ready") return;
    const controller = new AbortController();
    request<components["schemas"]["AccessRead"]>("GET", "/api/v1/access", {
      credentials: demo,
      signal: controller.signal,
    }).then(
      ({ access }) => {
        if (controller.signal.aborted) return;
        // `admin` means that the admin key was put in the public build by mistake.
        if (access !== "read_only") return setRefused(true);
        saveSession({ ...demo, access }, false);
        void navigate(from ?? "/events", { replace: true });
      },
      () => {
        if (!controller.signal.aborted) setRefused(true);
      },
    );
    return () => controller.abort();
  }, [requested, refused, server, demo, from, navigate]);

  const starting = requested && !unavailable;

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        aria-disabled={starting || unavailable}
        className="aria-disabled:opacity-50"
        onClick={() => {
          if (!unavailable) setRequested(true);
        }}
      >
        {!starting
          ? "Try the live demo"
          : state === "ready"
            ? "Opening the demo…"
            : "Starting the demo server…"}
      </Button>
      <p role="status" className="text-xs text-fg-muted">
        {TEXT[state]}
      </p>
      {unavailable ? (
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setRefused(false);
              setRequested(true);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
          <a
            href={REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-fg-secondary underline underline-offset-4 hover:text-fg"
          >
            View the repository
          </a>
        </div>
      ) : null}
    </div>
  );
}
