import { useHealth, type HealthState } from "@/api/hooks/use-health";
import { HealthDot } from "@/components/common/HealthDot";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
  const state = useHealth(session?.baseUrl ?? null);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="status"
          tabIndex={0}
          className="flex items-center gap-1.5 rounded-xs text-xs text-fg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <HealthDot state={state} />
          {TEXT[state]}
        </span>
      </TooltipTrigger>
      {session ? (
        <TooltipContent className="font-mono">{hostOf(session.baseUrl)}</TooltipContent>
      ) : null}
    </Tooltip>
  );
}
