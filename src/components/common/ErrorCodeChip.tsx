import { cn } from "@/lib/utils";

interface ErrorCodeChipProps {
  code: string;
  className?: string;
}

export function ErrorCodeChip({ code, className }: ErrorCodeChipProps) {
  return (
    <code
      className={cn(
        "inline-block rounded-xs border border-border-strong bg-surface-selected px-1.5 font-mono text-xs text-fg-secondary",
        className,
      )}
    >
      {code}
    </code>
  );
}
