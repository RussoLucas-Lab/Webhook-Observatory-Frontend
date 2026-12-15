import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CopyButton } from "./CopyButton";

interface ErrorStateProps {
  title?: string;
  detail?: string;
  requestId?: string;
  onRetry?: () => void;
  /** A whole screen: the title is its level 1 heading. Blocks, cards and the sheet leave it off. */
  heading?: boolean;
  className?: string;
}

export function ErrorState({
  title = "Something went wrong",
  detail,
  requestId,
  onRetry,
  heading = false,
  className,
}: ErrorStateProps) {
  const Title = heading ? "h1" : "p";
  return (
    <div
      role="alert"
      className={cn("flex flex-col items-center gap-2 px-4 py-10 text-center", className)}
    >
      <TriangleAlert aria-hidden="true" className="size-6 text-status-dead" />
      <Title className="font-semibold">{title}</Title>
      {detail ? <p className="max-w-md break-words text-fg-muted">{detail}</p> : null}
      {requestId ? (
        <p className="flex items-center gap-1 text-fg-faint">
          Request id <code className="font-mono text-xs text-fg-secondary">{requestId}</code>
          <CopyButton value={requestId} label="Copy request id" />
        </p>
      ) : null}
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
