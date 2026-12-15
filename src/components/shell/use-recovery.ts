import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useConnectivity } from "@/api/connectivity";

/**
 * When the API is reachable again, requests the queries on screen that failed without data, so
 * screens that don't poll recover by themselves.
 */
export function useRecovery(): void {
  const client = useQueryClient();
  const { unreachable } = useConnectivity();
  const wasUnreachable = useRef(unreachable);

  useEffect(() => {
    if (wasUnreachable.current && !unreachable) {
      void client.refetchQueries({
        type: "active",
        predicate: (query) => query.state.status === "error" && query.state.data === undefined,
      });
    }
    wasUnreachable.current = unreachable;
  }, [client, unreachable]);
}
