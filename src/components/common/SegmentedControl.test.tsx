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

describe("SegmentedControl with a disabled option", () => {
  function setupDisabled() {
    const onValueChange = vi.fn();
    renderWithProviders(
      <SegmentedControl
        aria-label="Bucket"
        value="hour"
        options={[
          { value: "hour", label: "Hour" },
          { value: "day", label: "Day", disabled: true, reason: "Day needs a longer window." },
        ]}
        onValueChange={onValueChange}
      />,
    );
    return { onValueChange, user: userEvent.setup() };
  }

  it("cannot be clicked, and gives its reason", async () => {
    const { onValueChange, user } = setupDisabled();
    const day = screen.getByRole("radio", { name: "Day" });

    await user.click(day);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(day).toBeDisabled();
    expect(day).toHaveAttribute("title", "Day needs a longer window.");
    expect(screen.getByRole("radiogroup", { name: "Bucket" })).toHaveAccessibleDescription(
      "Day needs a longer window.",
    );
  });

  it("is skipped by the arrow keys", async () => {
    const { user } = setupDisabled();
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Hour" })).toHaveFocus();
  });
});
