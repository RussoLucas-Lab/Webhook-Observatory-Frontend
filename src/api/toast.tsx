import { toast } from "sonner";
import { CopyButton } from "@/components/common/CopyButton";
import { isApiError, isNetworkError } from "./errors";

export const NETWORK_ERROR_MESSAGE =
  "The API could not be reached. It may be down, blocked by CORS, or failing with a server error.";

export function errorMessage(err: unknown): string {
  if (isApiError(err)) return err.detail;
  if (isNetworkError(err)) return NETWORK_ERROR_MESSAGE;
  return err instanceof Error ? err.message : "Something went wrong.";
}

/** Error toast with the problem detail and, when present, a copyable request id. */
export function toastApiError(err: unknown): void {
  const requestId = isApiError(err) ? err.requestId : null;
  toast.error(errorMessage(err), {
    description: requestId ? (
      <span className="inline-flex items-center gap-1 font-mono text-xs">
        Request ID {requestId}
        <CopyButton value={requestId} label="Copy request id" />
      </span>
    ) : undefined,
  });
}
