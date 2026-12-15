import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useReadOnly } from "@/features/session/session-store";

/** Says that the session can't change anything. On touch screens it is the only explanation. */
export function ReadOnlyLabel() {
  if (!useReadOnly()) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="flex-none rounded-md border border-border px-1.5 py-0.5 text-xs whitespace-nowrap text-fg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Read-only
        </span>
      </TooltipTrigger>
      <TooltipContent>This key can look at everything and change nothing</TooltipContent>
    </Tooltip>
  );
}
