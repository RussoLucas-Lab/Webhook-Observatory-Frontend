export type FieldErrorLocation = "body" | "query" | "path" | "header" | "other";

export interface ApiFieldError {
  location: FieldErrorLocation;
  /** Location path after the `body` / `query` / `path` prefix. */
  path: (string | number)[];
  message: string;
}

export interface ApiErrorInit {
  status: number;
  title: string;
  detail: string;
  instance?: string | null;
  requestId?: string | null;
  fieldErrors?: ApiFieldError[];
  retryAfter?: number | null;
}

/** The API answered with a non-2xx response. Branch on `status`, never on message text. */
export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail: string;
  readonly instance: string | null;
  readonly requestId: string | null;
  readonly fieldErrors: ApiFieldError[];
  /** Seconds to wait, from `Retry-After`; null when absent or not a whole number. */
  readonly retryAfter: number | null;

  constructor(init: ApiErrorInit) {
    super(init.detail);
    this.name = "ApiError";
    this.status = init.status;
    this.title = init.title;
    this.detail = init.detail;
    this.instance = init.instance ?? null;
    this.requestId = init.requestId ?? null;
    this.fieldErrors = init.fieldErrors ?? [];
    this.retryAfter = init.retryAfter ?? null;
  }
}

/** No response at all: API down, blocked by CORS, or a server error without CORS headers. */
export class NetworkError extends Error {
  constructor(options?: { cause?: unknown }) {
    super("The API could not be reached.", options);
    this.name = "NetworkError";
  }
}

export const isApiError = (err: unknown): err is ApiError => err instanceof ApiError;
export const isNetworkError = (err: unknown): err is NetworkError => err instanceof NetworkError;
export const isAbortError = (err: unknown): boolean =>
  err instanceof DOMException && err.name === "AbortError";
