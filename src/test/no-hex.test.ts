import { describe, expect, it } from "vitest";

const sources = import.meta.glob<string>(["../**/*.{ts,tsx}", "!../api/schema.ts"], {
  query: "?raw",
  import: "default",
  eager: true,
});

const HEX_COLOUR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i;

describe("colour tokens", () => {
  it("keeps hex colours out of source files (use the tokens in src/styles)", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(0);
    const offenders = Object.entries(sources)
      .filter(([, code]) => HEX_COLOUR.test(code))
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });
});
