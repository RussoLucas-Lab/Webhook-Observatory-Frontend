import { describe, expect, it } from "vitest";
import { projectSchema, toProjectCreate, toProjectPatch } from "./project-form";

const valid = (name: string) => projectSchema.safeParse({ name, description: "" }).success;

describe("name rules", () => {
  it("rejects a blank name", () => {
    expect(valid("")).toBe(false);
    expect(valid("   ")).toBe(false);
  });

  it("counts code points after trimming", () => {
    expect(valid("😀".repeat(120))).toBe(true);
    expect(valid("😀".repeat(121))).toBe(false);
    expect(valid(`  ${"a".repeat(120)}  `)).toBe(true);
  });
});

describe("toProjectCreate", () => {
  it("trims the name and sends a blank description as null", () => {
    expect(toProjectCreate({ name: " Shop ", description: "  \n " })).toEqual({
      name: "Shop",
      description: null,
    });
  });

  it("sends the description as typed", () => {
    expect(toProjectCreate({ name: "Shop", description: " one\ntwo " }).description).toBe(
      " one\ntwo ",
    );
  });
});

describe("toProjectPatch", () => {
  const base = { name: "Shop", description: "Store" };

  it("sends each field alone", () => {
    expect(toProjectPatch(base, { name: "Payments EU", description: "Store" })).toEqual({
      name: "Payments EU",
    });
    expect(toProjectPatch(base, { name: "Shop", description: "Other\nline" })).toEqual({
      description: "Other\nline",
    });
  });

  it("clears the description with null", () => {
    expect(toProjectPatch(base, { name: "Shop", description: "" })).toEqual({ description: null });
    expect(toProjectPatch(base, { name: "Shop", description: "   " })).toEqual({
      description: null,
    });
  });

  it("is empty when nothing changed", () => {
    expect(toProjectPatch(base, { name: "Shop", description: "Store" })).toEqual({});
    expect(toProjectPatch(base, { name: "Shop ", description: "Store" })).toEqual({});
  });

  it("leaves untouched values with spaces or CRLF alone", () => {
    const stored = { name: "Shop ", description: "a\r\nb" };
    expect(toProjectPatch(stored, { name: "Shop ", description: "a\nb" })).toEqual({});
    expect(toProjectPatch(stored, { name: "Shop ", description: "c" })).toEqual({
      description: "c",
    });
  });

  it("keeps an empty description empty", () => {
    for (const description of [null, ""]) {
      expect(
        toProjectPatch({ name: "Shop", description }, { name: "Shop", description: " " }),
      ).toEqual({});
    }
  });
});
