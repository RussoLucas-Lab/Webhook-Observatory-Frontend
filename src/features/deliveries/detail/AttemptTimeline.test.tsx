import { render as renderTree, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/errors";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  abandonedAttempt,
  emptyExcerptAttempt,
  htmlExcerptAttempt,
  inProgressAttempt,
  permanentErrorAttempt,
  sampleAttempts,
  successAttempt,
} from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { AttemptTimeline } from "./AttemptTimeline";

type Props = Parameters<typeof AttemptTimeline>[0];

const timeline = (props: Partial<Props> = {}) => (
  <AttemptTimeline
    attempts={sampleAttempts}
    error={null}
    onRetry={() => {}}
    deliveryStatus="dead_letter"
    {...props}
  />
);
const render = (props: Partial<Props> = {}) => renderWithProviders(timeline(props));
const items = () => screen.getAllByRole("listitem");

describe("AttemptTimeline", () => {
  it("renders the §12 attempts in order", () => {
    render();
    const [first, second, third] = items().map((item) => within(item));
    expect(items()).toHaveLength(3);

    expect(first!.getByText("Retryable error")).toBeInTheDocument();
    expect(first!.getByText("500")).toBeInTheDocument();
    expect(first!.getByText("118 ms")).toBeInTheDocument();
    expect(first!.getByText("http_500")).toBeInTheDocument();
    expect(first!.getByText("14:10:00.500")).toBeInTheDocument();
    expect(first!.getByText("14:10:00.620")).toBeInTheDocument();

    expect(second!.getByText("10.0 s")).toBeInTheDocument();
    expect(second!.getByText("timeout")).toBeInTheDocument();
    expect(second!.getByText("Request timed out.")).toBeInTheDocument();

    expect(third!.getByText("Abandoned")).toBeInTheDocument();
    expect(third!.getByText("lease_expired")).toBeInTheDocument();
    expect(third!.getByText(/lease expired\. The request may or may not/)).toBeInTheDocument();
    expect(third!.getByText(abandonedAttempt.error_message!)).toBeInTheDocument();
  });

  it("shows no error fields for a success", () => {
    render({ attempts: [successAttempt] });
    const item = within(items()[0]!);
    expect(item.getByText("Success")).toBeInTheDocument();
    expect(item.getByText("200")).toBeInTheDocument();
    expect(item.queryByText(/^http_/)).not.toBeInTheDocument();
  });

  it("renders a permanent error and an unknown code", () => {
    render({
      attempts: [permanentErrorAttempt, { ...htmlExcerptAttempt, error_code: "quantum_flux" }],
    });
    expect(screen.getByText("Permanent error")).toBeInTheDocument();
    expect(screen.getByText("http_404")).toBeInTheDocument();
    expect(screen.getByText("quantum_flux")).toBeInTheDocument();
  });

  it("leaves end time and duration empty while running", () => {
    render({ attempts: [inProgressAttempt] });
    const item = within(items()[0]!);
    expect(item.getByText("In progress")).toBeInTheDocument();
    // HTTP status, duration and end time.
    expect(item.getAllByText("—")).toHaveLength(3);
  });

  it("keeps a collapsed excerpt collapsed when new data arrives", async () => {
    const user = userEvent.setup();
    // `render` again in the same tree, so the component keeps its state.
    const tree = (props: Partial<Props>) => <TooltipProvider>{timeline(props)}</TooltipProvider>;
    const { rerender } = renderTree(tree({ attempts: [sampleAttempts[0]!] }));
    const toggle = screen.getByRole("button", { name: /Response excerpt.*attempt 1/ });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText('{"error":"database is locked"}')).toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    rerender(tree({ attempts: [{ ...sampleAttempts[0]!, duration_ms: 119 }] }));
    expect(screen.queryByText('{"error":"database is locked"}')).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Response excerpt/ })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("shows an HTML excerpt as text", () => {
    render({ attempts: [htmlExcerptAttempt] });
    expect(screen.getByText("<h1>503</h1>")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("distinguishes an empty response from no response", () => {
    render({ attempts: [emptyExcerptAttempt, { ...sampleAttempts[1]!, attempt_number: 2 }] });
    expect(within(items()[0]!).getByText("Empty response body")).toBeInTheDocument();
    expect(within(items()[1]!).queryByRole("button")).not.toBeInTheDocument();
  });

  it.each([
    ["pending", "No attempts yet"],
    ["cancelled", "Cancelled before the first attempt"],
  ])("has an empty state for a %s delivery", (deliveryStatus, text) => {
    render({ attempts: [], deliveryStatus });
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it("shows a skeleton while loading", () => {
    render({ attempts: undefined });
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
  });

  it("shows the error with the request id, and retries", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const error = new ApiError({ status: 500, title: "x", detail: "Boom.", requestId: "req-3" });
    render({ attempts: undefined, error, onRetry });
    expect(screen.getByRole("alert")).toHaveTextContent("Boom.");
    expect(screen.getByRole("alert")).toHaveTextContent("req-3");
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
