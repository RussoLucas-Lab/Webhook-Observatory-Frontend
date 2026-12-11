/**
 * A small strict JSON parser that keeps what `JSON.parse` throws away: the original text of
 * every number (so `12345678901234567890` and `1.0` display as received), duplicate keys and
 * key order. Pure, no `eval`, no partial results.
 */

export type JsonNode =
  | { kind: "object"; entries: [key: string, value: JsonNode][] }
  | { kind: "array"; items: JsonNode[] }
  | { kind: "string"; value: string }
  | { kind: "number"; raw: string }
  | { kind: "boolean"; value: boolean }
  | { kind: "null" };

export const MAX_JSON_DEPTH = 512;

export class JsonSyntaxError extends Error {
  readonly offset: number;

  constructor(message: string, offset: number) {
    super(`${message} at position ${offset}`);
    this.name = "JsonSyntaxError";
    this.offset = offset;
  }
}

const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const HEX4 = /^[0-9a-fA-F]{4}$/;

const ESCAPES: Record<string, string> = {
  '"': '"',
  "\\": "\\",
  "/": "/",
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "\t",
};

export function parseJsonTree(text: string): JsonNode {
  let pos = 0;

  const fail = (message: string, at = pos): never => {
    throw new JsonSyntaxError(message, at);
  };

  function skipSpace() {
    while (pos < text.length) {
      const c = text.charCodeAt(pos);
      if (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d) pos += 1;
      else break;
    }
  }

  function readString(): string {
    pos += 1; // opening quote
    let out = "";
    let start = pos;
    for (;;) {
      if (pos >= text.length) return fail("Unterminated string");
      const code = text.charCodeAt(pos);
      if (code === 0x22) {
        out += text.slice(start, pos);
        pos += 1;
        return out;
      }
      if (code < 0x20) return fail("Control character in string");
      if (code === 0x5c) {
        out += text.slice(start, pos);
        const esc = text[pos + 1];
        if (esc === "u") {
          const hex = text.slice(pos + 2, pos + 6);
          if (!HEX4.test(hex)) return fail("Invalid unicode escape", pos);
          out += String.fromCharCode(parseInt(hex, 16));
          pos += 6;
        } else if (esc !== undefined && Object.hasOwn(ESCAPES, esc)) {
          out += ESCAPES[esc];
          pos += 2;
        } else {
          return fail("Invalid escape", pos);
        }
        start = pos;
      } else {
        pos += 1;
      }
    }
  }

  function readLiteral(word: string, node: JsonNode): JsonNode {
    if (!text.startsWith(word, pos)) return fail("Unexpected token");
    pos += word.length;
    return node;
  }

  function readValue(depth: number): JsonNode {
    skipSpace();
    const c = text[pos];
    switch (c) {
      case "{": {
        if (depth >= MAX_JSON_DEPTH) return fail("Nesting is too deep");
        pos += 1;
        const entries: [string, JsonNode][] = [];
        skipSpace();
        if (text[pos] === "}") {
          pos += 1;
          return { kind: "object", entries };
        }
        for (;;) {
          skipSpace();
          if (text[pos] !== '"') return fail("Expected a string key");
          const key = readString();
          skipSpace();
          if (text[pos] !== ":") return fail("Expected ':'");
          pos += 1;
          entries.push([key, readValue(depth + 1)]);
          skipSpace();
          if (text[pos] === ",") pos += 1;
          else if (text[pos] === "}") {
            pos += 1;
            return { kind: "object", entries };
          } else return fail("Expected ',' or '}'");
        }
      }
      case "[": {
        if (depth >= MAX_JSON_DEPTH) return fail("Nesting is too deep");
        pos += 1;
        const items: JsonNode[] = [];
        skipSpace();
        if (text[pos] === "]") {
          pos += 1;
          return { kind: "array", items };
        }
        for (;;) {
          items.push(readValue(depth + 1));
          skipSpace();
          if (text[pos] === ",") pos += 1;
          else if (text[pos] === "]") {
            pos += 1;
            return { kind: "array", items };
          } else return fail("Expected ',' or ']'");
        }
      }
      case '"':
        return { kind: "string", value: readString() };
      case "t":
        return readLiteral("true", { kind: "boolean", value: true });
      case "f":
        return readLiteral("false", { kind: "boolean", value: false });
      case "n":
        return readLiteral("null", { kind: "null" });
      case undefined:
        return fail("Unexpected end of input");
      default: {
        NUMBER.lastIndex = pos;
        const match = NUMBER.exec(text);
        if (!match) return fail("Unexpected token");
        pos += match[0].length;
        return { kind: "number", raw: match[0] };
      }
    }
  }

  const root = readValue(0);
  skipSpace();
  if (pos < text.length) fail("Unexpected content after the value");
  return root;
}
