import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface FilterChipProps {
  label: string;
  value: ReactNode;
  /** Technical values (ids, timestamps) read better in monospace. */
  mono?: boolean;
  onRemove: () => void;
}

export function FilterChip({ label, value, mono = false, onRemove }: FilterChipProps) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border-strong bg-surface-nav py-0.5 pr-1 pl-2.5 text-xs">
      <span>{label}:</span>
      <span className={cn("font-medium", mono && "font-mono")}>{value}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label} filter`}
        className="inline-flex size-4 items-center justify-center rounded-full text-fg-muted outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X aria-hidden="true" className="size-3" />
      </button>
    </span>
  );
}
