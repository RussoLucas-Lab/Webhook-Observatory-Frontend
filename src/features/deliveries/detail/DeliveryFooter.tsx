import { Countdown } from "@/components/common/Countdown";
import type { FooterLine } from "./delivery-text";

export function DeliveryFooter({ line }: { line: FooterLine }) {
  return (
    <p className="min-w-0 flex-1 text-xs text-fg-muted">
      {line.text}
      {line.countdownTarget ? (
        <>
          {" "}
          <Countdown target={line.countdownTarget} prefix="in" className="text-fg" />
        </>
      ) : null}
      {line.detail ? ` · ${line.detail}` : null}
    </p>
  );
}
