import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CopyButton } from "./CopyButton";

describe("CopyButton", () => {
  it("reports a copy that worked and one that failed", async () => {
    const user = userEvent.setup();
    const onResult = vi.fn();
    render(<CopyButton value="abc" label="Copy it" onResult={onResult} />);
    const button = screen.getByRole("button", { name: "Copy it" });

    await user.click(button);
    expect(await navigator.clipboard.readText()).toBe("abc");
    expect(onResult).toHaveBeenLastCalledWith("copied");

    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("insecure origin"));
    await user.click(button);
    expect(onResult).toHaveBeenLastCalledWith("failed");
  });
});
