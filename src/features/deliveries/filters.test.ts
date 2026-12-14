import { describe, expect, it } from "vitest";
import { DELIVERY_STATUSES } from "@/lib/status";
import {
  clearFilters,
  hasActiveFilters,
  parseFilters,
  serialiseFilters,
  toApiQuery,
  type DeliveriesFilters,
} from "./filters";

const D = "b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570";
const E = "a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63";
const parse = (search: string) => parseFilters(new URLSearchParams(search));

describe("deliveries filters", () => {
  it.each<DeliveriesFilters>([
    ...DELIVERY_STATUSES.map((status) => ({ status })),
    { destinationId: D },
    { eventId: E },
    { status: "dead_letter", destinationId: D, eventId: E },
    {},
  ])("round trips %o", (filters) => {
    expect(parse(serialiseFilters(filters).toString())).toEqual(filters);
  });

  it("drops invalid values", () => {
    const filters = parse("status=paused&destination_id=1&event_id=abc");
    expect(filters).toEqual({});
    expect(toApiQuery(filters)).toEqual({});
  });

  it("keeps the open delivery", () => {
    const base = new URLSearchParams("delivery=x&status=pending");
    expect(serialiseFilters({ eventId: E }, base).toString()).toBe(`delivery=x&event_id=${E}`);
  });

  it("clears the filters but keeps the status tab", () => {
    const base = new URLSearchParams(`status=dead_letter&destination_id=${D}&event_id=${E}`);
    expect(clearFilters(base).toString()).toBe("status=dead_letter");
  });

  it("does not count the status as an active filter", () => {
    expect(hasActiveFilters({ status: "pending" })).toBe(false);
    expect(hasActiveFilters({ destinationId: D })).toBe(true);
    expect(hasActiveFilters({ eventId: E })).toBe(true);
  });

  it("builds the API query", () => {
    expect(toApiQuery({ status: "pending", destinationId: D, eventId: E })).toEqual({
      status: "pending",
      destination_id: D,
      event_id: E,
    });
  });
});
