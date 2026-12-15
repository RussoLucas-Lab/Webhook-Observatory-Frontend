/// <reference types="node" />
import { readFileSync } from "node:fs";
import { resolve as resolvePath } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * WCAG contrast from the values in the token file. It uses token names and tint percentages, never
 * colours. A pair a component starts to use has to be added here by hand.
 */

const css = readFileSync(resolvePath(process.cwd(), "src/styles/globals.css"), "utf8");
const root = css.slice(css.indexOf(":root"));
const declarations = new Map<string, string>();
for (const m of root.matchAll(/(--wo-[a-z0-9-]+):\s*([^;]+);/g))
  declarations.set(m[1]!, m[2]!.trim());

type Rgb = [number, number, number];

function color(token: string): Rgb {
  const value = declarations.get(`--wo-${token}`);
  if (!value) throw new Error(`Token --wo-${token} is not defined`);
  return resolve(value);
}

function resolve(value: string): Rgb {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const n = parseInt(hex[1]!, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const alias = /^var\((--wo-[a-z0-9-]+)\)$/.exec(value);
  if (alias) return resolve(declarations.get(alias[1]!) ?? "");
  const mix = /^color-mix\(in srgb, var\((--wo-[a-z0-9-]+)\) (\d+)%, transparent\)$/.exec(value);
  if (mix) {
    // A tint of a colour over transparent: only meaningful once composited, so it is returned as is.
    return resolve(declarations.get(mix[1]!) ?? "");
  }
  throw new Error(`Can't resolve "${value}"`);
}

/** `fg` at `percent`% over `base`. */
function tint(fg: Rgb, percent: number, base: Rgb): Rgb {
  const a = percent / 100;
  return [0, 1, 2].map((i) => Math.round(fg[i]! * a + base[i]! * (1 - a))) as Rgb;
}

function luminance([r, g, b]: Rgb): number {
  const [R, G, B] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R! + 0.7152 * G! + 0.0722 * B!;
}

function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const SURFACES = ["bg", "surface", "surface-raised", "surface-hover"] as const;
const CARD_SURFACES = ["surface", "surface-raised", "surface-hover"] as const;

interface Pair {
  name: string;
  min: number;
  fg: Rgb;
  bg: Rgb;
}

const pairs: Pair[] = [];
function add(name: string, min: number, fg: Rgb, bg: Rgb) {
  pairs.push({ name, min, fg, bg });
}

// Text levels (not `fainter`: decorative separators), links and JSON syntax.
for (const s of SURFACES) {
  const bg = color(s);
  for (const t of ["text", "text-secondary", "text-muted", "text-faint", "link", "link-hover"]) {
    add(`${t} on ${s}`, 4.5, color(t), bg);
  }
  for (const t of ["key", "string", "number", "boolean", "null", "punctuation", "line-number"]) {
    add(`syntax-${t} on ${s}`, 4.5, color(`syntax-${t}`), bg);
  }
  add(`focus ring (accent) on ${s}`, 3, color("accent"), bg);
}

// Badges: the tone as text on its own 11% tint, and the strong badge on 20%.
const TONES = ["succeeded", "dead", "retry", "processing", "pending", "paused", "neutral"];
for (const s of CARD_SURFACES) {
  const base = color(s);
  for (const t of TONES) {
    add(`${t} badge on ${s}`, 4.5, color(`status-${t}`), tint(color(`status-${t}`), 11, base));
  }
  add(
    `strong dead badge on ${s}`,
    4.5,
    color("banner-danger-fg"),
    tint(color("status-dead"), 20, base),
  );
}

// Primary button, and the destructive one with and without the pointer over it.
add("primary button", 4.5, color("bg"), color("accent"));
for (const s of ["surface", "surface-raised"] as const) {
  const base = color(s);
  add(
    `destructive button on ${s}`,
    4.5,
    color("banner-danger-fg"),
    tint(color("status-dead"), 20, base),
  );
  add(
    `destructive button hovered on ${s}`,
    4.5,
    color("banner-danger-fg"),
    tint(color("status-dead"), 30, base),
  );
}

// Banners, on the surface they sit on.
for (const kind of ["danger", "warning", "paused", "info"]) {
  const raw = declarations.get(`--wo-banner-${kind}-bg`) ?? "";
  const mix = /color-mix\(in srgb, var\((--wo-[a-z0-9-]+)\) (\d+)%/.exec(raw);
  const bg = mix
    ? tint(resolve(declarations.get(mix[1]!) ?? ""), Number(mix[2]), color("bg"))
    : color(`banner-${kind}-bg`);
  add(`${kind} banner`, 4.5, color(`banner-${kind}-fg`), bg);
}

// The border that identifies a field, checkbox or radio.
for (const s of ["bg", "surface", "surface-raised"] as const) {
  add(`field border on ${s}`, 3, color("border-field"), color(s));
}

describe("contrast of the tokens", () => {
  it.each(pairs)("$name", ({ min, fg, bg }) => {
    const value = ratio(fg, bg);
    expect(value, `ratio ${value.toFixed(2)}, needs ${min}`).toBeGreaterThanOrEqual(min);
  });
});
