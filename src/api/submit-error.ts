import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";
import { isApiError, isNetworkError, type ApiError, type ApiFieldError } from "./errors";
import { applyToForm } from "./problem";

export type SubmitFailure =
  /** A 422 message that has no field to go under. */
  | { kind: "rejected"; error: ApiError; unmatched: ApiFieldError[] }
  /** No response: the request may or may not have been applied. */
  | { kind: "unknown" }
  | { kind: "failed"; error: Error };

export interface SubmitError<Field extends string> {
  /** What to show above the buttons, if the fields don't say it all. */
  failure: SubmitFailure | null;
  /** The first field with a server error, to move the focus there. */
  focus: Field | null;
}

/**
 * Puts a failed save where the user sees it. `fields` are the form's fields, named as the API
 * names them, in the order they appear.
 */
export function readSubmitError<Values extends FieldValues, Field extends FieldPath<Values>>(
  error: Error,
  setError: UseFormSetError<Values>,
  fields: readonly Field[],
): SubmitError<Field> {
  if (!isApiError(error)) {
    return {
      failure: isNetworkError(error) ? { kind: "unknown" } : { kind: "failed", error },
      focus: null,
    };
  }
  if (error.status !== 422) return { failure: { kind: "failed", error }, focus: null };
  const { fields: matched, unmatched } = applyToForm(setError, error, fields);
  const focus = fields.find((field) => field in matched) ?? null;
  return {
    failure: unmatched.length > 0 || !focus ? { kind: "rejected", error, unmatched } : null,
    focus,
  };
}

export const UNKNOWN_SAVE = "The change may or may not have been saved. Saving again is safe.";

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
