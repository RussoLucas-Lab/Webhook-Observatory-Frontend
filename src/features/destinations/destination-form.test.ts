import { describe, expect, it } from "vitest";
import { activeDestination, disabledDestination } from "@/test/fixtures";
import {
  createDefaults,
  createSchema,
  editSchema,
  toDestinationCreate,
  toDestinationPatch,
  toDestinationValues,
  type DestinationValues,
} from "./destination-form";

type Overrides = Partial<Omit<DestinationValues, "auth_header">> & {
  auth_header?: Partial<DestinationValues["auth_header"]>;
};

const merge = (
  base: DestinationValues,
  { auth_header, ...rest }: Overrides,
): DestinationValues => ({
  ...base,
  ...rest,
  auth_header: { ...base.auth_header, ...auth_header },
});

const valid = merge(createDefaults, { name: "Billing", url: "https://hooks.example.com/billing" });
/** Billing has the header `Authorization`; Analytics has none. */
const saved = toDestinationValues(activeDestination);
const bare = toDestinationValues(disabledDestination);

/** The paths with an error. */
function errors(values: DestinationValues, schema = createSchema): string[] {
  const result = schema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

describe("field rules", () => {
  it("starts with the API's defaults", () => {
    expect(createDefaults.timeout_ms).toBe("10000");
    expect(createDefaults.max_attempts).toBe("5");
    expect(errors(valid)).toEqual([]);
  });

  it.each([
    [120, []],
    [121, ["name"]],
  ])("counts a name of %i code points", (count, expected) => {
    expect(errors(merge(valid, { name: "😀".repeat(count) }))).toEqual(expected);
  });

  it.each([
    [2048, []],
    [2049, ["url"]],
  ])("counts a URL of %i code points", (count, expected) => {
    expect(errors(merge(valid, { url: "u".repeat(count) }))).toEqual(expected);
  });

  it("ignores the spaces around what was pasted", () => {
    const pasted = merge(valid, {
      name: ` ${"n".repeat(120)} `,
      url: ` ${"u".repeat(2048)} `,
      timeout_ms: " 5000 ",
    });
    expect(errors(pasted)).toEqual([]);
    expect(errors(merge(valid, { name: "  ", url: "  " }))).toEqual(["name", "url"]);
  });

  it.each(["1000", "30000"])("accepts a timeout of %s", (timeout_ms) => {
    expect(errors(merge(valid, { timeout_ms }))).toEqual([]);
  });

  it.each(["999", "30001", "1.5", "1e4", "-1000", ""])(
    "rejects a timeout of '%s'",
    (timeout_ms) => {
      expect(errors(merge(valid, { timeout_ms }))).toEqual(["timeout_ms"]);
    },
  );

  it.each(["1", "10"])("accepts %s attempts", (max_attempts) => {
    expect(errors(merge(valid, { max_attempts }))).toEqual([]);
  });

  it.each(["0", "11", "1.5", ""])("rejects '%s' attempts", (max_attempts) => {
    expect(errors(merge(valid, { max_attempts }))).toEqual(["max_attempts"]);
  });

  const header = (name: string, value = "v") => merge(valid, { auth_header: { name, value } });

  it("checks the header's alphabet and length", () => {
    expect(errors(header("X-Api-Key"))).toEqual([]);
    expect(errors(header("X Api"))).toEqual(["auth_header.name"]);
    expect(errors(header("X-Api:"))).toEqual(["auth_header.name"]);
    expect(errors(header("h".repeat(100)))).toEqual([]);
    expect(errors(header("h".repeat(101)))).toEqual(["auth_header.name"]);
  });

  it("checks the value and keeps its spaces", () => {
    expect(errors(header("X-Key", "v".repeat(4096)))).toEqual([]);
    expect(errors(header("X-Key", "v".repeat(4097)))).toEqual(["auth_header.value"]);
    expect(errors(header("X-Key", "a\nb"))).toEqual(["auth_header.value"]);
    expect(toDestinationCreate(header("X-Key", "  a  ")).auth_header?.value).toBe("  a  ");
  });
});

describe("the auth header of a new destination, or of one without", () => {
  it.each([
    ["", "", []],
    ["X-Api-Key", "k1", []],
    ["X-Api-Key", "", ["auth_header.value"]],
    ["", "k1", ["auth_header.name"]],
  ])("name '%s' and value '%s'", (name, value, expected) => {
    expect(errors(merge(valid, { auth_header: { name, value } }))).toEqual(expected);
    expect(
      errors(merge(bare, { auth_header: { name, value } }), editSchema(disabledDestination)),
    ).toEqual(expected);
  });
});

describe("the auth header of a destination that has one", () => {
  it.each([
    ["Authorization", "", []],
    [" Authorization ", "", []],
    ["X-Api-Key", "", ["auth_header.value"]],
    ["", "", ["auth_header.name"]],
    ["", "k1", ["auth_header.name"]],
    ["X-Api-Key", "k1", []],
    ["Bad name", "k1", ["auth_header.name"]],
  ])("name '%s' and value '%s'", (name, value, expected) => {
    const values = merge(saved, { auth_header: { name, value } });
    expect(errors(values, editSchema(activeDestination))).toEqual(expected);
  });
});

describe("toDestinationCreate", () => {
  it("trims the name and the URL, sends numbers and null without a header", () => {
    expect(JSON.stringify(toDestinationCreate(merge(valid, { name: " Billing " })))).toBe(
      '{"name":"Billing","url":"https://hooks.example.com/billing","timeout_ms":10000,"max_attempts":5,"auth_header":null}',
    );
  });

  it("sends the header", () => {
    const values = merge(valid, {
      auth_header: { name: " Authorization ", value: "Bearer abc" },
    });
    expect(toDestinationCreate(values).auth_header).toEqual({
      name: "Authorization",
      value: "Bearer abc",
    });
  });
});

describe("toDestinationPatch", () => {
  const patch = (overrides: Overrides, current = activeDestination) =>
    toDestinationPatch(current, merge(toDestinationValues(current), overrides));

  it.each([
    [{ name: "Payments" }, { name: "Payments" }],
    [{ url: " https://hooks.example.com/v2 " }, { url: "https://hooks.example.com/v2" }],
    [{ timeout_ms: "5000" }, { timeout_ms: 5000 }],
    [{ max_attempts: "3" }, { max_attempts: 3 }],
  ])("sends only %j", (change, body) => {
    expect(patch(change)).toEqual(body);
  });

  it("is empty when nothing changed, or was typed back", () => {
    expect(patch({})).toEqual({});
    expect(patch({ url: activeDestination.url, timeout_ms: "010000" })).toEqual({});
  });

  it("doesn't send an untouched name with spaces", () => {
    const spaced = { ...activeDestination, name: "Billing " };
    expect(patch({ max_attempts: "3" }, spaced)).toEqual({ max_attempts: 3 });
  });

  it("keeps, replaces and renames the header, and never removes it", () => {
    expect(patch({ auth_header: { value: "" } })).not.toHaveProperty("auth_header");
    expect(patch({ auth_header: { value: "Bearer new" } })).toEqual({
      auth_header: { name: "Authorization", value: "Bearer new" },
    });
    expect(patch({ auth_header: { name: "X-Api-Key", value: "k1" } })).toEqual({
      auth_header: { name: "X-Api-Key", value: "k1" },
    });
    expect(patch({ auth_header: { name: "", value: "" } })).toEqual({});
  });
});
