/**
 * The rules of a destination's fields and the bodies built from them. The schemas only check:
 * nothing is transformed, so a save can tell whether a field was touched. Fields are named as
 * the API names them, nested ones included, so its errors find them.
 */
import { z } from "zod";
import type { components } from "@/api/schema";
import { headerProblem, length, nameRule, secretRule } from "@/lib/form-rules";

type Schemas = components["schemas"];
type Destination = Schemas["DestinationRead"];

export const URL_MAX = 2048;
export const TIMEOUT_MIN = 1000;
export const TIMEOUT_MAX = 30000;
export const ATTEMPTS_MIN = 1;
export const ATTEMPTS_MAX = 10;
export const AUTH_VALUE_MAX = 4096;

export const DESTINATION_FIELDS = [
  "name",
  "url",
  "timeout_ms",
  "max_attempts",
  "auth_header.name",
  "auth_header.value",
] as const;

const WHOLE_NUMBER = /^\d+$/;

/** Text, not a number input: that one accepts `1e4` and changes with the mouse wheel. */
function wholeNumber(min: number, max: number) {
  return z.string().refine((value) => {
    const number = Number(value.trim());
    return WHOLE_NUMBER.test(value.trim()) && number >= min && number <= max;
  }, `Use a whole number from ${min} to ${max}`);
}

// The allowed schemes and ports depend on the server's settings: its messages say it.
const url = z
  .string()
  .refine((value) => value.trim().length > 0, "Enter a URL")
  .refine((value) => length(value.trim()) <= URL_MAX, `Use ${URL_MAX} characters or fewer`);

const authHeader = z.object({ name: z.string(), value: secretRule(AUTH_VALUE_MAX) });

/** The API stores the name and the value together. `saved` is the name of the stored header. */
function authHeaderRule(saved: string | null) {
  return authHeader.superRefine(({ name, value }, context) => {
    const issue = (path: "name" | "value", message: string) =>
      context.addIssue({ code: "custom", path: [path], message });
    const header = name.trim();

    if (saved !== null) {
      if (header === "") {
        issue("name", "Enter a header name, or use Remove to send none");
        return;
      }
      if (value === "") {
        if (name !== saved && header !== saved) {
          issue("value", "Type the value again: it is saved together with the name");
        }
        return;
      }
    } else if (header === "" && value === "") {
      return;
    }

    const problem = headerProblem(name);
    if (problem) issue("name", problem);
    if (value === "") issue("value", "Enter a value");
  });
}

function destinationSchema(savedHeader: string | null) {
  return z.object({
    name: nameRule,
    url,
    timeout_ms: wholeNumber(TIMEOUT_MIN, TIMEOUT_MAX),
    max_attempts: wholeNumber(ATTEMPTS_MIN, ATTEMPTS_MAX),
    auth_header: authHeaderRule(savedHeader),
  });
}

export const createSchema = destinationSchema(null);

export function editSchema(destination: Pick<Destination, "has_auth_header" | "auth_header_name">) {
  return destinationSchema(
    destination.has_auth_header ? (destination.auth_header_name ?? "") : null,
  );
}

export type DestinationValues = z.infer<typeof createSchema>;

export const createDefaults: DestinationValues = {
  name: "",
  url: "",
  timeout_ms: "10000",
  max_attempts: "5",
  auth_header: { name: "", value: "" },
};

/** The saved destination as the form shows it. The header's value is never known. */
export function toDestinationValues(destination: Destination): DestinationValues {
  return {
    name: destination.name,
    url: destination.url,
    timeout_ms: String(destination.timeout_ms),
    max_attempts: String(destination.max_attempts),
    auth_header: { name: destination.auth_header_name ?? "", value: "" },
  };
}

/** Not trimmed: a space may be part of the value. */
const toAuthHeader = ({ name, value }: DestinationValues["auth_header"]) => ({
  name: name.trim(),
  value,
});

export function toDestinationCreate(values: DestinationValues): Schemas["DestinationCreate"] {
  return {
    name: values.name.trim(),
    url: values.url.trim(),
    timeout_ms: Number(values.timeout_ms.trim()),
    max_attempts: Number(values.max_attempts.trim()),
    auth_header: values.auth_header.value === "" ? null : toAuthHeader(values.auth_header),
  };
}

/**
 * `DestinationUpdate` allows `null` for every field, but the API answers 422 to it for all of
 * them except `auth_header`, where it removes the header.
 */
export interface DestinationPatch {
  name?: string;
  url?: string;
  status?: "active" | "disabled";
  timeout_ms?: number;
  max_attempts?: number;
  auth_header?: Schemas["AuthHeaderIn"];
}

/** The only body with a `null`. No form builds it. */
export const AUTH_HEADER_REMOVAL = { auth_header: null } as const;

/**
 * Only what differs from `current`, the destination on the screen. It never removes the auth
 * header: an empty value keeps it, and removing is its own action.
 */
export function toDestinationPatch(
  current: Destination,
  values: DestinationValues,
): DestinationPatch {
  const patch: DestinationPatch = {};

  for (const field of ["name", "url"] as const) {
    const next = values[field].trim();
    if (values[field] !== current[field] && next !== current[field]) patch[field] = next;
  }
  for (const field of ["timeout_ms", "max_attempts"] as const) {
    const next = Number(values[field].trim());
    if (next !== current[field]) patch[field] = next;
  }
  if (values.auth_header.value !== "") patch.auth_header = toAuthHeader(values.auth_header);
  return patch;
}
