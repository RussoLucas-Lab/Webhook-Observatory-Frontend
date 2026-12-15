import type { SubmitFailure } from "@/api/submit-error";
import { UNKNOWN_SAVE } from "@/api/submit-error";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { SubmitFailureBanner } from "@/components/common/FormErrors";

interface RemoveAuthHeaderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  failure: SubmitFailure | null;
  onConfirm: () => void;
  onRestoreFocus: () => void;
}

export function RemoveAuthHeaderDialog({ failure, ...dialog }: RemoveAuthHeaderDialogProps) {
  return (
    <ConfirmDialog
      {...dialog}
      title="Remove the auth header?"
      description="Requests will be sent without it, and its value can't be recovered."
      confirmLabel="Remove header"
      dismissLabel="Cancel"
    >
      {failure ? <SubmitFailureBanner failure={failure} unknownMessage={UNKNOWN_SAVE} /> : null}
    </ConfirmDialog>
  );
}
