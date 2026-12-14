import { z } from "zod";
import type { components } from "@/api/schema";

type Schemas = components["schemas"];

export const NAME_MAX = 120;

export const PROJECT_FIELDS = ["name", "description"] as const;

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
