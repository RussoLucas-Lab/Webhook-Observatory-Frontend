import { vi } from "vitest";

export interface StubResponse {
  status?: number;
  /** JSON body (sent as application/json). */
  json?: unknown;
  /** RFC 9457 body (sent as application/problem+json). */
  problem?: unknown;
  text?: string;
  headers?: Record<string, string>;
  /** Reject like a browser does when there is no response. */
  networkError?: boolean;
  /** Resolve after this many ms (use with fake timers). */
  delayMs?: number;
}

export type StubHandler = StubResponse | ((call: StubCall) => StubResponse | Promise<StubResponse>);

export interface StubCall {
  method: string;
  url: string;
  path: string;
  search: string;
  headers: Headers;
  body: string | undefined;
}

/** Routes are keyed by "METHOD /path" (query string ignored). */
export function stubFetch(routes: Record<string, StubHandler>) {
  const calls: StubCall[] = [];

  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input.toString());
    const call: StubCall = {
      method: (init?.method ?? "GET").toUpperCase(),
      url: url.toString(),
      path: url.pathname,
      search: url.search,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);

    const handler = routes[`${call.method} ${call.path}`];
    if (!handler) throw new Error(`stubFetch: no route for ${call.method} ${call.path}`);
    const spec = typeof handler === "function" ? await handler(call) : handler;

    if (spec.networkError) throw new TypeError("Failed to fetch");
    if (spec.delayMs) await new Promise((r) => setTimeout(r, spec.delayMs));
    if (init?.signal?.aborted) throw new DOMException("Aborted", "AbortError");

    const headers = new Headers(spec.headers);
    let body: string | null = null;
    if (spec.problem !== undefined) {
      headers.set("Content-Type", "application/problem+json");
      body = JSON.stringify(spec.problem);
    } else if (spec.json !== undefined) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(spec.json);
    } else if (spec.text !== undefined) {
      headers.set("Content-Type", "text/plain");
      body = spec.text;
    }
    const status = spec.status ?? 200;
    return new Response(status === 204 ? null : body, { status, headers });
  });

  vi.stubGlobal("fetch", fn);
  return { fetch: fn, calls };
}

/** A response that is held until the test releases it, so "pending" can't be missed. */
export function heldResponse(response: StubResponse) {
  let release = () => {};
  const held = new Promise<StubResponse>((resolve) => {
    release = () => resolve(response);
  });
  return { handler: () => held, release: () => release() };
}

export function problemBody(status: number, detail: string, extra: object = {}) {
  return {
    type: "about:blank",
    title: `Error ${status}`,
    status,
    detail,
    instance: "/x",
    ...extra,
  };
}
