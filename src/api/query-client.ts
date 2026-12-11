import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { markReachable, markUnreachable } from "./connectivity";
import { isApiError, isNetworkError } from "./errors";
import { toastApiError } from "./toast";
import { clearSession } from "@/features/session/session-store";

declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: {
      /** Connect validation: a 401 must not clear the session. */
      skipAuthRedirect?: boolean;
    };
    mutationMeta: {
      /** Connect validation: a 401 must not clear the session. */
      skipAuthRedirect?: boolean;
      /** Set to false when the mutation renders its error inline (e.g. form field errors). */
      errorToast?: boolean;
    };
  }
}

const MAX_RETRIES = 2;

export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false;
  return isNetworkError(error) || (isApiError(error) && error.status >= 500);
}

interface Options {
  /** Overrides the default exponential backoff (tests pass 0). */
  retryDelay?: number;
}

export function createQueryClient(options: Options = {}): QueryClient {
  function handleError(error: unknown, skipAuthRedirect: boolean | undefined): boolean {
    if (isNetworkError(error)) markUnreachable();
    else if (isApiError(error)) markReachable();

    if (isApiError(error) && error.status === 401 && !skipAuthRedirect) {
      clearSession("rejected");
      client.clear();
      return true;
    }
    return false;
  }

  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        handleError(error, query.meta?.skipAuthRedirect);
      },
      onSuccess: () => markReachable(),
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        const handled401 = handleError(error, mutation.meta?.skipAuthRedirect);
        const is401 = isApiError(error) && error.status === 401;
        if (!handled401 && !is401 && mutation.meta?.errorToast !== false) toastApiError(error);
      },
      onSuccess: () => markReachable(),
    }),
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        retry: shouldRetry,
        ...(options.retryDelay !== undefined ? { retryDelay: options.retryDelay } : {}),
      },
      mutations: { retry: false },
    },
  });
  return client;
}

export const queryClient = createQueryClient();
