import { ApiError, NetworkError, isAbortError } from "./errors";
import { parseProblem } from "./problem";
import { getSession, normalizeBaseUrl, type Session } from "@/features/session/session-store";

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue | readonly QueryValue[]>;

export interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  signal?: AbortSignal;
  /** `json` (default) or `blob` for downloads. */
  parseAs?: "json" | "blob";
  /** Explicit credentials (Connect validation, health on Connect) instead of the stored session. */
  credentials?: Partial<Session> & Pick<Session, "baseUrl">;
}

export function buildQueryString(query: QueryParams | undefined): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    const values = Array.isArray(value) ? value : [value];
    for (const v of values as QueryValue[]) {
      if (v === undefined || v === null) continue;
      params.append(key, String(v));
    }
  }
  // URLSearchParams already encodes "+" as %2B and ":" as %3A.
  return params.toString();
}

function assertPath(path: string) {
  if (!path.startsWith("/") || (path.length > 1 && path.endsWith("/"))) {
    throw new Error(`Invalid API path "${path}": must start with "/" and have no trailing slash.`);
  }
}

export async function request<T>(
  method: string,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  assertPath(path);

  const baseUrl = options.credentials?.baseUrl ?? getSession()?.baseUrl;
  if (!baseUrl) throw new Error("No API base URL: connect first.");
  const apiKey = options.credentials?.apiKey ?? getSession()?.apiKey;

  const qs = buildQueryString(options.query);
  const url = `${normalizeBaseUrl(baseUrl)}${path}${qs ? `?${qs}` : ""}`;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (path.startsWith("/api/v1/") && apiKey) headers.Authorization = `Bearer ${apiKey}`;

  let body: string | undefined;
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(url, { method, headers, body, signal: options.signal });
  } catch (err) {
    if (isAbortError(err)) throw err;
    throw new NetworkError({ cause: err });
  }

  if (!response.ok) {
    let text = "";
    try {
      text = await response.text();
    } catch {
      // Body unreadable: the status alone is still an ApiError.
    }
    throw parseProblem(response, text);
  }

  if (response.status === 204) return undefined as T;
  if (options.parseAs === "blob") return (await response.blob()) as T;
  return (await response.json()) as T;
}

export { ApiError };
