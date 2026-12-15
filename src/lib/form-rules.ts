/**
 * Field rules that endpoints and destinations share. They only check: nothing is transformed,
 * so a save can tell whether a field was touched.
 */
import { z } from "zod";

export const NAME_MAX = 120;
export const HEADER_MAX = 100;

/** The HTTP token alphabet: no spaces, colons or line breaks. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** What the API rejects in a secret: a pasted line break would break it. */
const UNSAFE_IN_SECRET = /[\p{Cc}\p{Cs}]/u;

/** Code points, like the API counts. */
export const length = (value: string) => [...value].length;

export const nameRule = z
  .string()
  .refine((value) => value.trim().length > 0, "Enter a name")
  .refine((value) => length(value.trim()) <= NAME_MAX, `Use ${NAME_MAX} characters or fewer`);

export function headerProblem(value: string): string | null {
  const header = value.trim();
  if (header === "") return "Enter a header name";
  if (header.length > HEADER_MAX) return `Use ${HEADER_MAX} characters or fewer`;
  if (!HEADER_NAME.test(header)) return "Use a header name without spaces or colons";
  return null;
}

export function secretRule(max: number) {
  return z
    .string()
    .refine((value) => length(value) <= max, `Use ${max} characters or fewer`)
    .refine((value) => !UNSAFE_IN_SECRET.test(value), "Remove line breaks and control characters");
}
