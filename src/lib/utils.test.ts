import { describe, expect, it } from "vitest";
import { cn, isUuid } from "./utils";

describe("cn", () => {
  it("keeps a custom text size next to a text colour", () => {
    expect(cn("text-badge", "text-status-dead")).toBe("text-badge text-status-dead");
  });

  it("lets a later custom size win", () => {
    expect(cn("text-ui", "text-label")).toBe("text-label");
  });
});

describe("isUuid", () => {
  it("accepts UUIDs in any case", () => {
    expect(isUuid("a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63")).toBe(true);
    expect(isUuid("A80F3C21-7E4B-4D96-A1C8-5F2B9E0D7A63")).toBe(true);
  });

  it("rejects everything else", () => {
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a6")).toBe(false);
    expect(isUuid("")).toBe(false);
    expect(isUuid(null)).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });
});
