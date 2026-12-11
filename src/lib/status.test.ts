import { describe, expect, it } from "vitest";
import {
  activeDestination,
  disabledDestination,
  inProgressSummary,
  recoveredSummary,
} from "@/test/fixtures";
import {
  ATTEMPT_OUTCOMES,
  DELIVERY_STATUSES,
  DESTINATION_STATUSES,
  ENDPOINT_STATUSES,
  EVENT_STATUSES,
  canCancel,
  deliveryDisplayStatus,
  getStatusMeta,
  hasCountdown,
  isPaused,
  isRecovered,
  isTerminal,
  statusToneVar,
  type StatusKind,
  type StatusTone,
} from "./status";

type Row = [StatusKind, string, string, StatusTone, ("pulse" | "strong")?];

const TABLE: Row[] = [
  ["delivery", "pending", "Pending", "pending"],
  ["delivery", "processing", "Processing", "processing", "pulse"],
  ["delivery", "retry_scheduled", "Retry scheduled", "retry"],
  ["delivery", "succeeded", "Succeeded", "succeeded"],
  ["delivery", "dead_letter", "Dead letter", "dead", "strong"],
  ["delivery", "cancelled", "Cancelled", "neutral"],
  ["delivery", "paused", "Paused — destination disabled", "paused"],
  ["event", "no_deliveries", "No deliveries", "neutral"],
  ["event", "failed", "Failed", "dead"],
  ["event", "in_progress", "In progress", "processing", "pulse"],
  ["event", "succeeded", "Succeeded", "succeeded"],
  ["event", "cancelled", "Cancelled", "neutral"],
  ["attempt", "in_progress", "In progress", "processing", "pulse"],
  ["attempt", "success", "Success", "succeeded"],
  ["attempt", "retryable_error", "Retryable error", "retry"],
  ["attempt", "permanent_error", "Permanent error", "dead"],
  ["attempt", "abandoned", "Abandoned", "paused"],
  ["endpoint", "active", "Active", "succeeded"],
  ["endpoint", "disabled", "Disabled", "pending"],
  ["endpoint", "revoked", "Revoked", "dead"],
  ["destination", "active", "Active", "succeeded"],
  ["destination", "disabled", "Disabled", "pending"],
];

describe("getStatusMeta", () => {
  it.each(TABLE)("%s %s", (kind, value, label, tone, flag) => {
    const meta = getStatusMeta(kind, value);
    expect(meta).toMatchObject({ label, tone });
    expect(meta.icon).toBeDefined();
    expect(meta.unknown).toBeUndefined();
    expect(Boolean(meta.pulse)).toBe(flag === "pulse");
    expect(Boolean(meta.strong)).toBe(flag === "strong");
  });

  it("covers every value in the runtime lists", () => {
    const listed = [
      ...[...DELIVERY_STATUSES, "paused"].map((v) => `delivery ${v}`),
      ...EVENT_STATUSES.map((v) => `event ${v}`),
      ...ATTEMPT_OUTCOMES.map((v) => `attempt ${v}`),
      ...ENDPOINT_STATUSES.map((v) => `endpoint ${v}`),
      ...DESTINATION_STATUSES.map((v) => `destination ${v}`),
    ];
    expect(listed.sort()).toEqual(TABLE.map(([kind, value]) => `${kind} ${value}`).sort());
  });

  it.each<StatusKind>(["delivery", "attempt", "endpoint", "destination", "event"])(
    "falls back for an unknown %s value",
    (kind) => {
      for (const value of ["teleported", "toString"]) {
        const meta = getStatusMeta(kind, value);
        expect(meta).toMatchObject({ label: value, tone: "pending", unknown: true });
        expect(meta.icon).toBeDefined();
      }
    },
  );

  it("exposes tones as CSS variables", () => {
    expect(statusToneVar("retry")).toBe("var(--wo-status-retry)");
  });
});

describe("paused and countdown", () => {
  const destinations = [activeDestination, disabledDestination, undefined];

  it.each(DELIVERY_STATUSES)("%s", (status) => {
    for (const destination of destinations) {
      const paused =
        destination?.status === "disabled" &&
        (status === "pending" || status === "retry_scheduled");
      expect(isPaused({ status }, destination)).toBe(paused);
      expect(deliveryDisplayStatus({ status }, destination)).toBe(paused ? "paused" : status);
      expect(hasCountdown({ status }, destination)).toBe(
        status === "retry_scheduled" || (status === "pending" && !paused),
      );
    }
  });
});

describe("isRecovered", () => {
  it("is true for a failed event with a successful delivery", () => {
    expect(isRecovered(recoveredSummary)).toBe(true);
  });

  it("is false without a success", () => {
    const by_status = { ...recoveredSummary.by_status, succeeded: 0 };
    expect(isRecovered({ ...recoveredSummary, by_status })).toBe(false);
  });

  it("is false for events that did not fail", () => {
    expect(isRecovered(inProgressSummary)).toBe(false);
    expect(isRecovered({ ...recoveredSummary, overall_status: "succeeded" })).toBe(false);
  });
});

describe("isTerminal and canCancel", () => {
  it("classifies every delivery status", () => {
    expect(DELIVERY_STATUSES.filter(isTerminal)).toEqual(["succeeded", "dead_letter", "cancelled"]);
    expect(DELIVERY_STATUSES.filter(canCancel)).toEqual(["pending", "retry_scheduled"]);
  });

  it("is false for unknown values", () => {
    expect(isTerminal("teleported")).toBe(false);
    expect(canCancel("teleported")).toBe(false);
  });
});
