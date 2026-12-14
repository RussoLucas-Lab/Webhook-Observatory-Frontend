import { describe, expect, it } from "vitest";
import {
  activeDestination,
  cancelledDelivery,
  deadLetterDelivery,
  disabledDestination,
  processingDelivery,
  retryScheduledDelivery,
  successfulReplayDelivery,
} from "@/test/fixtures";
import { deadLetterReasonText, deliveryNotice, footerText } from "./delivery-text";

const pending = { ...retryScheduledDelivery, status: "pending" as const };
const unknown = { ...pending, status: "teleported" as never };

describe("deliveryNotice", () => {
  it.each([
    [pending, "waiting"],
    [processingDelivery, "none"],
    [retryScheduledDelivery, "retry"],
    [successfulReplayDelivery, "none"],
    [deadLetterDelivery, "dead_letter"],
    [cancelledDelivery, "none"],
    [unknown, "none"],
  ])("%#: picks %s", (delivery, notice) => {
    expect(deliveryNotice(delivery, activeDestination)).toBe(notice);
  });

  it("puts paused before the countdown", () => {
    expect(deliveryNotice(pending, disabledDestination)).toBe("paused");
    expect(deliveryNotice(retryScheduledDelivery, disabledDestination)).toBe("paused");
  });

  it("does not call an unresolved or terminal delivery paused", () => {
    expect(deliveryNotice(pending, undefined)).toBe("waiting");
    expect(deliveryNotice(deadLetterDelivery, disabledDestination)).toBe("dead_letter");
  });
});

describe("deadLetterReasonText", () => {
  it.each([
    ["max_attempts_exhausted", "Every allowed attempt failed."],
    ["non_retryable_response", "The destination answered with a status that is not retried."],
    [
      "destination_rejected",
      "The destination could not be used: its URL was rejected or its auth header could not be read.",
    ],
    ["retries_not_enabled", "Retries were not enabled when this delivery failed."],
  ])("explains %s", (reason, text) => {
    expect(deadLetterReasonText(reason)).toBe(text);
  });

  it.each(["cosmic_rays", "toString", null])("returns null for %j", (reason) => {
    expect(deadLetterReasonText(reason)).toBeNull();
  });
});

describe("footerText", () => {
  it("counts the next attempt for a scheduled retry", () => {
    expect(footerText(retryScheduledDelivery, activeDestination)).toEqual({
      text: "Next retry",
      countdownTarget: retryScheduledDelivery.next_attempt_at,
      detail: "attempt 3 of 5",
    });
  });

  it("says what each other status does next", () => {
    expect(footerText(pending, activeDestination)).toEqual({
      text: "Waiting for a worker",
      detail: "attempt 3 of 5",
    });
    expect(footerText(retryScheduledDelivery, disabledDestination)).toEqual({
      text: "Paused",
      detail: "2 of 5 attempts used",
    });
    expect(footerText(processingDelivery, activeDestination).text).toBe(
      "Attempt 1 of 5 in progress",
    );
    expect(footerText(successfulReplayDelivery, activeDestination).text).toBe(
      "Delivered on attempt 1 of 5",
    );
    expect(footerText(deadLetterDelivery, activeDestination).text).toBe(
      "No more attempts. Replay the event to send it again.",
    );
    expect(footerText(cancelledDelivery, undefined).text).toBe("Cancelled after 0 of 3 attempts.");
    expect(footerText(unknown, undefined).text).toBe("2 of 5 attempts used");
  });
});
