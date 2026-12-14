import { describe, expect, it } from "vitest";
import { curlExample } from "./curl-example";

const url = "http://localhost:8000/ingest/tok_123";

describe("curlExample", () => {
  it("posts a small JSON body to an unsigned endpoint", () => {
    expect(curlExample({ url, signatureHeader: null })).toBe(
      [
        `curl -X POST '${url}' \\`,
        `  -H 'Content-Type: application/json' \\`,
        `  -d '{"type":"ping"}'`,
      ].join("\n"),
    );
  });

  it("computes the signature, with a placeholder for the secret", () => {
    const example = curlExample({ url, signatureHeader: "X-Hub-Signature-256" });
    expect(example).toContain("SECRET='<your signature secret>'");
    expect(example).toContain('openssl dgst -sha256 -hmac "$SECRET"');
    expect(example).toContain(`-H 'X-Hub-Signature-256: sha256='"$SIGNATURE"`);
    expect(example).toContain('-d "$BODY"');
  });

  it("keeps the shell from reading a header name", () => {
    const example = curlExample({ url, signatureHeader: "X-$a`b'c" });
    // Single-quoted, with the quote itself closed, escaped and opened again.
    expect(example).toContain(`-H 'X-$a\`b'\\''c: sha256='"$SIGNATURE"`);
  });
});
