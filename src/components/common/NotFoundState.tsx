import type { ReactNode } from "react";
import { SearchX } from "lucide-react";
import { EmptyState } from "./EmptyState";

interface NotFoundStateProps {
  /** Lower-case noun, e.g. "event". */
  resource: string;
  id?: string;
  action?: ReactNode;
  /** A whole screen: the title is its level 1 heading. */
  heading?: boolean;
  className?: string;
}

export function NotFoundState({ resource, id, action, heading, className }: NotFoundStateProps) {
  return (
    <EmptyState
      icon={SearchX}
      title={`${resource.charAt(0).toUpperCase()}${resource.slice(1)} not found`}
      description={
        <>
          {id ? <p className="font-mono text-xs break-all">{id}</p> : null}
          <p>
            It may have been removed by retention: data older than 7 days (by default) is deleted.
          </p>
        </>
      }
      action={action}
      heading={heading}
      className={className}
    />
  );
}
