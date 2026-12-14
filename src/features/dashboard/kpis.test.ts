import { describe, expect, it } from "vitest";
import { emptyStatsOverview, statsOverview } from "@/test/fixtures";
import { toKpis } from "./kpis";

const byId = (...args: Parameters<typeof toKpis>) =>
  Object.fromEntries(toKpis(...args).map((kpi) => [kpi.id, kpi]));

describe("toKpis", () => {
  it("maps the sample overview", () => {
    const kpis = byId(statsOverview);
    expect(toKpis(statsOverview).map((k) => k.value)).toEqual([
      "128",
      "96.1%",
      "9",
      "8",
      "51",
      "182 ms",
    ]);
    expect(kpis.events!.detail).toBeUndefined();
    expect(kpis.dead_letters!.tone).toBe("dead");
    expect(kpis.open!.detail).toBe("3 pend · 1 proc · 4 retry");
    expect(kpis.open!.detailText).toBe("3 pending, 1 processing, 4 retry scheduled");
    expect(kpis.retries!.detail).toBe("of 287 attempts · 17.8%");
    expect(kpis.latency!.detail).toBe("p95 941 ms · n=284");
  });

  it("shows missing values as such, never as zero", () => {
    const kpis = byId(emptyStatsOverview);
    expect(kpis.success_rate!.value).toBe("—");
    expect(kpis.latency!.value).toBe("—");
    expect(kpis.latency!.detail).toBe("p95 — · n=0");
    expect(kpis.retries!.detail).toBe("no attempts");
    expect(kpis.events!.value).toBe("0");
    expect(toKpis(emptyStatsOverview).some((k) => k.tone)).toBe(false);
  });

  it("says events were routed to the filtered destination", () => {
    const kpis = byId(statsOverview, { kind: "destination", id: "x" });
    expect(kpis.events!.detail).toBe("routed to it");
  });
});
