import { useRef, useState, type RefObject } from "react";
import { useUpdateEndpoint, type Endpoint } from "@/api/hooks/use-endpoints";
import { Banner } from "@/components/common/Banner";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Timestamp } from "@/components/common/Timestamp";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RevokeDialog } from "./RevokeDialog";

/** Changes when the API answers, not before: it must not claim to receive when it doesn't. */
function EnabledSwitch({ endpoint }: { endpoint: Endpoint }) {
  const { save, isPending } = useUpdateEndpoint(endpoint, { errorToast: true });
  const inFlight = useRef(false);

  async function toggle(enabled: boolean) {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await save({ status: enabled ? "active" : "disabled" });
    } catch {
      // The toast says why.
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Switch
        id="endpoint-enabled"
        checked={endpoint.status === "active"}
        // Not `disabled`, which would drop the focus. `inFlight` ignores the clicks meanwhile.
        aria-disabled={isPending || undefined}
        className="aria-disabled:opacity-50"
        onCheckedChange={(enabled) => void toggle(enabled)}
      />
      <Label htmlFor="endpoint-enabled" className="font-normal text-fg-secondary">
        Enabled
      </Label>
    </div>
  );
}

export function EndpointHeader({
  endpoint,
  headingRef,
}: {
  endpoint: Endpoint;
  /** Takes the focus after revoking, when the button that did it is gone. */
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const [revoking, setRevoking] = useState(false);
  const revokeButton = useRef<HTMLButtonElement>(null);
  const revoked = endpoint.status === "revoked";

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="min-w-0 rounded-xs text-title font-semibold break-words outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {endpoint.name}
        </h1>
        <StatusBadge kind="endpoint" value={endpoint.status} />
        {revoked ? null : (
          <div className="ml-auto flex items-center gap-3">
            <EnabledSwitch endpoint={endpoint} />
            <Button
              ref={revokeButton}
              variant="outline"
              size="sm"
              className="border-status-dead/53 text-status-dead"
              onClick={() => setRevoking(true)}
            >
              Revoke
            </Button>
          </div>
        )}
      </div>
      {revoked ? (
        <Banner variant="danger">
          This endpoint was revoked <Timestamp value={endpoint.revoked_at} />. It is read-only, its
          ingest URL answers 404, and this can&apos;t be undone.
        </Banner>
      ) : null}
      {endpoint.status === "disabled" ? (
        <Banner variant="warning">
          This endpoint is disabled: its ingest URL answers 404. Deliveries already queued are still
          sent.
        </Banner>
      ) : null}
      {/* Outside the condition: it outlives the button while it closes. */}
      <RevokeDialog
        open={revoking}
        endpoint={endpoint}
        onClose={() => setRevoking(false)}
        onRestoreFocus={(done) => (done ? headingRef : revokeButton).current?.focus()}
      />
    </>
  );
}
