import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { SegmentedControl } from "./SegmentedControl";

const options = ["1h", "24h", "7d"].map((value) => ({ value, label: value }));

function setup() {
  const onValueChange = vi.fn();
  renderWithProviders(
    <SegmentedControl
      aria-label="Window"
      value="24h"
      options={options}
      onValueChange={onValueChange}
    />,
  );
  return { onValueChange, user: userEvent.setup() };
}

describe("SegmentedControl", () => {
  it("is a named group operated with the arrow keys", async () => {
    const { onValueChange, user } = setup();
    expect(screen.getByRole("radiogroup", { name: "Window" })).toBeInTheDocument();

    await user.tab();
    expect(screen.getByRole("radio", { name: "24h" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "7d" })).toHaveFocus();
    await user.keyboard(" ");
    expect(onValueChange).toHaveBeenCalledWith("7d");
  });

  it("does not clear the selection", async () => {
    const { onValueChange, user } = setup();
    await user.click(screen.getByRole("radio", { name: "24h" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
