import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { seedSession } from "@/test/session";
import { readDemoConfig, useIsDemo } from "./config";

afterEach(() => vi.unstubAllEnvs());

describe("readDemoConfig", () => {
  it("needs a key and an http(s) URL", () => {
    expect(
      readDemoConfig({ VITE_API_BASE_URL: "https://demo.test/", VITE_DEMO_API_KEY: " k " }),
    ).toEqual({ baseUrl: "https://demo.test", apiKey: "k" });
  });

  it.each([
    [{}],
    [{ VITE_API_BASE_URL: "https://demo.test" }],
    [{ VITE_API_BASE_URL: "https://demo.test", VITE_DEMO_API_KEY: "  " }],
    [{ VITE_DEMO_API_KEY: "k" }],
    [{ VITE_DEMO_API_KEY: "k", VITE_API_BASE_URL: "ftp://demo.test" }],
    [{ VITE_DEMO_API_KEY: "k", VITE_API_BASE_URL: "demo.test" }],
  ])("is null for %o", (env) => {
    expect(readDemoConfig(env)).toBeNull();
  });
});

describe("useIsDemo", () => {
  const isDemo = () => renderHook(() => useIsDemo()).result.current;

  function demoBuild() {
    vi.stubEnv("VITE_API_BASE_URL", "http://demo.test");
    vi.stubEnv("VITE_DEMO_API_KEY", "public-key");
  }

  it("is true on the demo's API, whatever the key", () => {
    demoBuild();
    seedSession({ baseUrl: "http://demo.test", apiKey: "admin-key", access: "admin" });
    expect(isDemo()).toBe(true);
  });

  it("is false on another instance", () => {
    demoBuild();
    seedSession();
    expect(isDemo()).toBe(false);
  });

  it("is false in a normal build", () => {
    vi.stubEnv("VITE_API_BASE_URL", "http://api.test");
    seedSession();
    expect(isDemo()).toBe(false);
  });
});
