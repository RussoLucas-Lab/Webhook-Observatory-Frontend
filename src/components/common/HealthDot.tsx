import type { HealthState } from "@/api/hooks/use-health";
import { cn } from "@/lib/utils";

const DOT: Record<HealthState, string> = {
  ok: "bg-status-succeeded",
  degraded: "bg-status-retry",
  unreachable: "bg-status-dead",
  unknown: "bg-status-pending",
};

export function HealthDot({ state, className }: { state: HealthState; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-[7px] shrink-0 rounded-full", DOT[state], className)}
    />
  );
}
