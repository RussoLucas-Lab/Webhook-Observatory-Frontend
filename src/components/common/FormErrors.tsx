import { isApiError } from "@/api/errors";
import type { SubmitFailure } from "@/api/submit-error";
import { Banner } from "./Banner";
import { RequestId } from "./RequestId";

/** The message under an input; `id` is what the input's `aria-describedby` points at. */
export function FieldMessage({ id, message }: { id: string; message: string | undefined }) {
  return message ? (
    <p id={id} className="text-xs text-status-dead">
      {message}
    </p>
  ) : null;
}

/** The part of a failed save that no field shows. */
export function SubmitFailureBanner({
  failure,
  unknownMessage,
}: {
  failure: SubmitFailure;
  /** What to say when there was no response. */
  unknownMessage: string;
}) {
  if (failure.kind === "unknown") {
    return (
      <Banner variant="warning" title="The API did not answer">
        {unknownMessage}
      </Banner>
    );
  }
  const { error } = failure;
  return (
    <Banner variant="danger">
      <p>{isApiError(error) ? error.detail : error.message}</p>
      {failure.kind === "rejected" && failure.unmatched.length > 0 ? (
        <ul className="list-disc pl-4">
          {failure.unmatched.map((item, index) => (
            <li key={index}>{item.message}</li>
          ))}
        </ul>
      ) : null}
      <RequestId error={error} />
    </Banner>
  );
}
