import type { Ref } from "react";
import { Link } from "react-router";
import { useBlockQuery } from "@/api/hooks/use-block-query";
import { useLatestDeadLetters } from "@/api/hooks/use-latest-dead-letters";
import { resolveName, useResourceIndex } from "@/api/hooks/use-resource-index";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorCodeChip } from "@/components/common/ErrorCodeChip";
import { SectionCard } from "@/components/common/SectionCard";
import { SkeletonTable } from "@/components/common/Skeletons";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Timestamp } from "@/components/common/Timestamp";
import { EMPTY_VALUE, formatCount, shortId } from "@/lib/format";
import { getStatusMeta } from "@/lib/status";
import { BlockError } from "./BlockError";
import type { FilterTarget, StatsWindow } from "./filters";

const WINDOW_TEXT: Record<StatsWindow, string> = {
  "1h": "the last hour",
  "24h": "the last 24 hours",
  "7d": "the last 7 days",
};
const LINK = "rounded-xs text-xs text-link hover:text-link-hover";

interface AttentionPanelProps {
  target: FilterTarget | undefined;
  window: StatsWindow;
  /** The overview's dead letters; `undefined` while unknown or out of date. */
  count: number | undefined;
  /** Where focus goes when the row that opened the sheet is gone. */
  viewAllRef: Ref<HTMLAnchorElement>;
  onOpen: (deliveryId: string) => void;
}

export function AttentionPanel({ target, window, count, viewAllRef, onOpen }: AttentionPanelProps) {
  const index = useResourceIndex();
  const query = useLatestDeadLetters(target);
  const { data, error, retry } = useBlockQuery(query, target?.id ?? "");
  const byEndpoint = target?.kind === "endpoint";
  const viewAll = new URLSearchParams({ status: "dead_letter" });
  if (target?.kind === "destination") viewAll.set("destination_id", target.id);

  function content() {
    if (target?.kind === "endpoint") {
      const failed = new URLSearchParams({ endpoint_id: target.id, delivery_status: "failed" });
      return (
        <EmptyState
          title="Deliveries can't be filtered by endpoint"
          description="This endpoint's failed events lead to its dead letters."
          className="py-6"
          action={
            <Link to={`/events?${failed}`} className={LINK}>
              See this endpoint's failed events
            </Link>
          }
        />
      );
    }
    if (error) {
      return <BlockError title="Could not load dead letters" error={error} onRetry={retry} />;
    }
    if (!data) return <SkeletonTable rows={5} columns={5} />;
    if (data.items.length === 0) return <EmptyState title="No dead letters" className="py-6" />;

    return (
      <ul className="-mx-3.5 -my-3 flex flex-col">
        {data.items.map((delivery) => {
          const name = resolveName(index.destinations, delivery.destination_id).label;
          const status = getStatusMeta("delivery", delivery.status).label;
          return (
            <li
              key={delivery.id}
              className="relative grid grid-cols-[150px_minmax(0,1fr)_100px_minmax(110px,auto)_90px] items-center gap-3 border-b border-border-subtle px-3.5 py-2 last:border-b-0 hover:bg-surface-hover"
            >
              <div>
                <StatusBadge kind="delivery" value={delivery.status} />
              </div>
              <button
                type="button"
                aria-label={`Open delivery ${shortId(delivery.id)} to ${name}, ${status}`}
                onClick={() => onOpen(delivery.id)}
                className="cursor-pointer truncate text-left outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
              >
                {name}
              </button>
              <Link
                to={`/events/${delivery.event_id}`}
                aria-label={`Event ${shortId(delivery.event_id)}`}
                className={`relative z-10 justify-self-start font-mono ${LINK}`}
              >
                {shortId(delivery.event_id)}
              </Link>
              <div>
                {delivery.last_error_code ? (
                  <ErrorCodeChip code={delivery.last_error_code} />
                ) : (
                  <span className="text-fg-muted">{EMPTY_VALUE}</span>
                )}
              </div>
              <span className="relative z-10 justify-self-end text-fg-muted">
                <Timestamp value={delivery.created_at} />
              </span>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <SectionCard
      title="Needs attention"
      actions={
        <div className="flex flex-1 items-center justify-between gap-3">
          {count ? (
            <span className="rounded-xs bg-status-dead/20 px-1.5 font-mono text-label text-status-dead">
              <span aria-hidden="true">
                {formatCount(count)} · {window}
              </span>
              <span className="sr-only">
                {formatCount(count)} dead {count === 1 ? "letter" : "letters"} in{" "}
                {WINDOW_TEXT[window]}
              </span>
            </span>
          ) : (
            <span />
          )}
          {byEndpoint ? null : (
            <Link ref={viewAllRef} to={`/deliveries?${viewAll}`} className={LINK}>
              View all <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      }
    >
      {content()}
    </SectionCard>
  );
}
