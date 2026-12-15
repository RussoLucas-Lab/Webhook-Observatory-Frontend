import { describe, expect, it } from "vitest";
import nginx from "../../docker/security-headers.conf?raw";
import pages from "../../public/_headers?raw";

const toMap = (text: string, pattern: RegExp) =>
  Object.fromEntries([...text.matchAll(pattern)].map((m) => [m[1]!, m[2]!]));

describe("static host headers", () => {
  it("gives every response the headers of the container image", () => {
    const container = toMap(nginx, /^add_header\s+([\w-]+)\s+"([^"]*)"\s+always;/gm);
    const host = toMap(pages.replaceAll("\r", ""), /^ {2}([\w-]+): (.+)$/gm);
    expect(Object.keys(container).length).toBeGreaterThan(0);
    expect(pages).toMatch(/^\/\*$/m);
    // A failure names the header that differs.
    expect(host).toEqual(container);
  });
});
