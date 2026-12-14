import { isApiError } from "@/api/errors";
import { errorMessage } from "@/api/toast";
import { ErrorState } from "@/components/common/ErrorState";

/** The error of one dashboard block; the other blocks keep working. */
export function BlockError({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: Error;
  onRetry: () => void;
}) {
  return (
    <ErrorState
      title={title}
      detail={errorMessage(error)}
      requestId={(isApiError(error) && error.requestId) || undefined}
      onRetry={onRetry}
      className="py-6"
    />
  );
}
