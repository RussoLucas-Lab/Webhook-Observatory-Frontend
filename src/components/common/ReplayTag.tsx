import { cn } from "@/lib/utils";

export function ReplayTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block rounded-xs border border-replay-border px-1 font-mono text-[10px] text-replay-fg uppercase",
        className,
      )}
    >
      replay
    </span>
  );
}
