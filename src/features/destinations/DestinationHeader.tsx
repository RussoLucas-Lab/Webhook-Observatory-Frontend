import { useRef, useState } from "react";
import type { Destination } from "@/api/hooks/use-destinations";
import { isApiError } from "@/api/errors";
import { failureOf, UNKNOWN_SAVE, type SubmitFailure } from "@/api/submit-error";
import { toastApiError } from "@/api/toast";
import { Banner } from "@/components/common/Banner";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { SubmitFailureBanner } from "@/components/common/FormErrors";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Label } from "@/components/ui/label";
import { WriteSwitch } from "@/features/session/write-access";
import type { DestinationWriter } from "./use-destination-writer";

interface DestinationHeaderProps {
  destination: Destination;
  writer: DestinationWriter;
}

export function DestinationHeader({ destination, writer }: DestinationHeaderProps) {
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<SubmitFailure | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const disabled = destination.status === "disabled";

  async function enable() {
    try {
      await writer.write({ status: "active" });
    } catch (error) {
      // A 401 ends on Connect, and a 404 turns the screen into "not found".
      if (isApiError(error) && (error.status === 401 || error.status === 404)) return;
      toastApiError(error);
    }
  }

  async function disable() {
    if (writer.isBusy()) return;
    setFailure(null);
    try {
      await writer.write({ status: "disabled" });
      setConfirming(false);
    } catch (error) {
      if (isApiError(error) && error.status === 404) setConfirming(false);
      else setFailure(failureOf(error as Error));
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 text-title font-semibold break-words">{destination.name}</h1>
        <StatusBadge kind="destination" value={destination.status} />
        <div className="ml-auto flex items-center gap-2">
          <WriteSwitch
            ref={toggle}
            id="destination-enabled"
            // Changes when the API answers, not before.
            checked={!disabled}
            // Not `disabled`, which would drop the focus.
            aria-disabled={writer.pending || undefined}
            className="aria-disabled:opacity-50"
            onCheckedChange={(enabled) => {
              if (writer.isBusy()) return;
              if (enabled) void enable();
              else {
                setFailure(null);
                setConfirming(true);
              }
            }}
          />
          <Label htmlFor="destination-enabled" className="font-normal text-fg-secondary">
            Enabled
          </Label>
        </div>
      </div>
      {disabled ? (
        <Banner variant="paused">
          This destination is disabled: waiting deliveries are paused and new events create none to
          it.
        </Banner>
      ) : null}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Disable ${destination.name}?`}
        description={
          <ul className="list-disc pl-4 text-left">
            <li>Its waiting deliveries are paused until it is enabled again.</li>
            <li>A delivery that is being sent now still finishes.</li>
            <li>Events received meanwhile create no delivery to it, and none is created later.</li>
          </ul>
        }
        confirmLabel="Disable destination"
        dismissLabel="Cancel"
        pending={writer.pending}
        onConfirm={() => void disable()}
        onRestoreFocus={() => toggle.current?.focus()}
      >
        {failure ? <SubmitFailureBanner failure={failure} unknownMessage={UNKNOWN_SAVE} /> : null}
      </ConfirmDialog>
    </>
  );
}
