import { useRef, useState } from "react";
import type { Endpoint } from "@/api/hooks/use-endpoints";
import { WriteButton } from "@/features/session/write-access";
import { DedupDialog } from "./DedupDialog";
import { EndpointCard } from "./EndpointCard";
import { HeaderChip } from "./HeaderChip";

export function DedupCard({ endpoint }: { endpoint: Endpoint }) {
  const revoked = endpoint.status === "revoked";
  const [edit, setEdit] = useState({ open: false, base: endpoint });
  const button = useRef<HTMLButtonElement>(null);

  return (
    <EndpointCard title="Deduplication">
      <p>
        {endpoint.event_id_header ? (
          <HeaderChip>{endpoint.event_id_header}</HeaderChip>
        ) : (
          <span className="text-fg-muted">Off</span>
        )}
      </p>
      <p className="text-xs text-fg-faint">A repeated id on this endpoint is stored once.</p>
      {revoked ? null : (
        <div>
          <WriteButton
            ref={button}
            variant="outline"
            size="sm"
            onClick={() => setEdit({ open: true, base: endpoint })}
          >
            Change
          </WriteButton>
        </div>
      )}
      <DedupDialog
        open={edit.open && !revoked}
        base={edit.base}
        onClose={() => setEdit((current) => ({ ...current, open: false }))}
        onRestoreFocus={() => button.current?.focus()}
      />
    </EndpointCard>
  );
}
