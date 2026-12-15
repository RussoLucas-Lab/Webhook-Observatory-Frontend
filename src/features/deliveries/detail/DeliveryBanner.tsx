import type { Ref } from "react";
import type { components } from "@/api/schema";
import { Banner } from "@/components/common/Banner";
import { Countdown } from "@/components/common/Countdown";
import { WriteButton } from "@/features/session/write-access";
import { deadLetterReasonText, type DeliveryNotice } from "./delivery-text";

interface DeliveryBannerProps {
  delivery: components["schemas"]["DeliveryRead"];
  notice: DeliveryNotice;
  onCancel: () => void;
  cancelRef?: Ref<HTMLButtonElement>;
}

/** At most one banner. The three notices of an open delivery carry Cancel. */
export function DeliveryBanner({ delivery, notice, onCancel, cancelRef }: DeliveryBannerProps) {
  if (notice === "none") return null;

  if (notice === "dead_letter") {
    const reason = delivery.dead_letter_reason;
    return (
      <Banner variant="danger" title="Dead letter">
        {deadLetterReasonText(reason) ??
          (reason ? <code className="font-mono text-xs">{reason}</code> : "No reason recorded.")}
      </Banner>
    );
  }

  const cancel = (
    <WriteButton ref={cancelRef} variant="outline" size="sm" onClick={onCancel}>
      Cancel
    </WriteButton>
  );

  if (notice === "paused") {
    return (
      <Banner variant="paused" title="Paused" action={cancel}>
        The destination is disabled. This delivery resumes when it is enabled again.
      </Banner>
    );
  }

  return (
    <Banner
      variant={notice === "retry" ? "warning" : "info"}
      title={notice === "retry" ? "Retry scheduled" : "Waiting for a worker"}
      action={cancel}
    >
      Next attempt <Countdown target={delivery.next_attempt_at} prefix="in" />
    </Banner>
  );
}
