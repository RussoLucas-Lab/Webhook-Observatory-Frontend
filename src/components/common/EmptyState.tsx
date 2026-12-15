import type { ReactNode } from "react";
import { Inbox, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  /** A whole screen: the title is its level 1 heading. Blocks, cards and the sheet leave it off. */
  heading?: boolean;
  className?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  heading = false,
  className,
}: EmptyStateProps) {
  const Title = heading ? "h1" : "p";
  return (
    <div className={cn("flex flex-col items-center gap-2 px-4 py-10 text-center", className)}>
      <Icon aria-hidden="true" className="size-6 text-fg-faint" />
      <Title className="font-semibold">{title}</Title>
      {description ? <div className="max-w-md text-fg-muted">{description}</div> : null}
      {action}
    </div>
  );
}
