import type { UseFormSetError } from "react-hook-form";
import { z } from "zod";
import { isApiError, isNetworkError, type ApiError, type ApiFieldError } from "@/api/errors";
import { applyToForm } from "@/api/problem";
import type { components } from "@/api/schema";

type Schemas = components["schemas"];

export const NAME_MAX = 120;

const FIELDS = ["name", "description"] as const;

/**
 * Checks only: nothing is transformed, so an edit can tell whether a field was touched.
 * The length is counted in code points, like the API does.
 */
export const projectSchema = z.object({
  name: z
    .string()
    .refine((value) => value.trim().length > 0, "Enter a name")
    .refine((value) => [...value.trim()].length <= NAME_MAX, `Use ${NAME_MAX} characters or fewer`),
  description: z.string(),
});

export type ProjectFormValues = z.infer<typeof projectSchema>;

const isBlank = (value: string) => value.trim() === "";
/** A textarea turns `\r\n` into `\n`; that alone is not an edit. */
const normalizeBreaks = (value: string) => value.replace(/\r\n?/g, "\n");

export function toProjectCreate(values: ProjectFormValues): Schemas["ProjectCreate"] {
  return {
    name: values.name.trim(),
    description: isBlank(values.description) ? null : values.description,
  };
}

/** `ProjectUpdate` allows `name: null`, but the API answers 422 to it. */
export type ProjectPatch = Omit<Schemas["ProjectUpdate"], "name"> & { name?: string };

export function toFormValues(
  project: Pick<Schemas["ProjectRead"], "name" | "description">,
): ProjectFormValues {
  return { name: project.name, description: project.description ?? "" };
}

/** Only what differs from the values the form was opened with. */
export function toProjectPatch(
  base: Pick<Schemas["ProjectRead"], "name" | "description">,
  values: ProjectFormValues,
): ProjectPatch {
  const shown = toFormValues(base);
  const patch: ProjectPatch = {};

  const name = values.name.trim();
  if (values.name !== shown.name && name !== shown.name) patch.name = name;

  if (normalizeBreaks(values.description) !== normalizeBreaks(shown.description)) {
    const description = isBlank(values.description) ? null : values.description;
    if (description !== null || shown.description !== "") patch.description = description;
  }
  return patch;
}

export type SubmitFailure =
  /** A 422 message that has no field to go under. */
  | { kind: "rejected"; error: ApiError; unmatched: ApiFieldError[] }
  /** No response: the request may or may not have been applied. */
  | { kind: "unknown" }
  | { kind: "failed"; error: Error };

interface SubmitError {
  /** What to show above the buttons, if the fields don't say it all. */
  failure: SubmitFailure | null;
  /** The first field with a server error, to move the focus there. */
  focus: (typeof FIELDS)[number] | null;
}

/** Puts a failed create or update where the user sees it. */
export function readSubmitError(
  error: Error,
  setError: UseFormSetError<ProjectFormValues>,
): SubmitError {
  if (!isApiError(error)) {
    return {
      failure: isNetworkError(error) ? { kind: "unknown" } : { kind: "failed", error },
      focus: null,
    };
  }
  if (error.status !== 422) return { failure: { kind: "failed", error }, focus: null };
  const { fields, unmatched } = applyToForm(setError, error, FIELDS);
  const focus = FIELDS.find((field) => field in fields) ?? null;
  return {
    failure: unmatched.length > 0 || !focus ? { kind: "rejected", error, unmatched } : null,
    focus,
  };
}
