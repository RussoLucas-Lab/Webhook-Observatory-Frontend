import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FilterBar } from "./FilterBar";
import { FilterChip } from "./FilterChip";
import { LoadMore } from "./LoadMore";

describe("FilterChip and FilterBar", () => {
  it("removes through a named button", async () => {
    const onRemove = vi.fn();
    render(<FilterChip label="status" value="failed" onRemove={onRemove} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove status filter" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("offers Clear all only with chips", async () => {
    const onClearAll = vi.fn();
    const { rerender } = render(<FilterBar onClearAll={onClearAll}>{[]}</FilterBar>);
    expect(screen.queryByRole("button", { name: "Clear all" })).not.toBeInTheDocument();
    rerender(
      <FilterBar onClearAll={onClearAll}>
        <FilterChip label="status" value="failed" onRemove={() => {}} />
      </FilterBar>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });
});

describe("LoadMore", () => {
  it("renders nothing without a next page", () => {
    const { container } = render(<LoadMore hasMore={false} onLoadMore={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("disables itself while loading", () => {
    render(<LoadMore hasMore loading onLoadMore={() => {}} />);
    const button = screen.getByRole("button", { name: "Loading…" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });

  it("shows the error and retries", async () => {
    const onLoadMore = vi.fn();
    render(<LoadMore hasMore error="Boom" onLoadMore={onLoadMore} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Boom");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });
});
