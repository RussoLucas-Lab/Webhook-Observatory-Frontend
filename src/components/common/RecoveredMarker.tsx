import { Check } from "lucide-react";
import type { components } from "@/api/schema";
import { isRecovered } from "@/lib/status";
import { cn } from "@/lib/utils";

interface RecoveredMarkerProps {
  summary: components["schemas"]["DeliverySummary"];
  className?: string;
}

export function RecoveredMarker({ summary, className }: RecoveredMarkerProps) {
  if (!isRecovered(summary)) return null;

  return (
    <span
      className={cn("inline-flex items-center gap-1 text-label text-status-succeeded", className)}
    >
      <Check aria-hidden="true" className="size-3" />
      replayed OK
    </span>
  );
}
