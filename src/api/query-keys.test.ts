import { describe, expect, it } from "vitest";
import { queryKeys } from "./query-keys";

function startsWith(key: readonly unknown[], prefix: readonly unknown[]) {
  return prefix.every((part, i) => JSON.stringify(key[i]) === JSON.stringify(part));
}

describe("queryKeys", () => {
  it("nests details and lists under the resource prefix", () => {
    expect(startsWith(queryKeys.projects.list({ all: true }), queryKeys.projects.all)).toBe(true);
    expect(startsWith(queryKeys.projects.detail("p1"), queryKeys.projects.all)).toBe(true);
    expect(startsWith(queryKeys.projects.endpoints("p1"), queryKeys.projects.detail("p1"))).toBe(
      true,
    );
    expect(
      startsWith(queryKeys.endpoints.destinations("e1"), queryKeys.endpoints.detail("e1")),
    ).toBe(true);
    expect(startsWith(queryKeys.events.deliveries("e1"), queryKeys.events.detail("e1"))).toBe(true);
    expect(startsWith(queryKeys.events.head({}), queryKeys.events.lists())).toBe(true);
    expect(startsWith(queryKeys.events.latest({}), queryKeys.events.lists())).toBe(true);
    expect(queryKeys.events.latest({})).not.toEqual(queryKeys.events.head({}));
    expect(startsWith(queryKeys.deliveries.attempts("d1"), queryKeys.deliveries.all)).toBe(true);
    expect(startsWith(queryKeys.deliveries.head({}), queryKeys.deliveries.lists())).toBe(true);
    expect(startsWith(queryKeys.deliveries.latest({}), queryKeys.deliveries.lists())).toBe(true);
    expect(queryKeys.deliveries.latest({})).not.toEqual(queryKeys.deliveries.head({}));
    expect(startsWith(queryKeys.stats.overview({}), queryKeys.stats.all)).toBe(true);
  });

  it("separates different params and ids", () => {
    expect(queryKeys.events.list({ a: 1 })).not.toEqual(queryKeys.events.list({ a: 2 }));
    expect(queryKeys.health("http://a")).not.toEqual(queryKeys.health("http://b"));
  });
});
