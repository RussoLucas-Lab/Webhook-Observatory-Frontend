import { isApiError } from "@/api/errors";
import { CopyButton } from "./CopyButton";

/** The copyable request id under an inline error, when the response carried one. */
export function RequestId({ error }: { error: Error }) {
  const requestId = isApiError(error) ? error.requestId : null;
  if (!requestId) return null;
  return (
    <span className="mt-1 flex items-center gap-1 text-xs">
      Request ID <code className="font-mono">{requestId}</code>
      <CopyButton value={requestId} label="Copy request id" />
    </span>
  );
}
