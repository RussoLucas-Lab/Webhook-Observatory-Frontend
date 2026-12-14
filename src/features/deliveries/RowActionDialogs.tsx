import { useRef } from "react";
import { useDelivery } from "@/api/hooks/use-delivery-detail";
import { useDestinationName } from "@/api/hooks/use-resource-index";
import { ReplayDialog } from "@/features/events/detail/ReplayDialog";
import { CancelDeliveryDialog } from "./detail/CancelDeliveryDialog";
import type { RowTarget, useRowActions } from "./use-row-actions";

/** Puts the focus back after a row action. */
export type RestoreRowFocus = (target: RowTarget, rowLeaves: boolean) => void;

interface CancelFromRowProps {
  target: RowTarget;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Whether cancelling takes the row out of the selected tab. */
  leavesOnCancel: boolean;
  onRestoreFocus: RestoreRowFocus;
}

function CancelFromRow({
  target,
  open,
  onOpenChange,
  leavesOnCancel,
  onRestoreFocus,
}: CancelFromRowProps) {
  // Follows the delivery: the worker may claim it while the dialog is open.
  // Kept mounted after closing, so it must stop polling then.
  const detail = useDelivery(target.delivery.id, { poll: open });
  const delivery = detail.data ?? target.delivery;
  const destination = useDestinationName(delivery.destination_id);
  const cancelled = useRef(false);

  return (
    <CancelDeliveryDialog
      delivery={delivery}
      destinationName={destination.label}
      open={open}
      onOpenChange={onOpenChange}
      onCancelled={() => (cancelled.current = true)}
      onRestoreFocus={() => {
        // After a cancel the row may not have re-rendered yet, so say what is about to happen.
        if (!cancelled.current) onRestoreFocus(target, false);
        else onRestoreFocus({ ...target, opener: document.body }, leavesOnCancel);
      }}
    />
  );
}

interface RowActionDialogsProps {
  actions: ReturnType<typeof useRowActions>;
  leavesOnCancel: boolean;
  onRestoreFocus: RestoreRowFocus;
}

export function RowActionDialogs({
  actions,
  leavesOnCancel,
  onRestoreFocus,
}: RowActionDialogsProps) {
  const { cancel, replay } = actions;

  return (
    <>
      {cancel ? (
        <CancelFromRow
          key={cancel.delivery.id}
          target={cancel}
          open={cancel.open}
          onOpenChange={actions.setCancelOpen}
          leavesOnCancel={leavesOnCancel}
          onRestoreFocus={onRestoreFocus}
        />
      ) : null}
      {replay ? (
        <ReplayDialog
          key={replay.delivery.id}
          event={replay.event}
          fromDelivery={{ id: replay.delivery.id, destinationId: replay.delivery.destination_id }}
          open={replay.open}
          onOpenChange={actions.setReplayOpen}
          onRestoreFocus={() => onRestoreFocus(replay, false)}
        />
      ) : null}
    </>
  );
}
