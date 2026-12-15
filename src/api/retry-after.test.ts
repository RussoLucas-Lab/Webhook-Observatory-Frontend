import { describe, expect, it } from "vitest";
import { problemBody, stubFetch } from "@/test/fetch";
import { request } from "./client";
import type { ApiError } from "./errors";
import { shouldRetry } from "./query-client";

async function rejected(headers: Record<string, string>) {
  const stub = stubFetch({
    "GET /health": { status: 429, problem: problemBody(429, "Too many requests"), headers },
  });
  const error = await request("GET", "/health", { credentials: { baseUrl: "http://api.test" } })
    .then(() => null)
    .catch((e: ApiError) => e);
  return { error: error!, stub };
}

describe("ApiError.retryAfter", () => {
  it("reads whole seconds and never asks for a retry", async () => {
    const { error, stub } = await rejected({ "Retry-After": "40" });
    expect(error.retryAfter).toBe(40);
    expect(shouldRetry(0, error)).toBe(false);
    expect(stub.calls).toHaveLength(1);
  });

  it.each([
    ["missing", {}],
    ["a date", { "Retry-After": "Wed, 21 Oct 2026 07:28:00 GMT" }],
    ["garbage", { "Retry-After": "soon" }],
    ["a fraction", { "Retry-After": "1.5" }],
  ])("is null when %s", async (_name, headers) => {
    const { error } = await rejected(headers as Record<string, string>);
    expect(error.retryAfter).toBeNull();
  });
});
