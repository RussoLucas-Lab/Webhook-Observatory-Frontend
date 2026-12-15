import { useRef, useState } from "react";
import { Check } from "lucide-react";
import { useUpdateEndpoint, type Endpoint } from "@/api/hooks/use-endpoints";
import { failureOf, UNKNOWN_SAVE, type SubmitFailure } from "@/api/submit-error";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { SubmitFailureBanner } from "@/components/common/FormErrors";
import { WriteButton } from "@/features/session/write-access";
import { EndpointCard } from "./EndpointCard";
import { HeaderChip } from "./HeaderChip";
import { closesDialog } from "./settings-failure";
import { SignatureDialog } from "./SignatureDialog";

export function SignatureCard({ endpoint }: { endpoint: Endpoint }) {
  const signed = endpoint.has_signature_secret;
  const revoked = endpoint.status === "revoked";
  const [edit, setEdit] = useState({ open: false, base: endpoint });
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<SubmitFailure | null>(null);
  const { save, isPending } = useUpdateEndpoint(endpoint);
  const inFlight = useRef(false);
  const removed = useRef(false);
  const mainButton = useRef<HTMLButtonElement>(null);
  const removeButton = useRef<HTMLButtonElement>(null);

  async function remove() {
    if (inFlight.current) return;
    inFlight.current = true;
    setFailure(null);
    try {
      // The only place that sends `null`: no form can remove a secret.
      await save({ signature_secret: null });
      removed.current = true;
      setConfirming(false);
    } catch (error) {
      if (closesDialog(error)) setConfirming(false);
      else setFailure(failureOf(error as Error));
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <EndpointCard title="Signature verification">
      {signed ? (
        <>
          <p className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-status-succeeded">
              <Check aria-hidden="true" className="size-3.5" />
              Signed
            </span>
            <HeaderChip>{endpoint.signature_header}</HeaderChip>
          </p>
          <p className="text-xs text-fg-faint">The secret can&apos;t be shown.</p>
        </>
      ) : (
        <>
          <p className="text-fg-muted">Not signed</p>
          <p className="text-xs text-fg-faint">Any request to the URL is accepted.</p>
        </>
      )}
      {revoked ? null : (
        <div className="flex gap-2">
          <WriteButton
            ref={mainButton}
            variant="outline"
            size="sm"
            onClick={() => setEdit({ open: true, base: endpoint })}
          >
            {signed ? "Change" : "Set secret"}
          </WriteButton>
          {signed ? (
            <WriteButton
              ref={removeButton}
              variant="ghost"
              size="sm"
              className="text-status-dead"
              onClick={() => {
                removed.current = false;
                setFailure(null);
                setConfirming(true);
              }}
            >
              Remove
            </WriteButton>
          ) : null}
        </div>
      )}
      <SignatureDialog
        open={edit.open && !revoked}
        base={edit.base}
        onClose={() => setEdit((current) => ({ ...current, open: false }))}
        onRestoreFocus={() => mainButton.current?.focus()}
      />
      <ConfirmDialog
        open={confirming && !revoked}
        onOpenChange={setConfirming}
        title="Remove the signature secret?"
        description="Any request to the ingest URL will be accepted without a signature."
        confirmLabel="Remove secret"
        dismissLabel="Cancel"
        pending={isPending}
        onConfirm={() => void remove()}
        // After removing, the button that opened this is gone.
        onRestoreFocus={() => (removed.current ? mainButton : removeButton).current?.focus()}
      >
        {failure ? <SubmitFailureBanner failure={failure} unknownMessage={UNKNOWN_SAVE} /> : null}
      </ConfirmDialog>
    </EndpointCard>
  );
}
