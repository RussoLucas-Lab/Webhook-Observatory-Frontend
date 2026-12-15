import { useConnectivity } from "@/api/connectivity";
import { useHealth, type HealthState } from "@/api/hooks/use-health";
import { HealthDot } from "@/components/common/HealthDot";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsDemo } from "@/features/demo/config";
import { useSession } from "@/features/session/session-store";

const TEXT: Record<HealthState, string> = {
  ok: "API ok",
  degraded: "Database unavailable",
  unreachable: "API unreachable",
  unknown: "Checking…",
};

function hostOf(baseUrl: string): string {
  try {
    return new URL(baseUrl).host;
  } catch {
    return baseUrl;
  }
}

export function HealthIndicator() {
  const session = useSession();
  const health = useHealth(session?.baseUrl ?? null);
  const demo = useIsDemo();
  const { unreachable } = useConnectivity();
  // A demo that can't be reached is almost always a sleeping server, not an outage.
  const waking = demo && (unreachable || health === "unreachable");
  const state = waking ? "degraded" : health;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="status"
          tabIndex={0}
          className="flex items-center gap-1.5 rounded-xs text-xs text-fg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <HealthDot state={state} />
          <span className="max-md:sr-only">{waking ? "Waking up" : TEXT[state]}</span>
        </span>
      </TooltipTrigger>
      {session ? (
        <TooltipContent className="font-mono">{hostOf(session.baseUrl)}</TooltipContent>
      ) : null}
    </Tooltip>
  );
}
