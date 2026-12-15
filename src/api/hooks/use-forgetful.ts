import { useCallback } from "react";

/**
 * Keeps the variables of a mutation, which can hold a secret, out of the cache
 * once the request has settled.
 */
export function useForgetful<Data, Variables>(mutation: {
  mutateAsync: (variables: Variables) => Promise<Data>;
  reset: () => void;
  isPending: boolean;
}) {
  const { mutateAsync, reset, isPending } = mutation;
  const save = useCallback(
    async (variables: Variables) => {
      try {
        return await mutateAsync(variables);
      } finally {
        reset();
      }
    },
    [mutateAsync, reset],
  );
  return { save, isPending };
}
