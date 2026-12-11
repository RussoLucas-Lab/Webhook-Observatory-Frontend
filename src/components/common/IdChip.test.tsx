import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { IdChip } from "./IdChip";

const ID = "1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31";

describe("IdChip", () => {
  it("shows the short id and copies the full one", async () => {
    const user = userEvent.setup();
    renderWithProviders(<IdChip id={ID} />);
    expect(screen.getByText("1c8f4b2e")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy id 1c8f4b2e" }));
    expect(await navigator.clipboard.readText()).toBe(ID);
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
  });

  it("reports a failed copy", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("denied"));
    renderWithProviders(<IdChip id={ID} />);
    await user.click(screen.getByRole("button"));
    expect(screen.getByRole("status")).toHaveTextContent("Copy failed");
  });

  it("can hide the copy button", () => {
    renderWithProviders(<IdChip id={ID} copyable={false} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
