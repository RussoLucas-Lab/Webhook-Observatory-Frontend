import { describe, expect, it, vi } from "vitest";
import { applyToForm, parseProblem, toFormErrors } from "./problem";

function res(status: number, headers: Record<string, string> = {}, statusText = "") {
  return new Response(null, { status, statusText, headers });
}

describe("parseProblem", () => {
  it("parses a ProblemDetail", () => {
    const body = JSON.stringify({
      type: "about:blank",
      title: "Conflict",
      status: 409,
      detail: "Delivery cannot be cancelled.",
      instance: "/api/v1/deliveries/1/cancel",
    });
    const err = parseProblem(res(409, { "X-Request-ID": "req-9" }), body);
    expect(err.status).toBe(409);
    expect(err.title).toBe("Conflict");
    expect(err.detail).toBe("Delivery cannot be cancelled.");
    expect(err.instance).toBe("/api/v1/deliveries/1/cancel");
    expect(err.requestId).toBe("req-9");
    expect(err.fieldErrors).toEqual([]);
  });

  it("parses a ValidationProblemDetail with nested loc", () => {
    const body = JSON.stringify({
      title: "Unprocessable",
      status: 422,
      detail: "Validation failed",
      instance: "/x",
      errors: [{ loc: ["body", "auth_header", "name"], msg: "Field required" }],
    });
    const err = parseProblem(res(422), body);
    expect(err.requestId).toBeNull();
    expect(err.fieldErrors).toEqual([
      { location: "body", path: ["auth_header", "name"], message: "Field required" },
    ]);
  });

  it("falls back for a text/plain body", () => {
    const err = parseProblem(res(400, {}, "Bad Request"), "Disallowed CORS origin");
    expect(err.status).toBe(400);
    expect(err.title).toBe("Bad Request");
    expect(err.detail).toBe("The server returned an unexpected error.");
    expect(err.fieldErrors).toEqual([]);
  });

  it("falls back for an empty body", () => {
    const err = parseProblem(res(502), "");
    expect(err.status).toBe(502);
    expect(err.title).toBe("HTTP 502");
  });

  it("ignores JSON that is not a problem", () => {
    const err = parseProblem(res(500), JSON.stringify({ hello: "world" }));
    expect(err.detail).toBe("The server returned an unexpected error.");
  });
});

describe("toFormErrors", () => {
  const err = parseProblem(
    res(422),
    JSON.stringify({
      title: "t",
      status: 422,
      detail: "Validation failed",
      instance: "/x",
      errors: [
        { loc: ["body", "url"], msg: "Bad url" },
        { loc: ["body", "auth_header", "name"], msg: "Required" },
        { loc: ["body", "timeout_ms"], msg: "Too big" },
        { loc: ["path", "destination_id"], msg: "Not a UUID" },
        { loc: ["query", "limit"], msg: "Too high" },
      ],
    }),
  );

  it("maps body fields, joined with dots", () => {
    const { fields } = toFormErrors(err, ["url", "auth_header.name"]);
    expect(fields).toEqual({ url: "Bad url", "auth_header.name": "Required" });
  });

  it("applies the rename map", () => {
    const { fields, unmatched } = toFormErrors(err, ["timeoutMs"], { timeout_ms: "timeoutMs" });
    expect(fields).toEqual({ timeoutMs: "Too big" });
    expect(unmatched.map((e) => e.path)).toContainEqual(["url"]);
  });

  it("maps query and path params by name, returns the rest as unmatched", () => {
    const { fields, unmatched } = toFormErrors(err, ["limit"]);
    expect(fields).toEqual({ limit: "Too high" });
    expect(unmatched.find((e) => e.location === "path")?.path).toEqual(["destination_id"]);
  });

  it("applyToForm sets server errors", () => {
    const setError = vi.fn();
    const { unmatched } = applyToForm(setError, err, ["url"]);
    expect(setError).toHaveBeenCalledWith("url", { type: "server", message: "Bad url" });
    expect(unmatched).toHaveLength(4);
  });
});
