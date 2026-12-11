import { describe, expect, it } from "vitest";
import {
  clearFilters,
  hasActiveFilters,
  parseFilters,
  rangeChipValue,
  serialiseFilters,
  toApiQuery,
  withProject,
  type EventsFilters,
} from "./filters";

const P = "1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31";
const E = "7a2e9d14-0b5c-4f3a-9e61-4c8d1a7f2b90";
const parse = (search: string) => parseFilters(new URLSearchParams(search));

describe("events filters", () => {
  it.each<EventsFilters>([
    { projectId: P, deliveryStatus: "failed", range: "24h" },
    { endpointId: E, externalEventId: "evt_1 a&b=c" },
    { from: "2026-12-10T00:00:00.000Z", to: "2026-12-11T00:00:00.000Z" },
    {},
  ])("round trips %o", (filters) => {
    expect(parseFilters(new URLSearchParams(serialiseFilters(filters).toString()))).toEqual(
      filters,
    );
  });

  it("drops invalid values", () => {
    const filters = parse(
      `endpoint_id=nope&project_id=1&delivery_status=broken&range=2d&from=2026-12-10T10:00:00&to=x&external_event_id=%20%20`,
    );
    expect(filters).toEqual({});
    expect(hasActiveFilters(filters)).toBe(false);
    expect(parse(`external_event_id=${"a".repeat(256)}`)).toEqual({});
  });

  it("normalises offsets to Z", () => {
    const filters = parse("from=2026-12-10T12:00:00%2B02:00");
    expect(filters.from).toBe("2026-12-10T10:00:00.000Z");
    expect(serialiseFilters(filters).get("from")).toBe("2026-12-10T10:00:00.000Z");
  });

  it("prefers range over explicit bounds", () => {
    expect(parse("range=1h&from=2026-12-10T00:00:00Z")).toEqual({ range: "1h" });
  });

  it("keeps unrelated params", () => {
    const base = new URLSearchParams("tab=x&delivery_status=failed");
    expect(serialiseFilters({ range: "7d" }, base).toString()).toBe("tab=x&range=7d");
    expect(clearFilters(base).toString()).toBe("tab=x");
  });

  it("builds the API query with a fixed clock", () => {
    const now = Date.parse("2026-12-11T15:00:00Z");
    expect(toApiQuery({ range: "24h", projectId: P }, now)).toEqual({
      project_id: P,
      from: "2026-12-10T15:00:00.000Z",
    });
    const bounds = { from: "2026-12-10T00:00:00.000Z", to: "2026-12-11T00:00:00.000Z" };
    expect(toApiQuery(bounds, now)).toEqual(bounds);
  });

  it("labels the range chip", () => {
    expect(rangeChipValue({ range: "24h" })).toBe("last 24h");
    expect(rangeChipValue({ from: "2026-12-10T00:00:00.000Z" })).toBe(
      "2026-12-10 00:00:00 UTC → …",
    );
    expect(rangeChipValue({})).toBeNull();
  });
});

describe("withProject", () => {
  const endpoints = new Map([[E, { projectId: P }]]);

  it("drops an endpoint of another project only", () => {
    expect(withProject({ endpointId: E }, P, endpoints)).toEqual({ endpointId: E, projectId: P });
    expect(withProject({ endpointId: E }, E, endpoints)).toEqual({ projectId: E });
    expect(withProject({ endpointId: P }, E, endpoints)).toEqual({ endpointId: P, projectId: E });
  });
});
