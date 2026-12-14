import { describe, expect, it } from "vitest";
import {
  isBucketAllowed,
  MAX_BUCKETS,
  maxBuckets,
  parseFilters,
  serialiseFilters,
  STATS_BUCKETS,
  STATS_WINDOWS,
  toApiFilter,
  withWindow,
  type DashboardFilters,
} from "./filters";

const ENDPOINT = "7a2e9d14-0b5c-4f3a-9e61-4c8d1a7f2b90";
const DESTINATION = "b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570";
const parse = (query: string) => parseFilters(new URLSearchParams(query));

describe("dashboard filters", () => {
  it("defaults to 24h by hour with no filter, and leaves defaults out of the URL", () => {
    expect(parse("")).toEqual({ window: "24h", bucket: "hour" });
    expect(serialiseFilters({ window: "24h", bucket: "hour" }).toString()).toBe("");
  });

  it.each<DashboardFilters>([
    { window: "7d", bucket: "day", target: { kind: "destination", id: DESTINATION } },
    { window: "1h", bucket: "hour", target: { kind: "endpoint", id: ENDPOINT } },
    { window: "24h", bucket: "day" },
  ])("round-trips %o", (filters) => {
    expect(parseFilters(serialiseFilters(filters))).toEqual(filters);
  });

  it("drops invalid values", () => {
    expect(parse("window=30d&bucket=minute&endpoint_id=abc")).toEqual({
      window: "24h",
      bucket: "hour",
    });
    expect(parse("window=1h&bucket=day")).toEqual({ window: "1h", bucket: "hour" });
  });

  it("keeps the endpoint when both ids are present", () => {
    const filters = parse(`destination_id=${DESTINATION}&endpoint_id=${ENDPOINT}`);
    expect(filters.target).toEqual({ kind: "endpoint", id: ENDPOINT });
    expect(toApiFilter(filters.target)).toEqual({ endpoint_id: ENDPOINT });
    expect(serialiseFilters(filters).has("destination_id")).toBe(false);
  });

  it("keeps unrelated parameters", () => {
    const base = new URLSearchParams(`delivery=x&window=7d`);
    expect(serialiseFilters({ window: "24h", bucket: "hour" }, base).toString()).toBe("delivery=x");
  });

  it("switches to hour when the window no longer allows the bucket", () => {
    expect(withWindow({ window: "7d", bucket: "day" }, "1h")).toEqual({
      window: "1h",
      bucket: "hour",
    });
    expect(withWindow({ window: "7d", bucket: "day" }, "24h").bucket).toBe("day");
  });

  it("never offers more buckets than the API accepts", () => {
    for (const window of STATS_WINDOWS) {
      for (const bucket of STATS_BUCKETS) {
        if (isBucketAllowed(window, bucket)) {
          expect(maxBuckets(window, bucket)).toBeLessThanOrEqual(MAX_BUCKETS);
        }
      }
    }
    expect(maxBuckets("7d", "hour")).toBe(169);
  });
});
