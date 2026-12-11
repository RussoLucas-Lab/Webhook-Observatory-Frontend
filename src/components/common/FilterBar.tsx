import { Children, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface FilterBarProps {
  /** Add-filter trigger and presets. */
  leading?: ReactNode;
  /** The active filter chips. */
  children?: ReactNode;
  onClearAll: () => void;
}

export function FilterBar({ leading, children, onClearAll }: FilterBarProps) {
  const hasChips = Children.toArray(children).length > 0;

  return (
    <div role="group" aria-label="Filters" className="flex flex-wrap items-center gap-1.5">
      {leading}
      {children}
      {hasChips ? (
        <Button variant="ghost" size="xs" className="text-fg-muted" onClick={onClearAll}>
          Clear all
        </Button>
      ) : null}
    </div>
  );
}
