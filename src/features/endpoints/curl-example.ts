/** One POSIX shell word: nothing inside single quotes is interpreted. */
const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`;

const BODY = '{"type":"ping"}';
const SECRET_PLACEHOLDER = "<your signature secret>";

/**
 * A request that the new endpoint accepts. A signed one computes its signature in the shell:
 * the app never writes the secret.
 */
export function curlExample({
  url,
  signatureHeader,
}: {
  url: string;
  /** The endpoint's signature header, when it has a secret. */
  signatureHeader: string | null;
}): string {
  const request = [`curl -X POST ${quote(url)}`, `  -H 'Content-Type: application/json'`];
  if (signatureHeader === null) {
    return [...request, `  -d ${quote(BODY)}`].join(" \\\n");
  }
  return [
    `SECRET=${quote(SECRET_PLACEHOLDER)}`,
    `BODY=${quote(BODY)}`,
    // `sed` drops the "(stdin)= " that openssl writes before the digest.
    `SIGNATURE=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$SECRET" | sed 's/^.* //')`,
    [...request, `  -H ${quote(`${signatureHeader}: sha256=`)}"$SIGNATURE"`, `  -d "$BODY"`].join(
      " \\\n",
    ),
  ].join("\n");
}
