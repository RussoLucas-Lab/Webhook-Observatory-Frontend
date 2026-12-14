import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { statsTimeseries } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { toChartData } from "./chart-data";
import { DeliveriesChart } from "./DeliveriesChart";

const LABEL = "Deliveries per hour · UTC";

function setup(series = statsTimeseries) {
  return renderWithProviders(
    <DeliveriesChart
      data={toChartData(series)}
      bucket="hour"
      label={LABEL}
      width={800}
      height={220}
    />,
  );
}

const bars = (container: HTMLElement, series: string) => [
  ...container.querySelectorAll(`rect[data-series="${series}"]`),
];

describe("DeliveriesChart", () => {
  it("draws the non-zero segments of the sample, and a named chart", () => {
    const { container } = setup();
    expect(bars(container, "succeeded")).toHaveLength(2);
    expect(bars(container, "other")).toHaveLength(1);
    expect(bars(container, "retry_scheduled")).toHaveLength(1);
    expect(bars(container, "dead_letter")).toHaveLength(1);
    expect(screen.getByRole("application", { name: LABEL })).toBeInTheDocument();
    expect(container.querySelectorAll("[data-partial]")).toHaveLength(0);
  });

  it("fades only the partial buckets", () => {
    const { container } = setup({ ...statsTimeseries, from: "2026-12-10T12:30:00Z" });
    const opacity = bars(container, "succeeded").map((bar) => bar.getAttribute("fill-opacity"));
    expect(opacity).toEqual(["0.45", "1"]);
  });

  it("moves the tooltip with the arrow keys and announces it politely", async () => {
    setup();
    const user = userEvent.setup();
    const chart = screen.getByRole("application", { name: LABEL });

    act(() => chart.focus());
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Dec 10 12:00 UTC"));
    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Dec 10 13:00 UTC"));
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
  });
});
