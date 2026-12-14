import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";
import { isApiError } from "@/api/errors";
import { readSubmitError, type SubmitError, type SubmitFailure } from "@/api/submit-error";

export const UNKNOWN_SAVE = "The change may or may not have been saved. Saving again is safe.";

/** A conflict (revoked) or a missing endpoint: the screen explains it, not the dialog. */
export function closesDialog(error: unknown): boolean {
  return isApiError(error) && (error.status === 409 || error.status === 404);
}

/** The failure of a save without fields. */
export function failureOf(error: Error): SubmitFailure {
  return isApiError(error) ? { kind: "failed", error } : { kind: "unknown" };
}

/** Like `readSubmitError`, but anything that isn't an API answer leaves the result unknown. */
export function readSaveError<Values extends FieldValues, Field extends FieldPath<Values>>(
  error: Error,
  setError: UseFormSetError<Values>,
  fields: readonly Field[],
): SubmitError<Field> {
  return isApiError(error)
    ? readSubmitError(error, setError, fields)
    : { failure: { kind: "unknown" }, focus: null };
}
