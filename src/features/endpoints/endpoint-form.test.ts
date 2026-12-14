import { describe, expect, it } from "vitest";
import {
  createDefaults,
  createSchema,
  dedupSchema,
  signatureSchema,
  toEndpointCreate,
  toEndpointPatch,
  type CreateValues,
} from "./endpoint-form";

const values = (overrides: Partial<CreateValues>): CreateValues => ({
  ...createDefaults,
  name: "orders",
  ...overrides,
});

/** The fields that have an error. */
function invalid(overrides: Partial<CreateValues>): string[] {
  const result = createSchema.safeParse(values(overrides));
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

describe("create rules", () => {
  it("counts the name in code points, after trimming", () => {
    expect(invalid({ name: "   " })).toEqual(["name"]);
    expect(invalid({ name: "😀".repeat(120) })).toEqual([]);
    expect(invalid({ name: ` ${"a".repeat(120)} ` })).toEqual([]);
    expect(invalid({ name: "😀".repeat(121) })).toEqual(["name"]);
  });

  it("accepts only the header alphabet, up to 100 characters", () => {
    expect(invalid({ signature_header: "!#$%&'*+-.^_`|~aZ0" })).toEqual([]);
    expect(invalid({ signature_header: "a".repeat(100) })).toEqual([]);
    expect(invalid({ signature_header: "a".repeat(101) })).toEqual(["signature_header"]);
    expect(invalid({ signature_header: "" })).toEqual(["signature_header"]);
    expect(invalid({ event_id_header: "X Event Id" })).toEqual(["event_id_header"]);
    expect(invalid({ event_id_header: "X-Event-Id:" })).toEqual(["event_id_header"]);
    expect(invalid({ event_id_header: "" })).toEqual([]);
  });

  it("accepts pasted spaces around a header", () => {
    expect(invalid({ signature_header: "  X-Hub-Signature ", event_id_header: "\tX-Id " })).toEqual(
      [],
    );
  });

  it("rejects equal headers whatever the case, also without a secret", () => {
    expect(invalid({ event_id_header: "x-signature" })).toEqual(["event_id_header"]);
    expect(invalid({ signature_header: "X-Id", event_id_header: " x-ID " })).toEqual([
      "event_id_header",
    ]);
  });

  it("limits the secret and rejects control characters", () => {
    expect(invalid({ signature_secret: "s".repeat(255) })).toEqual([]);
    expect(invalid({ signature_secret: "s".repeat(256) })).toEqual(["signature_secret"]);
    expect(invalid({ signature_secret: "abc\n" })).toEqual(["signature_secret"]);
    expect(invalid({ signature_secret: "a\tb" })).toEqual(["signature_secret"]);
    expect(invalid({ signature_secret: " abc " })).toEqual([]);
  });

  it("sends trimmed values, the secret as typed, and null for what is empty", () => {
    expect(toEndpointCreate(values({ name: " orders ", event_id_header: "X-Event-Id" }))).toEqual({
      name: "orders",
      signature_secret: null,
      signature_header: "X-Signature",
      event_id_header: "X-Event-Id",
    });
    expect(toEndpointCreate(values({ signature_secret: " abc " }))).toMatchObject({
      signature_secret: " abc ",
      event_id_header: null,
    });
  });
});

describe("signature and deduplication rules", () => {
  it("requires a secret only when there is none", () => {
    const form = { signature_secret: "", signature_header: "X-Signature" };
    const unsigned = signatureSchema({ has_signature_secret: false, event_id_header: null });
    const signed = signatureSchema({ has_signature_secret: true, event_id_header: null });
    expect(unsigned.safeParse(form).success).toBe(false);
    expect(signed.safeParse(form).success).toBe(true);
  });

  it("compares each header with the stored one", () => {
    const signature = signatureSchema({
      has_signature_secret: true,
      event_id_header: "X-Event-Id",
    });
    expect(
      signature.safeParse({ signature_secret: "", signature_header: "x-event-id" }).success,
    ).toBe(false);
    const dedup = dedupSchema({ signature_header: "X-Signature" });
    expect(dedup.safeParse({ event_id_header: "x-SIGNATURE" }).success).toBe(false);
    expect(dedup.safeParse({ event_id_header: "" }).success).toBe(true);
  });
});

describe("toEndpointPatch", () => {
  const base = { name: "orders", signature_header: "X-Signature", event_id_header: "X-Event-Id" };
  const unchanged = {
    name: "orders",
    signature_secret: "",
    signature_header: "X-Signature",
    event_id_header: "X-Event-Id",
  };

  it("sends nothing when nothing changed", () => {
    expect(toEndpointPatch(base, unchanged)).toEqual({});
    expect(toEndpointPatch({ ...base, name: " orders " }, { name: " orders " })).toEqual({});
  });

  it.each([
    [{ name: " refunds " }, { name: "refunds" }],
    [{ signature_secret: " s3cr3t " }, { signature_secret: " s3cr3t " }],
    [{ signature_header: "X-Hub-Signature-256" }, { signature_header: "X-Hub-Signature-256" }],
    [{ signature_header: "x-signature" }, { signature_header: "x-signature" }],
    [{ event_id_header: "X-Id" }, { event_id_header: "X-Id" }],
    [{ event_id_header: "  " }, { event_id_header: null }],
  ])("sends only the changed field: %j", (change, patch) => {
    expect(toEndpointPatch(base, { ...unchanged, ...change })).toEqual(patch);
  });

  it("does not send an event id header that is already off", () => {
    expect(toEndpointPatch({ ...base, event_id_header: null }, { event_id_header: "" })).toEqual(
      {},
    );
  });
});
