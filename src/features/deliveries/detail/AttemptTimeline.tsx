import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { isApiError } from "@/api/errors";
import { errorMessage } from "@/api/toast";
import type { components } from "@/api/schema";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorCodeChip } from "@/components/common/ErrorCodeChip";
import { ErrorState } from "@/components/common/ErrorState";
import { HttpStatus } from "@/components/common/HttpStatus";
import { SkeletonLines } from "@/components/common/Skeletons";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TextViewer } from "@/components/common/TextViewer";
import { Timestamp } from "@/components/common/Timestamp";
import { formatDuration } from "@/lib/format";

type Attempt = components["schemas"]["AttemptRead"];

function Excerpt({
  attempt,
  open,
  onToggle,
}: {
  attempt: Attempt;
  open: boolean;
  onToggle: () => void;
}) {
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <div className="rounded-md border border-border-subtle bg-bg">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-left text-label text-fg-muted outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Chevron aria-hidden="true" className="size-3 shrink-0" />
        Response excerpt · first 2 KB of response
        <span className="sr-only">, attempt {attempt.attempt_number}</span>
      </button>
      {open ? (
        <div className="border-t border-border-subtle py-1.5 pr-2.5">
          {attempt.response_excerpt === "" ? (
            <p className="px-2.5 text-xs text-fg-muted">Empty response body</p>
          ) : (
            <TextViewer
              text={attempt.response_excerpt ?? ""}
              label={`Response excerpt of attempt ${attempt.attempt_number}`}
              className="max-h-48"
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

function AttemptItem({
  attempt,
  open,
  onToggle,
}: {
  attempt: Attempt;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <li className="group grid grid-cols-[1.625rem_minmax(0,1fr)] gap-2.5">
      <div aria-hidden="true" className="flex flex-col items-center">
        <span className="grid size-5.5 shrink-0 place-items-center rounded-full border border-border-strong bg-surface font-mono text-label text-fg-secondary">
          {attempt.attempt_number}
        </span>
        <span className="my-0.5 w-px flex-1 bg-border group-last:hidden" />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5 pb-4 group-last:pb-0">
        <span className="sr-only">Attempt {attempt.attempt_number}</span>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge kind="attempt" value={attempt.outcome} />
          <HttpStatus code={attempt.http_status} />
          <span className="font-mono text-xs text-fg-muted">
            {formatDuration(attempt.duration_ms)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-fg-muted">
          <Timestamp value={attempt.started_at} display="clock" />
          <span aria-hidden="true">→</span>
          <Timestamp value={attempt.finished_at} display="clock" />
        </div>
        {attempt.error_code || attempt.error_message ? (
          <p className="flex flex-wrap items-baseline gap-1.5 text-fg-secondary">
            {attempt.error_code ? <ErrorCodeChip code={attempt.error_code} /> : null}
            {attempt.error_message ? <span>{attempt.error_message}</span> : null}
          </p>
        ) : null}
        {attempt.outcome === "abandoned" ? (
          <p className="text-xs text-fg-muted">
            The worker&apos;s lease expired. The request may or may not have reached the
            destination, and the attempt still counts.
          </p>
        ) : null}
        {attempt.response_excerpt !== null ? (
          <Excerpt attempt={attempt} open={open} onToggle={onToggle} />
        ) : null}
      </div>
    </li>
  );
}

interface AttemptTimelineProps {
  attempts: readonly Attempt[] | undefined;
  /** Only used while there is nothing to show: a failed refetch keeps the attempts. */
  error: Error | null;
  onRetry: () => void;
  deliveryStatus: string;
}

export function AttemptTimeline({
  attempts,
  error,
  onRetry,
  deliveryStatus,
}: AttemptTimelineProps) {
  // By attempt id, so a toggle survives polling. Excerpts start expanded.
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  if (!attempts) {
    if (!error) return <SkeletonLines lines={4} />;
    return (
      <ErrorState
        title="Could not load attempts"
        detail={errorMessage(error)}
        requestId={(isApiError(error) && error.requestId) || undefined}
        onRetry={onRetry}
        className="py-6"
      />
    );
  }

  if (attempts.length === 0) {
    return (
      <EmptyState
        title={
          deliveryStatus === "cancelled" ? "Cancelled before the first attempt" : "No attempts yet"
        }
        className="py-6"
      />
    );
  }

  return (
    <ol className="flex flex-col">
      {attempts.map((attempt) => (
        <AttemptItem
          key={attempt.id}
          attempt={attempt}
          open={!collapsed[attempt.id]}
          onToggle={() => setCollapsed((c) => ({ ...c, [attempt.id]: !c[attempt.id] }))}
        />
      ))}
    </ol>
  );
}
