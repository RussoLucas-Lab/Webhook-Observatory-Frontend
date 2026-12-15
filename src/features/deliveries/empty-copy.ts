import { getStatusMeta, type DeliveryStatus } from "@/lib/status";

/** What an empty status tab says. */
export function emptyCopy(status: DeliveryStatus | undefined) {
  if (!status) {
    return {
      title: "No deliveries yet",
      description:
        "Deliveries are created when an event reaches an endpoint linked to a destination.",
    };
  }
  if (status === "dead_letter") {
    return {
      title: "No dead letters",
      description: "Deliveries that failed and won't be retried appear here.",
    };
  }
  return { title: `No ${getStatusMeta("delivery", status).label.toLowerCase()} deliveries` };
}
