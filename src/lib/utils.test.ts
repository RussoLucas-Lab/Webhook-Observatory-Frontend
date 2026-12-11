import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("keeps a custom text size next to a text colour", () => {
    expect(cn("text-badge", "text-status-dead")).toBe("text-badge text-status-dead");
  });

  it("lets a later custom size win", () => {
    expect(cn("text-ui", "text-label")).toBe("text-label");
  });
});
