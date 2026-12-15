import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/render";
import { StatusBadge } from "./StatusBadge";

const badge = (label: string) => screen.getByText(label);

describe("StatusBadge", () => {
  it("renders the label with the tone and the strong tint", () => {
    renderWithProviders(<StatusBadge kind="delivery" value="dead_letter" />);
    expect(badge("Dead letter")).toHaveClass(
      "text-banner-danger-fg",
      "bg-status-dead/20",
      "text-badge",
    );
    expect(badge("Dead letter")).not.toHaveClass("bg-status-dead/11");
    expect(badge("Dead letter").querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("renders the derived paused status", () => {
    renderWithProviders(<StatusBadge kind="delivery" value="paused" />);
    expect(badge("Paused — destination disabled")).toHaveClass("text-status-paused");
  });

  it("shows the raw value for an unknown status", () => {
    renderWithProviders(<StatusBadge kind="attempt" value="weird_state" />);
    expect(badge("weird_state")).toHaveClass("text-status-pending");
  });

  it("pulses live statuses only", () => {
    renderWithProviders(
      <>
        <StatusBadge kind="delivery" value="processing" />
        <StatusBadge kind="delivery" value="pending" />
      </>,
    );
    expect(badge("Processing").querySelector("svg")).toHaveClass("motion-safe:animate-wo-pulse");
    expect(badge("Pending").querySelector("svg")).not.toHaveClass("motion-safe:animate-wo-pulse");
  });
});
