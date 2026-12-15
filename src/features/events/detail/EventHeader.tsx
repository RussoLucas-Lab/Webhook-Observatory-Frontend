import type { Ref } from "react";
import { RotateCw } from "lucide-react";
import type { components } from "@/api/schema";
import { IdChip } from "@/components/common/IdChip";
import { RecoveredMarker } from "@/components/common/RecoveredMarker";
import { StatusBadge } from "@/components/common/StatusBadge";
import { WriteButton } from "@/features/session/write-access";

interface EventHeaderProps {
  event: components["schemas"]["EventDetail"];
  onReplay: () => void;
  /** The dialog returns focus here when it closes. */
  replayRef?: Ref<HTMLButtonElement>;
}

export function EventHeader({ event, onReplay, replayRef }: EventHeaderProps) {
  const summary = event.delivery_summary;
  return (
    <header className="flex flex-wrap items-center gap-3">
      <h1 className="sr-only">Event {event.id}</h1>
      <IdChip id={event.id} className="text-title" />
      <StatusBadge kind="event" value={summary.overall_status} />
      <RecoveredMarker summary={summary} />
      <WriteButton ref={replayRef} size="sm" className="ml-auto" onClick={onReplay}>
        <RotateCw aria-hidden="true" />
        Replay
      </WriteButton>
    </header>
  );
}
