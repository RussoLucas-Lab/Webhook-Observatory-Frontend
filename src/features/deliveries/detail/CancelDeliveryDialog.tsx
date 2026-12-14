import { useState } from "react";
import { toast } from "sonner";
import { isApiError, isNetworkError } from "@/api/errors";
import { useCancelDelivery } from "@/api/hooks/use-delivery-detail";
import type { components } from "@/api/schema";
import { errorMessage, toastApiError } from "@/api/toast";
import { Banner } from "@/components/common/Banner";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { RequestId } from "@/components/common/RequestId";
import { canCancel, getStatusMeta } from "@/lib/status";

interface CancelDeliveryDialogProps {
  delivery: components["schemas"]["DeliveryRead"];
  destinationName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCancelled: () => void;
  onRestoreFocus: () => void;
}

/**
 * Mounted by the detail, not by the banner: the banner goes away when the status changes,
 * and the dialog must stay to explain it.
 */
export function CancelDeliveryDialog({
  delivery,
  destinationName,
  open,
  onOpenChange,
  onCancelled,
  onRestoreFocus,
}: CancelDeliveryDialogProps) {
  const cancel = useCancelDelivery(delivery);
  const [error, setError] = useState<Error | null>(null);
  const settled = cancel.isPending || cancel.isSuccess;

  function close() {
    setError(null);
    onOpenChange(false);
  }

  function confirm() {
    setError(null);
    cancel.mutate(undefined, {
      onSuccess: () => {
        onCancelled();
        close();
        toast.success("Delivery cancelled");
      },
      onError: (failure) => {
        if (isApiError(failure) && failure.status === 404) {
          close();
          toastApiError(failure);
        } else {
          setError(failure);
        }
      },
    });
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title="Cancel this delivery?"
      description={
        <>
          The delivery to <strong className="text-fg">{destinationName}</strong> will never be
          attempted again, and this can&apos;t be undone. Attempts already made are kept, and the
          event and its other deliveries are not changed. Replaying the event later creates a new
          delivery.
        </>
      }
      confirmLabel={cancel.isPending ? "Cancelling…" : "Cancel delivery"}
      dismissLabel="Keep delivery"
      pending={cancel.isPending}
      confirmDisabled={!canCancel(delivery.status)}
      onConfirm={confirm}
      onRestoreFocus={onRestoreFocus}
    >
      {error ? (
        !isApiError(error) && isNetworkError(error) ? (
          <Banner variant="warning" title="The API did not answer">
            The delivery may or may not have been cancelled. Trying again is safe.
          </Banner>
        ) : (
          <Banner variant="danger">
            {errorMessage(error)}
            <RequestId error={error} />
          </Banner>
        )
      ) : null}
      {!canCancel(delivery.status) && !settled ? (
        <p role="status" className="text-fg-muted">
          This delivery is now {getStatusMeta("delivery", delivery.status).label.toLowerCase()} and
          can no longer be cancelled.
        </p>
      ) : null}
    </ConfirmDialog>
  );
}
