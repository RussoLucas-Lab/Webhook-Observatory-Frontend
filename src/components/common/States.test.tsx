import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { Banner } from "./Banner";
import { ErrorState } from "./ErrorState";
import { NotFoundState } from "./NotFoundState";
import { SkeletonTable } from "./Skeletons";

describe("Banner", () => {
  it("is an alert only for danger", () => {
    renderWithProviders(
      <>
        <Banner variant="danger">Key rejected</Banner>
        <Banner variant="warning">Retrying</Banner>
      </>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Key rejected");
    expect(screen.getByRole("status")).toHaveTextContent("Retrying");
  });
});

describe("ErrorState", () => {
  it("copies the request id and retries", async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<ErrorState detail="Boom" requestId="req-123" onRetry={onRetry} />);
    expect(screen.getByText("req-123")).toHaveClass("font-mono");

    await user.click(screen.getByRole("button", { name: "Copy request id" }));
    expect(await navigator.clipboard.readText()).toBe("req-123");
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("NotFoundState", () => {
  it("explains retention", () => {
    renderWithProviders(<NotFoundState resource="event" id="a80f3c21" />);
    expect(screen.getByText("Event not found")).toBeInTheDocument();
    expect(screen.getByText(/removed by retention/)).toBeInTheDocument();
  });
});

describe("skeletons", () => {
  it("announce loading once", () => {
    renderWithProviders(<SkeletonTable rows={3} />);
    expect(screen.getAllByText("Loading")).toHaveLength(1);
  });
});
