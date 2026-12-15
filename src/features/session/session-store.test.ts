import { beforeEach, describe, expect, it } from "vitest";
import {
  clearSession,
  getClearReason,
  getLastBaseUrl,
  getSession,
  normalizeBaseUrl,
  reloadSessionStore,
  resetSessionStore,
  saveSession,
} from "./session-store";

const creds = { baseUrl: "http://localhost:8000", apiKey: "k-123", access: "admin" as const };

beforeEach(() => resetSessionStore());

describe("session store", () => {
  it("normalises the base URL", () => {
    expect(normalizeBaseUrl(" http://localhost:8000/ ")).toBe("http://localhost:8000");
    saveSession({ baseUrl: " http://localhost:8000/ ", apiKey: "k", access: "admin" }, false);
    expect(getSession()?.baseUrl).toBe("http://localhost:8000");
  });

  it("remember writes to localStorage only", () => {
    saveSession(creds, true);
    expect(localStorage.getItem("wo.session")).toContain("k-123");
    expect(sessionStorage.getItem("wo.session")).toBeNull();
  });

  it("not remember writes to sessionStorage only", () => {
    saveSession(creds, false);
    expect(sessionStorage.getItem("wo.session")).toContain("k-123");
    expect(localStorage.getItem("wo.session")).toBeNull();
  });

  it("switching remember moves the session", () => {
    saveSession(creds, true);
    saveSession(creds, false);
    expect(localStorage.getItem("wo.session")).toBeNull();
    expect(sessionStorage.getItem("wo.session")).not.toBeNull();
  });

  it("restores from localStorage first, then sessionStorage", () => {
    sessionStorage.setItem("wo.session", JSON.stringify({ baseUrl: "http://a", apiKey: "s" }));
    reloadSessionStore();
    expect(getSession()).toEqual({ baseUrl: "http://a", apiKey: "s", access: "admin" });
    localStorage.setItem("wo.session", JSON.stringify({ baseUrl: "http://b/", apiKey: "l" }));
    reloadSessionStore();
    expect(getSession()).toEqual({ baseUrl: "http://b", apiKey: "l", access: "admin" });
  });

  it("ignores corrupt stored data", () => {
    localStorage.setItem("wo.session", "{nope");
    reloadSessionStore();
    expect(getSession()).toBeNull();
  });

  it("clear removes both storages, keeps the last base URL and records the reason", () => {
    saveSession(creds, true);
    sessionStorage.setItem("wo.session", "x");
    clearSession("rejected");
    expect(localStorage.getItem("wo.session")).toBeNull();
    expect(sessionStorage.getItem("wo.session")).toBeNull();
    expect(getSession()).toBeNull();
    expect(getLastBaseUrl()).toBe("http://localhost:8000");
    expect(getClearReason()).toBe("rejected");
    expect(JSON.stringify(localStorage)).not.toContain("k-123");
  });
});

describe("access of the key", () => {
  it.each([
    ["localStorage", true],
    ["sessionStorage", false],
  ])("is saved to and restored from %s", (_name, remember) => {
    saveSession({ ...creds, access: "read_only" }, remember);
    reloadSessionStore();
    expect(getSession()?.access).toBe("read_only");
  });

  it.each([
    ["localStorage", () => localStorage],
    ["sessionStorage", () => sessionStorage],
  ])("is admin when missing or unknown in %s", (_name, storage) => {
    for (const access of [undefined, "root"]) {
      storage().setItem("wo.session", JSON.stringify({ ...creds, access }));
      reloadSessionStore();
      expect(getSession()?.access).toBe("admin");
    }
  });
});
