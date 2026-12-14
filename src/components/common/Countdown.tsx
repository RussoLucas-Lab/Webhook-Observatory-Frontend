import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useNow } from "@/hooks/use-now";
import { EMPTY_VALUE, formatCountdown, formatUtc } from "@/lib/format";
import { cn } from "@/lib/utils";

interface CountdownProps {
  target: string | null;
  /** e.g. "retry in"; dropped once the target is due. */
  prefix?: string;
  className?: string;
}

export function Countdown({ target, prefix, className }: CountdownProps) {
  const now = useNow(1000);
  const remaining = formatCountdown(target, now);

  if (remaining === EMPTY_VALUE) {
    return <span className={cn("text-fg-muted", className)}>{EMPTY_VALUE}</span>;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="timer"
          // Explicit, so a surrounding live region (a `Banner`) doesn't read every second.
          aria-live="off"
          tabIndex={0}
          className={cn(
            "rounded-xs font-mono text-xs whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          {prefix && remaining !== "due" ? `${prefix} ${remaining}` : remaining}
        </span>
      </TooltipTrigger>
      <TooltipContent className="font-mono">{formatUtc(target)}</TooltipContent>
    </Tooltip>
  );
}
