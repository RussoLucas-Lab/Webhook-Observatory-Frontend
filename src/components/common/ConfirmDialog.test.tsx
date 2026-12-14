import { useRef, useState } from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { ConfirmDialog } from "./ConfirmDialog";

interface HarnessProps {
  pending?: boolean;
  confirmDisabled?: boolean;
  onConfirm?: () => void;
  onOpenChange?: (open: boolean) => void;
}

function Harness({ pending, confirmDisabled, onConfirm = () => {}, onOpenChange }: HarnessProps) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={opener} type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          onOpenChange?.(next);
          setOpen(next);
        }}
        title="Remove it?"
        description="It can't be undone."
        confirmLabel="Remove"
        dismissLabel="Keep"
        pending={pending}
        confirmDisabled={confirmDisabled}
        onConfirm={onConfirm}
        onRestoreFocus={() => opener.current?.focus()}
      >
        <p>Extra content</p>
      </ConfirmDialog>
    </>
  );
}

async function openDialog(props: HarnessProps = {}) {
  const user = userEvent.setup();
  renderWithProviders(<Harness {...props} />);
  await user.click(screen.getByRole("button", { name: "Open" }));
  await screen.findByRole("alertdialog", { name: "Remove it?" });
  return user;
}

describe("ConfirmDialog", () => {
  it("focuses the dismiss button first and shows the content", async () => {
    await openDialog();
    expect(screen.getByRole("button", { name: "Keep" })).toHaveFocus();
    expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription("It can't be undone.");
    expect(screen.getByText("Extra content")).toBeInTheDocument();
  });

  it("calls confirm once and stays open", async () => {
    const onConfirm = vi.fn();
    const user = await openDialog({ onConfirm });
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("returns focus to the chosen element after dismissing", async () => {
    const user = await openDialog();
    await user.click(screen.getByRole("button", { name: "Keep" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Open" })).toHaveFocus());
  });

  it("can't be dismissed while pending", async () => {
    const onOpenChange = vi.fn();
    const user = await openDialog({ pending: true, onOpenChange });
    expect(screen.getByRole("button", { name: "Keep" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("can disable only the confirm button", async () => {
    await openDialog({ confirmDisabled: true });
    expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Keep" })).toBeEnabled();
  });
});
