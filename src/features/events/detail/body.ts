import type { components } from "@/api/schema";

type EventDetail = components["schemas"]["EventDetail"];

export type BodyKind = "empty" | "binary" | "json" | "text";

/** Above this, JSON is parsed in a deferred render and starts collapsed below level 2. */
export const LARGE_BODY_BYTES = 100 * 1024;

const mimeOf = (contentType: string | null | undefined) =>
  (contentType ?? "").split(";")[0]!.trim().toLowerCase();

export function isJsonContentType(contentType: string | null | undefined): boolean {
  const mime = mimeOf(contentType);
  return mime === "application/json" || (mime.includes("/") && mime.endsWith("+json"));
}

/** Exactly one kind per body, checked in this order. */
export function classifyBody(
  event: Pick<EventDetail, "body" | "body_base64" | "content_type">,
): BodyKind {
  if (event.body === "") return "empty";
  if (event.body === null) return event.body_base64 !== null ? "binary" : "empty";
  if (isJsonContentType(event.content_type)) return "json";
  const first = event.body.trimStart()[0];
  return first === "{" || first === "[" ? "json" : "text";
}

const EXTENSIONS: [test: (mime: string) => boolean, ext: string][] = [
  [(m) => m === "application/json" || m.endsWith("+json"), "json"],
  [(m) => m === "text/plain", "txt"],
  [(m) => m === "application/xml" || m === "text/xml" || m.endsWith("+xml"), "xml"],
  [(m) => m === "text/html", "html"],
  [(m) => m === "text/csv", "csv"],
];

/** `Content-Disposition` is not readable by the page, so the name is built here. */
export function downloadFilename(id: string, contentType: string | null | undefined): string {
  const mime = mimeOf(contentType);
  const ext = EXTENSIONS.find(([test]) => test(mime))?.[1] ?? "bin";
  return `${id}.${ext}`;
}
