import { useEffect, useRef, useState, type Ref } from "react";
import { Check, Copy, X } from "lucide-react";
import { cn } from "@/lib/utils";

const FEEDBACK_MS = 1500;

interface CopyButtonProps {
  value: string;
  /** Names what gets copied, e.g. "Copy request id". */
  label: string;
  disabled?: boolean;
  className?: string;
  /** For a caller that has to say more than the icon, e.g. how to copy by hand. */
  onResult?: (result: "copied" | "failed") => void;
  ref?: Ref<HTMLButtonElement>;
}

export function CopyButton({ value, label, disabled, className, onResult, ref }: CopyButtonProps) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    let next: "copied" | "failed" = "copied";
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Insecure origin or permission denied.
      next = "failed";
    }
    setResult(next);
    onResult?.(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setResult(null), FEEDBACK_MS);
  }

  const Icon = result === "copied" ? Check : result === "failed" ? X : Copy;

  return (
    <span className="inline-flex">
      <button
        ref={ref}
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={() => void copy()}
        className={cn(
          "inline-flex min-h-6 min-w-6 cursor-pointer disabled:pointer-events-none disabled:opacity-50 items-center justify-center rounded-xs text-fg-faint outline-none hover:bg-surface-selected hover:text-fg focus-visible:ring-2 focus-visible:ring-ring",
          result === "copied" && "text-status-succeeded",
          result === "failed" && "text-status-dead",
          className,
        )}
      >
        <Icon aria-hidden="true" className="size-3" />
      </button>
      <span role="status" className="sr-only">
        {result === "copied" ? "Copied" : result === "failed" ? "Copy failed" : ""}
      </span>
    </span>
  );
}
