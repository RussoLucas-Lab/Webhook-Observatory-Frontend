import { describe, expect, it } from "vitest";
import { SAMPLE_BODY } from "@/test/fixtures";
import { JsonSyntaxError, MAX_JSON_DEPTH, parseJsonTree, type JsonNode } from "./json-tokens";

function entry(node: JsonNode, key: string): JsonNode {
  if (node.kind !== "object") throw new Error("not an object");
  const found = node.entries.find(([k]) => k === key);
  if (!found) throw new Error(`no key ${key}`);
  return found[1];
}

describe("parseJsonTree", () => {
  it("parses the §12 body", () => {
    const tree = parseJsonTree(SAMPLE_BODY);
    expect(tree.kind).toBe("object");
    const order = entry(entry(tree, "data"), "order");
    expect(entry(order, "currency")).toEqual({ kind: "string", value: "ARS" });
    expect(entry(entry(order, "customer"), "address")).toMatchObject({ kind: "object" });
    const items = entry(order, "items");
    expect(items.kind === "array" && items.items).toHaveLength(2);
    expect(entry(entry(order, "metadata"), "coupon")).toEqual({ kind: "null" });
    expect(entry(tree, "livemode")).toEqual({ kind: "boolean", value: false });
  });

  it("keeps the original number text", () => {
    const tree = parseJsonTree('{"big":12345678901234567890,"one":1.0,"exp":1E+2,"neg":-0.50}');
    expect(entry(tree, "big")).toEqual({ kind: "number", raw: "12345678901234567890" });
    expect(entry(tree, "one")).toEqual({ kind: "number", raw: "1.0" });
    expect(entry(tree, "exp")).toEqual({ kind: "number", raw: "1E+2" });
    expect(entry(tree, "neg")).toEqual({ kind: "number", raw: "-0.50" });
  });

  it("keeps duplicate keys, in order", () => {
    const tree = parseJsonTree('{"a":1,"b":0,"a":2}');
    expect(tree.kind === "object" && tree.entries.map(([k, v]) => [k, v])).toEqual([
      ["a", { kind: "number", raw: "1" }],
      ["b", { kind: "number", raw: "0" }],
      ["a", { kind: "number", raw: "2" }],
    ]);
  });

  it("decodes escapes and unicode, including surrogate pairs", () => {
    const tree = parseJsonTree(
      '["a\\"b\\\\c\\/d\\n\\t","\\u00e9\\u0041","\\ud83d\\ude00","Córdoba 😀"]',
    );
    expect(tree.kind === "array" && tree.items).toEqual([
      { kind: "string", value: 'a"b\\c/d\n\t' },
      { kind: "string", value: "éA" },
      { kind: "string", value: "😀" },
      { kind: "string", value: "Córdoba 😀" },
    ]);
  });

  it("parses empty containers and surrounding whitespace", () => {
    expect(parseJsonTree(" \n{ }\t")).toEqual({ kind: "object", entries: [] });
    expect(parseJsonTree("[ ]")).toEqual({ kind: "array", items: [] });
    expect(parseJsonTree("true")).toEqual({ kind: "boolean", value: true });
  });

  it.each([
    ["trailing comma in an object", '{"a":1,}'],
    ["trailing comma in an array", "[1,2,]"],
    ["single quotes", "{'a':1}"],
    ["truncated input", '{"a":'],
    ["unterminated string", '{"a":"x'],
    ["empty input", ""],
    ["leading zero", "[01]"],
    ["bare plus", "[+1]"],
    ["invalid escape", '["\\x"]'],
    ["short unicode escape", '["\\u12"]'],
    ["raw control character", '["a\nb"]'],
    ["content after the value", "{} {}"],
    ["NaN", "[NaN]"],
    ["missing colon", '{"a" 1}'],
    ["unquoted key", "{a:1}"],
  ])("rejects %s", (_name, input) => {
    expect(() => parseJsonTree(input)).toThrow(JsonSyntaxError);
  });

  it("reports the offset of the error", () => {
    try {
      parseJsonTree('{"a":1,}');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(JsonSyntaxError);
      expect((err as JsonSyntaxError).offset).toBe(7);
    }
  });

  it("rejects nesting beyond the depth cap, and accepts the cap itself", () => {
    const nested = (depth: number) => "[".repeat(depth) + "]".repeat(depth);
    expect(() => parseJsonTree(nested(MAX_JSON_DEPTH))).not.toThrow();
    expect(() => parseJsonTree(nested(MAX_JSON_DEPTH + 1))).toThrow(/too deep/);
    expect(() => parseJsonTree("[".repeat(100_000))).toThrow(JsonSyntaxError);
  });
});
