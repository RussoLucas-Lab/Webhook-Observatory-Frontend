import { describe, expect, it, vi } from "vitest";
import {
  EMPTY_VALUE,
  formatBytes,
  formatCount,
  formatCountdown,
  formatDuration,
  formatPercent,
  formatRelative,
  formatUtc,
  formatUtcDay,
  formatUtcHour,
  formatUtcTime,
  httpStatusClass,
  shortId,
} from "./format";

const NOW = Date.parse("2026-12-10T14:10:00Z");
const at = (secondsFromNow: number) => new Date(NOW + secondsFromNow * 1000).toISOString();

describe("invalid input", () => {
  it("renders the placeholder instead of throwing", () => {
    for (const value of [null, undefined, NaN, -1, Infinity]) {
      expect(formatBytes(value)).toBe(EMPTY_VALUE);
      expect(formatDuration(value)).toBe(EMPTY_VALUE);
    }
    for (const value of [null, undefined, "", "not-a-date"]) {
      expect(formatRelative(value, NOW)).toBe(EMPTY_VALUE);
      expect(formatUtc(value)).toBe(EMPTY_VALUE);
      expect(formatCountdown(value, NOW)).toBe(EMPTY_VALUE);
    }
    expect(shortId(null)).toBe(EMPTY_VALUE);
  });
});

describe("formatBytes", () => {
  it.each([
    [0, "0 B"],
    [112, "112 B"],
    [1023, "1023 B"],
    [1024, "1.0 KB"],
    [2458, "2.4 KB"],
    [1048575, "1.0 MB"],
    [1048576, "1.0 MB"],
    [1073741824, "1.0 GB"],
  ])("%d → %s", (input, output) => {
    expect(formatBytes(input)).toBe(output);
  });
});

describe("formatDuration", () => {
  it.each([
    [842, "842 ms"],
    [999, "999 ms"],
    [1000, "1.0 s"],
    [1234, "1.2 s"],
    [59999, "59s"],
    [60000, "1m 00s"],
    [125000, "2m 05s"],
    [3599000, "59m 59s"],
    [3720000, "1h 02m"],
  ])("%d → %s", (input, output) => {
    expect(formatDuration(input)).toBe(output);
  });
});

describe("formatRelative", () => {
  it.each([
    [-3, "just now"],
    [-5, "5s ago"],
    [-42, "42s ago"],
    [-59, "59s ago"],
    [-60, "1m ago"],
    [-120, "2m ago"],
    [-3599, "59m ago"],
    [-10800, "3h ago"],
    [-432000, "5d ago"],
    [18, "in 18s"],
    [120, "in 2m"],
    [7200, "in 2h"],
    [172800, "in 2d"],
  ])("%d s → %s", (offset, output) => {
    expect(formatRelative(at(offset), NOW)).toBe(output);
  });
});

describe("formatUtc", () => {
  it("is independent of the runtime time zone", () => {
    expect(formatUtc("2026-12-10T14:05:11.384120Z")).toBe("2026-12-10 14:05:11 UTC");
    expect(formatUtc("2026-12-10T23:30:00-03:00")).toBe("2026-12-11 02:30:00 UTC");
  });
});

describe("formatUtcTime", () => {
  it("returns the UTC time of day with milliseconds, dropping extra digits", () => {
    expect(formatUtcTime("2026-12-10T14:10:00.500123Z")).toBe("14:10:00.500");
    expect(formatUtcTime("2026-12-10T23:30:00-03:00")).toBe("02:30:00.000");
  });

  it.each([null, undefined, "", "not a date"])("renders a placeholder for %j", (value) => {
    expect(formatUtcTime(value)).toBe(EMPTY_VALUE);
  });
});

describe("formatCountdown", () => {
  it.each([
    [0.2, "1s"],
    [18, "18s"],
    [65, "1m 05s"],
    [899, "14m 59s"],
    [3720, "1h 02m"],
    [0, "due"],
    [-30, "due"],
  ])("%d s → %s", (offset, output) => {
    expect(formatCountdown(at(offset), NOW)).toBe(output);
  });
});

describe("shortId", () => {
  it("keeps the first 8 characters", () => {
    expect(shortId("1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31")).toBe("1c8f4b2e");
  });
});

describe("httpStatusClass", () => {
  it.each([
    [101, "1xx"],
    [200, "2xx"],
    [302, "3xx"],
    [429, "4xx"],
    [503, "5xx"],
    [null, "none"],
    [42, "none"],
    [600, "none"],
  ])("%s → %s", (code, output) => {
    expect(httpStatusClass(code)).toBe(output);
  });
});

describe("formatCount", () => {
  it("groups thousands with commas", () => {
    expect([0, 128, 12840].map(formatCount)).toEqual(["0", "128", "12,840"]);
    for (const value of [null, undefined, NaN, -1, Infinity]) {
      expect(formatCount(value)).toBe(EMPTY_VALUE);
    }
  });
});

describe("formatPercent", () => {
  it("never rounds to a false extreme", () => {
    expect([0.9609, 0.9999, 0.0002, 1, 0].map(formatPercent)).toEqual([
      "96.1%",
      "99.9%",
      "0.1%",
      "100%",
      "0%",
    ]);
    for (const value of [null, undefined, NaN, -0.1, 1.1, Infinity]) {
      expect(formatPercent(value)).toBe(EMPTY_VALUE);
    }
  });
});

describe("UTC bucket labels", () => {
  it("ignores the runtime time zone", () => {
    vi.stubEnv("TZ", "Europe/Athens");
    expect(formatUtcHour("2026-12-09T23:00:00Z")).toBe("23:00");
    expect(formatUtcDay("2026-12-09T23:00:00Z")).toBe("Dec 09");
    vi.unstubAllEnvs();
  });

  it("renders the placeholder for bad input", () => {
    for (const value of [null, undefined, "", "nope"]) {
      expect(formatUtcHour(value)).toBe(EMPTY_VALUE);
      expect(formatUtcDay(value)).toBe(EMPTY_VALUE);
    }
  });
});
