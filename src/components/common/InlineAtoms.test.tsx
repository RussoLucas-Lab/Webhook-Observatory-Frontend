import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { inProgressSummary, recoveredSummary } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { DeliveryRatio } from "./DeliveryRatio";
import { ErrorCodeChip } from "./ErrorCodeChip";
import { HttpStatus } from "./HttpStatus";
import { RecoveredMarker } from "./RecoveredMarker";
import { RedactedValue } from "./RedactedValue";
import { ReplayTag } from "./ReplayTag";

describe("HttpStatus", () => {
  it.each([
    [200, "200", "text-status-succeeded"],
    [302, "302", "text-fg-secondary"],
    [429, "429", "text-status-retry"],
    [503, "503", "text-status-dead"],
    [null, "—", "text-fg-muted"],
  ])("%s", (code, text, colour) => {
    renderWithProviders(<HttpStatus code={code} />);
    expect(screen.getByText(text)).toHaveClass(colour, "font-mono");
  });
});

describe("inline atoms", () => {
  it("shows unknown error codes as they come", () => {
    renderWithProviders(<ErrorCodeChip code="quantum_flux" />);
    expect(screen.getByText("quantum_flux")).toHaveClass("font-mono");
  });

  it("styles redacted values and the replay tag", () => {
    renderWithProviders(
      <>
        <RedactedValue />
        <ReplayTag />
      </>,
    );
    expect(screen.getByText("[REDACTED]")).toHaveClass("italic", "text-fg-faint");
    expect(screen.getByText("replay")).toHaveClass("uppercase", "text-replay-fg");
  });
});

describe("delivery summary atoms", () => {
  it("shows the ratio and the recovered marker", () => {
    renderWithProviders(
      <>
        <DeliveryRatio summary={recoveredSummary} />
        <RecoveredMarker summary={recoveredSummary} />
      </>,
    );
    expect(screen.getByText("1/2")).toBeInTheDocument();
    expect(screen.getByText("replayed OK")).toBeInTheDocument();
  });

  it("renders no marker without recovery", () => {
    renderWithProviders(<RecoveredMarker summary={inProgressSummary} />);
    expect(screen.queryByText("replayed OK")).not.toBeInTheDocument();
  });
});
