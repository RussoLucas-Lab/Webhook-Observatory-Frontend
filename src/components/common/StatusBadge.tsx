import { cva } from "class-variance-authority";
import { Badge } from "@/components/ui/badge";
import { getStatusMeta, type StatusKind } from "@/lib/status";
import { cn } from "@/lib/utils";

const statusVariants = cva("h-auto gap-1.5 rounded-sm px-2 py-0.5 text-badge", {
  variants: {
    tone: {
      succeeded: "border-status-succeeded/27 bg-status-succeeded/11 text-status-succeeded",
      dead: "border-status-dead/27 bg-status-dead/11 text-status-dead",
      retry: "border-status-retry/27 bg-status-retry/11 text-status-retry",
      processing: "border-status-processing/27 bg-status-processing/11 text-status-processing",
      pending: "border-status-pending/27 bg-status-pending/11 text-status-pending",
      paused: "border-status-paused/27 bg-status-paused/11 text-status-paused",
      neutral: "border-status-neutral/27 bg-status-neutral/11 text-status-neutral",
    },
    strong: { true: "", false: "" },
  },
  // Only dead letter is strong today.
  compoundVariants: [
    {
      tone: "dead",
      strong: true,
      className: "border-status-dead/53 bg-status-dead/20 text-banner-danger-fg",
    },
  ],
});

interface StatusBadgeProps {
  kind: StatusKind;
  value: string;
  className?: string;
}

export function StatusBadge({ kind, value, className }: StatusBadgeProps) {
  const { tone, icon: Icon, label, pulse, strong = false } = getStatusMeta(kind, value);

  return (
    <Badge variant="outline" className={cn(statusVariants({ tone, strong }), className)}>
      <Icon aria-hidden="true" className={cn(pulse && "motion-safe:animate-wo-pulse")} />
      {label}
    </Badge>
  );
}
