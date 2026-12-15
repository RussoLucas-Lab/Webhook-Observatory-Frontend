/**
 * The rules of an endpoint's fields and the bodies built from them. The schemas only check:
 * nothing is transformed, so a save can tell whether a field was touched. Fields are named as
 * the API names them, so its errors find them.
 */
import { z } from "zod";
import type { components } from "@/api/schema";
import { headerProblem, nameRule, secretRule } from "@/lib/form-rules";

type Schemas = components["schemas"];
type Endpoint = Schemas["EndpointRead"];

export const SECRET_MAX = 255;
export const DEFAULT_SIGNATURE_HEADER = "X-Signature";

/** Header names don't depend on case. */
const sameHeader = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const SAME_HEADER = "Use a different header than the";

function checkHeader(value: string, context: z.RefinementCtx) {
  const problem = headerProblem(value);
  if (problem) context.addIssue({ code: "custom", message: problem });
}

const signatureHeader = z.string().superRefine(checkHeader);

/** Empty means "no deduplication". */
const eventIdHeader = z.string().superRefine((value, context) => {
  if (value.trim() !== "") checkHeader(value, context);
});

const secret = secretRule(SECRET_MAX);

export const createSchema = z
  .object({
    name: nameRule,
    signature_secret: secret,
    signature_header: signatureHeader,
    event_id_header: eventIdHeader,
  })
  .superRefine((values, context) => {
    // Also without a secret: the API checks it anyway.
    const dedups = values.event_id_header.trim() !== "";
    if (dedups && sameHeader(values.event_id_header, values.signature_header)) {
      context.addIssue({
        code: "custom",
        path: ["event_id_header"],
        message: `${SAME_HEADER} signature header`,
      });
    }
  });

export type CreateValues = z.infer<typeof createSchema>;
export const CREATE_FIELDS = [
  "name",
  "signature_secret",
  "signature_header",
  "event_id_header",
] as const;

export const createDefaults: CreateValues = {
  name: "",
  signature_secret: "",
  signature_header: DEFAULT_SIGNATURE_HEADER,
  event_id_header: "",
};

export function signatureSchema(base: Pick<Endpoint, "has_signature_secret" | "event_id_header">) {
  return z
    .object({
      signature_secret: base.has_signature_secret ? secret : secret.min(1, "Enter a secret"),
      signature_header: signatureHeader,
    })
    .superRefine((values, context) => {
      if (base.event_id_header && sameHeader(values.signature_header, base.event_id_header)) {
        context.addIssue({
          code: "custom",
          path: ["signature_header"],
          message: `${SAME_HEADER} event id header`,
        });
      }
    });
}

export type SignatureValues = Pick<CreateValues, "signature_secret" | "signature_header">;
export const SIGNATURE_FIELDS = ["signature_secret", "signature_header"] as const;

export function dedupSchema(base: Pick<Endpoint, "signature_header">) {
  return z.object({ event_id_header: eventIdHeader }).superRefine((values, context) => {
    // An empty one never matches: a stored header name is never empty.
    if (sameHeader(values.event_id_header, base.signature_header)) {
      context.addIssue({
        code: "custom",
        path: ["event_id_header"],
        message: `${SAME_HEADER} signature header`,
      });
    }
  });
}

export type DedupValues = Pick<CreateValues, "event_id_header">;
export const DEDUP_FIELDS = ["event_id_header"] as const;

export function toEndpointCreate(values: CreateValues): Schemas["EndpointCreate"] {
  return {
    name: values.name.trim(),
    // Not trimmed: a space may be part of it.
    signature_secret: values.signature_secret || null,
    signature_header: values.signature_header.trim(),
    event_id_header: values.event_id_header.trim() || null,
  };
}

/**
 * `EndpointUpdate` allows `null` for `name`, `status` and `signature_header`, but the API
 * answers 422 to it.
 */
export type EndpointPatch = Omit<
  Schemas["EndpointUpdate"],
  "name" | "status" | "signature_header"
> & {
  name?: string;
  status?: "active" | "disabled";
  signature_header?: string;
};

/**
 * Only what differs from `base`, the endpoint as the form was opened. It never removes the
 * secret: an empty one keeps it, and removing is its own action.
 */
export function toEndpointPatch(
  base: Pick<Endpoint, "name" | "signature_header" | "event_id_header">,
  values: Partial<CreateValues>,
): EndpointPatch {
  const patch: EndpointPatch = {};

  if (values.name !== undefined) {
    const next = values.name.trim();
    if (values.name !== base.name && next !== base.name) patch.name = next;
  }
  if (values.signature_secret) patch.signature_secret = values.signature_secret;
  if (values.signature_header !== undefined) {
    const next = values.signature_header.trim();
    if (next !== base.signature_header) patch.signature_header = next;
  }
  if (values.event_id_header !== undefined) {
    const next = values.event_id_header.trim() || null;
    if (next !== base.event_id_header) patch.event_id_header = next;
  }
  return patch;
}
