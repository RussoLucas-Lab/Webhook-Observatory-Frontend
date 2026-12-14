import { describe, expect, it } from "vitest";
import { ApiError } from "@/api/errors";
import {
  activeDestination,
  binaryEventDetail,
  cancelledDelivery,
  deadLetterDelivery,
  disabledDestination,
  emptyEventDetail,
  eventDetail,
  eventDetailSample,
  pausedDelivery,
  processingDelivery,
  retryScheduledDelivery,
  successfulReplayDelivery,
} from "@/test/fixtures";
import { classifyBody, downloadFilename, isJsonContentType } from "./body";
import { deliveryTiming } from "./delivery-timing";
import { hasOpenDeliveries, shouldPoll } from "./polling";
import { buildReplayOptions, preselect, preselectDestination } from "./replay-options";

describe("classifyBody", () => {
  it("classifies every body kind", () => {
    expect(classifyBody(eventDetailSample)).toBe("json");
    expect(classifyBody(binaryEventDetail)).toBe("binary");
    expect(classifyBody(emptyEventDetail)).toBe("empty");
    expect(classifyBody(eventDetail({ content_type: "text/plain", body: "hello" }))).toBe("text");
  });

  it("detects JSON by content type: suffix, parameters and case", () => {
    for (const type of [
      "application/json",
      "Application/JSON; charset=utf-8",
      "application/vnd.api+json",
      "application/cloudevents+json; charset=utf-8",
    ]) {
      expect(isJsonContentType(type)).toBe(true);
    }
    for (const type of ["text/plain", "application/jsonp", "+json", null, undefined, ""]) {
      expect(isJsonContentType(type)).toBe(false);
    }
  });

  it("sniffs { and [ when the content type is not JSON", () => {
    expect(classifyBody(eventDetail({ content_type: null, body: '  {"a":1}' }))).toBe("json");
    expect(classifyBody(eventDetail({ content_type: "text/plain", body: "[1]" }))).toBe("json");
    expect(classifyBody(eventDetail({ content_type: "text/plain", body: "plain" }))).toBe("text");
  });

  it("keeps broken JSON classified as json (the viewer falls back to text)", () => {
    expect(classifyBody(eventDetail({ body: '{"a":' }))).toBe("json");
  });

  it("treats a missing body and base64 as empty", () => {
    expect(classifyBody(eventDetail({ body: null, body_base64: null }))).toBe("empty");
  });
});

describe("downloadFilename", () => {
  const id = "a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63";
  it.each([
    ["application/json", "json"],
    ["application/json; charset=utf-8", "json"],
    ["application/ld+json", "json"],
    ["text/plain", "txt"],
    ["TEXT/PLAIN; charset=utf-8", "txt"],
    ["application/xml", "xml"],
    ["text/xml", "xml"],
    ["application/soap+xml", "xml"],
    ["text/html", "html"],
    ["text/csv", "csv"],
    ["application/octet-stream", "bin"],
    ["image/png", "bin"],
    [null, "bin"],
  ])("%s → .%s", (type, ext) => {
    expect(downloadFilename(id, type)).toBe(`${id}.${ext}`);
  });
});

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
    // The countdown rule for retry_scheduled wins: it has a real next attempt.
    expect(
      deliveryTiming({ ...retryScheduledDelivery, status: "pending" }, disabledDestination),
    ).toEqual({ kind: "paused" });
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

describe("polling", () => {
  const withStatuses = (...statuses: string[]) => ({
    deliveries: statuses.map((status) => ({ ...deadLetterDelivery, status })) as never,
  });
  const notFound = new ApiError({ status: 404, title: "x", detail: "gone" });
  const serverError = new ApiError({ status: 500, title: "x", detail: "boom" });

  it("polls a failed rollup with an open replay", () => {
    const event = { ...eventDetailSample, ...withStatuses("dead_letter", "pending") };
    expect(event.delivery_summary.overall_status).toBe("failed");
    expect(hasOpenDeliveries(event)).toBe(true);
    expect(shouldPoll(event, null, true)).toBe(true);
  });

  it.each(["pending", "processing", "retry_scheduled"])(
    "polls while a delivery is %s",
    (status) => {
      expect(shouldPoll(withStatuses("succeeded", status), null, true)).toBe(true);
    },
  );

  it("stops when everything is terminal or there are no deliveries", () => {
    expect(shouldPoll(withStatuses("succeeded", "dead_letter", "cancelled"), null, true)).toBe(
      false,
    );
    expect(shouldPoll(withStatuses(), null, true)).toBe(false);
  });

  it("stops with Live off, without data and on a 404", () => {
    const open = withStatuses("pending");
    expect(shouldPoll(open, null, false)).toBe(false);
    expect(shouldPoll(undefined, null, true)).toBe(false);
    expect(shouldPoll(open, notFound, true)).toBe(false);
  });

  it("keeps polling through other errors", () => {
    expect(shouldPoll(withStatuses("pending"), serverError, true)).toBe(true);
  });
});

describe("replay options", () => {
  const dest = (id: string, name: string, status: "active" | "disabled") => ({ id, name, status });
  const destinations = [
    dest("d-wh", "warehouse-hook", "disabled"),
    dest("d-slack", "slack-alerts", "active"),
    dest("d-crm", "crm-sync", "active"),
    dest("d-bill", "billing-api", "active"),
  ];

  it("orders linked first, then by name, and only active ones are selectable", () => {
    const options = buildReplayOptions(destinations, new Set(["d-crm", "d-bill"]));
    expect(options.map((o) => o.name)).toEqual([
      "billing-api",
      "crm-sync",
      "slack-alerts",
      "warehouse-hook",
    ]);
    expect(options.map((o) => o.linked)).toEqual([true, true, false, false]);
    expect(options.map((o) => o.selectable)).toEqual([true, true, true, false]);
  });

  it("sorts linked disabled destinations in the linked group", () => {
    const options = buildReplayOptions(destinations, new Set(["d-wh"]));
    expect(options[0]).toMatchObject({ name: "warehouse-hook", linked: true, selectable: false });
  });

  const options = buildReplayOptions(destinations, new Set(["d-crm", "d-bill"]));
  const dead = (destination_id: string) => ({ status: "dead_letter" as const, destination_id });

  it("preselects the latest dead letter's destination when it is selectable", () => {
    expect(preselect(options, [dead("d-slack"), dead("d-crm")])).toBe("d-crm");
  });

  it("falls back to the first active linked destination", () => {
    expect(preselect(options, [dead("d-wh")])).toBe("d-bill");
    expect(preselect(options, [{ status: "succeeded" as const, destination_id: "d-crm" }])).toBe(
      "d-bill",
    );
    expect(preselect(options, [])).toBe("d-bill");
  });

  it("preselects nothing without an active linked destination", () => {
    expect(preselect(buildReplayOptions(destinations, new Set()), [])).toBeNull();
  });

  it("preselects a given destination only when it is active, without a fallback", () => {
    expect(preselectDestination(options, "d-crm")).toBe("d-crm");
    expect(preselectDestination(options, "d-wh")).toBeNull();
    expect(preselectDestination(options, "d-missing")).toBeNull();
  });

  it("preselects nothing when every destination is disabled", () => {
    const disabled = buildReplayOptions(
      [dest("a", "a", "disabled"), dest("b", "b", "disabled")],
      new Set(["a"]),
    );
    expect(preselect(disabled, [dead("a")])).toBeNull();
  });
});
