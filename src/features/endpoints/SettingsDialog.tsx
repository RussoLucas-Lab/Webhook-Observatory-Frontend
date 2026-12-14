import type { FormEventHandler, ReactNode } from "react";
import type { SubmitFailure } from "@/api/submit-error";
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
import { UNKNOWN_SAVE } from "./settings-failure";

interface SettingsDialogProps {
  open: boolean;
  title: string;
  description: string;
  pending: boolean;
  onClose: () => void;
  onRestoreFocus: () => void;
  /** The form. */
  children: ReactNode;
}

/** The dialog around one card's form. It can't be closed while a save runs. */
export function SettingsDialog({
  open,
  title,
  description,
  pending,
  onClose,
  onRestoreFocus,
  children,
}: SettingsDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) onClose();
      }}
    >
      <DialogContent
        showCloseButton={!pending}
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

interface SettingsFormProps {
  failure: SubmitFailure | null;
  pending: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
  children: ReactNode;
}

export function SettingsForm({
  failure,
  pending,
  onSubmit,
  onCancel,
  children,
}: SettingsFormProps) {
  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-3">
      {children}
      {failure ? <SubmitFailureBanner failure={failure} unknownMessage={UNKNOWN_SAVE} /> : null}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  );
}
