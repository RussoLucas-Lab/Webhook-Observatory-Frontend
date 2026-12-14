import { resolveName, useResourceIndex } from "@/api/hooks/use-resource-index";
import type { components } from "@/api/schema";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorCodeChip } from "@/components/common/ErrorCodeChip";
import { ReplayTag } from "@/components/common/ReplayTag";
import { SectionCard } from "@/components/common/SectionCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EMPTY_VALUE } from "@/lib/format";
import { deliveryDisplayStatus, getStatusMeta } from "@/lib/status";
import { DeliveryTimingCell } from "@/features/deliveries/DeliveryTimingCell";

type Delivery = components["schemas"]["DeliveryRead"];

interface DeliveriesPanelProps {
  deliveries: readonly Delivery[];
  onOpen: (deliveryId: string) => void;
}

/** One two-line row per delivery, oldest first (the API order). */
export function DeliveriesPanel({ deliveries, onOpen }: DeliveriesPanelProps) {
  const index = useResourceIndex();

  return (
    <SectionCard title="Deliveries · oldest first" className="self-start">
      {deliveries.length === 0 ? (
        <EmptyState
          title="No deliveries"
          description="No destination was linked to this endpoint when the event arrived. Use Replay to send it to one."
          className="py-6"
        />
      ) : (
        <>
          <ul className="-mx-3.5 -my-3 flex flex-col">
            {deliveries.map((delivery) => {
              const destination = index.destinations.get(delivery.destination_id);
              const name = resolveName(index.destinations, delivery.destination_id).label;
              const display = deliveryDisplayStatus(delivery, destination);
              const status = getStatusMeta("delivery", display).label;
              return (
                <li
                  key={delivery.id}
                  className="relative border-b border-border-subtle px-3.5 py-2.5 last:border-b-0 hover:bg-surface-hover"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Open delivery to ${name}, ${status}`}
                      onClick={() => onOpen(delivery.id)}
                      className="cursor-pointer rounded-xs text-left font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                    >
                      {name}
                    </button>
                    {delivery.is_replay ? <ReplayTag /> : null}
                    <StatusBadge kind="delivery" value={display} className="ml-auto" />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
                    <span className="font-mono">
                      {delivery.attempt_count} / {delivery.max_attempts}
                    </span>
                    {delivery.last_error_code ? (
                      <ErrorCodeChip code={delivery.last_error_code} />
                    ) : (
                      <span>{EMPTY_VALUE}</span>
                    )}
                    <span className="relative z-10 ml-auto">
                      <DeliveryTimingCell delivery={delivery} destination={destination} />
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-fg-faint">
            Replays create a new delivery; originals are kept.
          </p>
        </>
      )}
    </SectionCard>
  );
}
