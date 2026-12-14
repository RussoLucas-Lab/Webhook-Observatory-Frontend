import { Link } from "react-router";
import type { ResolvedName } from "@/api/hooks/use-resource-index";
import type { components } from "@/api/schema";
import { ErrorCodeChip } from "@/components/common/ErrorCodeChip";
import { MetaGrid } from "@/components/common/MetaGrid";
import { Timestamp } from "@/components/common/Timestamp";
import { EMPTY_VALUE, shortId } from "@/lib/format";
import { cn } from "@/lib/utils";

const LINK =
  "rounded-xs text-link outline-none hover:text-link-hover focus-visible:ring-2 focus-visible:ring-ring";

interface DeliveryMetaProps {
  delivery: components["schemas"]["DeliveryRead"];
  destination: ResolvedName;
  columns: number;
}

export function DeliveryMeta({ delivery, destination, columns }: DeliveryMetaProps) {
  return (
    <MetaGrid
      columns={columns}
      items={[
        {
          label: "Destination",
          value: (
            <Link
              to={`/destinations/${delivery.destination_id}`}
              className={cn(LINK, !destination.resolved && "font-mono text-xs")}
            >
              {destination.label}
            </Link>
          ),
        },
        {
          label: "Event",
          value: (
            <Link to={`/events/${delivery.event_id}`} className={cn(LINK, "font-mono text-xs")}>
              {shortId(delivery.event_id)}
            </Link>
          ),
        },
        {
          label: "Attempts",
          value: (
            <span className="font-mono text-xs">
              {delivery.attempt_count} / {delivery.max_attempts}
            </span>
          ),
        },
        {
          label: "Last error",
          value: delivery.last_error_code ? (
            <ErrorCodeChip code={delivery.last_error_code} />
          ) : (
            <span className="text-fg-muted">{EMPTY_VALUE}</span>
          ),
        },
        { label: "Created", value: <Timestamp value={delivery.created_at} /> },
        { label: "Completed", value: <Timestamp value={delivery.completed_at} /> },
      ]}
    />
  );
}
