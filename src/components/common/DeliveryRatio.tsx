import type { components } from "@/api/schema";
import { cn } from "@/lib/utils";

interface DeliveryRatioProps {
  summary: components["schemas"]["DeliverySummary"];
  className?: string;
}

/** Succeeded deliveries over all deliveries, replays included. */
export function DeliveryRatio({ summary, className }: DeliveryRatioProps) {
  return (
    <span className={cn("font-mono text-xs text-fg-secondary", className)}>
      {summary.by_status.succeeded}/{summary.total}
    </span>
  );
}
