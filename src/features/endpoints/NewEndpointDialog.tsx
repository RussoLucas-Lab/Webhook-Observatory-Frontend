import { useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { components } from "@/api/schema";
import { readSubmitError, type SubmitFailure } from "@/api/submit-error";
import { SubmitFailureBanner } from "@/components/common/FormErrors";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CREATE_FIELDS,
  createDefaults,
  createSchema,
  toEndpointCreate,
  type CreateValues,
} from "./endpoint-form";
import { EndpointField } from "./EndpointField";

const UNKNOWN =
  "The endpoint may have been created. If it appears in the list, its URL can't be recovered: revoke it and create another one.";

interface FormProps {
  pending: boolean;
  /** Rejects with what the request failed with. */
  onSubmit: (body: components["schemas"]["EndpointCreate"]) => Promise<void>;
  onCancel: () => void;
}

/** Mounted while the dialog is open: closing it discards everything typed, secret included. */
function NewEndpointForm({ pending, onSubmit, onCancel }: FormProps) {
  const [failure, setFailure] = useState<SubmitFailure | null>(null);
  // `pending` only flips after a render: a double click would create two endpoints.
  const inFlight = useRef(false);
  const { register, handleSubmit, setError, setFocus, formState } = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: createDefaults,
  });
  const { errors } = formState;

  async function submit(values: CreateValues) {
    if (inFlight.current) return;
    inFlight.current = true;
    setFailure(null);
    try {
      await onSubmit(toEndpointCreate(values));
    } catch (error) {
      const result = readSubmitError(error as Error, setError, CREATE_FIELDS);
      setFailure(result.failure);
      if (result.focus) setFocus(result.focus);
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(submit)(event)}
      className="flex flex-col gap-3"
    >
      <EndpointField
        id="new-endpoint-name"
        label="Name"
        help="Shown in lists and filters."
        aria-required="true"
        className="font-sans"
        error={errors.name?.message}
        {...register("name")}
      />
      <EndpointField
        id="new-endpoint-secret"
        label="Signature secret (optional)"
        help="With a secret, only webhooks with a valid HMAC-SHA256 signature are accepted."
        secret
        error={errors.signature_secret?.message}
        {...register("signature_secret")}
      />
      <EndpointField
        id="new-endpoint-signature-header"
        label="Signature header"
        help="The header that carries the signature."
        error={errors.signature_header?.message}
        {...register("signature_header")}
      />
      <EndpointField
        id="new-endpoint-event-id-header"
        label="Event id header (optional)"
        help="The header that identifies repeated webhooks. Headers such as Authorization can't be used."
        error={errors.event_id_header?.message}
        {...register("event_id_header")}
      />
      {failure ? <SubmitFailureBanner failure={failure} unknownMessage={UNKNOWN} /> : null}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create"}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface NewEndpointDialogProps extends FormProps {
  open: boolean;
  /** Where the focus goes; `false` leaves it to whatever opens next. */
  onRestoreFocus: () => void;
}

export function NewEndpointDialog({
  open,
  pending,
  onSubmit,
  onCancel,
  onRestoreFocus,
}: NewEndpointDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Escape and the X must not abandon a request in flight.
        if (!next && !pending) onCancel();
      }}
    >
      <DialogContent
        showCloseButton={!pending}
        // A stray click would throw away what was typed.
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
        className="max-h-[calc(100vh-2rem)] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>New endpoint</DialogTitle>
          <DialogDescription>
            Its ingest URL is where the provider sends webhooks.
          </DialogDescription>
        </DialogHeader>
        <NewEndpointForm pending={pending} onSubmit={onSubmit} onCancel={onCancel} />
      </DialogContent>
    </Dialog>
  );
}
