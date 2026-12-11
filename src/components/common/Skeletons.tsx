import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** One "Loading" announcement; the blocks themselves are decorative. */
function Loading({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">Loading</span>
      <div aria-hidden="true" className="flex flex-col gap-2">
        {children}
      </div>
    </div>
  );
}

function Block({ className }: { className?: string }) {
  return (
    <Skeleton className={cn("h-4 bg-surface-selected motion-reduce:animate-none", className)} />
  );
}

const range = (length: number) => Array.from({ length }, (_, index) => index);

export function SkeletonLines({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <Loading className={className}>
      {range(lines).map((line) => (
        <Block key={line} className={line === lines - 1 ? "w-2/3" : "w-full"} />
      ))}
    </Loading>
  );
}

export function SkeletonTable({
  rows = 5,
  columns = 4,
  className,
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <Loading className={className}>
      {range(rows).map((row) => (
        <div key={row} className="flex gap-3">
          {range(columns).map((column) => (
            <Block key={column} className="flex-1" />
          ))}
        </div>
      ))}
    </Loading>
  );
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <Loading className={cn("rounded-lg border border-border bg-surface p-3.5", className)}>
      <Block className="w-1/3" />
      <Block className="w-full" />
      <Block className="w-5/6" />
    </Loading>
  );
}
