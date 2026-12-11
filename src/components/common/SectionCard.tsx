import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionCardProps {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function SectionCard({ title, actions, children, className }: SectionCardProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className={cn("overflow-hidden rounded-lg border border-border bg-surface", className)}
    >
      <header className="flex items-center justify-between gap-3 border-b border-border bg-surface-raised px-3.5 py-2">
        <h2 id={titleId} className="font-semibold">
          {title}
        </h2>
        {actions}
      </header>
      <div className="px-3.5 py-3">{children}</div>
    </section>
  );
}
