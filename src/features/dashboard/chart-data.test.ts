import { describe, expect, it } from "vitest";
import { statsTimeseries, timeseries } from "@/test/fixtures";
import { chartTicks, hasActivity, toChartData } from "./chart-data";

const series = (from: string, to: string, bucket: "hour" | "day" = "hour") =>
  toChartData(timeseries({ from, to, bucket }));
const partials = (data: ReturnType<typeof toChartData>) =>
  data.flatMap((d, i) => (d.partial ? [i] : []));

describe("toChartData", () => {
  it("maps the sample series", () => {
    const data = toChartData(statsTimeseries);
    expect(data[2]).toMatchObject({
      succeeded: 6,
      retry_scheduled: 2,
      dead_letter: 2,
      other: 2,
      total: 12,
      events: 6,
    });
    expect(data[1]).toMatchObject({ events: 0, total: 0, other: 0 });
    expect(partials(data)).toEqual([]);
    expect(hasActivity(data)).toBe(true);
  });

  it("marks only the cut buckets as partial", () => {
    const unaligned = series("2026-12-09T14:30:00Z", "2026-12-10T14:30:00Z");
    expect(unaligned).toHaveLength(25);
    expect(partials(unaligned)).toEqual([0, 24]);
    expect(partials(series("2026-12-10T14:30:00Z", "2026-12-10T18:00:00Z"))).toEqual([0]);
    const single = series("2026-12-10T14:10:00Z", "2026-12-10T14:50:00Z");
    expect(partials(single)).toEqual([0]);
    expect(single).toHaveLength(1);
    expect(partials(series("2026-12-03T14:30:00Z", "2026-12-10T14:30:00Z", "day"))).toEqual([0, 7]);
    expect(hasActivity(unaligned)).toBe(false);
  });
});

describe("chartTicks", () => {
  const labels = (data: ReturnType<typeof toChartData>, bucket: "hour" | "day" = "hour") =>
    chartTicks(data, bucket).map((t) => t.label);

  it("labels both ends of one hour", () => {
    expect(labels(series("2026-12-10T13:30:00Z", "2026-12-10T14:30:00Z"))).toEqual([
      "13:00 · partial",
      "14:00 · partial",
    ]);
  });

  it("marks every third hour over a day, away from the ends", () => {
    expect(labels(series("2026-12-09T14:30:00Z", "2026-12-10T14:30:00Z"))).toEqual([
      "14:00 · partial",
      "18:00",
      "21:00",
      "00:00",
      "03:00",
      "06:00",
      "09:00",
      "14:00 · partial",
    ]);
  });

  it("marks UTC midnights over a week of hours", () => {
    const week = series("2026-12-03T14:30:00Z", "2026-12-10T14:30:00Z");
    const ticks = chartTicks(week, "hour");
    expect(ticks.map((t) => t.label)).toEqual([
      "Dec 03 · partial",
      "Dec 05",
      "Dec 06",
      "Dec 07",
      "Dec 08",
      "Dec 09",
      "Dec 10 · partial",
    ]);
    expect(ticks.slice(1, -1).every((t) => t.start.endsWith("T00:00:00Z"))).toBe(true);
  });

  it("labels every day of daily buckets", () => {
    const days = series("2026-12-03T14:30:00Z", "2026-12-10T14:30:00Z", "day");
    expect(labels(days, "day")).toHaveLength(8);
  });
});
