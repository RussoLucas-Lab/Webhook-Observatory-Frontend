import { useRef, useState } from "react";
import { useRevokeEndpoint, type Endpoint } from "@/api/hooks/use-endpoints";
import type { SubmitFailure } from "@/api/submit-error";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { SubmitFailureBanner } from "@/components/common/FormErrors";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { HeaderChip } from "./HeaderChip";
import { closesDialog, failureOf } from "./settings-failure";

const UNKNOWN = "The endpoint may or may not have been revoked. Revoking again is safe.";

/** A name of only spaces or invisible characters can't be typed: ask for the prefix. */
function confirmationText({ name, token_prefix }: Endpoint): string {
  return /[^\s\p{C}]/u.test(name) ? name.trim() : token_prefix;
}

interface RevokeDialogProps {
  open: boolean;
  endpoint: Endpoint;
  onClose: () => void;
  onRestoreFocus: (revoked: boolean) => void;
}

export function RevokeDialog({ open, endpoint, onClose, onRestoreFocus }: RevokeDialogProps) {
  const revoke = useRevokeEndpoint(endpoint);
  const [typed, setTyped] = useState("");
  const [failure, setFailure] = useState<SubmitFailure | null>(null);
  const inFlight = useRef(false);
  const revoked = useRef(false);
  const expected = confirmationText(endpoint);
  const matches = typed.trim() === expected;

  function close() {
    setTyped("");
    setFailure(null);
    onClose();
  }

  async function confirm() {
    if (!matches || inFlight.current) return;
    inFlight.current = true;
    setFailure(null);
    try {
      await revoke.mutateAsync();
      revoked.current = true;
      close();
    } catch (error) {
      if (closesDialog(error)) close();
      else setFailure(failureOf(error as Error));
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      title={`Revoke ${expected}?`}
      description="This can't be undone. The ingest URL will answer 404 and no new events are accepted. Existing events and queued deliveries are kept."
      confirmLabel="Revoke endpoint"
      dismissLabel="Cancel"
      pending={revoke.isPending}
      confirmDisabled={!matches}
      onConfirm={() => void confirm()}
      onRestoreFocus={() => {
        onRestoreFocus(revoked.current);
        revoked.current = false;
      }}
    >
      <form
        className="flex flex-col gap-1.5"
        onSubmit={(event) => {
          event.preventDefault();
          void confirm();
        }}
      >
        <Label htmlFor="revoke-name" className="flex-wrap text-xs font-normal text-fg-muted">
          Type <HeaderChip>{expected}</HeaderChip> to confirm
        </Label>
        <Input
          id="revoke-name"
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
      </form>
      {failure ? <SubmitFailureBanner failure={failure} unknownMessage={UNKNOWN} /> : null}
    </ConfirmDialog>
  );
}
