import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useNow } from "@/hooks/use-now";
import { EMPTY_VALUE, formatRelative, formatUtc } from "@/lib/format";
import { cn } from "@/lib/utils";

interface TimestampProps {
  value: string | null;
  className?: string;
}

export function Timestamp({ value, className }: TimestampProps) {
  const now = useNow(15_000);
  const absolute = formatUtc(value);

  if (!value || absolute === EMPTY_VALUE) {
    return <span className={cn("text-fg-muted", className)}>{EMPTY_VALUE}</span>;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time
          dateTime={value}
          tabIndex={0}
          className={cn(
            "rounded-xs whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          {formatRelative(value, now)}
        </time>
      </TooltipTrigger>
      <TooltipContent className="font-mono">{absolute}</TooltipContent>
    </Tooltip>
  );
}
