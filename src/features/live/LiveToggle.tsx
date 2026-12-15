import { useReadOnly } from "@/features/session/session-store";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/lib/utils";
import { useLive } from "./live-context";

function formatAgo(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h`;
}

export function LiveToggle() {
  const { live, setLive, lastUpdatedAt } = useLive();
  const now = useNow(1000);
  const readOnly = useReadOnly();

  let text = "";
  if (!live) text = "paused";
  else if (lastUpdatedAt !== null) text = `updated ${formatAgo(now - lastUpdatedAt)} ago`;

  return (
    <button
      type="button"
      aria-label="Live"
      aria-pressed={live}
      onClick={() => setLive(!live)}
      className="flex cursor-pointer items-center gap-2 rounded-md border border-border-control px-2.5 py-0.5 text-xs outline-none hover:bg-surface-nav focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-[7px] rounded-full",
          live ? "bg-status-succeeded motion-safe:animate-pulse" : "bg-status-pending",
        )}
      />
      Live
      {text ? (
        // The "Read-only" label needs this room in a narrow top bar.
        <span className={cn("font-mono text-label text-fg-muted", readOnly && "max-sm:sr-only")}>
          {text}
        </span>
      ) : null}
    </button>
  );
}
