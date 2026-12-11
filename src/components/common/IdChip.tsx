import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { shortId } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CopyButton } from "./CopyButton";

interface IdChipProps {
  id: string;
  copyable?: boolean;
  className?: string;
}

export function IdChip({ id, copyable = true, className }: IdChipProps) {
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-mono text-xs", className)}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            className="rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {shortId(id)}
          </span>
        </TooltipTrigger>
        <TooltipContent className="font-mono">{id}</TooltipContent>
      </Tooltip>
      {copyable ? <CopyButton value={id} label={`Copy id ${shortId(id)}`} /> : null}
    </span>
  );
}
