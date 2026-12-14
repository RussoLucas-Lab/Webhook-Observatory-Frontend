import { useRef, useState } from "react";
import { useCreateEndpoint, type IngestSecret } from "@/api/hooks/use-endpoints";
import type { components } from "@/api/schema";
import { NewEndpointDialog } from "./NewEndpointDialog";
import { OneTimeUrlDialog, type IssuedEndpoint } from "./OneTimeUrlDialog";
import { useLeaveGuard } from "./use-leave-guard";

interface NewEndpointProps {
  projectId: string;
  /** The form is asked for. */
  open: boolean;
  onClose: () => void;
  onRestoreFocus: () => void;
}

/**
 * The create flow: the form, then the dialog with the URL. It must stay mounted while the
 * list behind it changes, because the URL lives only here.
 */
export function NewEndpoint({ projectId, open, onClose, onRestoreFocus }: NewEndpointProps) {
  const [issued, setIssued] = useState<IssuedEndpoint | null>(null);
  const secret = useRef<IngestSecret | null>(null);
  /** The form closes to make room for the URL: the focus must not go back yet. */
  const handingOver = useRef(false);
  const { save, isPending } = useCreateEndpoint(projectId, (value) => {
    secret.current = value;
  });
  useLeaveGuard(isPending || issued !== null);

  async function create(body: components["schemas"]["EndpointCreate"]) {
    const endpoint = await save(body);
    const value = secret.current;
    secret.current = null;
    if (!value) return;
    handingOver.current = true;
    onClose();
    setIssued({
      ...value,
      signatureHeader: endpoint.has_signature_secret ? endpoint.signature_header : null,
    });
  }

  return (
    <>
      <NewEndpointDialog
        open={open}
        pending={isPending}
        onSubmit={create}
        onCancel={onClose}
        onRestoreFocus={() => {
          if (handingOver.current) handingOver.current = false;
          else onRestoreFocus();
        }}
      />
      <OneTimeUrlDialog
        issued={issued}
        onDone={() => setIssued(null)}
        onRestoreFocus={onRestoreFocus}
      />
    </>
  );
}
