import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { renderWithProviders } from "@/test/render";
import { seedSession } from "@/test/session";
import { WriteButton, WriteSwitch } from "./write-access";

const REASON = "Read-only access: this action is disabled";

describe("in an admin session", () => {
  it("renders exactly a Button and a Switch", () => {
    seedSession();
    const plain = renderWithProviders(
      <>
        <Button variant="outline" size="sm">
          Save
        </Button>
        <Switch checked aria-label="Enabled" />
      </>,
    );
    const expected = plain.container.innerHTML;
    plain.unmount();
    const wrapped = renderWithProviders(
      <>
        <WriteButton variant="outline" size="sm">
          Save
        </WriteButton>
        <WriteSwitch checked aria-label="Enabled" />
      </>,
    );
    expect(wrapped.container.innerHTML).toBe(expected);
  });
});

describe("in a read-only session", () => {
  it("keeps a button focusable, inert and explained", async () => {
    seedSession({ access: "read_only" });
    const onClick = vi.fn();
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <form onSubmit={onSubmit}>
        <WriteButton type="submit" disabled onClick={onClick}>
          Save
        </WriteButton>
      </form>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription(REASON);
    await user.tab();
    expect(button).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(REASON);
    await user.keyboard("{Enter} ");
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("keeps a switch showing its state", async () => {
    seedSession({ access: "read_only" });
    const onCheckedChange = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <WriteSwitch checked onCheckedChange={onCheckedChange} aria-label="Enabled" />,
    );
    const toggle = screen.getByRole("switch", { name: "Enabled" });
    await user.tab();
    expect(toggle).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(REASON);
    await user.keyboard("{Enter} ");
    await user.click(toggle);
    expect(toggle).toBeChecked();
    // What the styles read.
    expect(toggle).toHaveAttribute("data-state", "checked");
    expect(toggle).toHaveAttribute("aria-disabled", "true");
    expect(toggle).toHaveAccessibleDescription(REASON);
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});
