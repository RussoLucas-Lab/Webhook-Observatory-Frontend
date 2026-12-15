import { useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useCreateDestination } from "@/api/hooks/use-destinations";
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
import { AuthHeaderFields } from "./AuthHeaderFields";
import {
  createDefaults,
  createSchema,
  DESTINATION_FIELDS,
  toDestinationCreate,
  type DestinationValues,
} from "./destination-form";
import { DestinationFields } from "./DestinationFields";

const UNKNOWN = "The destination may have been created. Check the list before trying again.";
const ID = "new-destination";

interface FormProps {
  pending: boolean;
  /** Rejects with what the request failed with. */
  onSubmit: (body: components["schemas"]["DestinationCreate"]) => Promise<void>;
  onCancel: () => void;
}

/** Mounted while the dialog is open: closing it discards everything typed, the value included. */
function NewDestinationForm({ pending, onSubmit, onCancel }: FormProps) {
  const [failure, setFailure] = useState<SubmitFailure | null>(null);
  // `pending` only flips after a render: a double click would create two destinations.
  const inFlight = useRef(false);
  const { register, handleSubmit, setError, setFocus, formState } = useForm<DestinationValues>({
    resolver: zodResolver(createSchema),
    defaultValues: createDefaults,
  });
  const { errors } = formState;

  async function submit(values: DestinationValues) {
    if (inFlight.current) return;
    inFlight.current = true;
    setFailure(null);
    try {
      await onSubmit(toDestinationCreate(values));
    } catch (error) {
      const result = readSubmitError(error as Error, setError, DESTINATION_FIELDS);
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
      <DestinationFields idPrefix={ID} register={register} errors={errors} />
      <AuthHeaderFields idPrefix={ID} register={register} errors={errors} />
      {failure ? <SubmitFailureBanner failure={failure} unknownMessage={UNKNOWN} /> : null}
      <p role="status" className="text-xs text-fg-muted">
        {pending ? "The server checks the host name. This can take about 3 s." : null}
      </p>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Checking DNS…" : "Create"}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface NewDestinationDialogProps {
  projectId: string;
  open: boolean;
  onClose: () => void;
  onRestoreFocus: () => void;
}

export function NewDestinationDialog({
  projectId,
  open,
  onClose,
  onRestoreFocus,
}: NewDestinationDialogProps) {
  const { save, isPending } = useCreateDestination(projectId);

  async function create(body: components["schemas"]["DestinationCreate"]) {
    await save(body);
    onClose();
    // The tab has no guide once it has a row, and an unlinked destination does nothing.
    toast.success("Destination created", {
      description: "Link it to an endpoint so that it receives events.",
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Escape and the X must not abandon a request in flight.
        if (!next && !isPending) onClose();
      }}
    >
      <DialogContent
        showCloseButton={!isPending}
        // A stray click would throw away what was typed.
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
        className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>New destination</DialogTitle>
          <DialogDescription>The HTTP URL that events are forwarded to.</DialogDescription>
        </DialogHeader>
        <NewDestinationForm pending={isPending} onSubmit={create} onCancel={onClose} />
      </DialogContent>
    </Dialog>
  );
}
