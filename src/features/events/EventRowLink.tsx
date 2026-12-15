import { useState } from "react";
import { Link } from "react-router";
import type { components } from "@/api/schema";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useNow } from "@/hooks/use-now";
import { formatRelative, formatUtc, shortId } from "@/lib/format";

type EventSummary = components["schemas"]["EventSummary"];

/**
 * The row's only focus stop: its `after` layer covers the whole row, so the row must be `relative`. The tooltip is
 * controlled so that it follows the time text and keyboard focus, not row hover.
 */
export function EventRowLink({ event }: { event: EventSummary }) {
  const now = useNow(15_000);
  const [open, setOpen] = useState(false);
  const received = formatRelative(event.received_at, now);

  return (
    <Tooltip open={open}>
      <TooltipTrigger asChild>
        <Link
          to={`/events/${event.id}`}
          aria-label={`Event ${shortId(event.id)}, received ${received}`}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="rounded-xs outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
        >
          <time
            dateTime={event.received_at}
            onPointerEnter={() => setOpen(true)}
            onPointerLeave={() => setOpen(false)}
            className="relative z-10 whitespace-nowrap"
          >
            {received}
          </time>
        </Link>
      </TooltipTrigger>
      <TooltipContent className="font-mono">{formatUtc(event.received_at)}</TooltipContent>
    </Tooltip>
  );
}
