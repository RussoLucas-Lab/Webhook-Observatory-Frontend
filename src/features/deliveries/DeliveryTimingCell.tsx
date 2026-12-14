import type { components } from "@/api/schema";
import { Countdown } from "@/components/common/Countdown";
import { Timestamp } from "@/components/common/Timestamp";
import { EMPTY_VALUE } from "@/lib/format";
import { deliveryTiming } from "./delivery-timing";

/** When a delivery is next attempted, or when it finished. */
export function DeliveryTimingCell({
  delivery,
  destination,
}: {
  delivery: components["schemas"]["DeliveryRead"];
  destination?: { status: string };
}) {
  const timing = deliveryTiming(delivery, destination);
  switch (timing.kind) {
    case "countdown":
      return <Countdown target={timing.target} prefix={timing.prefix} />;
    case "paused":
      return <span className="text-status-paused">paused</span>;
    case "processing":
      return <span className="text-status-processing">in progress</span>;
    case "completed":
      return <Timestamp value={timing.at} />;
    case "none":
      return <span className="text-fg-muted">{EMPTY_VALUE}</span>;
  }
}
