import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { Banner } from "./Banner";
import { Countdown } from "./Countdown";
import { Timestamp } from "./Timestamp";

const NOW = Date.parse("2026-12-10T14:10:00Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Timestamp", () => {
  it("shows relative text and a UTC tooltip on focus", () => {
    const value = "2026-12-10T14:08:00Z";
    renderWithProviders(<Timestamp value={value} />);
    const time = screen.getByText("2m ago");
    expect(time).toHaveAttribute("datetime", value);

    act(() => time.focus());
    expect(screen.getByRole("tooltip")).toHaveTextContent("2026-12-10 14:08:00 UTC");
  });

  it("refreshes over time and renders a placeholder for null", () => {
    renderWithProviders(
      <>
        <Timestamp value="2026-12-10T14:08:00Z" />
        <Timestamp value={null} />
      </>,
    );
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText("3m ago")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});

describe("Timestamp clock display", () => {
  it("shows the UTC clock time with the full date in the tooltip", () => {
    renderWithProviders(<Timestamp value="2026-12-10T14:10:00.500000Z" display="clock" />);
    const time = screen.getByText("14:10:00.500");
    expect(time).toHaveClass("font-mono");

    act(() => time.focus());
    expect(screen.getByRole("tooltip")).toHaveTextContent("2026-12-10 14:10:00 UTC");
  });
});

describe("Countdown", () => {
  it("stays silent inside a live region", () => {
    renderWithProviders(
      <Banner variant="warning">
        <Countdown target="2026-12-10T14:11:00Z" />
      </Banner>,
    );
    expect(screen.getByRole("status")).toContainElement(screen.getByRole("timer"));
    expect(screen.getByRole("timer")).toHaveAttribute("aria-live", "off");
  });

  it("counts down to due", () => {
    renderWithProviders(<Countdown target="2026-12-10T14:10:02Z" prefix="retry in" />);
    expect(screen.getByRole("timer")).toHaveTextContent("retry in 2s");
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole("timer")).toHaveTextContent(/^due$/);
  });

  it("drives many instances with one interval", () => {
    const { unmount } = renderWithProviders(
      <>
        <Countdown target="2026-12-10T14:11:00Z" />
        <Countdown target="2026-12-10T14:12:00Z" />
        <Countdown target="2026-12-10T14:13:00Z" />
      </>,
    );
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
