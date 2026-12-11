import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface MetaGridProps {
  items: { label: string; value: ReactNode }[];
  columns?: number;
  className?: string;
}

export function MetaGrid({ items, columns = 4, className }: MetaGridProps) {
  // Blank cells complete the last row, so the border colour doesn't show through.
  const fillers = (columns - (items.length % columns)) % columns;

  return (
    <dl
      className={cn(
        "grid gap-px overflow-hidden rounded-lg border border-border bg-border",
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {items.map((item) => (
        <div key={item.label} className="bg-surface px-3.5 py-2">
          <dt className="text-label tracking-wider text-fg-muted uppercase">{item.label}</dt>
          <dd className="mt-0.5 break-words">{item.value}</dd>
        </div>
      ))}
      {Array.from({ length: fillers }, (_, index) => (
        <div key={index} aria-hidden="true" className="bg-surface" />
      ))}
    </dl>
  );
}
