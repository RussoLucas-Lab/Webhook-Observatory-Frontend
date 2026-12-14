import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

export interface Block<T> {
  data: T | undefined;
  /** Set only when there is nothing current to show. A failed poll keeps the data. */
  error: Error | null;
  /** `data` belongs to the previous parameters while the new ones load. */
  isPrevious: boolean;
  retry: () => void;
}

/**
 * The state of one block of a screen. TanStack turns a query without data back into
 * "pending" on every refetch, so the error is held until something replaces it: otherwise a
 * polled block that failed would flash a skeleton or the old numbers on each poll.
 *
 * `key` identifies the parameters.
 */
export function useBlockQuery<T>(query: UseQueryResult<T>, key: string): Block<T> {
  const [held, setHeld] = useState<{ key: string; error: Error } | null>(null);
  const current = query.data !== undefined && !query.isPlaceholderData;

  if (query.error && !current) {
    if (held?.key !== key || held.error !== query.error) setHeld({ key, error: query.error });
  } else if (current && held?.key === key) {
    setHeld(null);
  }

  const error = !current && held?.key === key ? held.error : null;
  return {
    data: error ? undefined : query.data,
    error,
    isPrevious: !error && query.isPlaceholderData,
    retry: () => void query.refetch(),
  };
}
