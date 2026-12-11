import { beforeEach, describe, expect, it } from "vitest";
import { stubFetch, problemBody } from "@/test/fetch";
import { seedSession, TEST_BASE_URL } from "@/test/session";
import { request } from "./client";
import { ApiError, NetworkError, isApiError, isNetworkError } from "./errors";

beforeEach(() => {
  seedSession({ baseUrl: "http://localhost:8000/", apiKey: "k-123" });
});

describe("request", () => {
  it("composes the URL from the session base URL", async () => {
    const stub = stubFetch({ "GET /api/v1/projects": { json: { items: [] } } });
    await request("GET", "/api/v1/projects");
    expect(stub.calls[0]?.url).toBe("http://localhost:8000/api/v1/projects");
  });

  it("throws on a trailing slash or missing leading slash without calling fetch", async () => {
    const stub = stubFetch({});
    await expect(request("GET", "/api/v1/projects/")).rejects.toThrow(/trailing slash/);
    await expect(request("GET", "api/v1/projects")).rejects.toThrow();
    expect(stub.fetch).not.toHaveBeenCalled();
  });

  it("sends Bearer and Accept on /api/v1", async () => {
    const stub = stubFetch({ "GET /api/v1/projects": { json: {} } });
    await request("GET", "/api/v1/projects");
    const headers = stub.calls[0]!.headers;
    expect(headers.get("Authorization")).toBe("Bearer k-123");
    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.get("Content-Type")).toBeNull();
  });

  it("sends no Authorization on /health", async () => {
    const stub = stubFetch({ "GET /health": { json: { status: "ok" } } });
    await request("GET", "/health");
    expect(stub.calls[0]!.headers.has("Authorization")).toBe(false);
  });

  it("explicit credentials override the session", async () => {
    const stub = stubFetch({ "GET /api/v1/projects": { json: {} } });
    await request("GET", "/api/v1/projects", {
      credentials: { baseUrl: TEST_BASE_URL, apiKey: "other" },
    });
    expect(stub.calls[0]!.url).toBe(`${TEST_BASE_URL}/api/v1/projects`);
    expect(stub.calls[0]!.headers.get("Authorization")).toBe("Bearer other");
  });

  it("encodes JSON bodies", async () => {
    const stub = stubFetch({ "POST /api/v1/projects": { status: 201, json: { id: "1" } } });
    await request("POST", "/api/v1/projects", { body: { name: "shop" } });
    expect(stub.calls[0]!.headers.get("Content-Type")).toBe("application/json");
    expect(stub.calls[0]!.body).toBe('{"name":"shop"}');
  });

  it("serialises query params: omits null/undefined, repeats arrays, encodes +", async () => {
    const stub = stubFetch({ "GET /api/v1/events": { json: {} } });
    await request("GET", "/api/v1/events", {
      query: {
        from: "2026-12-10T00:00:00+01:00",
        cursor: undefined,
        gone: null,
        limit: 50,
        status: ["a", "b"],
      },
    });
    expect(stub.calls[0]!.search).toBe(
      "?from=2026-12-10T00%3A00%3A00%2B01%3A00&limit=50&status=a&status=b",
    );
  });

  it("attaches the request id to an ApiError", async () => {
    stubFetch({
      "GET /api/v1/events/1": {
        status: 404,
        problem: problemBody(404, "Event not found."),
        headers: { "X-Request-ID": "req-abc" },
      },
    });
    const err = await request("GET", "/api/v1/events/1").catch((e: unknown) => e);
    expect(isApiError(err)).toBe(true);
    expect((err as ApiError).requestId).toBe("req-abc");
    expect((err as ApiError).status).toBe(404);
  });

  it("maps a 500 to ApiError", async () => {
    stubFetch({ "GET /api/v1/x": { status: 500, problem: problemBody(500, "Boom") } });
    await expect(request("GET", "/api/v1/x")).rejects.toMatchObject({ status: 500 });
  });

  it("maps a rejected fetch to NetworkError", async () => {
    stubFetch({ "GET /api/v1/x": { networkError: true } });
    const err = await request("GET", "/api/v1/x").catch((e: unknown) => e);
    expect(isNetworkError(err)).toBe(true);
    expect(err).not.toBeInstanceOf(ApiError);
    expect(err).toBeInstanceOf(NetworkError);
  });

  it("rethrows aborts unchanged", async () => {
    stubFetch({ "GET /api/v1/x": { json: {} } });
    const controller = new AbortController();
    controller.abort();
    const err = await request("GET", "/api/v1/x", { signal: controller.signal }).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(DOMException);
    expect((err as DOMException).name).toBe("AbortError");
    expect(isNetworkError(err)).toBe(false);
  });

  it("resolves undefined on 204", async () => {
    stubFetch({ "DELETE /api/v1/x": { status: 204 } });
    await expect(request("DELETE", "/api/v1/x")).resolves.toBeUndefined();
  });

  it("returns a Blob with parseAs blob", async () => {
    stubFetch({ "GET /api/v1/events/1/body": { text: "raw-bytes" } });
    const blob = await request<Blob>("GET", "/api/v1/events/1/body", { parseAs: "blob" });
    expect(Object.prototype.toString.call(blob)).toBe("[object Blob]");
    expect(blob.type).toContain("text/plain");
    expect(await blob.text()).toBe("raw-bytes");
  });
});
