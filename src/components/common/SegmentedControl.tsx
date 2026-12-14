import { useId } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

interface SegmentedControlProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  /** `reason` says why an option is disabled. */
  options: readonly { value: T; label: string; disabled?: boolean; reason?: string }[];
  "aria-label": string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  value,
  onValueChange,
  options,
  "aria-label": ariaLabel,
  className,
}: SegmentedControlProps<T>) {
  const reasonId = useId();
  const reasons = options.filter((o) => o.disabled && o.reason).map((o) => o.reason);

  const group = (
    <ToggleGroup
      type="single"
      size="sm"
      spacing={0.5}
      value={value}
      // Radix reports "" when the active item is pressed again; keep the selection.
      onValueChange={(next) => {
        if (next) onValueChange(next as T);
      }}
      aria-label={ariaLabel}
      aria-describedby={reasons.length > 0 ? reasonId : undefined}
      className={cn("rounded-md border border-border-control p-0.5", className)}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          title={option.disabled ? option.reason : undefined}
          // Pointer events stay on so a disabled option can show its reason.
          className="h-6 rounded-xs text-ui text-fg-muted disabled:pointer-events-auto disabled:cursor-not-allowed disabled:hover:bg-transparent data-[state=on]:bg-surface-selected data-[state=on]:text-fg"
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );

  return (
    <>
      {group}
      {reasons.length > 0 ? (
        <span id={reasonId} className="sr-only">
          {reasons.join(" ")}
        </span>
      ) : null}
    </>
  );
}
