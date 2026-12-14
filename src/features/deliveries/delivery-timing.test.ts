import { describe, expect, it } from "vitest";
import {
  activeDestination,
  cancelledDelivery,
  deadLetterDelivery,
  disabledDestination,
  pausedDelivery,
  processingDelivery,
  retryScheduledDelivery,
  successfulReplayDelivery,
} from "@/test/fixtures";
import { deliveryTiming } from "./delivery-timing";

describe("deliveryTiming", () => {
  it("counts down to a retry", () => {
    expect(deliveryTiming(retryScheduledDelivery, activeDestination)).toEqual({
      kind: "countdown",
      target: retryScheduledDelivery.next_attempt_at,
      prefix: "retry in",
    });
  });

  it("counts down to a pending delivery as 'due in'", () => {
    expect(deliveryTiming(pausedDelivery, activeDestination)).toMatchObject({
      kind: "countdown",
      prefix: "due in",
    });
    expect(deliveryTiming(pausedDelivery, undefined)).toMatchObject({ prefix: "due in" });
  });

  it("is paused for pending or retrying deliveries to a disabled destination", () => {
    expect(deliveryTiming(pausedDelivery, disabledDestination)).toEqual({ kind: "paused" });
    expect(deliveryTiming(retryScheduledDelivery, disabledDestination)).toEqual({ kind: "paused" });
  });

  it("shows processing, completed and none", () => {
    expect(deliveryTiming(processingDelivery, activeDestination)).toEqual({ kind: "processing" });
    expect(deliveryTiming(deadLetterDelivery, activeDestination)).toEqual({
      kind: "completed",
      at: deadLetterDelivery.completed_at,
    });
    expect(deliveryTiming(successfulReplayDelivery, activeDestination)).toMatchObject({
      kind: "completed",
    });
    expect(deliveryTiming(cancelledDelivery, disabledDestination)).toMatchObject({
      kind: "completed",
    });
    expect(deliveryTiming({ ...cancelledDelivery, completed_at: null }, undefined)).toEqual({
      kind: "none",
    });
  });
});
