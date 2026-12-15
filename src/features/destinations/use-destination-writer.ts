import { useCallback, useRef } from "react";
import { useUpdateDestination, type Destination } from "@/api/hooks/use-destinations";

type Body = Parameters<ReturnType<typeof useUpdateDestination>["save"]>[0];

export interface DestinationWriter {
  /** `null` when another write of this destination is still running. */
  write: (body: Body) => Promise<Destination | null>;
  /** Right at once, unlike `pending`, which only flips after a render. */
  isBusy: () => boolean;
  pending: boolean;
}

/**
 * The screen's only way to change its destination: one write at a time, so two responses
 * never race for the cache.
 */
export function useDestinationWriter(destination: Destination): DestinationWriter {
  const { save, isPending } = useUpdateDestination(destination);
  const inFlight = useRef(false);

  const write = useCallback(
    async (body: Body) => {
      if (inFlight.current) return null;
      inFlight.current = true;
      try {
        return await save(body);
      } finally {
        inFlight.current = false;
      }
    },
    [save],
  );
  const isBusy = useCallback(() => inFlight.current, []);

  return { write, isBusy, pending: isPending };
}
