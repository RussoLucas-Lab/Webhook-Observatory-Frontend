import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";
import type { components } from "@/api/schema";
import { ApiError, type ApiFieldError, type FieldErrorLocation } from "./errors";

type ProblemDetail = components["schemas"]["ProblemDetail"];
type ValidationProblemDetail = components["schemas"]["ValidationProblemDetail"];
type FieldError = components["schemas"]["FieldError"];

export const GENERIC_ERROR_DETAIL = "The server returned an unexpected error.";

const LOCATIONS: readonly string[] = ["body", "query", "path", "header"];

function isProblem(value: unknown): value is Partial<ValidationProblemDetail> & ProblemDetail {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.status === "number" && typeof v.detail === "string";
}

function parseRetryAfter(value: string | null): number | null {
  return value !== null && /^\d+$/.test(value) ? Number(value) : null;
}

function toFieldError(error: FieldError): ApiFieldError {
  const [first, ...rest] = error.loc;
  if (typeof first === "string" && LOCATIONS.includes(first)) {
    return { location: first as FieldErrorLocation, path: rest, message: error.msg };
  }
  return { location: "other", path: [...error.loc], message: error.msg };
}

/** Builds an ApiError from a failed response. Never throws, whatever the body looks like. */
export function parseProblem(response: Response, bodyText: string): ApiError {
  const requestId = response.headers.get("X-Request-ID");
  const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    parsed = undefined;
  }

  if (isProblem(parsed)) {
    const errors = Array.isArray(parsed.errors) ? parsed.errors : [];
    return new ApiError({
      status: response.status,
      title: typeof parsed.title === "string" ? parsed.title : response.statusText,
      detail: parsed.detail,
      instance: typeof parsed.instance === "string" ? parsed.instance : null,
      requestId,
      retryAfter,
      fieldErrors: errors
        .filter((e): e is FieldError => Array.isArray(e?.loc) && typeof e?.msg === "string")
        .map(toFieldError),
    });
  }

  return new ApiError({
    status: response.status,
    title: response.statusText || `HTTP ${response.status}`,
    detail: GENERIC_ERROR_DETAIL,
    requestId,
    retryAfter,
  });
}

export interface FormErrors {
  /** Field name → message (first message wins per field). */
  fields: Record<string, string>;
  /** Errors that match no known field; show them with `detail` as a form-level message. */
  unmatched: ApiFieldError[];
}

/**
 * Maps `errors[].loc` onto form field names. `body` paths are joined with `.`; `query` and
 * `path` map to their parameter name. `rename` maps API names to form names.
 */
export function toFormErrors(
  err: ApiError,
  knownFields: readonly string[],
  rename: Record<string, string> = {},
): FormErrors {
  const fields: Record<string, string> = {};
  const unmatched: ApiFieldError[] = [];

  for (const fe of err.fieldErrors) {
    let name: string | undefined;
    if (fe.location === "body") name = fe.path.join(".");
    else if (fe.location === "query" || fe.location === "path") name = String(fe.path[0] ?? "");
    if (name !== undefined) name = rename[name] ?? name;

    if (name && knownFields.includes(name)) {
      fields[name] ??= fe.message;
    } else {
      unmatched.push(fe);
    }
  }
  return { fields, unmatched };
}

/** Applies mapped errors to react-hook-form; returns what could not be attached. */
export function applyToForm<T extends FieldValues>(
  setError: UseFormSetError<T>,
  err: ApiError,
  knownFields: readonly string[],
  rename?: Record<string, string>,
): FormErrors {
  const result = toFormErrors(err, knownFields, rename);
  for (const [name, message] of Object.entries(result.fields)) {
    setError(name as FieldPath<T>, { type: "server", message });
  }
  return result;
}
